import { describe, expect, it } from "vitest";
import {
  ROSTER_PAGE_SIZE,
  rosterDay,
  rosterPage,
  rosterQuery,
  workerEditSetting,
  workersMayEdit,
} from "@/lib/workers/availability-roster";
import type { SystemSettingDto } from "@/lib/services/setting.service";

function setting(key: string, value: string): SystemSettingDto {
  return { id: key, key, value, description: null, updatedAt: null };
}

describe("rosterDay", () => {
  it("keeps a real day and refuses anything else", () => {
    expect(rosterDay("2026-12-12")).toBe("2026-12-12");
    expect(rosterDay("2026-02-30")).toBeNull();
    expect(rosterDay("12.12.2026")).toBeNull();
    expect(rosterDay("")).toBeNull();
    expect(rosterDay(null)).toBeNull();
  });
});

describe("rosterPage", () => {
  it("reads a positive whole page, else the first", () => {
    expect(rosterPage("3")).toBe(3);
    expect(rosterPage("0")).toBe(1);
    expect(rosterPage("2.5")).toBe(1);
    expect(rosterPage(null)).toBe(1);
  });
});

describe("rosterQuery", () => {
  it("asks for workers by name, A–Z, a page at a time", () => {
    expect(rosterQuery({})).toEqual({ page: 1, pageSize: ROSTER_PAGE_SIZE, sortBy: "fullName", dir: "Asc" });
  });

  it("adds a trimmed search and a valid day only", () => {
    expect(rosterQuery({ search: "  anna ", availableOn: "2026-12-12", page: 2 })).toMatchObject({
      page: 2,
      search: "anna",
      availableOn: "2026-12-12",
    });
    const q = rosterQuery({ search: "   ", availableOn: "2026-13-01" });
    expect(q).not.toHaveProperty("search");
    expect(q).not.toHaveProperty("availableOn");
  });
});

describe("workerEditSetting", () => {
  it("reads true and false in any capitals", () => {
    expect(workerEditSetting([setting("availability.worker_edit.enabled", " TRUE ")])).toEqual({ kind: "on" });
    expect(workerEditSetting([setting("availability.worker_edit.enabled", "False")])).toEqual({ kind: "off" });
  });

  it("treats a missing row as the server default, and shows an odd value as it is", () => {
    expect(workerEditSetting([setting("other.key", "true")])).toEqual({ kind: "unset" });
    expect(workerEditSetting(undefined)).toEqual({ kind: "unset" });
    expect(workerEditSetting([setting("availability.worker_edit.enabled", "yes")])).toEqual({
      kind: "odd",
      value: "yes",
    });
  });

  it("says whether workers may edit under the setting", () => {
    expect(workersMayEdit({ kind: "unset" })).toBe(true);
    expect(workersMayEdit({ kind: "off" })).toBe(false);
    expect(workersMayEdit({ kind: "odd", value: "yes" })).toBeNull();
  });
});
