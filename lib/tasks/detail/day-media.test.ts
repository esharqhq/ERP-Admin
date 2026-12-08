import { describe, expect, it } from "vitest";
import { groupDayMedia, showsDayMedia } from "@/lib/tasks/detail/day-media";
import type { TaskMediaListItem } from "@/lib/types/task.types";

function media(over: Partial<TaskMediaListItem> = {}): TaskMediaListItem {
  return {
    id: "m-1",
    taskId: "t-1",
    uploaderId: "w-1",
    type: "Before",
    storageKey: "https://cdn.example/m-1.jpg",
    originalFileName: "m-1.jpg",
    mimeType: "image/jpeg",
    fileSize: 1,
    uploadedAt: "2026-10-05T08:00:00Z",
    workerIds: [],
    ...over,
  };
}

describe("showsDayMedia", () => {
  it("hides the section where no photo can exist", () => {
    expect(showsDayMedia({ status: "Pending" })).toBe(false);
    expect(showsDayMedia({ status: "Cancelled" })).toBe(false);
  });
  it("shows it from check-in on, and on a state it cannot read", () => {
    for (const status of ["CheckedIn", "InReview", "Rejected", "Done", "SomethingNew"]) {
      expect(showsDayMedia({ status })).toBe(true);
    }
  });
});

describe("groupDayMedia", () => {
  it("Before, then After, then Video, empty groups dropped", () => {
    const groups = groupDayMedia([
      media({ id: "a", type: "After" }),
      media({ id: "v", type: "Video", mimeType: "video/mp4" }),
      media({ id: "b", type: "Before" }),
    ]);
    expect(groups.map((g) => g.key)).toEqual(["before", "after", "video"]);
    expect(groups.map((g) => g.items.map((m) => m.id))).toEqual([["b"], ["a"], ["v"]]);
  });
  it("reads the type case-insensitively and keeps an unknown type", () => {
    const groups = groupDayMedia([media({ id: "x", type: "Panorama" }), media({ id: "a", type: "AFTER" })]);
    expect(groups.map((g) => [g.key, g.items[0].id])).toEqual([
      ["after", "a"],
      ["other", "x"],
    ]);
  });
  it("orders each group by upload time, oldest first", () => {
    const groups = groupDayMedia([
      media({ id: "late", type: "After", uploadedAt: "2026-10-05T15:00:00Z" }),
      media({ id: "early", type: "After", uploadedAt: "2026-10-05T14:00:00Z" }),
    ]);
    expect(groups[0].items.map((m) => m.id)).toEqual(["early", "late"]);
  });
  it("no photos gives no groups", () => {
    expect(groupDayMedia([])).toEqual([]);
  });
});
