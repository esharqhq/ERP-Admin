/**
 * A worker's declared schedule.
 *
 * Guide: `f-04b-worker-availability.md` (Revision 2026-11-25). The admin routes
 * are `api/admin/workers/{workerId}/availability` and mirror the worker's own six
 * calls — `worker:read` to read, `worker:profile:update_any` to write, and
 * **every write needs a `reason`** (missing or blank ⇒ `400 reason_required`).
 *
 * ⚠ **Only a day's tick is enforced.** Since 2026-09-16 a day the worker marked off
 * is hidden from their job board and refused at the join doors
 * (`worker_unavailable_on_date`). The window, the hours and the monthly maximum are
 * never checked against a task (guide §8).
 *
 * **Each day that is on has its hours, and may have a window** (since 2026-11-25):
 * hours are 1 to 12 in half-hour steps; the start/end window is optional, both
 * times or neither, and **neither means the whole day**. A one-off date carries an
 * optional window and no hours.
 */

/** `Base` — inherited. `Worker` / `Admin` — hand-set by that party. */
export type AvailabilitySource = "Base" | "Worker" | "Admin";

/** One ticked day's hours on the base template. */
export interface AvailabilityDayHoursDto {
  dayOfWeek: string;
  hours: number;
}

/**
 * The **template** that fills the seven weekday rows — never an answer for a date.
 * Fill a template form from `availableDays` and `dayHours`, never from `days`.
 */
export interface AvailabilityBaseDto {
  /** `"HH:mm:ss"`, or `null` when the template has no window (the whole day). */
  startTime: string | null;
  endTime: string | null;
  availableDays: string[];
  dayHours: AvailabilityDayHoursDto[];
}

/** One of the seven weekday rows. Always all seven, Monday-first, once a base exists. */
export interface AvailabilityDayDto {
  /** `"Monday"` … `"Sunday"`. */
  dayOfWeek: string;
  isAvailable: boolean;
  /**
   * `null` on a day that is off, **and on a day that is on with no window** — that
   * day is open the whole day, not unknown.
   */
  startTime: string | null;
  endTime: string | null;
  source: AvailabilitySource;
  /** 1–12 in half-hour steps on a day that is on; `null` exactly when the day is off. */
  hours: number | null;
}

/**
 * A dated override. It beats the weekday row **in either direction** — it can
 * close a normally-open day or add hours to a normally-closed one.
 *
 * ⚠ **No `source` field.** An exception carries `setByAdmin` instead, so it
 * resolves to `Admin` or `Worker` and can never be `Base`. See
 * `lib/workers/availability.ts`.
 */
export interface AvailabilityExceptionDto {
  /** `YYYY-MM-DD`. */
  date: string;
  isAvailable: boolean;
  startTime: string | null;
  endTime: string | null;
  setByAdmin: boolean;
  createdAt: string;
  updatedAt: string | null;
}

export interface AvailabilityDto {
  base: AvailabilityBaseDto | null;
  days: AvailabilityDayDto[];
  /**
   * Bounded by the `from`/`to` query — **exceptions only**; the base and the seven
   * days always come back in full. Default window is today … +90 days, so a read
   * of a past week must pass explicit bounds or it gets none.
   */
  exceptions: AvailabilityExceptionDto[];
  /**
   * `false` means **no base row at all**, with `days` empty.
   *
   * ⚠ Absence is *unknown*, not *unavailable* — the same rule `?availableOn=`
   * follows, and it must not be drawn as "closed". `register-merge` made
   * registration write the base and all seven days, so this should be unreachable
   * for anyone who registered since; it is modelled because the guide still
   * documents it and old rows may predate that.
   */
  isSet: boolean;
  /** Sum of the hours of the days that are on; `null` for a worker with no week, never `0`. */
  weeklyHours: number | null;
  /** The worker's stated monthly maximum, set by an admin. Shown only; nothing counts against it. */
  monthlyMaxHours: number | null;
  /** The admin's choice for this worker. Open set: render an unknown value, do not crash. */
  workerEditAccess: "FollowSetting" | "MayEdit" | "MayNot" | (string & {});
  /** Whether **the worker** may edit now — never about the caller; an admin is never locked. */
  workerMayEdit: boolean;
}

/** The admin's per-worker choice (`f-04b` §7.1). Open on the read; these three on a write. */
export const AVAILABILITY_EDIT_ACCESS = ["FollowSetting", "MayEdit", "MayNot"] as const;
export type AvailabilityEditAccess = (typeof AVAILABILITY_EDIT_ACCESS)[number];

/**
 * The admin write bodies (`f-04b` §7): the worker's bodies plus `reason`, which every
 * admin write needs (`400 reason_required`). Times go as `"HH:mm:ss"`; a window is
 * both times or neither (`null` = the whole day).
 */
export interface AdminSetAvailabilityBaseRequest {
  availableDays: string[];
  /** One entry per ticked day, no other day, no day twice. */
  dayHours: AvailabilityDayHoursDto[];
  startTime: string | null;
  endTime: string | null;
  reason: string;
}

/** Off: no hours and no times. On: `hours` required, the window optional. */
export interface AdminSetAvailabilityDayRequest {
  isAvailable: boolean;
  hours: number | null;
  startTime: string | null;
  endTime: string | null;
  reason: string;
}

/** A dated override: a tick and an optional window, **no hours**. */
export interface AdminSetAvailabilityExceptionRequest {
  isAvailable: boolean;
  startTime: string | null;
  endTime: string | null;
  reason: string;
}

/** The body of the two `DELETE`s (day reset, exception removal). */
export interface AdminAvailabilityReasonRequest {
  reason: string;
}

export interface AdminSetAvailabilityEditAccessRequest {
  workerEditAccess: AvailabilityEditAccess;
  reason: string;
}

/** 1–400 in half-hour steps; `null` clears it. */
export interface AdminSetAvailabilityMonthlyMaxRequest {
  monthlyMaxHours: number | null;
  reason: string;
}
