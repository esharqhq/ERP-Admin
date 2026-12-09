/**
 * FND-1 configurable lookups.
 *
 * Country and City are referenced by:
 * - **owners** — the owner's own `countryId`/`cityId` (owner-location-model,
 *   2026-08-13), which the Owners table filters on. It replaced F-02 #4's
 *   company-city filter; the company now carries a plain `registrationAddress`.
 * - **properties** — optional `countryId`/`cityId` since F-07 ·9b (2026-09-23,
 *   `f-02c-property-rework.md` §4.1a): the create/edit dialogs pick the pair and
 *   property detail shows it (`PropertyDto.country`/`.city`, a `LocationRefDto`).
 * - **workers** — service location (F-04a).
 */

/**
 * The full admin-facing category, from `GET /api/property-categories`.
 *
 * The read is open to **any authenticated user** — it carries no
 * `[RequirePermission]`. Only the mutations are gated (`property_category:create`
 * 160001 / `property_category:update` 160002, both SUPER_ADMIN).
 */
export interface PropertyCategoryDto {
  id: string;
  /** Immutable after creation — `PUT` silently ignores it. Unique; a clash is `400 code_exists`. */
  code: string;
  nameDe: string;
  nameEn: string;
  /** Free-text icon name, max 100 chars. Admin-authored, so never assume a fixed set. */
  icon: string | null;
  color: string | null;
  description: string | null;
  isActive: boolean;
}

/**
 * The slim projection `PropertyDto.category` carries — deliberately **not** the
 * full DTO above. Note what is missing: `icon`, `color`, `description` and
 * `isActive`. A screen that wants a category's colour or icon must resolve it
 * against the categories list; it cannot read it off a property.
 */
export interface PropertyCategoryRefDto {
  id: string;
  code: string;
  nameDe: string;
  nameEn: string;
}

/** Body for `POST /api/property-categories` (`property_category:create`, 160001). */
export interface CreatePropertyCategoryRequest {
  /** Unique and **immutable once created** — a clash is `400 code_exists`. Max 50. */
  code: string;
  nameDe: string;
  nameEn: string;
  icon: string | null;
  color: string | null;
  description: string | null;
}

/**
 * Body for `PUT /api/property-categories/{id}` (`property_category:update`, 160002).
 *
 * Every field is nullable and **null leaves the value unchanged** — this is a
 * patch, not a replace. `code` is absent by design: it cannot be edited, and
 * sending it is silently ignored rather than refused.
 *
 * `isActive: false` is the **only** way to retire a category. There is no
 * DELETE route: a category is deactivated, never deleted, so that the
 * properties already pointing at it keep resolving.
 */
export interface UpdatePropertyCategoryRequest {
  nameDe?: string | null;
  nameEn?: string | null;
  icon?: string | null;
  color?: string | null;
  description?: string | null;
  isActive?: boolean | null;
}

// ── Country and City (FND-1 §5.2–5.3, admin CRUD §6.3–6.5) ──

/**
 * `GET /api/countries`. **Public** — no token needed since 2026-08-17 (the
 * registration forms read it). Active rows only unless `includeInactive=true`,
 * which the server honours only for a caller holding `country:update`.
 *
 * ⚠ Seeded with Germany (`DE`) and Austria (`AT`) **today**. Do not build against
 * that count or those codes: this is reference data an admin can add to, and a
 * hard-coded enumeration of it is the trap that has already cost this app twice.
 */
export interface CountryDto {
  id: string;
  code: string;
  nameDe: string;
  nameEn: string;
  currencyCode: string;
  isActive: boolean;
}

/**
 * `GET /api/countries/{countryId}/cities`. **Public**, like the countries list;
 * `includeInactive` is honoured only for `city:update`.
 *
 * ⚠ **There is no flat "all cities" endpoint.** Cities are always fetched scoped
 * to a country, which is why a city filter needs a country control beside it. An
 * unknown `countryId` is `404 country_not_found`.
 *
 * City has **no `code`** — it is referenced by id. Uniqueness is
 * `(countryId, nameEn)` rather than global, so two countries may each hold a city
 * of the same name and the id is the only safe identity.
 */
export interface CityDto {
  id: string;
  countryId: string;
  nameDe: string;
  nameEn: string;
  isActive: boolean;
}

/**
 * Body for `POST /api/countries` (`country:create`, 160011). The server trims and
 * upper-cases `code` and `currencyCode`; `code` is exactly 2 and immutable once
 * created, `currencyCode` exactly 3 (ISO 4217). A taken code — deactivated rows
 * included — is `400 code_exists`.
 */
export interface CreateCountryRequest {
  code: string;
  nameDe: string;
  nameEn: string;
  currencyCode: string;
}

/**
 * Body for `PUT /api/countries/{id}` (`country:update`, 160012). A patch: an
 * omitted field keeps its value. `code` is not accepted. `isActive` is the only
 * lifecycle lever — there is no DELETE. An unknown id is a `404` with **no body**.
 *
 * The guide only names this body (`fnd-1` §6); the fields are from the swagger
 * and `contract-fields.txt`.
 */
export interface UpdateCountryRequest {
  nameDe?: string;
  nameEn?: string;
  currencyCode?: string;
  isActive?: boolean;
}

/**
 * Body for `POST /api/countries/{countryId}/cities` (`city:create`, 160021). The
 * country comes from the route. `(countryId, nameEn)` is unique: a clash is
 * `400 name_exists`; an unknown country `404 country_not_found`.
 */
export interface CreateCityRequest {
  nameDe: string;
  nameEn: string;
}

/**
 * Body for `PUT /api/cities/{id}` (`city:update`, 160022). A patch; a city can
 * never move to another country. A rename onto a taken English name in the same
 * country is `400 name_exists`; an unknown id a `404` with no body.
 */
export interface UpdateCityRequest {
  nameDe?: string;
  nameEn?: string;
  isActive?: boolean;
}
