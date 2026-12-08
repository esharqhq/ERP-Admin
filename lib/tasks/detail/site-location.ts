import type { TaskItemDto } from "@/lib/types/task.types";

/**
 * Where a day's work is — task-lifecycle.md §0l (2026-10-06).
 *
 * `siteLat`/`siteLng` are **exactly the point check-in tests**: a walk-in order's own
 * coordinates, otherwise the property's. They are how an admin reads a walk-in
 * order's pin back at all — the order's coordinates are returned by nothing else
 * (`f-02b-6` §4.2), and they still cannot be edited: a wrong pin means cancelling and
 * re-filing, or cloning.
 */

export interface SitePoint {
  lat: number;
  lng: number;
}

export type SiteFact =
  /** A pin, and the street when there is a real one (never on a walk-in day). */
  | { kind: "point"; point: SitePoint; address: string | null }
  /** A deleted booking or property: it keeps its street, its point goes `null`. */
  | { kind: "addressOnly"; address: string }
  /** No location at all — check-in on this day answers `geofence_target_missing`. */
  | { kind: "none" };

/**
 * ⚠ The server's placeholder on every walk-in day. The walk-in flag is what decides,
 * but it is unknown until the walk-in owner has loaded; matching the sentence too
 * keeps it from flashing up as a street in the meantime.
 */
const WALK_IN_PLACEHOLDER = "Manual order — address per order";

export function daySite(
  task: Pick<TaskItemDto, "siteLat" | "siteLng" | "propertyAddress">,
  walkIn: boolean | null,
): SiteFact {
  const raw = task.propertyAddress?.trim() || null;
  const address = walkIn === true || raw === WALK_IN_PLACEHOLDER ? null : raw;

  const { siteLat: lat, siteLng: lng } = task;
  // `null` never means (0,0) — but a real 0 is a real coordinate, so test the type.
  if (isCoordinate(lat) && isCoordinate(lng)) {
    return { kind: "point", point: { lat, lng }, address };
  }
  return address ? { kind: "addressOnly", address } : { kind: "none" };
}

function isCoordinate(v: number | null | undefined): v is number {
  return typeof v === "number" && Number.isFinite(v);
}

export type BookingSite = { kind: "same"; site: SiteFact } | { kind: "varies" };

/**
 * One site for the whole booking when every day has the same one — then it is shown
 * once, on the booking, rather than repeated on every day. In practice it always is
 * (one property, or one walk-in order); a booking whose days disagree shows each
 * day's own on the day.
 */
export function bookingSite(
  tasks: Pick<TaskItemDto, "siteLat" | "siteLng" | "propertyAddress">[],
  walkIn: boolean | null,
): BookingSite {
  if (tasks.length === 0) return { kind: "same", site: { kind: "none" } };
  const sites = tasks.map((t) => daySite(t, walkIn));
  const key = JSON.stringify(sites[0]);
  return sites.every((s) => JSON.stringify(s) === key)
    ? { kind: "same", site: sites[0] }
    : { kind: "varies" };
}

/** The pin on OpenStreetMap, the same provider as the in-page map. */
export function mapLink(point: SitePoint): string {
  const { lat, lng } = point;
  return `https://www.openstreetmap.org/?mlat=${lat}&mlon=${lng}#map=17/${lat}/${lng}`;
}
