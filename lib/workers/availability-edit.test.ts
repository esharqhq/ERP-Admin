import { describe, expect, it } from "vitest";
import {
  availabilityErrorKey,
  baseDraftFrom,
  baseSkippedDays,
  buildBaseEdit,
  buildDayEdit,
  buildEditAccessEdit,
  buildExceptionEdit,
  buildMonthlyMaxEdit,
  dayDraftFrom,
  parseHours,
  wireTime,
  type BaseDraft,
} from "@/lib/workers/availability-edit";
import type { AvailabilityDayDto, AvailabilityDto } from "@/lib/types/availability.types";

const TODAY = "2026-12-08";

function day(dayOfWeek: string, patch: Partial<AvailabilityDayDto> = {}): AvailabilityDayDto {
  const on = !["Saturday", "Sunday"].includes(dayOfWeek);
  return {
    dayOfWeek,
    isAvailable: on,
    startTime: on ? "09:00:00" : null,
    endTime: on ? "17:00:00" : null,
    source: "Base",
    hours: on ? 8 : null,
    ...patch,
  };
}

/** The guide's §3 example: Mon–Fri 8 h 09–17, Monday hand-set to 10 h 08–18. */
const STORED: AvailabilityDto = {
  base: {
    startTime: "09:00:00",
    endTime: "17:00:00",
    availableDays: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"],
    dayHours: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"].map((d) => ({
      dayOfWeek: d,
      hours: 8,
    })),
  },
  days: [
    day("Monday", { startTime: "08:00:00", endTime: "18:00:00", hours: 10, source: "Worker" }),
    day("Tuesday"),
    day("Wednesday"),
    day("Thursday"),
    day("Friday"),
    day("Saturday"),
    day("Sunday"),
  ],
  exceptions: [],
  isSet: true,
  weeklyHours: 42,
  monthlyMaxHours: null,
  workerEditAccess: "FollowSetting",
  workerMayEdit: true,
};

function baseDraft(patch: (d: BaseDraft) => void = () => {}): BaseDraft {
  const d = baseDraftFrom(STORED);
  d.reason = "Ticket #4711";
  patch(d);
  return d;
}

describe("values", () => {
  it("reads a comma as a decimal point and refuses what is not a number", () => {
    expect(parseHours("7,5")).toBe(7.5);
    expect(parseHours(" 8 ")).toBe(8);
    expect(parseHours("8h")).toBeNull();
    expect(parseHours("")).toBeNull();
  });

  it("sends a time with seconds", () => {
    expect(wireTime("09:00")).toBe("09:00:00");
    expect(wireTime("09:30:15")).toBe("09:30:15");
    expect(wireTime("24:00")).toBeNull();
    expect(wireTime("9:00")).toBeNull();
  });
});

describe("baseDraftFrom", () => {
  it("fills from the template, never from the effective week", () => {
    const d = baseDraftFrom(STORED);
    // Monday is 10 h in `days` (hand-set) and 8 h on the template.
    expect(d.days.Monday).toEqual({ on: true, hours: "8" });
    expect(d.days.Saturday).toEqual({ on: false, hours: "" });
    expect(d.window).toEqual({ start: "09:00", end: "17:00" });
  });
});

