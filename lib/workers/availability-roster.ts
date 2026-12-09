/**
 * Settings → Availability: one worker's availability at a time, picked from a
 * roster (`f-04b-worker-availability.md` §7). The rules live here so they are
 * tested: what the roster asks the worker list for, and what the system-wide
 * "workers may edit their own availability" setting reads as.
 *
 * ⚠ There is no route that answers many workers' availability at once. The roster
 * is the ordinary worker list (`worker:list`); a worker's days are read only when
 * they are picked (`worker:read`), by the same card Worker Detail shows.
 */
import type { SystemSettingDto } from "@/lib/services/setting.service";
import { AVAILABILITY_WORKER_EDIT } from "@/lib/settings/setting-errors";
import type { WorkerListQuery } from "@/lib/types/worker.types";

export const ROSTER_PAGE_SIZE = 50;

const DAY = /^(\d{4})-(\d{2})-(\d{2})$/;

/** A real calendar day as `YYYY-MM-DD`, or `null` — a hand-edited URL must not reach the API. */
export function rosterDay(raw: string | null | undefined): string | null {
  const m = raw ? DAY.exec(raw.trim()) : null;
  if (!m) return null;
  const [, y, mo, d] = m.map(Number) as unknown as [number, number, number, number];
  const date = new Date(Date.UTC(y, mo - 1, d));
  return date.getUTCFullYear() === y && date.getUTCMonth() === mo - 1 && date.getUTCDate() === d
    ? raw!.trim()
    : null;
}

/** The URL's page, as the 1-based page the server takes. */
export function rosterPage(raw: string | null | undefined): number {
  const n = Number(raw);
  return Number.isInteger(n) && n >= 1 ? n : 1;
}

/**
 * The worker list request behind the roster: by name, A–Z, and narrowed to the
 * workers who said they can work on `availableOn` when one is picked.
 *
 * ⚠ `availableOn` never matches a worker with no schedule — unknown is not
 * unavailable — and it recommends, it does not gate (worker.types `availableOn`).
 */
export function rosterQuery(input: {
  search?: string | null;
  availableOn?: string | null;
  page?: number;
}): WorkerListQuery {
  const query: WorkerListQuery = {
    page: input.page && input.page >= 1 ? input.page : 1,
    pageSize: ROSTER_PAGE_SIZE,
    sortBy: "fullName",
    dir: "Asc",
  };
  const search = input.search?.trim();
  if (search) query.search = search;
  const day = rosterDay(input.availableOn);
  if (day) query.availableOn = day;
  return query;
}

/**
 * The system-wide switch, `availability.worker_edit.enabled` (§7.1). It starts
 * `"true"`, and only `true` / `false` are accepted, in any capitals.
 * - `unset`: the row is missing from the list — the server's default, on, applies.
 * - `odd`: a value that is neither (stored before the server checked); shown, not guessed.
 */
export type WorkerEditSetting =
  | { kind: "on" }
  | { kind: "off" }
  | { kind: "unset" }
  | { kind: "odd"; value: string };

export function workerEditSetting(settings: SystemSettingDto[] | null | undefined): WorkerEditSetting {
  const row = settings?.find((s) => s.key === AVAILABILITY_WORKER_EDIT);
  if (!row) return { kind: "unset" };
  const v = row.value.trim().toLowerCase();
  if (v === "true") return { kind: "on" };
  if (v === "false") return { kind: "off" };
  return { kind: "odd", value: row.value };
}

/** Whether workers may edit their own availability under the setting alone. */
export function workersMayEdit(setting: WorkerEditSetting): boolean | null {
  if (setting.kind === "odd") return null;
  return setting.kind !== "off";
}
