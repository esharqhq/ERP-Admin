# Countries and cities — admin management (WP15)

**Date:** 2026-12-09 · **Ledger:** `BACKEND-REVISIONS.md` §3 WP15 · **Contract:** `fnd-1-configurable-lookups.md`
(Revision 2026-11-29) §5–§8, with `contract-fields.txt` and the live swagger for the bodies the guide only names.
Backend `origin/main` `769e6e04`.

## 1. Intent

The panel is catching up with the backend. Admin create, edit and deactivate for countries and cities has been in
the contract since 2026-08-03 (FND-1 §6.3–6.5) and live since then. We never built it: the 2026-09-25 audit marked
the FND-1 row ❌ and opened WP15. Today the only way to add a city is a database edit, yet four things read
these lists:
- owner registration and the owner's location (`owner-location-model.md`);
- worker registration and the worker's location, which now **gates** which jobs a worker sees (F-07 ·9b);
- a property's location;
- the walk-in order's required `cityId`.

The screen is one more admin-managed lookup. It behaves like Nationalities, Skills, Property categories and Document
types, and it should look like them.

## 2. What the check found

- **Backend:** complete. Routes, permissions and refusals are in the guide; every route is in the live swagger.
- **Us:** missed. `lib/services/lookup.service.ts` is read-only. The audit log has no labels for `CountryCreated`,
  `CountryUpdated`, `CityCreated` and `CityUpdated`.
- **Guide gaps**, to record in ledger §5 (not blockers):
  1. The body of `PUT /api/countries/{id}` is only named. `guidance.md` admits this ("the edit body is named only").
     The swagger and `contract-fields.txt` give it: `nameDe?`, `nameEn?` (≤ 100), `currencyCode?` (exactly 3), `isActive?`.
  2. §3 still says every endpoint needs `[Authorize]`; §5 says the two country/city reads are public (since 08-17).
  3. It does not say which built-in roles hold `country:*` / `city:*`. (Answered from the seeder: SUPER_ADMIN only, so
     a partial set — say city grants without country ones — can only come from a custom role.)
  4. It does not say whether a country code must be letters (`CreateCountryDto.code` is only length 2..2).
  5. It does not mention that an edit with a blank name is **stored blank**. This is the same backend behaviour as
     `G_LookupUpdateAcceptsBlankName` on nationalities.
  6. §8 lists no refusal for a bad `currencyCode` on edit. The swagger lists no `400` on `PUT /api/countries/{id}`, but
     the length attribute will still answer problem-details.

## 3. Goals

- An admin with the grants can, from Settings:
  - list every country, including deactivated ones;
  - add a country (code, German name, English name, currency);
  - rename a country or change its currency;
  - deactivate and reactivate a country.
- On a country's own page they can see its cities, and add, rename, deactivate or reactivate one.
- Every picker in the panel picks up a change at once. That is the owner, worker and agency-request filters, the
  property and walk-in location field and the agency forms.
- Deactivating tells the admin what it does **not** do (§6.4).
- The audit log names the four new actions in both languages.

## 4. Non-goals

- Deleting anything. There is no delete route, by design.
- Moving a city to another country. `countryId` is immutable server-side.
- A city count per country on the list. There is no count field, and fetching every country's cities to count them is
  N requests for a cosmetic number.
- Labels for the other unlabelled lookup actions (`PropertyCategory*`, `Profession*`). Recorded in ledger §6 instead.
- Changing the existing Nationalities, Skills or Property category screens, or extracting a generic "lookup screen"
  out of them.
- **The sidebar's Settings entry** (`lib/nav-items.ts`). It is gated on five settings grants, none of them a lookup
  grant, and links to the General page. A custom role holding only lookup grants therefore gets no Settings link. This
  is already true for Nationalities and Document types, so it is a cross-screen fix. *Our call:* record it in ledger §6
  and leave it out of this work.
