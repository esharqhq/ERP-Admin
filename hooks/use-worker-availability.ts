"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { availabilityService } from "@/lib/services/availability.service";
import type {
  AdminSetAvailabilityBaseRequest,
  AdminSetAvailabilityDayRequest,
  AdminSetAvailabilityEditAccessRequest,
  AdminSetAvailabilityExceptionRequest,
  AdminSetAvailabilityMonthlyMaxRequest,
} from "@/lib/types/availability.types";
import type { DayKey } from "@/lib/ui/week";

/**
 * One worker's declared week — the Matrix's expanded-row strip.
 *
 * **`enabled` is the whole point.** This costs one request per worker and there is
 * no bulk read, so it must stay idle until a row is actually opened. Passing
 * `enabled` as "is this row expanded" is what keeps a 100-row page at zero
 * availability requests instead of a hundred.
 *
 * The week is in the key, so paging to another week re-reads rather than showing
 * the previous week's exceptions against the new dates.
 */
export function useWorkerAvailability(
  workerId: string | null,
  window: { from: DayKey; to: DayKey },
  enabled: boolean,
) {
  return useQuery({
    queryKey: ["worker-availability", workerId, window.from, window.to],
    queryFn: () =>
      availabilityService.getWorkerAvailability(
        workerId as string,
        window.from,
        window.to,
      ),
    enabled: enabled && Boolean(workerId),
    // A schedule is edited by hand and rarely; re-reading it every time a row is
    // collapsed and reopened would spend a request to learn nothing.
    staleTime: 5 * 60 * 1000,
  });
}

/** One of the admin's seven availability writes (`f-04b` §7). */
export type AvailabilityWrite =
  | { kind: "base"; body: AdminSetAvailabilityBaseRequest }
  | { kind: "day"; day: string; body: AdminSetAvailabilityDayRequest }
  | { kind: "resetDay"; day: string; reason: string }
  | { kind: "exception"; date: string; body: AdminSetAvailabilityExceptionRequest }
  | { kind: "removeException"; date: string; reason: string }
  | { kind: "editAccess"; body: AdminSetAvailabilityEditAccessRequest }
  | { kind: "monthlyMax"; body: AdminSetAvailabilityMonthlyMaxRequest };

function send(workerId: string, w: AvailabilityWrite) {
  switch (w.kind) {
    case "base":
      return availabilityService.setBase(workerId, w.body);
    case "day":
      return availabilityService.setDay(workerId, w.day, w.body);
    case "resetDay":
      return availabilityService.resetDay(workerId, w.day, w.reason);
    case "exception":
      return availabilityService.setException(workerId, w.date, w.body);
    case "removeException":
      return availabilityService.removeException(workerId, w.date, w.reason);
    case "editAccess":
      return availabilityService.setEditAccess(workerId, w.body);
    case "monthlyMax":
      return availabilityService.setMonthlyMax(workerId, w.body);
  }
}

/**
 * The admin's writes to one worker's availability.
 *
 * ⚠ **Invalidate, never `setQueryData`.** Each write answers the full object, but
 * its exceptions cover the server's default window (today … +90 days) — written
 * into a Matrix entry keyed on a past week it would show the wrong overrides. The
 * prefix re-reads every window this worker is open in.
 */
export function useAvailabilityWrite(workerId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (w: AvailabilityWrite) => send(workerId, w),
    // Settled, not success: a refusal can mean the list moved under the admin (a
    // date already removed), and a 500 can follow a committed write — either way the
    // card must show what the server now holds.
    onSettled: () => {
      qc.invalidateQueries({ queryKey: ["worker-availability", workerId] });
      // Every admin write is audited; the shifts card's Log tab reads those rows.
      qc.invalidateQueries({ queryKey: ["audit-log", { targetId: workerId }] });
    },
  });
}
