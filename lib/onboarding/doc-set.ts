import { extensionOf } from "@/lib/http/files";
import { normalizeStatus } from "@/lib/types/task.types";
import type { ReviewDoc, TypeNames } from "@/lib/types/review-doc.types";
import type { DocVerdict } from "@/lib/onboarding/queue-detail";

/**
 * How an owner's KYC bundle is grouped and what makes it complete.
 *
 * **The completeness rule here mirrors a real server gate**, it is not the
 * screen's own opinion. `KycService.SubmitAsync`
 * (`GermanyERP.Services/Kyc/KycService.cs:258-282`) refuses a submission with
 * `incomplete_document_set` unless both hold:
 *
 * - **any** identity document — passport, ID card or residence permit. Not a
 *   passport specifically: *"a literal passport rule would block an EU resident
 *   holding only an ID card, with no self-service way out."*
 * - **`CompanyRegistration` specifically**, and only when the owner has a company
 *   row. A `BusinessLicense` does not discharge it — the backend's own comment is
 *   that the register is wanted as a *file* and the licence as a *typed number*.
 *
 * So a bundle already sitting at Review has passed this. The panel still states
 * it, because the admin's question is not "did the server check" but "what am I
 * supposed to be looking at".
 */

export const IDENTITY_TYPES = ["Passport", "IdCard", "ResidencePermit"] as const;
export const COMPANY_TYPES = [
  "CompanyRegistration",
  "BusinessLicense",
  "TaxCertificate",
  // 2026-09-01: a company document (deleted with the company), but it satisfies no requirement.
  "RepresentativeAuthorization",
] as const;

export type DocGroup = "identity" | "company" | "other";

export function groupOf(type: string | null): DocGroup {
  if (!type) return "other";
  if ((IDENTITY_TYPES as readonly string[]).includes(type)) return "identity";
  if ((COMPANY_TYPES as readonly string[]).includes(type)) return "company";
  return "other";
}

/**
 * The group a document belongs to, by the server's word when it gives one.
 *
 * ⚠ A worker document's `type` is the old three-value name since 2026-12-08:
 * `Passport`, `IdCard`, and `Other` for everything else — the residence permit
 * included. Grouped by `type`, a residence permit landed under "other" and its
 * worker read as missing an identity document. `docTypeGroup` (here `group`) is the
 * answer (onboarding-and-active-gate.md §5.3: *"read `docTypeGroup`, never `type`"*).
 *
 * The owner side sends no group and its `type` is still the full enum, so it falls
 * through to `groupOf` unchanged — as does a group value this panel does not know.
 */
export function docGroupOf(doc: Pick<ReviewDoc, "type" | "group">): DocGroup {
  if (doc.group === "Identity") return "identity";
  if (doc.group === "Other") return "other";
  return groupOf(doc.type);
}

export interface DocumentGroup {
  group: DocGroup;
  docs: ReviewDoc[];
}

/**
 * The bundle in reading order: who they are, then what their company is, then
 * anything else.
 *
 * Empty groups are dropped rather than rendered as a heading with nothing under
 * it — a natural person has no company section at all, which is the shape of the
 * account rather than a gap in it.
 */
export function groupDocuments(docs: ReviewDoc[]): DocumentGroup[] {
  const order: DocGroup[] = ["identity", "company", "other"];
  return order
    .map((group) => ({ group, docs: docs.filter((d) => docGroupOf(d) === group) }))
    .filter((entry) => entry.docs.length > 0);
}

export type MissingDoc = "identity" | "companyRegistration";

export interface RequiredSet {
  complete: boolean;
  missing: MissingDoc[];
  /** The ids of the admin-required types (worker side) with no document in the bundle. */
  missingTypes: string[];
}

/**
 * What the server would demand of this bundle.
 *
 * `hasCompany` comes from the profile's `company` being non-null — for a natural
 * person the required set is the identity document alone.
 *
 * Worker side, since 2026-12-08: one identity document of any type, **plus** one of
 * every active type an admin marked `isRequired` (onboarding guide §7.3) — passed in
 * as `requiredTypeIds` from `GET /api/worker-doc-types` (`requiredDocTypes`), matched
 * on each document's `docTypeId`. A bundle at Review has passed the server's full
 * check either way; this line is for one still being assembled.
 */
export function requiredSet(
  docs: ReviewDoc[],
  hasCompany: boolean,
  requiredTypeIds: readonly string[] = [],
): RequiredSet {
  const types = new Set(docs.map((d) => d.type).filter(Boolean) as string[]);
  const missing: MissingDoc[] = [];

  if (!docs.some((d) => docGroupOf(d) === "identity")) {
    missing.push("identity");
  }
  if (hasCompany && !types.has("CompanyRegistration")) {
    missing.push("companyRegistration");
  }

  const present = new Set(docs.map((d) => d.docTypeId).filter(Boolean) as string[]);
  const missingTypes = requiredTypeIds.filter((id) => !present.has(id));

  return { complete: missing.length === 0 && missingTypes.length === 0, missing, missingTypes };
}

export interface VerdictCounts {
  approved: number;
  pending: number;
  rejected: number;
  total: number;
}

