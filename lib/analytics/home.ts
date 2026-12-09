import type { AdminHomeTotals } from "@/lib/types/analytics.types";

/**
 * The admin home's four counters as the tiles show them (`analytics-and-hours.md` §7).
 *
 * `totals.owners` counts every owner-side login (BOSS, MANAGER, PROPERTY_ADMIN)
 * **plus the walk-in owner** — the technical account phone orders are filed under.
 * The guide: "Subtract one if you show it as owners". Never below zero: an empty
 * system, or one where that account is gone, must not read `-1`.
 */
export function homeTileValue(key: keyof AdminHomeTotals, totals: AdminHomeTotals | null | undefined): number {
  const raw = totals?.[key] ?? 0;
  if (key === "owners") return Math.max(0, raw - 1);
  return raw;
}
