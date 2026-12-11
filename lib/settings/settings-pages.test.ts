import { describe, expect, it } from "vitest";
import { resolveRouteGate } from "@/lib/nav-items";
import {
  SETTINGS_PAGES,
  canOpenSettingsPage,
  firstSettingsPage,
  settingsEntryGrants,
} from "@/lib/settings/settings-pages";

describe("firstSettingsPage", () => {
  it("sends a lookup-only admin to the first lookup page they can open", () => {
    expect(firstSettingsPage(new Set(["city:create"]))).toBe("/dashboard/settings/countries");
    expect(firstSettingsPage(new Set(["nationality:update", "city:update"]))).toBe(
      "/dashboard/settings/nationalities",
    );
  });

  it("follows the nav order", () => {
    expect(firstSettingsPage(new Set(["system:audit:read", "admin:list"]))).toBe("/dashboard/settings/admins");
    expect(firstSettingsPage(new Set(["system:audit:read", "profession:create"]))).toBe(
      "/dashboard/settings/professions",
    );
  });

  it("still reaches the presets page, which has no nav entry", () => {
    expect(firstSettingsPage(new Set(["system:permission:read"]))).toBe("/dashboard/settings/admins/presets");
  });

  it("sends a worker-list holder to Availability", () => {
    expect(firstSettingsPage(new Set(["worker:list"]))).toBe("/dashboard/settings/availability");
  });

  it("never answers with General, and gives null for an admin with no settings page", () => {
    expect(firstSettingsPage(new Set(["system:settings:read"]))).toBeNull();
    expect(firstSettingsPage(new Set(["task:list_any"]))).toBeNull();
  });
});

describe("canOpenSettingsPage", () => {
  it("opens an anyOf page on any one of its grants", () => {
    const countries = SETTINGS_PAGES.find((p) => p.href === "/dashboard/settings/countries");
    expect(countries && canOpenSettingsPage(countries, new Set(["city:update"]))).toBe(true);
    expect(countries && canOpenSettingsPage(countries, new Set(["worker:read"]))).toBe(false);
  });
});

describe("the sidebar's Settings entry", () => {
  it("opens for every grant that opens some settings page", () => {
    const grants = settingsEntryGrants();
    for (const g of [
      "system:settings:read",
      "admin:list",
      "system:permission:read",
      "system:audit:read",
      "profession:create",
      "property_category:update",
      "nationality:update",
      "worker_doc_type:update",
      "country:create",
      "city:create",
      "worker:list",
    ]) {
      expect(grants, g).toContain(g);
    }
  });

  it("gates /dashboard/settings on that same union, without duplicates", () => {
    const gate = resolveRouteGate("/dashboard/settings");
    expect(gate?.anyOf).toEqual(settingsEntryGrants());
    expect(new Set(settingsEntryGrants()).size).toBe(settingsEntryGrants().length);
  });
});
