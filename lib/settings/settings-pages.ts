/**
 * Every settings page, in the sub-nav's order, with the grant that shows it — the
 * one list three places read, so they can never drift apart again:
 *
 * - the settings sub-nav (`components/settings/settings-nav.tsx`), which draws the
 *   `inNav` entries an admin can open;
 * - the sidebar's Settings entry (`lib/nav-items.ts`), whose `anyOf` is the union
 *   of every page's grants — before 2026-12-11 it knew five, so an admin holding
 *   only lookup grants (countries, nationalities, document types) had no Settings
 *   link at all;
 * - the General page, which sends an admin without `system:settings:read` to the
 *   first page here they can open.
 *
 * Each gate is what the sub-nav shows the entry on. Where that is narrower than the
 * page's own route gate (`EXTRA_ROUTE_GATES`) it is deliberate and documented
 * beside the entry.
 */

/** The Countries pages' gate — any one of the four FND-1 country/city write grants. */
export const COUNTRY_PAGE_GRANTS: string[] = ["country:create", "country:update", "city:create", "city:update"];

export type SettingsGate = { permission: string; anyOf?: never } | { anyOf: string[]; permission?: never };

export interface SettingsPage {
  href: string;
  /** Under `nav.*`. Absent for a page with no sub-nav entry. */
  labelKey?: string;
  gate: SettingsGate;
  /** Drawn in the sub-nav; a page without it is still a fallback target. */
  inNav: boolean;
  /** Matches only its exact URL (General), not the URLs under it. */
  exact?: boolean;
}

export const SETTINGS_GENERAL = "/dashboard/settings";

export const SETTINGS_PAGES: SettingsPage[] = [
  { href: SETTINGS_GENERAL, labelKey: "general", gate: { permission: "system:settings:read" }, inNav: true, exact: true },
  { href: "/dashboard/settings/admins", labelKey: "admins", gate: { permission: "admin:list" }, inNav: true },
  // No sub-nav entry: reached from the admins page. Still where a role-reader lands.
  { href: "/dashboard/settings/admins/presets", gate: { permission: "system:permission:read" }, inNav: false },
  { href: "/dashboard/settings/professions", labelKey: "professions", gate: { permission: "profession:create" }, inNav: true },
  // Gated on :update rather than :create — update is what the deactivate toggle
  // needs, and it is also what makes the inactive rows visible at all.
  {
    href: "/dashboard/settings/property-categories",
    labelKey: "propertyCategories",
    gate: { permission: "property_category:update" },
    inNav: true,
  },
  // Gated on :update, as property categories.
  { href: "/dashboard/settings/nationalities", labelKey: "nationalities", gate: { permission: "nationality:update" }, inNav: true },
  // Gated on :update, as above: it is what shows the switched-off types.
  { href: "/dashboard/settings/document-types", labelKey: "docTypes", gate: { permission: "worker_doc_type:update" }, inNav: true },
  // Any of the four, as the page's own gate: a city grant alone must reach a
  // country to add a city to it.
  { href: "/dashboard/settings/countries", labelKey: "countries", gate: { anyOf: COUNTRY_PAGE_GRANTS }, inNav: true },
  // The page loads the worker list; the switch on it has its own settings grants.
  { href: "/dashboard/settings/availability", labelKey: "availabilitySettings", gate: { permission: "worker:list" }, inNav: true },
  { href: "/dashboard/settings/audit", labelKey: "auditLog", gate: { permission: "system:audit:read" }, inNav: true },
];

export function canOpenSettingsPage(page: SettingsPage, permissions: ReadonlySet<string>): boolean {
  return page.gate.anyOf
    ? page.gate.anyOf.some((p) => permissions.has(p))
    : permissions.has(page.gate.permission);
}

/**
 * Where the General page sends an admin who cannot read it: the first page in
 * nav order they can open, or `null` (General then shows its own empty state).
 */
export function firstSettingsPage(permissions: ReadonlySet<string>): string | null {
  const page = SETTINGS_PAGES.find((p) => p.href !== SETTINGS_GENERAL && canOpenSettingsPage(p, permissions));
  return page?.href ?? null;
}

/** Every grant that opens some settings page, once each — the sidebar entry's `anyOf`. */
export function settingsEntryGrants(): string[] {
  const all = SETTINGS_PAGES.flatMap((p) => (p.gate.anyOf ? p.gate.anyOf : [p.gate.permission]));
  return [...new Set(all)];
}
