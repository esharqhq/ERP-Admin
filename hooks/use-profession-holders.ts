"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { getApiErrorCode } from "@/lib/http/api-error";
import {
  chunkIds,
  fetchAllPages,
  summarizeAssignment,
  type AssignmentReport,
  type RevokeOutcome,
} from "@/lib/professions/assignment";
import { skillRequestService } from "@/lib/services/skill-request.service";
import { workerService } from "@/lib/services/worker.service";
import type { BulkGrantSkillsResult } from "@/lib/types/skill-request.types";

const HOLDERS = ["profession-holders"] as const;

/**
 * Every worker who holds this skill: `GET /api/admin/workers?professionIds=<id>`
 * (match-any, so one id is exactly "holds it"), all pages.
 *
 * `enabled` must be gated on `worker:list`. Not fetched for `GENERAL` — every worker
 * holds it, and the panel shows no list for it.
 */
export function useProfessionHolders(professionId: string, enabled = true) {
  return useQuery({
    queryKey: [...HOLDERS, professionId],
    queryFn: () =>
      fetchAllPages((page, pageSize) =>
        workerService.getWorkers({ professionIds: [professionId], page, pageSize }),
      ),
    enabled: enabled && Boolean(professionId),
  });
}

/**
 * workerId → the **approved request row** that gave them this skill — the handle
 * revoke acts on (f-06-a §10: there is no "remove skill X from worker Y" route).
 * Every skill beyond `GENERAL` got there through such a row, a grant included.
 *
 * Under the `skill-requests` key, so every decision on the queue refreshes it too.
 * `enabled` must be gated on `worker_profession_request:read`.
 */
export function useProfessionGrantRows(professionId: string, enabled = true) {
  return useQuery({
    queryKey: ["skill-requests", "approved-by-profession", professionId],
    queryFn: async () => {
      const { items, complete } = await fetchAllPages((page, pageSize) =>
        skillRequestService.list({ professionId, status: "Approved", page, pageSize }),
      );
      return { byWorker: new Map(items.map((r) => [r.workerId, r.id])), complete };
    },
    enabled: enabled && Boolean(professionId),
  });
}

export interface ApplyAssignmentInput {
  professionId: string;
  /** Worker ids to give the skill to. */
  add: string[];
  /** Worker ids to take it from, each with their approved request row. */
  remove: { workerId: string; requestId: string }[];
  /** Shown to every worker who is given the skill. */
  giveReason: string;
  /**
   * Shown to every worker who loses it. ⚠ Its own text, never the grant's: a worker
   * losing a skill must not read "certified on site" as the reason.
   */
  takeAwayReason: string;
  /**
   * One idempotency key per bulk call (per `chunkIds` chunk), minted by the caller
   * **once per intent** and held across retries — see `lib/http/idempotency.ts`.
   */
  keys: string[];
}

export interface ApplyAssignmentResult {
  report: AssignmentReport;
  grants: BulkGrantSkillsResult[];
}

/**
 * One Save of the worker list: the bulk grant for the ticks, then one revoke per
 * untick, each direction with its own reason.
 *
 * ⚠ **A bulk call's `400` refuses that whole call and writes nothing**, so it is
 * thrown and stops the run (later chunks and every revoke are not sent). A chunk
 * that went through before it stays granted; a retry reports those pairs as
 * `profession_already_held`, which the report counts as done (§9.5).
 *
 * ⚠ **A revoke failure does not stop the others** — each is its own row, and
 * `skill_in_use_by_live_work` on one worker says nothing about the next. Each lands
 * in the report with its code; an empty-bodied `403` has none.
 *
 * Sequential on purpose: at most a few hundred calls an admin chose by hand, and a
 * burst of parallel revokes would only make the failure order harder to read.
 */
export function useApplyProfessionAssignment() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: ApplyAssignmentInput): Promise<ApplyAssignmentResult> => {
      const grants: BulkGrantSkillsResult[] = [];
      const chunks = chunkIds(input.add);
      for (const [i, workerIds] of chunks.entries()) {
        grants.push(
          await skillRequestService.bulkGrant(
            { workerIds, professionIds: [input.professionId], reason: input.giveReason },
            input.keys[i],
          ),
        );
      }

      const revokes: RevokeOutcome[] = [];
      for (const { workerId, requestId } of input.remove) {
        try {
          await skillRequestService.revoke(requestId, { reason: input.takeAwayReason });
          revokes.push({ workerId, ok: true });
        } catch (err) {
          revokes.push({ workerId, ok: false, code: getApiErrorCode(err) });
        }
      }

      return { report: summarizeAssignment(grants, revokes), grants };
    },
    /*
      Settled, not success: a thrown chunk may still have granted the chunks before
      it. The worker table, every open worker detail (`["worker", id]`, whose
      `professions` changed) and the request queue all read what this changed.
    */
    onSettled: () => {
      void qc.invalidateQueries({ queryKey: HOLDERS });
      void qc.invalidateQueries({ queryKey: ["skill-requests"] });
      void qc.invalidateQueries({ queryKey: ["workers"] });
      void qc.invalidateQueries({ queryKey: ["worker"] });
    },
  });
}