- **Offering deactivated locations in the owner, worker and agency-request filters.** They stay active-only, as today
  (`owners/page.tsx:166` also drops inactive rows itself). Consequence: once a city is deactivated, an admin can no
  longer filter the people who still have it. *Our call:* accepted for now and recorded in ledger §6 as a follow-up.
  Offering them would change three pages, and the server shows inactive rows only to holders of the `:update` grants.

## 5. Anti-goals

- A deactivate button that reads as if it blocks registration or hides the country's cities. It does neither (§6.4).
- A picker that keeps serving an hour-old list after an admin adds a city. All the location pickers cache for an hour
  today, and the current keys cannot be invalidated selectively (§7.3).
- A city-only admin bounced to `/forbidden` from a page the API would serve them.
- Hard-coding Germany or Austria anywhere.

## 6. Approaches

### 6.1 Considered

- **A — chosen by the user.** A countries list page plus a page per country. `/dashboard/settings/countries` is a
  DataTable like Nationalities. A row opens `/dashboard/settings/countries/[id]`, which shows the country's facts and
  its cities table. It follows the `settings/admins/[id]` precedent, every country has a URL, Back works, and each
  table is a full-width DataTable.
- **B — rejected.** One page, with the cities in a side `Sheet` opened from a country row. Switching countries is
  faster, but a table with its own dialogs inside a narrow sheet is cramped, and below 768px it fights the row-card rule.
- **C — dropped early.** One page with a country select above a cities table, and countries edited in a dialog.
  It hides countries behind a picker, and the country list becomes a second-class screen.

### 6.2 Countries page — `/dashboard/settings/countries`

```
Countries                                                     [+ New country]
The countries owners, workers and properties are placed in…

┌ Countries ─────────────────────────── [search]  [Status ▾] ┐
│ Name                 Code  Currency  Status                │
│ Germany              DE    EUR       ● Active      ✎  ⊘    │
│ Deutschland                                                │
│ Austria              AT    EUR       ● Active      ✎  ⊘    │
│ …  (row click → country page)                              │
└────────────────────────────────────────────────────────────┘
```

- Copy the Nationalities page shell:
  - `DataTable`, client mode, `useTableUrlState` with a `status` filter;
  - search over both names and the code;
  - row-cards below 768px;
  - the empty state with its one action;
  - deactivated rows dim (`opacity-60`).
- **Columns:**
  - name in the reading locale, with the other language underneath;
  - code and currency in `font-mono`;
  - one status `Badge`;
  - actions: Edit, then Deactivate or Reactivate.
- The whole row links to the country page (`RowLink`). The action buttons stop propagation.
- **Ordering:** the reading locale's alphabetical order, as on Nationalities. The server's order is not ours to rely on.
- Loads with `includeInactive=true`. The server honours the flag only for `country:update`. A caller without it gets
  active rows only, which is correct.

### 6.3 Country page — `/dashboard/settings/countries/[id]`

```
← Countries
Germany   ● Active                         [Edit]  [Deactivate]
Deutschland · DE · EUR

┌ Cities ──────────────────────────── [search] [Status ▾] [+ New city] ┐
│ Name                 Status                                       │
│ Berlin               ● Active                         ✎  ⊘        │
│ München / Munich     ○ Inactive                       ✎  ↺        │
└───────────────────────────────────────────────────────────────────┘
```

- **There is no `GET /api/countries/{id}`.** The page reads the same countries list (same query key, so it is usually
  cached from the list page) and finds its row by id.
  - The country is not in the list → a not-found state with a Back link. This also covers a deactivated country
    reached by a caller without `country:update`, because that caller's list omits inactive rows.
  - Cities `404 country_not_found` → the same not-found state.
- **Header:** names, code and currency in `font-mono`, the status badge, and the country's Edit and Deactivate or
  Reactivate actions. Same dialogs as on the list page, behind `<Can>`.
- **Cities card:** the same DataTable pattern.
  - Columns: name (reading locale, the other underneath), status, actions.
  - **New city** sits in the card's action slot.
  - Empty state: "No cities in {country} yet." with the one action.
  - Loads with `includeInactive=true`, which the server honours only for `city:update`.
