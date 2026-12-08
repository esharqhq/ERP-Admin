import type {
  AdminSetAvailabilityBaseRequest,
  AdminSetAvailabilityDayRequest,
  AdminSetAvailabilityEditAccessRequest,
  AdminSetAvailabilityExceptionRequest,
  AdminSetAvailabilityMonthlyMaxRequest,
  AvailabilityDayDto,
  AvailabilityDto,
  AvailabilityEditAccess,
} from "@/lib/types/availability.types";
import { AVAILABILITY_EDIT_ACCESS } from "@/lib/types/availability.types";
import { WEEKDAY, type Weekday } from "@/lib/workers/availability";
import { isCalendarDay } from "@/lib/workers/profile-edit";

/**
 * The admin's writes to a worker's availability (`f-04b-worker-availability.md` §5,
 * §7), as body builders that refuse what the server would refuse — so each refusal
 * has a test and lands beside its field before a request is spent.
 *
 * Every builder answers `ok` with the body, `nothing` when the draft equals what is
 * stored (a schedule save sends the worker a bell and a push, so a no-op must not
 * reach the server), or `invalid` with the problems.
 */

export type AvailabilityProblem =
  | "required"
  | "hoursInvalid"
  | "windowPartial"
  | "windowFormat"
  | "windowOrder"
  | "windowLength"
  | "dateFormat"
  | "datePast"
  | "monthlyMaxInvalid";

/** A field of one of the dialogs. `hours.Monday` … on the base. */
export type AvailabilityField =
  | "reason"
  | "hours"
  | `hours.${Weekday}`
  | "window"
  | "date"
  | "access"
  | "monthlyMax";

export type AvailabilityBuild<T> =
  | { kind: "ok"; body: T }
  | { kind: "nothing" }
  | { kind: "invalid"; problems: Partial<Record<AvailabilityField, AvailabilityProblem>> };

type Problems = Partial<Record<AvailabilityField, AvailabilityProblem>>;

/** Both times as the inputs hold them: `""`, `"HH:mm"` or `"HH:mm:ss"`. */
export interface WindowDraft {
  start: string;
  end: string;
}

// ── Values ──────────────────────────────────────────────────────────────────

/**
 * Hours as typed → a number, or `null` for anything that is not one. A comma is a
 * decimal point (German: `7,5`).
 */
export function parseHours(raw: string): number | null {
  const s = raw.trim().replace(",", ".");
  if (!/^\d+(\.\d+)?$/.test(s)) return null;
  return Number(s);
}

/** `true` for a whole or half number in `[min, max]`. */
function inHalfSteps(n: number, min: number, max: number): boolean {
  return n >= min && n <= max && Number.isInteger(n * 2);
}

/** A day's hours: 1 to 12 in half-hour steps (§5). */
export function isDayHours(n: number): boolean {
  return inHalfSteps(n, 1, 12);
}

/** The monthly maximum: 1 to 400 in half-hour steps (§7.1). */
export function isMonthlyMax(n: number): boolean {
  return inHalfSteps(n, 1, 400);
}

/** `"8"`, `"7.5"` — how a stored number goes back into an input. */
export function hoursText(n: number | null | undefined): string {
  return n === null || n === undefined ? "" : String(n);
}

/** `"09:00"` or `"09:00:00"` → `"09:00:00"`; anything else → `null`. */
export function wireTime(raw: string): string | null {
  const m = /^([01]\d|2[0-3]):([0-5]\d)(?::([0-5]\d))?$/.exec(raw.trim());
  return m ? `${m[1]}:${m[2]}:${m[3] ?? "00"}` : null;
}

/** `"09:00:00"` → `"09:00"`, the value a `type="time"` input takes. */
export function inputTime(wire: string | null | undefined): string {
  return wire ? wire.slice(0, 5) : "";
}

function minutes(wire: string): number {
  const [h, m] = wire.split(":").map(Number);
  return h * 60 + m;
}

/**
 * The window rules of §5: both times or neither (neither = the whole day), each a
 * time, end after start on the same day, and 1 to 12 hours long, both inclusive.
 */
