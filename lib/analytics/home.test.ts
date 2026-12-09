import { describe, expect, it } from "vitest";
import { homeTileValue } from "@/lib/analytics/home";

const totals = { workers: 12, owners: 5, properties: 7, activeTasks: 2 };

describe("homeTileValue", () => {
  it("leaves the walk-in owner out of the owners count", () => {
    expect(homeTileValue("owners", totals)).toBe(4);
  });

  it("never goes below zero", () => {
    expect(homeTileValue("owners", { ...totals, owners: 0 })).toBe(0);
  });

  it("passes the other counters through, and reads a missing answer as zero", () => {
    expect(homeTileValue("workers", totals)).toBe(12);
    expect(homeTileValue("activeTasks", totals)).toBe(2);
    expect(homeTileValue("properties", undefined)).toBe(0);
  });
});
