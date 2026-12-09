import type {
  AdminOwnerContractDto,
  AdminWorkerContractDto,
} from "@/lib/types/contract.types";
import type { VerdictCounts } from "@/lib/onboarding/queue-detail";
import type { KycProfileSummaryDto } from "@/lib/types/kyc.types";
import type { ContractPhase, OnboardingStatus } from "@/lib/types/onboarding.types";
import type { WorkerRowDto } from "@/lib/types/worker.types";

/**
 * One row of the Docs queue, normalized so the owner and the worker side render
 * through the *same* table component instead of two tables that drift apart.
 *
 * Both list endpoints are deliberately narrower than this shape:
 *
 * - **`avatarUrl` is always `null` today.** Neither `KycProfileSummaryDto`
 *   (`Backend/GermanyERP.Domain/Models/DTOs/Kyc/KycDtos.cs:42-50`) nor
 *   `WorkerRowDto` (`.../Workers/WorkerDtos.cs:48-67`) carries a picture — only the
 *   *detail* DTOs do (`WorkerDtos.cs:74`, `OwnerDtos.cs:83`), and one detail request
 *   per row is an N+1 a table must not do. The field exists here so the cell renders
 *   a photo the day the backend adds it, with no other change. Filed as a backend ask.
 * - **`cover` is joined client-side**, not returned by the list. See `indexCover()`.
 */
export interface SubjectRow {
  /** The id the Docs detail route is keyed on: `ownerProfileId` | worker `id`. */
  id: string;
  fullName: string | null;
  /** Second line under the name. Email on both sides. */
  email: string | null;
  /** See the note above — `null` on every row until the list DTOs carry it. */
  avatarUrl: string | null;
  onboardingStatus: OnboardingStatus;
  /** The contract period governing this subject today, or `null` if none exists. */
  cover: SubjectCover | null;

  /**
   * The three below are **owner-only today**, and `null` on every worker row.
   *
   * Not an oversight in the adapter: `WorkerRowDto`
   * (`Backend/GermanyERP.Domain/Models/DTOs/Workers/WorkerDtos.cs:124`) carries no
   * review fields and no document count at all — they live on `WorkerDetailDto`,
   * and one detail request per row is an N+1 a table must not do. Filed as ask #24.
   *
   * Nothing renders a null: the two queues register **different column sets**, and
   * the worker queue simply does not register these. Adding a worker column the
   * day the DTO grows is one registry entry and no other change.
   */
  documentCount: number | null;
  /**
   * Per-verdict breakdown behind the row's dots, from the list row since
   * 2026-09-08. `null` on a worker row, and on an owner row only if the field is
   * absent — which the backend does not do; it sends zeros.
   */
  verdicts: VerdictCounts | null;
  /**
   * The owner's company, or `null` for a natural person — a complete answer,
   * not a missing value.
   */
  company: string | null;
  /** When the submission was last decided. `null` = never decided, not "unknown". */
  reviewedAt: string | null;
  rejectReason: string | null;

  /**
   * The two below are **worker-only**, and `null` on every owner row — the mirror
   * image of the three above. `KycProfileSummaryDto` carries neither a licence
   * nor a profession list; `WorkerRowDto` carries both (`licenseExpiry` since
   * B10, 2026-09-03; `skills` since the list endpoint shipped).
   */
  licenseExpiry: string | null;
  professions: string[] | null;
}

export interface SubjectCover {
  from: string;
  /**
   * `null` is a contract with no end date (`contract-lifecycle.md` §7.8). It is
   * not "running": a permanent contract an admin ended keeps `null` too, so the
   * phase decides that.
   */
  to: string | null;
  phase: ContractPhase;
}

// ── Adapters ─────────────────────────────────────────────────────────────────

export function ownerSubjectRow(dto: KycProfileSummaryDto): SubjectRow {
  return {
    id: dto.ownerProfileId,
    fullName: dto.ownerName,
    email: dto.ownerEmail,
    avatarUrl: null,
    onboardingStatus: dto.onboardingStatus,
    cover: null,
    documentCount: dto.documentCount,
    verdicts: {
      pending: dto.documentsPending,
      approved: dto.documentsApproved,
      rejected: dto.documentsRejected,
    },
    company: dto.companyName,
    reviewedAt: dto.onboardingReviewedAt,
    rejectReason: dto.onboardingRejectReason,
    licenseExpiry: null,
    professions: null,
  };
}

export function workerSubjectRow(dto: WorkerRowDto): SubjectRow {
  return {
    id: dto.id,
    fullName: dto.fullName,
    email: dto.email,
    avatarUrl: null,
    onboardingStatus: dto.onboardingStatus,
    cover: null,
    // See the note on `SubjectRow` — the worker list DTO carries none of these.
    documentCount: null,
    verdicts: null,
    company: null,
    reviewedAt: null,
    rejectReason: null,
    licenseExpiry: dto.licenseExpiry,
    professions: dto.skills,
  };
}

