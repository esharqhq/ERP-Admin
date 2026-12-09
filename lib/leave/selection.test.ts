import { describe, expect, it } from "vitest";
import { needsSingleRead, resolveLeaveSelection } from "@/lib/leave/selection";
import type { WorkerLeaveRequestDto } from "@/lib/types/leave.types";

function req(patch: Partial<WorkerLeaveRequestDto> = {}): WorkerLeaveRequestDto {
  return {
    id: "r1",
    workerId: "w1",
    targetType: "Task",
    taskId: "t1",
    taskGroupId: "g1",
    reason: "Family appointment",
    status: "Pending",
    supportTicketId: "s1",
    decidedByAdminId: null,
    decidedAt: null,
    decisionNote: null,
    createdAt: "2026-12-01T08:00:00Z",
    workerName: "Worker Two",
    soonestAffectedAt: null,
    ...patch,
  };
}

const base = { selectedId: "r1", status: "Pending" as const, rows: [], listSettled: true };

describe("resolveLeaveSelection", () => {
  it("does nothing without an id, and shows a listed request", () => {
    expect(resolveLeaveSelection({ ...base, selectedId: null, single: undefined })).toEqual({ kind: "none" });
    const listed = req();
    expect(resolveLeaveSelection({ ...base, rows: [listed], single: undefined })).toEqual({
      kind: "show",
      request: listed,
    });
  });

  it("waits for the list and then for the single read", () => {
    expect(resolveLeaveSelection({ ...base, listSettled: false, single: undefined }).kind).toBe("wait");
    expect(resolveLeaveSelection({ ...base, single: undefined }).kind).toBe("wait");
  });

  it("moves to the tab of a request decided since the link was made", () => {
    expect(resolveLeaveSelection({ ...base, single: req({ status: "Approved" }) })).toEqual({
      kind: "switch",
      status: "Approved",
    });
  });

  it("shows the read request on its own tab or on all", () => {
    const pending = req();
    expect(resolveLeaveSelection({ ...base, single: pending })).toEqual({ kind: "show", request: pending });
    const rejected = req({ status: "Rejected" });
    expect(resolveLeaveSelection({ ...base, status: "all", single: rejected })).toEqual({
      kind: "show",
      request: rejected,
    });
  });

  it("sends a state it does not know to all", () => {
    expect(resolveLeaveSelection({ ...base, single: req({ status: "Expired" }) })).toEqual({
      kind: "switch",
      status: "all",
    });
  });

  it("drops a dead id", () => {
    expect(resolveLeaveSelection({ ...base, single: null }).kind).toBe("drop");
    expect(resolveLeaveSelection({ ...base, single: req({ id: "other" }) }).kind).toBe("drop");
  });
});

describe("needsSingleRead", () => {
  it("reads only for an id the settled list lacks", () => {
    expect(needsSingleRead("r1", [], true)).toBe(true);
    expect(needsSingleRead("r1", [req()], true)).toBe(false);
    expect(needsSingleRead("r1", [], false)).toBe(false);
    expect(needsSingleRead(null, [], true)).toBe(false);
  });
});
