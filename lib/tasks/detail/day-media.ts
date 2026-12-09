import { getApiErrorCode } from "@/lib/http/api-error";
import { isPermissionDenied } from "@/lib/onboarding/errors";
import { normalizeStatus, type TaskItemDto, type TaskMediaListItem } from "@/lib/types/task.types";
import { canonicalTaskStatus } from "@/lib/tasks/status-vocab";

/**
 * The team's photos on the Task Detail day panel — `GET /api/tasks/{taskId}/media`
 * (`task:media:read_any`; `task-lifecycle.md` §5e).
 *
 * Why the page shows them at all: on a walk-in order's day nobody can accept or
 * reject (`GT_WalkInComplaintDoorsUnreachable`), so the admin reading the
 * Before/After pictures here is the only human look the work gets before the
 * 5-hour auto-accept or a force-close (§0d).
 */

/**
 * Whether the day can have photos worth a section. A `Pending` day has nobody
 * on site yet and a `Cancelled` one never ran (a day cancels only before it
 * starts, §0d) — both would only ever show "no photos". An unknown state shows
 * the section: hiding evidence on a state we cannot read is the worse error.
 */
export function showsDayMedia(task: Pick<TaskItemDto, "status">): boolean {
  const state = canonicalTaskStatus(task.status);
  return state !== "pending" && state !== "cancelled";
}

export type DayMediaGroupKey = "before" | "after" | "video" | "other";

export interface DayMediaGroup {
  key: DayMediaGroupKey;
  items: TaskMediaListItem[];
}

const ORDER: DayMediaGroupKey[] = ["before", "after", "video", "other"];

/**
 * `type` is `"Before"` | `"After"` | `"Video"` on the wire, read case-insensitively.
 * Never treated as exhaustive: a fourth value lands in `other` rather than
 * vanishing. A clip uploaded under Before/After stays in that group — the grid
 * already plays video tiles.
 */
function groupKey(m: TaskMediaListItem): DayMediaGroupKey {
  switch (normalizeStatus(m.type)) {
    case "before":
      return "before";
    case "after":
      return "after";
    case "video":
      return "video";
    default:
      return "other";
  }
}

/**
 * Before → After → Video → anything else, empty groups dropped, each group
 * oldest upload first (the order the team took them). An empty list gives `[]`.
 */
export function groupDayMedia(items: readonly TaskMediaListItem[]): DayMediaGroup[] {
  const byKey = new Map<DayMediaGroupKey, TaskMediaListItem[]>();
  for (const m of items) {
    const k = groupKey(m);
    const list = byKey.get(k) ?? [];
    list.push(m);
    byKey.set(k, list);
  }
  return ORDER.filter((k) => byKey.has(k)).map((key) => ({
    key,
    items: [...(byKey.get(key) ?? [])].sort((a, b) => a.uploadedAt.localeCompare(b.uploadedAt)),
  }));
}

export type DayMediaErrorKind = "notFound" | "forbidden" | "generic";

/**
 * Why the photos did not load (§5e, "Read"):
 * - `notFound`: the day is gone. An admin gets `404 { error: "task_not_found" }`
 *   (owners and workers get an empty 403 instead; that is not us).
 * - `forbidden`: an empty-bodied 403, so the grant was withdrawn after the
 *   permissions this page rendered with.
 * - `generic`: anything else, worth a retry.
 * Only `generic` offers "Try again": the other two answers will not change.
 */
export function dayMediaErrorKind(err: unknown): DayMediaErrorKind {
  if (isPermissionDenied(err)) return "forbidden";
  if (getApiErrorCode(err) === "task_not_found") return "notFound";
  return "generic";
}

/** TanStack `retry`: one silent retry for a generic failure, none for an answer that will not change. */
export function retriesDayMedia(failureCount: number, err: unknown): boolean {
  return failureCount < 1 && dayMediaErrorKind(err) === "generic";
}