// ── Joining the contract period onto a row ───────────────────────────────────

/**
 * Which of a subject's contracts the two date columns describe.
 *
 * A renewed subject legitimately holds two rows at once — an `InForce` one and a
 * `Scheduled` one — so "the latest" is the wrong answer: the operator is asking
 * *"is this person covered, and until when"*, and the row covering today wins.
 * A subject with nothing but an ended row still shows it, because "expired in
 * March" is information, not noise.
 */
const PHASE_RANK: Record<ContractPhase, number> = {
  InForce: 0,
  Scheduled: 1,
  Sent: 2,
  Draft: 3,
  Expired: 4,
  Lapsed: 4,
  Terminated: 5,
};

function governs(a: SubjectCover, b: SubjectCover): SubjectCover {
  const ra = PHASE_RANK[a.phase] ?? 99;
  const rb = PHASE_RANK[b.phase] ?? 99;
  if (ra !== rb) return ra < rb ? a : b;
  // Same phase (two ended rows, say) — the one running latest is the relevant one.
  // No end date runs later than any date.
  if (a.to === null) return a;
  if (b.to === null) return b;
  return a.to >= b.to ? a : b;
}

/**
 * Index `GET /api/contracts/admin/{side}` by subject id.
 *
 * That list is unpaginated and returns every subject's rows, so it is fetched
 * **once** under one query key and joined here — never one request per row.
 */
export function indexCover(
  contracts: (AdminOwnerContractDto | AdminWorkerContractDto)[],
  subjectIdOf: (c: AdminOwnerContractDto | AdminWorkerContractDto) => string,
): Map<string, SubjectCover> {
  const byId = new Map<string, SubjectCover>();
  for (const c of contracts) {
    const key = subjectIdOf(c);
    if (!key) continue;
    const next: SubjectCover = {
      from: c.eligibleFrom,
      to: c.eligibleTo,
      phase: c.phase,
    };
    const held = byId.get(key);
    byId.set(key, held ? governs(held, next) : next);
  }
  return byId;
}

export const ownerContractSubjectId = (
  c: AdminOwnerContractDto | AdminWorkerContractDto,
) => (c as AdminOwnerContractDto).ownerProfileId;

/**
 * Key the same index by the owner's **user** id instead.
 *
 * The Docs queue joins on `ownerProfileId` because that is what its rows are —
 * KYC profiles. A screen built around the owner *account* holds only the user id
 * and would otherwise have to wait on the KYC read to learn the profile id
 * before it could show a contract period at all — and would then report "no
 * contract" for an owner whose KYC read merely 404'd. Both ids are non-null on
 * the list DTO (`index/dtos/contracts.md:300-301`), so joining on this
 * one costs nothing and drops the dependency.
 */
export const ownerContractUserId = (
  c: AdminOwnerContractDto | AdminWorkerContractDto,
) => (c as AdminOwnerContractDto).ownerUserId;

/**
 * Whether any of this owner's contracts waits for their signature (`Sent`).
 *
 * Not read off `indexCover`: that keeps one governing row per subject and ranks
 * `InForce` above `Sent`, so an owner covered today with a renewal out for
 * signature would read as "no Sent contract". A Sent row blocks the admin's
 * company correction (`409 contract_out_for_signature`, `f-02b-7` §4.1) whatever
 * else the owner holds.
 */
export function ownerHasContractOutForSignature(
  contracts: AdminOwnerContractDto[],
  ownerUserId: string,
): boolean {
  return contracts.some((c) => c.ownerUserId === ownerUserId && c.phase === "Sent");
}

export const workerContractSubjectId = (
  c: AdminOwnerContractDto | AdminWorkerContractDto,
) => (c as AdminWorkerContractDto).workerId;

export function withCover(
  rows: SubjectRow[],
  cover: Map<string, SubjectCover>,
): SubjectRow[] {
  return rows.map((r) => ({ ...r, cover: cover.get(r.id) ?? null }));
}

// ── Presentation ─────────────────────────────────────────────────────────────

/**
 * ⚠ **Drift risk.** 30 and 7 mirror the outer and inner rungs of the backend's own
 * expiry ladder (`onboarding.expiry.warn_days`), which sits behind
 * `system:settings:read` and is not exposed on any endpoint this table may call.
 * If the backend ladder is retuned, nothing here fails — the annotation simply
 * stops agreeing with the emails the subject receives. Recorded in
 * `ERP-Uyer/INTEGRATION.md` alongside the Owner app's copy of the same constants.
 *
 * Exported because the detail screens' attention strips annotate a *document*
 * expiry — a worker's service licence, a passport — on the same two rungs. Those
 * have no `phase` and so cannot go through `coverPresentation`, but they must not
 * drift from it either: a licence that turns amber a week after the contract
 * beside it would read as a bug in the screen rather than a difference in the
 * data.
 */
export const WARN_DAYS = 30;
export const CRITICAL_DAYS = 7;