- **Loading:** real-height skeletons for the header and the table, no spinner.

### 6.4 Dialogs

**Country form**
- **Create:** code (2 letters, upper-cased as typed, "can't be changed later"), German name, English name, currency
  (3 letters, upper-cased as typed).
- **Edit:** the code is shown read-only. The names and currency are editable. Only changed fields are sent, and an
  edit that changes nothing just closes.

**City form**
- German name and English name, on both create and edit. The country is fixed by the page and named in the dialog
  title ("New city in Germany").

**Both forms**
- A blank name or one over 100 characters is refused beside its field, before any request. This applies on edit too:
  the server would store a blank name (§2 gap 5).

**Deactivate / reactivate**
- Uses `ConfirmDialog`, as on Nationalities.
- The **country deactivate** text says three things in plain words:
  1. it stops being offered when a location is chosen in the panel and in the apps;
  2. owners, workers and properties already in it keep it;
  3. **its cities stay active**, so deactivate them separately if that is the intent.
- The **city deactivate** text says the first two.
- Both also say: "Sign-up does not check this — someone already on the sign-up form can still submit it."
- Facts: `fnd-1` §7.1–7.2, §9.3.

### 6.5 Refusals

Mapped in the repo's order: a code, then problem-details, then the bare 403, then a generic message.

| Route | Code | Message |
|---|---|---|
| `POST /api/countries` | `400 code_exists` | "A country with this code already exists — deactivated ones count." (codes are unique including inactive rows; the guide says nothing about scope, so the wording covers both) |
| `PUT /api/countries/{id}` | `404`, no body | "This country no longer exists." Map by status, since there is no code. |
| `POST …/{countryId}/cities` | `400 name_exists` | "{country} already has a city with this English name." (uniqueness is on `(countryId, nameEn)`) |
| `POST …/{countryId}/cities` | `404 country_not_found` | not-found |
| `PUT /api/cities/{id}` | `400 name_exists` | as above |
| `PUT /api/cities/{id}` | `404`, no body | "This city no longer exists." |
| any write | `403`, empty body | "You don't have permission to …" |
| any write | problem-details | `getValidationMessage` |

### 6.6 Access

- **The list page** opens for **any one of** `country:create`, `country:update`, `city:create` and `city:update`
  (`EXTRA_ROUTE_GATES`, `anyOf`). A city-only admin must be able to reach a country to add a city to it. Both reads
  are public, so no load request has a permission to copy (the same reasoning as Nationalities).
- **The settings nav entry** shows under the same four. `SettingsNavItem` takes one `permission` today, so it gains
  an optional `anyOf`.
- **The country page** opens under the same four. Its gate goes in `DETAIL_ROUTE_GATES`, which takes a single
  `permission` today, so the entry type gains an optional `anyOf`. Add a `lib/route-access.test.ts` case.
- **Buttons** each sit behind their own grant with `<Can>`: New country `country:create`; country Edit and
  Deactivate `country:update`; New city `city:create`; city Edit and Deactivate `city:update`.

## 7. Data path

### 7.1 Types — `lib/types/lookup.types.ts`

- Add `CreateCountryRequest {code, nameDe, nameEn, currencyCode}`.
- Add `UpdateCountryRequest {nameDe?, nameEn?, currencyCode?, isActive?}`.
- Add `CreateCityRequest {nameDe, nameEn}` and `UpdateCityRequest {nameDe?, nameEn?, isActive?}`.
- Fix the `CountryDto` / `CityDto` doc comments: "any authenticated user" is wrong, the reads are public.
  Update the header comment that says these feed "the owner company-city filter".

### 7.2 Service — `lib/services/lookup.service.ts`

- `getCountries(includeInactive = false)` and `getCities(countryId, includeInactive = false)` send the flag only
  when it is true.
- Add `createCountry`, `updateCountry`, `createCity(countryId, body)` and `updateCity(id, body)`.

### 7.3 Hooks — `hooks/use-lookups.ts`

