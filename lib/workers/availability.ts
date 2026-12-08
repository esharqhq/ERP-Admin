import type {
  AvailabilityDto,
  AvailabilitySource,
} from "@/lib/types/availability.types";
import { fromDayKey, type DayKey } from "@/lib/ui/week";

/**
 * What a worker said about each day of one week.
 *
 * The layer the Matrix draws **beneath** an expanded row — never the ground. It
 * costs one request per worker, so it arrives for one row at a time.
 */

/** One resolved day of the strip. */
export type AvailabilityDay =
  /** No schedule (no base, or no row for that weekday) — unknown, **not** unavailable. */
  | { state: "unknown" }
  | { state: "closed"; source: AvailabilitySource }
  | {
      state: "open";
      /**
       * The window, both or neither. `null` means **the whole day** — the window is
       * optional since 2026-11-25, and a day with none is open, not unknown.
       */
      from: string | null;
      to: string | null;
      /**
       * The day's hours (1–12, half-hour steps). Always set on an open weekday row;
       * `null` on a one-off date, which carries no hours by contract.
       */
      hours: number | null;
      source: AvailabilitySource;
    };

/** `"Monday"` … `"Sunday"`, Monday-first, matching the wire's own spelling. */
export const WEEKDAY = [
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
  "Sunday",
] as const;

export type Weekday = (typeof WEEKDAY)[number];

/**
 * Resolve one week against the declared schedule.
 *
 * **Precedence: a dated exception beats the weekday row, in either direction.**
 * It can close a normally-open day *and* add hours to a normally-closed one, so
 * it is checked first and its answer is final — not merged with the weekday's.
 *
 * ⚠ **The two layers do not carry `source` the same way.** A weekday row has
 * `source: "Base" | "Worker" | "Admin"`. An exception has no `source` at all — it
 * has `setByAdmin: boolean` — so an exception resolves to **`Admin` or `Worker`
 * and can never be `Base`**. The strip draws three pills and a reader will expect
 * three cases on both branches; one branch has two, and that is the contract, not
 * an omission.
 *
 * ⚠ `isSet: false` makes **every** day `unknown` rather than closed. A worker who
 * has never saved a base has not said they are unavailable; they have said
 * nothing, and drawing a closed week would invent a refusal.
 */
export function resolveAvailabilityWeek(
  dto: AvailabilityDto | undefined,
  dayKeys: DayKey[],
): AvailabilityDay[] {
  if (!dto || !dto.isSet) return dayKeys.map(() => ({ state: "unknown" }));

  const exceptions = new Map(dto.exceptions.map((e) => [e.date, e]));
  const byWeekday = new Map(dto.days.map((d) => [d.dayOfWeek, d]));

  return dayKeys.map((key) => {
    const exception = exceptions.get(key);
    if (exception) {
      // `setByAdmin` is the only source signal an exception carries.
      const source: AvailabilitySource = exception.setByAdmin ? "Admin" : "Worker";
      if (!exception.isAvailable) return { state: "closed", source };
      // A date carries no hours: only the tick and an optional window.
      return { state: "open", ...windowOf(exception), hours: null, source };
    }

    // `getDay()` is Sunday-first; the wire's rows are Monday-first.
    const mondayFirst = (fromDayKey(key).getDay() + 6) % 7;
    const day = byWeekday.get(WEEKDAY[mondayFirst]);
    if (!day) return { state: "unknown" };
    if (!day.isAvailable) return { state: "closed", source: day.source };
    return { state: "open", ...windowOf(day), hours: day.hours ?? null, source: day.source };
  });
}

/**
 * The window is both times or neither (the server refuses one alone), and neither
 * means the whole day. A row carrying only one time is read as no window: the day
 * is still open — its tick is the only part of a schedule anything enforces — and
 * half a window cannot be drawn.
 */
function windowOf(row: { startTime: string | null; endTime: string | null }): {
  from: string | null;
  to: string | null;
} {
  return row.startTime && row.endTime
    ? { from: row.startTime, to: row.endTime }
    : { from: null, to: null };
}

/**
 * `"08:00:00"` → `"08:00"`.
 *
 * The wire sends seconds and no schedule is ever set to a second. Kept out of the
 * component so the strip and any future editor print the same thing.
 */
export function shortTime(time: string | null | undefined): string {
  if (!time) return "";
  const [h, m] = time.split(":");
  return h && m ? `${h}:${m}` : time;
}

/**
 * `08:00 – 16:00`, or `""` when the day is not open **or is open with no window**.
 * The caller words the second case ("All day"); this stays free of i18n.
 */
export function windowLabel(day: AvailabilityDay): string {
  return day.state === "open" && day.from && day.to
    ? `${shortTime(day.from)} – ${shortTime(day.to)}`
    : "";
}

/**
 * The exception window the read must ask for.
 *
 * ⚠ `from`/`to` bound the **exceptions only**, and the server's default window is
 * *today … +90 days*. A Matrix looking at a past week that did not pass explicit
 * bounds would get zero exceptions and quietly draw the plain weekday pattern —
 * every admin override invisible, which is the one thing the strip exists to show.
 */
export function exceptionWindow(dayKeys: DayKey[]): { from: DayKey; to: DayKey } {
  return { from: dayKeys[0], to: dayKeys[dayKeys.length - 1] };
}