export function verdictOf(status: string | null): DocVerdict {
  const normalized = normalizeStatus(status ?? "pending");
  if (normalized === "approved") return "approved";
  if (normalized === "rejected") return "rejected";
  return "pending";
}

export function verdictCounts(docs: ReviewDoc[]): VerdictCounts {
  const counts: VerdictCounts = { approved: 0, pending: 0, rejected: 0, total: docs.length };
  for (const doc of docs) counts[verdictOf(doc.status)] += 1;
  return counts;
}

/**
 * Whether the **submission** may be approved yet (2026-12-11, product decision).
 *
 * The server keeps the two levels independent: a file's verdict moves nothing, and
 * the account approve checks no file (onboarding guide §7, "two independent review
 * levels"). So an admin could approve a whole submission without opening one file.
 * The panel refuses that here, in two rules:
 * - no file is still undecided (`Pending`);
 * - the required set is met by **approved** files — an identity document, a
 *   company's registration, and each admin-required type (`requiredTypeIds`).
 *
 * A rejected file the subject does not need does not block: rejecting an extra
 * upload and approving the rest is a normal outcome. Reject stays open always.
 */
export type ApprovalGate =
  | { kind: "ready" }
  | { kind: "blocked"; pending: number; missing: MissingDoc[]; missingTypes: string[] };

export function submissionApprovalGate(
  docs: ReviewDoc[],
  hasCompany: boolean,
  requiredTypeIds: readonly string[] = [],
): ApprovalGate {
  const pending = docs.filter((d) => verdictOf(d.status) === "pending").length;
  const approved = docs.filter((d) => verdictOf(d.status) === "approved");
  const set = requiredSet(approved, hasCompany, requiredTypeIds);
  if (pending === 0 && set.complete) return { kind: "ready" };
  return { kind: "blocked", pending, missing: set.missing, missingTypes: set.missingTypes };
}

/**
 * Which file the screen opens on.
 *
 * The one that most needs a decision: a rejected file first — somebody has to see
 * why — then the oldest undecided one, then simply the first. A viewer that opens
 * on an already-approved passport makes the admin hunt for the work.
 */
export function firstToRead(docs: ReviewDoc[]): ReviewDoc | null {
  if (docs.length === 0) return null;
  const rejected = docs.find((d) => verdictOf(d.status) === "rejected");
  if (rejected) return rejected;

  const pending = docs
    .filter((d) => verdictOf(d.status) === "pending")
    .sort((a, b) => (a.createdAt ?? "").localeCompare(b.createdAt ?? ""));
  return pending[0] ?? docs[0];
}

/**
 * How a file should be shown, from its name alone.
 *
 * The API returns a storage key and no content type, so the extension is all
 * there is. Anything not recognised gets the "cannot be shown inline" panel,
 * which still carries Open original and the full verdict row — **the decision is
 * never blocked by the preview**.
 *
 * ⚠ A pdf is framed only when the **stored** file ends in `.pdf` as well. The
 * file route serves whatever Content-Type the storage key's extension implies,
 * so a `.pdf` display name over an `.html` key would put an uploader's page in
 * an iframe inside the panel. An `<img>` cannot run script, so images keep
 * trusting the name.
 */
export type ViewerKind = "pdf" | "image" | "unsupported";

export function viewerKind(fileName: string | null, fileUrl: string | null): ViewerKind {
  const ext = extensionOf(fileName || fileUrl || "");
  if (ext === "pdf") {
    return fileUrl && extensionOf(fileUrl) !== "pdf" ? "unsupported" : "pdf";
  }
  if (["png", "jpg", "jpeg", "webp", "gif", "avif"].includes(ext)) return "image";
  return "unsupported";
}

/**
 * The server's name for a document's type, in the panel's language.
 *
 * German for `de`, English otherwise; the other language before nothing at all.
 * `null` when the server sent no name — the owner side, or a worker document read
 * before 2026-12-08 — and the caller falls back to its own `type.*` label.
 */
export function serverTypeName(
  names: TypeNames | null | undefined,
  locale: string,
): string | null {
  if (!names) return null;
  const clean = (v: string | null) => (v && v.trim() ? v.trim() : null);
  const de = clean(names.de);
  const en = clean(names.en);
  return locale === "de" ? (de ?? en) : (en ?? de);
}

export type DocSide = "front" | "back";

export interface DocFile {
  side: DocSide;
  fileName: string | null;
  fileUrl: string | null;
}

/**
 * The files one document is made of: the front, and the back when it has one.
 *
 * Since 2026-12-08 an ID card and a residence permit arrive as one document with two
 * files — `fileUrl` the front, `backFileUrl` the back — under one `status`. Before
 * this, the panel showed the front alone and an admin approved the card having seen
 * half of it. A document uploaded before that date has no back, an ID card included.
 */
export function sidesOf(doc: ReviewDoc): DocFile[] {
  const sides: DocFile[] = [
    { side: "front", fileName: doc.fileName, fileUrl: doc.fileUrl },
  ];
  if (doc.backFileUrl && doc.backFileUrl.trim()) {
    sides.push({
      side: "back",
      fileName: doc.backFileName ?? null,
      fileUrl: doc.backFileUrl,
    });
  }
  return sides;
}
