import {
  LEAVE_STATUS_FILTERS,
  type LeaveStatusFilter,
  type WorkerLeaveRequestDto,
} from "@/lib/types/leave.types";

/**
 * What the leave screen does with a `?request=<id>` (task-lifecycle §5a; the
 * single read works for an admin since 2026-10-13, CHANGELOG).
 *
 * The queue is filtered by tab, so a link to a request someone already decided, or
 * one shared from another tab, is not in the list the screen loaded. Before the
 * single read, that link was simply dropped. Now the request is read on its own:
 * - in the list → shown;
 * - read, and its state is this tab's (or the tab is "all") → shown from that read;
 * - read, another state → the screen moves to that state's tab, keeping the id;
 * - not found → the link is dropped (the old behaviour, now only for a dead id).
 */
export type LeaveSelection =
  | { kind: "none" }
  | { kind: "wait" }
  | { kind: "show"; request: WorkerLeaveRequestDto }
  | { kind: "switch"; status: LeaveStatusFilter }
  | { kind: "drop" };

export function resolveLeaveSelection(input: {
  selectedId: string | null;
  status: LeaveStatusFilter;
  rows: WorkerLeaveRequestDto[];
  /** The list answered (with rows or an error). */
  listSettled: boolean;
  /** The single read: `undefined` while it runs or was not needed, `null` once it failed. */
  single: WorkerLeaveRequestDto | null | undefined;
}): LeaveSelection {
  const { selectedId, status, rows, listSettled, single } = input;
  if (!selectedId) return { kind: "none" };

  const listed = rows.find((r) => r.id === selectedId);
  if (listed) return { kind: "show", request: listed };
  if (!listSettled || single === undefined) return { kind: "wait" };
  if (single === null || single.id !== selectedId) return { kind: "drop" };

  if (status === "all" || single.status === status) return { kind: "show", request: single };
  // A state this build does not know has no tab of its own; "all" holds it.
  const tab = (LEAVE_STATUS_FILTERS as readonly string[]).includes(single.status)
    ? (single.status as LeaveStatusFilter)
    : "all";
  return { kind: "switch", status: tab };
}

/** Whether the screen needs the single read: an id the settled list does not hold. */
export function needsSingleRead(
  selectedId: string | null,
  rows: WorkerLeaveRequestDto[],
  listSettled: boolean,
): boolean {
  return !!selectedId && listSettled && !rows.some((r) => r.id === selectedId);
}
