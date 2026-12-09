import { describe, expect, it } from "vitest";
import { day } from "@/lib/tasks/detail/fixtures";
import { bookingSite, daySite, mapLink } from "@/lib/tasks/detail/site-location";

/**
 * task-lifecycle.md §0l (2026-10-06): every day carries `siteLat`/`siteLng`, exactly
 * the point check-in tests (a walk-in order's own coordinates, else the property's),
 * and `propertyAddress`. `null` is never (0,0). A deleted booking or property keeps
 * its address and loses its point. A walk-in day's address is a placeholder.
 */
const BERLIN = { siteLat: 52.521918, siteLng: 13.413215 };
const PLACEHOLDER = "Manual order — address per order";

describe("daySite", () => {
  it("has a point and the street on an ordinary day", () => {
    expect(daySite(day({ ...BERLIN, propertyAddress: "Alexanderplatz 1, 10178 Berlin" }), false)).toEqual({
      kind: "point",
      point: { lat: 52.521918, lng: 13.413215 },
      address: "Alexanderplatz 1, 10178 Berlin",
    });
  });

  it("reads a walk-in order's pin back, without the placeholder as its street", () => {
    expect(daySite(day({ ...BERLIN, propertyAddress: PLACEHOLDER }), true)).toEqual({
      kind: "point",
      point: { lat: 52.521918, lng: 13.413215 },
      address: null,
    });
  });

  it("never shows the placeholder even while the walk-in flag is not known yet", () => {
    expect(daySite(day({ ...BERLIN, propertyAddress: PLACEHOLDER }), null)).toMatchObject({ address: null });
  });

  it("keeps the street of a deleted booking or property, which has no point", () => {
    expect(
      daySite(day({ siteLat: null, siteLng: null, propertyAddress: "Torstraße 88, 10119 Berlin" }), false),
    ).toEqual({ kind: "addressOnly", address: "Torstraße 88, 10119 Berlin" });
  });

  it("has nothing when the day has no location at all", () => {
    expect(daySite(day({ siteLat: null, siteLng: null, propertyAddress: null }), false)).toEqual({ kind: "none" });
    expect(daySite(day({ siteLat: null, siteLng: null, propertyAddress: PLACEHOLDER }), true)).toEqual({
      kind: "none",
    });
  });

  it("treats a half point, or a field the read did not carry, as no point", () => {
    expect(daySite(day({ siteLat: 52.5, siteLng: null, propertyAddress: null }), false)).toEqual({ kind: "none" });
    expect(daySite(day({}), false)).toEqual({ kind: "none" });
  });

  it("keeps a real point at zero, which null would never be", () => {
    expect(daySite(day({ siteLat: 0, siteLng: 0, propertyAddress: null }), false)).toMatchObject({
      kind: "point",
      point: { lat: 0, lng: 0 },
    });
  });
});

describe("bookingSite", () => {
  it("is one site when every day shares it, so it is shown once", () => {
    const days = [day({ id: "a", ...BERLIN }), day({ id: "b", ...BERLIN })];
    expect(bookingSite(days, true)).toEqual({
      kind: "same",
      site: { kind: "point", point: { lat: 52.521918, lng: 13.413215 }, address: null },
    });
  });

  it("varies when the days disagree, so each day shows its own", () => {
    const days = [day({ id: "a", ...BERLIN }), day({ id: "b", siteLat: null, siteLng: null, propertyAddress: "X 1" })];
    expect(bookingSite(days, false)).toEqual({ kind: "varies" });
  });

  it("is none for a booking with no days", () => {
    expect(bookingSite([], false)).toEqual({ kind: "same", site: { kind: "none" } });
  });
});

describe("mapLink", () => {
  it("opens OpenStreetMap on the pin", () => {
    expect(mapLink({ lat: 52.521918, lng: 13.413215 })).toBe(
      "https://www.openstreetmap.org/?mlat=52.521918&mlon=13.413215#map=17/52.521918/13.413215",
    );
  });
});
