import type { ContractPhase } from "@/lib/types/onboarding.types";
import {
  termBlocker,
  type ContractFormValues,
  type ContractVariant,
  type TermBlocker,
} from "@/lib/contracts/term";

/**
 * Why the two authoring actions are refused — or `null` when they are allowed.
 *
 * These exist because the form used to compute the same conditions inline, as
 * booleans, and spend them only on `disabled`. The result was the screen an admin
 * meets straight after approving an owner: an empty period, two dead buttons, and
 * nothing on the page saying which of them is waiting on what. The blocker is the
 * *reason*, not the boolean, so the panel can say it out loud; each member is an
 * i18n key suffix under `docsWorkspace.contract`.
 *
 * Ordered, not combined: only the first thing standing in the way is reported,
 * because that is the only one the admin can act on next.
 */
export type SaveDraftBlocker = "locked" | TermBlocker;
export type SendBlocker = "locked" | "needsDraft";

/**
 * The account-level refusal first, then whatever the form itself is missing
 * (`termBlocker` in `lib/contracts/term.ts`): the term choice, the dates a
 * fixed term needs, and on the worker side a probation and notice the server
 * would refuse.
 *
 * A same-day fixed period is **allowed**: the body sends `eligibleTo` at
 * `23:59:59`, so `from === to` is a real 24-hour period on the wire. A
 * permanent term needs only the start.
 */
export function saveDraftBlocker(
  canAuthor: boolean,
  values: ContractFormValues,
  variant: ContractVariant,
): SaveDraftBlocker | null {
  // Someone who cannot author at all is not helped by being told which date
  // is missing.
  if (!canAuthor) return "locked";
  return termBlocker(values, variant);
}

/**
 * `phase` is the newest contract's phase, or `null` when the subject has none
 * (which is also what a renewal in progress reports — it authors a fresh row).
 *
 * Everything that is not a live `Draft` collapses to one answer. The panel's
 * authoring form is also where `Expired` / `Lapsed` / `Terminated` land — they
 * are neither `Sent` nor covered, so they fall past the panel's earlier branches
 * — and saving from there writes a **new** contract rather than editing the old
 * one. So "there is no draft yet" and "the draft you have is spent" are the same
 * instruction to the admin: save one, then send it.
 */
export function sendBlocker(
  canAuthor: boolean,
  phase: ContractPhase | null,
): SendBlocker | null {
  if (!canAuthor) return "locked";
  if (phase !== "Draft") return "needsDraft";
  return null;
}
