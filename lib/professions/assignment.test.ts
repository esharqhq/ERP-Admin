import { describe, expect, it } from "vitest";
import {
  EMPTY_DELTA,
  assignAll,
  chunkIds,
  deltaSize,
  fetchAllPages,
  isAssigned,
  summarizeAssignment,
  setAssigned,
  unassignBlock,
  type AssignmentDelta,
} from "@/lib/professions/assignment";
import type {
  BulkGrantSkillPairResult,
  BulkGrantSkillsResult,
} from "@/lib/types/skill-request.types";

const HELD = new Set(["a", "b"]);

function delta(add: string[] = [], remove: string[] = []): AssignmentDelta {
  return { add: new Set(add), remove: new Set(remove) };
}

describe("isAssigned", () => {
  it("reads the server's answer when nothing changed", () => {
    expect(isAssigned("a", HELD, EMPTY_DELTA)).toBe(true);
    expect(isAssigned("c", HELD, EMPTY_DELTA)).toBe(false);
  });

  it("lets a pending change win over the server's answer", () => {
    expect(isAssigned("a", HELD, delta([], ["a"]))).toBe(false);
    expect(isAssigned("c", HELD, delta(["c"]))).toBe(true);
  });
});

describe("setAssigned", () => {
  it("adds a worker who does not hold the skill", () => {
    const next = setAssigned(EMPTY_DELTA, "c", HELD, true);
    expect([...next.add]).toEqual(["c"]);
    expect(next.remove.size).toBe(0);
  });

  it("removes a worker who holds it", () => {
    const next = setAssigned(EMPTY_DELTA, "a", HELD, false);
    expect([...next.remove]).toEqual(["a"]);
    expect(next.add.size).toBe(0);
  });

  /** Back to where the server has it is no change, not an add and a remove that cancel. */
  it("setting a box back to the server's answer clears the change", () => {
    expect(deltaSize(setAssigned(delta(["c"]), "c", HELD, false))).toBe(0);
    expect(deltaSize(setAssigned(delta([], ["a"]), "a", HELD, true))).toBe(0);
  });

  /**
   * Sets, never toggles: the box's own `checked` value is passed in, so an event
   * that fires twice lands on the same state instead of silently undoing itself.
   */
  it("is idempotent", () => {
    const once = setAssigned(EMPTY_DELTA, "c", HELD, true);
    const twice = setAssigned(once, "c", HELD, true);
    expect([...twice.add]).toEqual(["c"]);
    expect(deltaSize(setAssigned(EMPTY_DELTA, "a", HELD, true))).toBe(0);
    expect(deltaSize(setAssigned(EMPTY_DELTA, "c", HELD, false))).toBe(0);
  });

  it("does not mutate its input", () => {
    const before = delta(["c"]);
    setAssigned(before, "d", HELD, true);
    expect([...before.add]).toEqual(["c"]);
  });
});

describe("assignAll", () => {
  it("ticks every listed worker: adds the missing, cancels pending removals", () => {
    const next = assignAll(delta([], ["a"]), ["a", "b", "c", "d"], HELD);
    expect([...next.add].sort()).toEqual(["c", "d"]);
    expect(next.remove.size).toBe(0);
  });

  it("keeps changes for workers outside the list", () => {
    const next = assignAll(delta(["x"], ["b"]), ["c"], HELD);
    expect([...next.add].sort()).toEqual(["c", "x"]);
    expect([...next.remove]).toEqual(["b"]);
  });
});

describe("chunkIds", () => {
  it("splits at the server's 200-pair cap", () => {
    const ids = Array.from({ length: 450 }, (_, i) => `w${i}`);
    expect(chunkIds(ids).map((c) => c.length)).toEqual([200, 200, 50]);
  });

  it("returns no chunk for no ids", () => {
    expect(chunkIds([])).toEqual([]);
  });
});