describe("buildBaseEdit", () => {
  it("is nothing when the template is unchanged", () => {
    expect(buildBaseEdit(STORED, baseDraft())).toEqual({ kind: "nothing" });
  });

  it("sends one hours entry per ticked day, in week order, with the window in seconds", () => {
    const r = buildBaseEdit(
      STORED,
      baseDraft((d) => {
        d.days.Saturday = { on: true, hours: "4,5" };
        d.days.Friday = { on: false, hours: "8" };
      }),
    );
    expect(r).toEqual({
      kind: "ok",
      body: {
        availableDays: ["Monday", "Tuesday", "Wednesday", "Thursday", "Saturday"],
        dayHours: [
          { dayOfWeek: "Monday", hours: 8 },
          { dayOfWeek: "Tuesday", hours: 8 },
          { dayOfWeek: "Wednesday", hours: 8 },
          { dayOfWeek: "Thursday", hours: 8 },
          { dayOfWeek: "Saturday", hours: 4.5 },
        ],
        startTime: "09:00:00",
        endTime: "17:00:00",
        reason: "Ticket #4711",
      },
    });
  });

  it("sends no window when both times are cleared (the whole day)", () => {
    const r = buildBaseEdit(STORED, baseDraft((d) => (d.window = { start: "", end: "" })));
    expect(r.kind === "ok" && [r.body.startTime, r.body.endTime]).toEqual([null, null]);
  });

  it("refuses hours that are missing, out of range or not half-hours, per day", () => {
    const r = buildBaseEdit(
      STORED,
      baseDraft((d) => {
        d.days.Monday.hours = "";
        d.days.Tuesday.hours = "13";
        d.days.Wednesday.hours = "7.25";
        d.days.Saturday = { on: false, hours: "abc" }; // unticked: ignored
      }),
    );
    expect(r).toEqual({
      kind: "invalid",
      problems: {
        "hours.Monday": "required",
        "hours.Tuesday": "hoursInvalid",
        "hours.Wednesday": "hoursInvalid",
      },
    });
  });

  it("refuses a window that is half, backwards, too short or too long", () => {
    const w = (start: string, end: string) =>
      buildBaseEdit(STORED, baseDraft((d) => (d.window = { start, end })));
    expect(w("09:00", "")).toMatchObject({ problems: { window: "windowPartial" } });
    expect(w("17:00", "09:00")).toMatchObject({ problems: { window: "windowOrder" } });
    expect(w("09:00", "09:30")).toMatchObject({ problems: { window: "windowLength" } });
    expect(w("06:00", "18:30")).toMatchObject({ problems: { window: "windowLength" } });
    expect(w("06:00", "18:00").kind).toBe("ok");
  });

  it("needs a reason for a change", () => {
    const r = buildBaseEdit(
      STORED,
      baseDraft((d) => {
        d.days.Tuesday.hours = "6";
        d.reason = "  ";
      }),
    );
    expect(r).toEqual({ kind: "invalid", problems: { reason: "required" } });
  });

  it("leaves an all-unticked base to the server (a hand-set day may keep it legal)", () => {
    const r = buildBaseEdit(
      STORED,
      baseDraft((d) => {
        for (const k of Object.keys(d.days) as (keyof BaseDraft["days"])[]) d.days[k].on = false;
      }),
    );
    expect(r.kind === "ok" && r.body.availableDays).toEqual([]);
  });
});

describe("baseSkippedDays", () => {
  it("names a hand-set day the draft changes", () => {
    expect(baseSkippedDays(STORED, baseDraft((d) => (d.days.Monday.on = false)))).toEqual([
      "Monday",
    ]);
  });

  it("names none when only template days change", () => {
    expect(baseSkippedDays(STORED, baseDraft((d) => (d.days.Tuesday.hours = "6")))).toEqual([]);
  });

  it("names every hand-set day when the window changes", () => {
    expect(
      baseSkippedDays(STORED, baseDraft((d) => (d.window = { start: "08:00", end: "16:00" }))),
    ).toEqual(["Monday"]);
  });
});

describe("buildDayEdit", () => {
  const tuesday = STORED.days[1];

  it("turns a day off with no hours and no times", () => {
    const d = { ...dayDraftFrom(tuesday), on: false, reason: "Sick note" };
    expect(buildDayEdit(tuesday, d)).toEqual({
      kind: "ok",
      body: { isAvailable: false, hours: null, startTime: null, endTime: null, reason: "Sick note" },
    });
  });

  it("needs hours to turn a day on; the window may be empty", () => {
    const sunday = STORED.days[6];
    const d = { ...dayDraftFrom(sunday), on: true, reason: "x" };
    expect(buildDayEdit(sunday, d)).toEqual({ kind: "invalid", problems: { hours: "required" } });
    expect(buildDayEdit(sunday, { ...d, hours: "5" })).toEqual({
      kind: "ok",
      body: { isAvailable: true, hours: 5, startTime: null, endTime: null, reason: "x" },
    });
  });

  it("re-saving an unchanged Base day pins it, so it is sent", () => {
    expect(buildDayEdit(tuesday, { ...dayDraftFrom(tuesday), reason: "pin" }).kind).toBe("ok");
  });

  it("is nothing for an unchanged day that is already the admin's", () => {
    const admin = { ...tuesday, source: "Admin" as const };
    expect(buildDayEdit(admin, dayDraftFrom(admin))).toEqual({ kind: "nothing" });
  });
});