The cache-key change:
- `useCountries(includeInactive = false)` → key `["countries", includeInactive]`.
- `useCities(countryId?, includeInactive = false)` → key `["cities", countryId ?? null, includeInactive]`, still idle
  without a country.

Existing callers pass nothing, so they keep the active-only list. Mutations:
- **Country create and update** invalidate the prefix `["countries"]`, so every picker's active-only entry refreshes.
- **City create and update** invalidate `["cities", countryId]`, which covers both `includeInactive` variants of that
  country only.

Known staleness, accepted: renaming a country or city does not refresh names the server has already resolved into
other records (owner, worker and property detail). Those refetch on their own schedule.

### 7.4 Pure logic — `lib/countries/countries.ts` (tested)

- `normalizeCountryCode` (A–Z, ≤ 2) and `normalizeCurrencyCode` (A–Z, ≤ 3).
- `buildCountryCreate` / `buildCountryUpdate` and `buildCityCreate` / `buildCityUpdate`. They return
  `{kind:"ok", body}` or `{kind:"invalid", problems}`, the same shape as `buildNationality*`.
  - Updates send changed fields only, and `body: null` when nothing changed.
  - A blank or over-long name is refused.
  - The code must match `/^[A-Z]{2}$/` and the currency `/^[A-Z]{3}$/`. The letters-only rule is **our call**:
    ISO 3166-1 alpha-2 and ISO 4217 codes are letters, and the server checks only length.
- Locale ordering, reusing `locationName` from `lib/properties/location-fields.ts` for the name in the reading
  locale with a fallback.
- `countryErrorKey(err)` / `cityErrorKey(err)` take the error, not just the code, because the 404s have no body.

### 7.5 UI — `components/countries/`

- `country-columns.tsx`, `country-form-dialog.tsx`, `city-columns.tsx`, `city-form-dialog.tsx`.
- Pages `app/[locale]/dashboard/settings/countries/page.tsx` and `…/countries/[id]/page.tsx`.

### 7.6 Messages

- A `countries` namespace (country and city copy) and `nav.countries`, in `en.json` **and** `de.json`, key for key.
- `audit.actions.COUNTRY_CREATED`, `COUNTRY_UPDATED`, `CITY_CREATED` and `CITY_UPDATED`, also added to
  `AUDIT_FILTER_ACTIONS`. The members were confirmed in the live swagger's `SuperAdminAuditAction`.

### 7.7 Contract check and ledger

- `scripts/verify-v2.mjs`: the six DTOs' fields and the five routes.
- `BACKEND-REVISIONS.md`:
  - WP15 marked built;
  - the §2 `fnd-1` row's state and note;
  - a §4 pass-log entry;
  - §5 gaps 1–6;
  - §6: the unlabelled `PropertyCategory*` / `Profession*` audit actions.

## 8. Constraints

- Uyer DS only:
  - existing `components/ui` pieces;
  - tokens, never hex;
  - one badge per row;
  - `–` for an empty cell;
  - mono for codes;
  - sentence case;
  - Lucide icons.
- The new pages must match the Nationalities page beside them: header, padding, row style.
- Base UI, not Radix. Check `components/ui/` before using a primitive.
- No component tests. The rules live in `lib/countries/` with tests. Verify with `tsc`, lint, the suite, `build` and
  `verify:api`, then look at both pages in a browser beside Nationalities.
- **Writes against the live API need the user's go-ahead.** The dev panel points at production; with the nationality
  list, the user approved each write. Nothing here can be deleted, and a code or English name used once stays used.
  Proposed for the browser check (still to confirm when we get there): (1) one real city or country the user names,
  and (2) edit-and-revert / deactivate-and-reactivate on existing rows. Without (1), create is covered by `tsc` and the
  `lib/` tests only.

## 9. Left to the builder

- Icons: `Globe` for the nav and the countries empty state, `MapPin` for the cities empty state. Swap them if the DS
  file suggests better.
- The exact copy, kept short and in the tone of the Nationalities screen.
- Whether the country header reuses an existing detail-header pattern or a plain heading block, whichever matches
  `settings/admins/[id]` and still fits under the settings layout.