describe("unassignBlock", () => {
  const OK = { professionCode: "WINDOW", skillCount: 2, requestId: "r1" };

  it("allows a removal the server can take", () => {
    expect(unassignBlock(OK)).toBeNull();
  });

  /** `cannot_revoke_general` — keyed on the immutable code, never a name. */
  it("never offers to take GENERAL away", () => {
    expect(unassignBlock({ ...OK, professionCode: "GENERAL" })).toBe("general");
  });

  /** `cannot_revoke_last_skill` — a worker with no skill could join nothing. */
  it("blocks the worker's last skill", () => {
    expect(unassignBlock({ ...OK, skillCount: 1 })).toBe("lastSkill");
  });

  /** Unknown is not "one": the server still refuses if it is the last. */
  it("does not guess when the skill count is unknown", () => {
    expect(unassignBlock({ ...OK, skillCount: null })).toBeNull();
  });

  /** Revoke acts on the approved request row; without it there is nothing to call. */
  it("blocks when no approved request row was found", () => {
    expect(unassignBlock({ ...OK, requestId: null })).toBe("noRequest");
  });
});

function pair(
  workerId: string,
  outcome: string,
  error: string | null = null,
): BulkGrantSkillPairResult {
  return { workerId, professionId: "p", outcome, error, request: null };
}

function result(pairs: BulkGrantSkillPairResult[]): BulkGrantSkillsResult {
  return {
    granted: pairs.filter((p) => p.outcome === "Granted").length,
    skipped: pairs.filter((p) => p.outcome !== "Granted").length,
    pairs,
  };
}

describe("summarizeAssignment", () => {
  it("is clean when everything landed", () => {
    const report = summarizeAssignment(
      [result([pair("c", "Granted"), pair("d", "Granted")])],
      [{ workerId: "a", ok: true }],
    );
    expect(report).toMatchObject({ granted: 2, alreadyHeld: 0, removed: 1, clean: true });
    expect(report.problems).toEqual([]);
  });

  /**
   * `profession_already_held` is "nothing to do" (§9.5) — also what a retry after a
   * part-way `500`, or a second click, reports for pairs that did land. Not a problem.
   */
  it("counts already-held pairs as done, not as problems", () => {
    const report = summarizeAssignment(
      [result([pair("c", "Skipped", "profession_already_held")])],
      [],
    );
    expect(report).toMatchObject({ granted: 0, alreadyHeld: 1, clean: true });
  });

  it("lists every skipped pair and failed removal as a problem", () => {
    const report = summarizeAssignment(
      [
        result([pair("c", "Skipped", "skill_request_already_open")]),
        result([pair("d", "Skipped", "worker_not_found")]),
      ],
      [{ workerId: "a", ok: false, code: "skill_in_use_by_live_work" }],
    );
    expect(report.clean).toBe(false);
    expect(report.problems).toEqual([
      { workerId: "c", action: "give", code: "skill_request_already_open" },
      { workerId: "d", action: "give", code: "worker_not_found" },
      { workerId: "a", action: "takeAway", code: "skill_in_use_by_live_work" },
    ]);
  });

  /** An outcome this build does not know must not be counted as granted. */
  it("treats an unknown outcome as a problem", () => {
    const report = summarizeAssignment([result([pair("c", "Deferred")])], []);
    expect(report.granted).toBe(0);
    expect(report.problems).toEqual([{ workerId: "c", action: "give", code: null }]);
  });
});

describe("fetchAllPages", () => {
  const page = (items: number[], total: number) => ({
    items,
    total,
    page: 1,
    pageSize: 2,
    totalPages: Math.ceil(total / 2),
  });

  it("reads page after page until it has them all", async () => {
    const calls: number[] = [];
    const out = await fetchAllPages(async (p) => {
      calls.push(p);
      return page(p === 1 ? [1, 2] : p === 2 ? [3, 4] : [5], 5);
    }, { pageSize: 2 });
    expect(out).toEqual({ items: [1, 2, 3, 4, 5], complete: true });
    expect(calls).toEqual([1, 2, 3]);
  });

  /** A cap, so a huge table cannot fire a hundred reads; the caller is told. */
  it("stops at maxPages and says the list is incomplete", async () => {
    const out = await fetchAllPages(async () => page([1, 2], 100), {
      pageSize: 2,
      maxPages: 2,
    });
    expect(out).toEqual({ items: [1, 2, 1, 2], complete: false });
  });

  it("stops on an empty page even if total says more", async () => {
    const out = await fetchAllPages(async () => ({ ...page([], 10), items: null }), {
      pageSize: 2,
    });
    expect(out).toEqual({ items: [], complete: false });
  });
});
