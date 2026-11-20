import { PROTECTED_PROFESSION_CODE } from "@/lib/types/profession.types";
import type {
  SkillRequestOrigin,
  SkillRequestStatus,
} from "@/lib/types/skill-request.types";

/**
 * Whether an admin gave this skill directly (f-06-a §9.4 / §9.5) rather than the
 * worker asking. Exactly `"AdminGrant"`; anything else, including an origin this
 * build has not met, reads as the worker's own request.
 */
export function isAdminGrant(origin: SkillRequestOrigin | null | undefined): boolean {
  return origin === "AdminGrant";
}

/**
 * The `skillRequests.claim.*` key naming `adminNote` on this row, or `null` where
 * the field should not be shown at all.
 *
 * ⚠ `adminNote` is **three-purpose**: the admin's *question* while `InfoRequested`,
 * the *rejection reason* once `Rejected` (reject overwrites the same column), and the
 * *grant's reason* on a row an admin gave.
 *
 * ⚠ **On an `Approved` row it is the grant's reason ONLY when `origin` is
 * `AdminGrant`** (f-06-a §5.1). Approving never clears the column, so a worker's own
 * request that went through `InfoRequested` still carries the admin's old question;
 * labelling that as anything would show a stale question as current. A granted row
 * that was later revoked keeps its reason — revoke does not clear it either, and why
 * the skill was given is still true history beside the revoke reason.
 *
 * A status or origin this build has not met returns `null` rather than guessing, per
 * the project rule against exhaustive enum switches.
 */
export function adminNoteLabelKey({
  status,
  origin,
}: {
  status: SkillRequestStatus;
  origin: SkillRequestOrigin;
}): string | null {
  if (status === "InfoRequested") return "adminQuestion";
  if (status === "Rejected") return "rejectionReason";
  if (isAdminGrant(origin) && (status === "Approved" || status === "Revoked")) {
    return "grantReason";
  }
  return null;
}

/**
 * Whether the revoke control may be shown at all.
 *
 * Revoke has four refusals, and **two of them are knowable client-side** — so the
 * control is hidden rather than allowed to fail:
 *
 * - `cannot_revoke_general` — `GENERAL` is the protected default that registration
 *   attaches to every worker. Keyed on `code`, never a display name: the name is
 *   admin-editable, the code is immutable.
 * - `cannot_revoke_last_skill` — a worker holding no skills could join nothing.
 *
 * The third refusal, `skill_in_use_by_live_work`, is **not** knowable here and must
 * not be pre-empted: it is temporary, clears when the blocking work finishes, and is
 * surfaced as a retryable message instead. The fourth, `reason_required`, is the
 * dialog's empty-field guard.
 *
 * Permission is a separate axis — `worker_profession_request:manage` gates the
 * control through `Can`; this function gates whether it makes sense at all.
 */
export function canOfferRevoke({
  status,
  professionCode,
  heldSkillCount,
}: {
  status: SkillRequestStatus;
  professionCode: string;
  /** `heldSkills.length` from the detail response. */
  heldSkillCount: number;
}): boolean {
  if (status !== "Approved") return false;
  if (professionCode === PROTECTED_PROFESSION_CODE) return false;
  if (heldSkillCount <= 1) return false;
  return true;
}