function checkWindow(
  w: WindowDraft,
): { ok: true; start: string | null; end: string | null } | { ok: false; problem: AvailabilityProblem } {
  const start = w.start.trim();
  const end = w.end.trim();
  if (!start && !end) return { ok: true, start: null, end: null };
  if (!start || !end) return { ok: false, problem: "windowPartial" };
  const s = wireTime(start);
  const e = wireTime(end);
  if (!s || !e) return { ok: false, problem: "windowFormat" };
  const length = minutes(e) - minutes(s);
  if (length <= 0) return { ok: false, problem: "windowOrder" };
  if (length < 60 || length > 12 * 60) return { ok: false, problem: "windowLength" };
  return { ok: true, start: s, end: e };
}

function checkReason(reason: string, problems: Problems): string {
  const r = reason.trim();
  if (!r) problems.reason = "required";
  return r;
}

// ── Base ────────────────────────────────────────────────────────────────────

export interface BaseDraft {
  days: Record<Weekday, { on: boolean; hours: string }>;
  window: WindowDraft;
  reason: string;
}

/**
 * ⚠ **From `base.availableDays` and `base.dayHours`, never from `days`** (§3, §4):
 * `days` is the effective week, and a hand-set Monday's hours read from it would be
 * saved as the template's — a later reset would then bring those back.
 */
export function baseDraftFrom(dto: AvailabilityDto | undefined): BaseDraft {
  const base = dto?.base ?? null;
  const ticked = new Set(base?.availableDays ?? []);
  const hours = new Map((base?.dayHours ?? []).map((d) => [d.dayOfWeek, d.hours]));
  const days = Object.fromEntries(
    WEEKDAY.map((d) => [d, { on: ticked.has(d), hours: hoursText(hours.get(d)) }]),
  ) as BaseDraft["days"];
  return {
    days,
    window: { start: inputTime(base?.startTime), end: inputTime(base?.endTime) },
    reason: "",
  };
}

/**
 * ⚠ **An all-unticked base is not refused here.** `availability_no_available_day`
 * is checked after the base-skip rule (§4, §5), so a hand-set day that is on keeps
 * such a week legal; only the server knows the final answer.
 */
export function buildBaseEdit(
  stored: AvailabilityDto | undefined,
  draft: BaseDraft,
): AvailabilityBuild<AdminSetAvailabilityBaseRequest> {
  const problems: Problems = {};
  const availableDays: string[] = [];
  const dayHours: AdminSetAvailabilityBaseRequest["dayHours"] = [];

  for (const day of WEEKDAY) {
    const d = draft.days[day];
    if (!d.on) continue;
    availableDays.push(day);
    const raw = d.hours.trim();
    if (!raw) {
      problems[`hours.${day}`] = "required";
      continue;
    }
    const n = parseHours(raw);
    if (n === null || !isDayHours(n)) {
      problems[`hours.${day}`] = "hoursInvalid";
      continue;
    }
    dayHours.push({ dayOfWeek: day, hours: n });
  }

  const window = checkWindow(draft.window);
  if (!window.ok) problems.window = window.problem;
  const reason = checkReason(draft.reason, problems);

  // The reason is checked last for "nothing": an unchanged base with a reason is
  // still nothing to send.
  const withoutReason = { ...problems };
  delete withoutReason.reason;
  if (Object.keys(withoutReason).length > 0) return { kind: "invalid", problems };

  const body: AdminSetAvailabilityBaseRequest = {
    availableDays,
    dayHours,
    startTime: window.ok ? window.start : null,
    endTime: window.ok ? window.end : null,
    reason,
  };
  if (sameBase(stored, body)) return { kind: "nothing" };
  if (problems.reason) return { kind: "invalid", problems };
  return { kind: "ok", body };
}

function sameBase(stored: AvailabilityDto | undefined, body: AdminSetAvailabilityBaseRequest): boolean {
  const base = stored?.base;
  if (!stored?.isSet || !base) return false;
  if ((base.startTime ?? null) !== body.startTime || (base.endTime ?? null) !== body.endTime) return false;
  const was = new Map((base.dayHours ?? []).map((d) => [d.dayOfWeek, d.hours]));
  const ticked = new Set(base.availableDays ?? []);
  if (ticked.size !== body.availableDays.length) return false;
  return body.dayHours.every((d) => ticked.has(d.dayOfWeek) && was.get(d.dayOfWeek) === d.hours);
}

