import type { PagedResult } from "@/lib/types/paged.types";
import { PROTECTED_PROFESSION_CODE } from "@/lib/types/profession.types";
import {
  BULK_GRANT_MAX_PAIRS,
  type BulkGrantSkillsResult,
} from "@/lib/types/skill-request.types";

/**
 * Who holds one skill, edited as ticks on a worker list — the right half of the
 * profession dialog.
 *
 * The admin's edits are kept as a **delta** against the server's answer rather than
 * as a second copy of the holder set: the server stays the truth for every worker
 * nobody touched, and "what will Save send" is just the delta. Two different doors
 * carry it (f-06-a):
 *
 * - **add** → `POST …/grant/bulk` (§9.5), one skill × many workers, one reason every
 *   worker sees, at most 200 pairs per call;
 * - **remove** → `POST …/{requestId}/revoke` (§10), one approved request row at a
 *   time, with the same reason. There is no bulk revoke and no "remove skill X from
 *   worker Y" route: the request row is the handle.
 */
export interface AssignmentDelta {
  add: ReadonlySet<string>;
  remove: ReadonlySet<string>;
}

export const EMPTY_DELTA: AssignmentDelta = { add: new Set(), remove: new Set() };

/** Whether the box for this worker is ticked: a pending change beats the server. */
export function isAssigned(
  workerId: string,
  held: ReadonlySet<string>,
  delta: AssignmentDelta,
): boolean {
  if (delta.add.has(workerId)) return true;
  if (delta.remove.has(workerId)) return false;
  return held.has(workerId);
}

/**
 * One box set to `want` — the value the checkbox reports, never a flip of the old
 * one, so an event delivered twice cannot silently undo itself. Setting a box back
 * to where the server has it clears the change, so Save never sends an add and a
 * remove that cancel each other.
 */
export function setAssigned(
  delta: AssignmentDelta,
  workerId: string,
  held: ReadonlySet<string>,
  want: boolean,
): AssignmentDelta {
  const add = new Set(delta.add);
  const remove = new Set(delta.remove);
  if (held.has(workerId)) {
    if (want) remove.delete(workerId);
    else remove.add(workerId);
  } else if (want) {
    add.add(workerId);
  } else {
    add.delete(workerId);
  }
  return { add, remove };
}

/** "Select all" over the listed workers; changes for workers off the list are kept. */
export function assignAll(
  delta: AssignmentDelta,
  workerIds: readonly string[],
  held: ReadonlySet<string>,
): AssignmentDelta {
  const add = new Set(delta.add);
  const remove = new Set(delta.remove);
  for (const id of workerIds) {
    if (held.has(id)) remove.delete(id);
    else add.add(id);
  }
  return { add, remove };
}

export function deltaSize(delta: AssignmentDelta): number {
  return delta.add.size + delta.remove.size;
}

/**
 * Worker ids in calls the server accepts. One skill per call, so pairs = workers,
 * and §9.5 caps a call at 200 pairs (`400 too_many_pairs` refuses the whole call).
 */
export function chunkIds(
  ids: readonly string[],
  size: number = BULK_GRANT_MAX_PAIRS,
): string[][] {
  const chunks: string[][] = [];
  for (let i = 0; i < ids.length; i += size) chunks.push(ids.slice(i, i + size));
  return chunks;
}

/** Why a ticked worker cannot be unticked, or `null` when they can. */
export type UnassignBlock = "general" | "lastSkill" | "noRequest" | null;

/**
 * The revoke refusals that are knowable before the call (f-06-a §10.1), so the box
 * is locked rather than allowed to fail:
 *
 * - `general` — `cannot_revoke_general`, keyed on the immutable code;
 * - `lastSkill` — `cannot_revoke_last_skill`. `skillCount` is the worker row's
 *   `skills.length`; `null` (unknown) does not block, the server still refuses;
 * - `noRequest` — revoke acts on the worker's **approved request row** for this
 *   skill, and none was found, so there is nothing to call.
 *
 * ⚠ `skill_in_use_by_live_work` is NOT here: it is temporary, clears when the work
 * finishes, and is reported after Save as a "not yet".
 */
export function unassignBlock({
  professionCode,
  skillCount,
  requestId,
}: {
  professionCode: string;
  skillCount: number | null;
  requestId: string | null;
}): UnassignBlock {
  if (professionCode === PROTECTED_PROFESSION_CODE) return "general";
  if (skillCount !== null && skillCount <= 1) return "lastSkill";
  if (!requestId) return "noRequest";
  return null;
}

export type RevokeOutcome =
  | { workerId: string; ok: true }
  | { workerId: string; ok: false; code: string | null };

export interface AssignmentProblem {
  workerId: string;
  action: "give" | "takeAway";
  /** The server's code; `null` when it gave none (or an outcome we do not know). */
  code: string | null;
}

export interface AssignmentReport {
  granted: number;
  /** "Nothing to do" (§9.5) — also what a retry reports for pairs that did land. */
  alreadyHeld: number;
  removed: number;
  problems: AssignmentProblem[];
  /** Nothing needs the admin's attention, so the dialog may close. */
  clean: boolean;
}

/** What one Save did, from every bulk-grant answer and every revoke. */
export function summarizeAssignment(
  grants: readonly BulkGrantSkillsResult[],
  revokes: readonly RevokeOutcome[],
): AssignmentReport {
  let granted = 0;
  let alreadyHeld = 0;
  const problems: AssignmentProblem[] = [];

  for (const result of grants) {
    for (const p of result.pairs) {
      if (p.outcome === "Granted") granted += 1;
      else if (p.error === "profession_already_held") alreadyHeld += 1;
      else problems.push({ workerId: p.workerId, action: "give", code: p.error ?? null });
    }
  }

  let removed = 0;
  for (const r of revokes) {
    if (r.ok) removed += 1;
    else problems.push({ workerId: r.workerId, action: "takeAway", code: r.code });
  }

  return { granted, alreadyHeld, removed, problems, clean: problems.length === 0 };
}

/**
 * Every row of a paged admin list (the server clamps `pageSize` to 100).
 *
 * `complete` is `false` when it stopped at `maxPages` or on an empty page before
 * `total` was reached — the caller must not treat the set as the whole truth then.
 */
export async function fetchAllPages<T>(
  fetchPage: (page: number, pageSize: number) => Promise<PagedResult<T>>,
  { pageSize = 100, maxPages = 20 }: { pageSize?: number; maxPages?: number } = {},
): Promise<{ items: T[]; complete: boolean }> {
  const items: T[] = [];
  for (let page = 1; page <= maxPages; page += 1) {
    const result = await fetchPage(page, pageSize);
    const rows = result.items ?? [];
    items.push(...rows);
    if (items.length >= result.total) return { items, complete: true };
    if (rows.length === 0) return { items, complete: false };
  }
  return { items, complete: false };
}
