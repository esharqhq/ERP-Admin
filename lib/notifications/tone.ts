// lib/notifications/tone.ts

import type { NotificationType } from "@/lib/types/notification.types";

export type NotificationTone = "critical" | "warning";

/**
 * Which bell rows carry an urgency mark — F-07 ·8's two staffing rungs and the
 * withdrawn contract, nothing else. Every other row stays plain: marking many kinds
 * would teach the admin to ignore the mark.
 *
 * - **83 `TaskStaffingCritical`** — short-handed under six hours to start; the
 *   backend also opens an Urgent support ticket.
 * - **82 `TaskStaffingWarning`** — short-handed under 24 hours.
 * - **19 `TaskUnderstaffed`** — retired on 2026-09-22 (no emitter, never
 *   reused), but real inboxes still hold its rows, and it meant the same thing.
 *
 * - **88 `UnsignedContractWithdrawn`** — a contract nobody signed went back to a
 *   draft at its deadline (2026-12-07, contract-lifecycle.md §7.9). The subject is
 *   uncovered until an admin resends it, and nothing else will prompt one to.
 *
 * ⚠ 82 is not a guaranteed precursor to 83 (`notification-bell.md`, F-07 ·8):
 * a day can skip straight to 83, so the two are marked independently.
 */
export function notificationTone(type: NotificationType): NotificationTone | null {
  switch (type) {
    case "TaskStaffingCritical":
      return "critical";
    case "TaskStaffingWarning":
    case "TaskUnderstaffed":
    case "UnsignedContractWithdrawn":
      return "warning";
    default:
      return null;
  }
}