/**
 * The hand-set days a base save will **not** touch, among those the draft changes
 * (§4): a day whose `source` is `Worker` or `Admin` keeps its tick, window and hours
 * whatever the base says. The dialog names them, so the save does not read as
 * ignored.
 */
export function baseSkippedDays(stored: AvailabilityDto | undefined, draft: BaseDraft): Weekday[] {
  if (!stored?.isSet) return [];
  const before = baseDraftFrom(stored);
  const handSet = new Set(stored.days.filter((d) => d.source !== "Base").map((d) => d.dayOfWeek));
  const windowChanged =
    before.window.start !== draft.window.start || before.window.end !== draft.window.end;
  return WEEKDAY.filter((day) => {
    if (!handSet.has(day)) return false;
    const a = before.days[day];
    const b = draft.days[day];
    return windowChanged || a.on !== b.on || (b.on && parseHours(a.hours) !== parseHours(b.hours));
  });
}

// ── One weekday ─────────────────────────────────────────────────────────────

export interface DayDraft {
  on: boolean;
  hours: string;
  window: WindowDraft;
  reason: string;
}

export function dayDraftFrom(day: AvailabilityDayDto | undefined): DayDraft {
  return {
    on: day?.isAvailable ?? false,
    hours: hoursText(day?.hours),
    window: { start: inputTime(day?.startTime), end: inputTime(day?.endTime) },
    reason: "",
  };
}

/**
 * A day turned off sends no hours and no times (§3.1: either is refused); a day
 * turned on needs its hours, the window stays optional. Saving makes the day
 * hand-set (`source: "Admin"`), so an unchanged day is `nothing` only when it is
 * already the admin's — re-saving a `Base` day as it is would pin it.
 */
export function buildDayEdit(
  stored: AvailabilityDayDto | undefined,
  draft: DayDraft,
): AvailabilityBuild<AdminSetAvailabilityDayRequest> {
  const problems: Problems = {};
  let hours: number | null = null;
  let start: string | null = null;
  let end: string | null = null;

  if (draft.on) {
    const raw = draft.hours.trim();
    const n = raw ? parseHours(raw) : null;
    if (!raw) problems.hours = "required";
    else if (n === null || !isDayHours(n)) problems.hours = "hoursInvalid";
    else hours = n;
    const window = checkWindow(draft.window);
    if (!window.ok) problems.window = window.problem;
    else ({ start, end } = window);
  }
  const reason = checkReason(draft.reason, problems);

  const body: AdminSetAvailabilityDayRequest = {
    isAvailable: draft.on,
    hours,
    startTime: start,
    endTime: end,
    reason,
  };
  const others = Object.keys(problems).filter((k) => k !== "reason");
  if (
    others.length === 0 &&
    stored?.source === "Admin" &&
    stored.isAvailable === body.isAvailable &&
    (stored.hours ?? null) === body.hours &&
    (stored.startTime ?? null) === body.startTime &&
    (stored.endTime ?? null) === body.endTime
  ) {
    return { kind: "nothing" };
  }
  if (Object.keys(problems).length > 0) return { kind: "invalid", problems };
  return { kind: "ok", body };
}

// ── A dated exception ───────────────────────────────────────────────────────

export interface ExceptionDraft {
  date: string;
  on: boolean;
  window: WindowDraft;
  reason: string;
}

/**
 * The date must be today or later (§5); a date carries a tick and an optional
 * window, **never hours**. `today` is the UTC day, as elsewhere in this panel.
 */
export function buildExceptionEdit(
  draft: ExceptionDraft,
  today: string,
): AvailabilityBuild<{ date: string; body: AdminSetAvailabilityExceptionRequest }> {
  const problems: Problems = {};
  const date = draft.date.trim();
  if (!date) problems.date = "required";
  else if (!isCalendarDay(date)) problems.date = "dateFormat";
  else if (date < today) problems.date = "datePast";

  let start: string | null = null;
  let end: string | null = null;
  if (draft.on) {
    const window = checkWindow(draft.window);
    if (!window.ok) problems.window = window.problem;
    else ({ start, end } = window);
  }
  const reason = checkReason(draft.reason, problems);
  if (Object.keys(problems).length > 0) return { kind: "invalid", problems };
  return {
    kind: "ok",
    body: { date, body: { isAvailable: draft.on, startTime: start, endTime: end, reason } },
  };
}

