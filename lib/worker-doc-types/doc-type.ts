/**
 * The worker document type list's rules (CHANGELOG 2026-12-08; the server's
 * `WorkerDocTypeService`), in `lib/` so they are tested: what a create and an edit
 * may send, the warning an edit of "Other document" needs, the required set the
 * review rail checks, and the refusal codes.
 */
import type {
  CreateWorkerDocTypeRequest,
  UpdateWorkerDocTypeRequest,
  WorkerDocTypeDto,
} from "@/lib/types/worker-doc-type.types";
import { OTHER_DOC_TYPE_CODE } from "@/lib/types/worker-doc-type.types";

const MAX_NAME = 100;

/** The name in the reading locale, falling back to the other one. */
export function docTypeName(t: Pick<WorkerDocTypeDto, "nameDe" | "nameEn">, locale: string): string {
  const de = t.nameDe?.trim() ?? "";
  const en = t.nameEn?.trim() ?? "";
  return locale === "de" ? de || en : en || de;
}

/** "Other document": the type an old app's one-file `documentType: "Other"` upload names. */
export function isOtherDocType(t: Pick<WorkerDocTypeDto, "code">): boolean {
  return t.code === OTHER_DOC_TYPE_CODE;
}

export interface DocTypeDraft {
  nameDe: string;
  nameEn: string;
  sides: 1 | 2;
  isRequired: boolean;
}

export type DocTypeProblem = "required" | "tooLong";
export type DocTypeField = "nameDe" | "nameEn";

export type DocTypeBuild<T> =
  | { kind: "ok"; body: T }
  | { kind: "invalid"; problems: Partial<Record<DocTypeField, DocTypeProblem>> };

function nameProblem(value: string): DocTypeProblem | null {
  if (value === "") return "required";
  if (value.length > MAX_NAME) return "tooLong";
  return null;
}

function checkNames(draft: Pick<DocTypeDraft, "nameDe" | "nameEn">) {
  const nameDe = draft.nameDe.trim();
  const nameEn = draft.nameEn.trim();
  const problems: Partial<Record<DocTypeField, DocTypeProblem>> = {};
  const de = nameProblem(nameDe);
  if (de) problems.nameDe = de;
  const en = nameProblem(nameEn);
  if (en) problems.nameEn = en;
  return { nameDe, nameEn, problems };
}

export function docTypeDraftFrom(t: WorkerDocTypeDto | null): DocTypeDraft {
  return {
    nameDe: t?.nameDe ?? "",
    nameEn: t?.nameEn ?? "",
    sides: t?.sides === 2 ? 2 : 1,
    isRequired: t?.isRequired ?? false,
  };
}

/** A new type is always in the `Other` group; `isRequired` is sent only when on. */
export function buildDocTypeCreate(draft: DocTypeDraft): DocTypeBuild<CreateWorkerDocTypeRequest> {
  const { nameDe, nameEn, problems } = checkNames(draft);
  if (Object.keys(problems).length > 0) return { kind: "invalid", problems };
  return {
    kind: "ok",
    body: { nameDe, nameEn, sides: draft.sides, ...(draft.isRequired ? { isRequired: true } : {}) },
  };
}

/**
 * The edit's body: only what changed, or `body: null` when nothing did (the server
 * would still write an audit row for an empty edit).
 *
 * The server's refusals are not sent for: a locked type sends its names only
 * (`document_type_locked`), and a type that cannot be required never sends
 * `isRequired: true` (`document_type_cannot_be_required`) — the form disables
 * those controls, and this keeps a stale draft from slipping one through.
 */
export function buildDocTypeUpdate(
  stored: WorkerDocTypeDto,
  draft: DocTypeDraft,
): DocTypeBuild<UpdateWorkerDocTypeRequest | null> {
  const { nameDe, nameEn, problems } = checkNames(draft);
  if (Object.keys(problems).length > 0) return { kind: "invalid", problems };

  const body: UpdateWorkerDocTypeRequest = {};
  if (nameDe !== (stored.nameDe ?? "").trim()) body.nameDe = nameDe;
  if (nameEn !== (stored.nameEn ?? "").trim()) body.nameEn = nameEn;
  if (!stored.isLocked) {
    if (draft.sides !== stored.sides) body.sides = draft.sides;
    const required = draft.isRequired && stored.canBeRequired;
    if (required !== stored.isRequired) body.isRequired = required;
  }
  return { kind: "ok", body: Object.keys(body).length > 0 ? body : null };
}

/**
 * ⚠ The one edit that breaks old apps: making "Other document" two-sided, or
 * switching it off, refuses every upload an old app sends as
 * `documentType: "Other"` (one file) — `back_side_required` / `document_type_inactive`.
 */
export function breaksOldApps(
  stored: WorkerDocTypeDto,
  change: Pick<UpdateWorkerDocTypeRequest, "sides" | "isActive">,
): boolean {
  if (!isOtherDocType(stored)) return false;
  return change.sides === 2 || change.isActive === false;
}

/**
 * The types the worker's submit demands on their own: active, outside the identity
 * group (one identity document of any type is checked apart), marked `isRequired`.
 */
export function requiredDocTypes(list: WorkerDocTypeDto[]): WorkerDocTypeDto[] {
  return list.filter((t) => t.isActive && t.isRequired && t.group !== "Identity");
}

/**
 * A refusal's message key under `docTypes.errors`, or `null` for one this screen
 * does not own (the caller then tries problem-details, the bare 403, generic).
 */
export function docTypeErrorKey(code: string | null): string | null {
  switch (code) {
    case "invalid_name":
      return "invalidName";
    case "invalid_sides":
      return "invalidSides";
    case "document_type_locked":
      return "locked";
    case "document_type_cannot_be_required":
      return "cannotBeRequired";
    case "document_type_not_found":
      return "notFound";
    default:
      return null;
  }
}