export interface CoverPresentation {
  /**
   * Whole days until the period ends. Negative once past. `null` when it has no
   * end date — never 0, which would read as "ends today" in red.
   */
  daysLeft: number | null;
  /**
   * Whole days until the period *begins*, or 0 once it has. A signed renewal that
   * starts next month is `Scheduled`, and without this the row is indistinguishable
   * from one that covers today — same badge, same two dates, opposite meaning.
   */
  daysUntilStart: number;
  tone: "muted" | "warning" | "critical";
  /** The period is proposed, not running — an unsigned draft or a sent contract. */
  pending: boolean;
  /** Worth annotating the end date in words. Quiet rows stay unannotated. */
  annotate: boolean;
}

const DAY_MS = 86_400_000;

/**
 * Snap a timestamp to the start of its day, matching how the caller derives `today`.
 * `NaN` passes through so an unparseable date stays detectable.
 */
function startOfDay(ms: number): number {
  return Number.isNaN(ms) ? ms : Math.floor(ms / DAY_MS) * DAY_MS;
}

/**
 * `today` is the **start of today** in ms, not the current instant — a date-only
 * deadline should read "1 day left" for all of the day before, not flip to "0"
 * at some hour of the afternoon.
 */
export function coverPresentation(
  cover: SubjectCover,
  today: number,
): CoverPresentation {
  // Both boundaries are snapped to the start of their own day before differencing.
  // Comparing a raw instant against a day-start silently rounds the hours already
  // elapsed today into a whole extra day: a contract starting *today* at 00:00 read
  // as "starts in 1 day" from 00:01 onwards, and every end date was a day too far
  // away. Differencing two day-starts gives exact whole days with no rounding.
  const from = startOfDay(Date.parse(cover.from));
  const to = cover.to === null ? Number.NaN : startOfDay(Date.parse(cover.to));
  const pending = cover.phase === "Draft" || cover.phase === "Sent";
  const ended =
    cover.phase === "Expired" ||
    cover.phase === "Lapsed" ||
    cover.phase === "Terminated";

  const daysLeft =
    cover.to === null ? null : Number.isNaN(to) ? 0 : Math.round((to - today) / DAY_MS);
  const daysUntilStart =
    Number.isNaN(from) || ended
      ? 0
      : Math.max(0, Math.round((from - today) / DAY_MS));

  // `Terminated` is deliberately muted, not critical: it is a period ended early
  // (an admin force-terminate, or one cut short by a lapsed document), which is a
  // recorded outcome rather than a compliance alarm. Only a real expiry is red.
  const tone: CoverPresentation["tone"] =
    cover.phase === "Terminated"
      ? "muted"
      : ended
        ? "critical"
        : pending || daysLeft === null
          ? "muted"
          : daysLeft <= CRITICAL_DAYS
            ? "critical"
            : daysLeft <= WARN_DAYS
              ? "warning"
              : "muted";

  return {
    daysLeft,
    daysUntilStart,
    tone,
    pending,
    // Annotating every row would make the annotation meaningless. Only the rows
    // that need an operator's attention carry words — plus any row whose dates
    // would otherwise be read as covering today when they do not.
    annotate:
      ended ||
      daysUntilStart > 0 ||
      (!pending && daysLeft !== null && daysLeft <= WARN_DAYS),
  };
}

/** A `docsWorkspace`-relative message key, with ICU values where the copy needs them. */
export interface CoverNote {
  key: string;
  values?: { days: number };
}

/**
 * The period's end, in words — "12 days left", "Starts in 5 days", "Ended early".
 *
 * Lives here rather than beside a table so the Docs queue and the owner detail
 * page cannot disagree about what a phase means. Two of these branches exist to
 * stop a specific misreading and must not be re-derived from the dates by a
 * second caller:
 *
 * - `Terminated` is a period **cut short** — an admin force-terminate, or one
 *   ended by a lapsed document. Rendering it as "expired" misreports it.
 * - A period that has not begun is announced *before* any "days left" reading,
 *   because two innocent-looking dates on a `Scheduled` row otherwise read as
 *   covering today.
 *
 * The keys are relative to the `docsWorkspace` namespace, which is where this
 * vocabulary was written and where both callers translate it.
 */
export function coverNoteKey(
  phase: ContractPhase,
  cover: CoverPresentation,
): CoverNote {
  if (phase === "Terminated") return { key: "cover.endedEarly" };
  if (phase === "Expired" || phase === "Lapsed") return { key: "cover.expired" };
  if (cover.pending) return { key: "cover.awaitingSignature" };
  if (cover.daysUntilStart > 0)
    return { key: "cover.startsIn", values: { days: cover.daysUntilStart } };
  if (cover.daysLeft === null) return { key: "cover.permanent" };
  if (cover.daysLeft < 0) return { key: "cover.expired" };
  if (cover.daysLeft === 0) return { key: "cover.endsToday" };
  return { key: "cover.daysLeft", values: { days: cover.daysLeft } };
}