// ── The worker's lock and the monthly maximum ───────────────────────────────

/** `true` for one of the three values a write may send. */
export function isEditAccess(value: string): value is AvailabilityEditAccess {
  return (AVAILABILITY_EDIT_ACCESS as readonly string[]).includes(value);
}

export function buildEditAccessEdit(
  stored: string | undefined,
  draft: { value: string; reason: string },
): AvailabilityBuild<AdminSetAvailabilityEditAccessRequest> {
  const problems: Problems = {};
  if (!isEditAccess(draft.value)) problems.access = "required";
  const reason = checkReason(draft.reason, problems);
  if (!problems.access && draft.value === stored) return { kind: "nothing" };
  if (Object.keys(problems).length > 0) return { kind: "invalid", problems };
  return { kind: "ok", body: { workerEditAccess: draft.value as AvailabilityEditAccess, reason } };
}

/** An empty box clears the maximum (`null`). */
export function buildMonthlyMaxEdit(
  stored: number | null | undefined,
  draft: { hours: string; reason: string },
): AvailabilityBuild<AdminSetAvailabilityMonthlyMaxRequest> {
  const problems: Problems = {};
  const raw = draft.hours.trim();
  let value: number | null = null;
  if (raw) {
    const n = parseHours(raw);
    if (n === null || !isMonthlyMax(n)) problems.monthlyMax = "monthlyMaxInvalid";
    else value = n;
  }
  const reason = checkReason(draft.reason, problems);
  if (!problems.monthlyMax && value === (stored ?? null)) return { kind: "nothing" };
  if (Object.keys(problems).length > 0) return { kind: "invalid", problems };
  return { kind: "ok", body: { monthlyMaxHours: value, reason } };
}

// ── Refusals ────────────────────────────────────────────────────────────────

export type AvailabilityErrorKey =
  | "reasonRequired"
  | "baseNotSet"
  | "windowPartial"
  | "windowOrder"
  | "windowLength"
  | "windowNotAllowed"
  | "hoursRequired"
  | "hoursInvalid"
  | "hoursNotAllowed"
  | "hoursDuplicate"
  | "dayInvalid"
  | "noAvailableDay"
  | "datePast"
  | "exceptionNotFound"
  | "editAccessInvalid"
  | "monthlyMaxInvalid"
  | "workerNotFound";

const CODES: Record<string, { field: AvailabilityField | null; key: AvailabilityErrorKey }> = {
  reason_required: { field: "reason", key: "reasonRequired" },
  availability_base_not_set: { field: null, key: "baseNotSet" },
  availability_window_required: { field: "window", key: "windowPartial" },
  availability_window_invalid: { field: "window", key: "windowOrder" },
  availability_window_out_of_range: { field: "window", key: "windowLength" },
  availability_window_not_allowed: { field: "window", key: "windowNotAllowed" },
  availability_hours_required: { field: "hours", key: "hoursRequired" },
  availability_hours_invalid: { field: "hours", key: "hoursInvalid" },
  availability_hours_not_allowed: { field: "hours", key: "hoursNotAllowed" },
  availability_hours_duplicate_day: { field: null, key: "hoursDuplicate" },
  availability_day_invalid: { field: null, key: "dayInvalid" },
  availability_no_available_day: { field: null, key: "noAvailableDay" },
  availability_date_in_past: { field: "date", key: "datePast" },
  availability_exception_not_found: { field: null, key: "exceptionNotFound" },
  availability_edit_access_invalid: { field: "access", key: "editAccessInvalid" },
  availability_monthly_max_invalid: { field: "monthlyMax", key: "monthlyMaxInvalid" },
  worker_not_found: { field: null, key: "workerNotFound" },
};

/**
 * A `{ error }` code from any of the eight admin routes (§6) → its message key and
 * the field it belongs beside (`null` = form-wide). Unknown codes answer `null`,
 * so the caller falls through to problem-details, the bare 403, then generic.
 */
export function availabilityErrorKey(
  code: string | null | undefined,
): { field: AvailabilityField | null; key: AvailabilityErrorKey } | null {
  return code ? (CODES[code] ?? null) : null;
}