describe("buildExceptionEdit", () => {
  it("sends the date apart from the body, with no hours", () => {
    expect(
      buildExceptionEdit({ date: "2026-12-24", on: false, window: { start: "", end: "" }, reason: "Holiday" }, TODAY),
    ).toEqual({
      kind: "ok",
      body: {
        date: "2026-12-24",
        body: { isAvailable: false, startTime: null, endTime: null, reason: "Holiday" },
      },
    });
  });

  it("refuses a past or malformed date, and keeps today", () => {
    const at = (date: string) =>
      buildExceptionEdit({ date, on: true, window: { start: "", end: "" }, reason: "x" }, TODAY);
    expect(at("2026-12-07")).toMatchObject({ problems: { date: "datePast" } });
    expect(at("2026-02-30")).toMatchObject({ problems: { date: "dateFormat" } });
    expect(at("")).toMatchObject({ problems: { date: "required" } });
    expect(at(TODAY).kind).toBe("ok");
  });

  it("ignores the window on a closed date", () => {
    const r = buildExceptionEdit(
      { date: TODAY, on: false, window: { start: "09:00", end: "" }, reason: "x" },
      TODAY,
    );
    expect(r.kind).toBe("ok");
  });
});

describe("buildEditAccessEdit", () => {
  it("sends one of the three values with a reason", () => {
    expect(buildEditAccessEdit("FollowSetting", { value: "MayNot", reason: "Dispute" })).toEqual({
      kind: "ok",
      body: { workerEditAccess: "MayNot", reason: "Dispute" },
    });
  });

  it("is nothing when unchanged, and refuses no choice", () => {
    expect(buildEditAccessEdit("MayNot", { value: "MayNot", reason: "" })).toEqual({ kind: "nothing" });
    expect(buildEditAccessEdit("MayNot", { value: "", reason: "x" })).toEqual({
      kind: "invalid",
      problems: { access: "required" },
    });
  });
});

describe("buildMonthlyMaxEdit", () => {
  it("takes 1 to 400 in half-hour steps", () => {
    expect(buildMonthlyMaxEdit(null, { hours: "160", reason: "x" })).toEqual({
      kind: "ok",
      body: { monthlyMaxHours: 160, reason: "x" },
    });
    expect(buildMonthlyMaxEdit(null, { hours: "400,5", reason: "x" })).toMatchObject({
      problems: { monthlyMax: "monthlyMaxInvalid" },
    });
    expect(buildMonthlyMaxEdit(null, { hours: "0", reason: "x" })).toMatchObject({
      problems: { monthlyMax: "monthlyMaxInvalid" },
    });
  });

  it("clears with an empty box, and is nothing when already clear", () => {
    expect(buildMonthlyMaxEdit(160, { hours: " ", reason: "x" })).toEqual({
      kind: "ok",
      body: { monthlyMaxHours: null, reason: "x" },
    });
    expect(buildMonthlyMaxEdit(null, { hours: "", reason: "" })).toEqual({ kind: "nothing" });
  });
});

describe("availabilityErrorKey", () => {
  it("places each code beside its field or form-wide", () => {
    expect(availabilityErrorKey("reason_required")).toEqual({ field: "reason", key: "reasonRequired" });
    expect(availabilityErrorKey("availability_window_out_of_range")).toEqual({
      field: "window",
      key: "windowLength",
    });
    expect(availabilityErrorKey("availability_no_available_day")).toEqual({
      field: null,
      key: "noAvailableDay",
    });
    expect(availabilityErrorKey("availability_monthly_max_invalid")).toEqual({
      field: "monthlyMax",
      key: "monthlyMaxInvalid",
    });
  });

  it("answers null for an unknown or missing code", () => {
    expect(availabilityErrorKey("something_new")).toBeNull();
    expect(availabilityErrorKey(null)).toBeNull();
  });
});
