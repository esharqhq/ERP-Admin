# Countries and cities — build order (WP15)

**Spec:** `docs/superpowers/specs/2026-12-09-countries-cities-design.md` is the design and the source of every rule
below. This file is only the order. Branch `feat/countries-cities`. Each task ends green on `npx tsc --noEmit` and
`npm test`, and is committed on its own.

1. **Data layer** (spec §7.1–7.3).
   - Add the four request types to `lib/types/lookup.types.ts` and fix its comments.
   - `lookup.service.ts`: `includeInactive` on `getCountries` / `getCities`, plus `createCountry`, `updateCountry`,
     `createCity` and `updateCity`.
   - `hooks/use-lookups.ts`: new keys `["countries", inc]` and `["cities", countryId, inc]`, and four mutations that
     invalidate `["countries"]` and `["cities", countryId]`.
   - Check that the six existing callers still compile unchanged.
   - `verify-v2.mjs`: the six DTOs and five routes. Run `npm run verify:api`; expect 0 FAIL.
2. **Rules, test first** (spec §7.4). `lib/countries/countries.ts` plus `countries.test.ts`:
   - `normalizeCountryCode` / `normalizeCurrencyCode`;
   - `buildCountryCreate` / `buildCountryUpdate` / `buildCityCreate` / `buildCityUpdate`;
   - locale ordering through `locationName`;
   - `countryErrorKey(err)` / `cityErrorKey(err)`.

   The tests pin:
   - `"de1"` → `DE`, and `"eu"` currency refused;
   - a blank or 101-character name refused, on create and on edit;
   - an unchanged edit gives `body: null`, and a changed edit sends only the changed field;
   - `code_exists` / `name_exists` / `country_not_found` map to their keys;
   - **a 404 with no body** maps to `notFound`, and a 404 with an unrelated code does not;
   - German order differs from English where the names differ.
3. **Access** (spec §6.6).
   - `DETAIL_ROUTE_GATES` entries take an optional `anyOf`, and `resolveRouteGate` returns it.
   - Add the gates for `/dashboard/settings/countries` (`EXTRA_ROUTE_GATES`) and `/dashboard/settings/countries/*`,
     each with `anyOf` the four grants.
   - `SettingsNavItem` takes an optional `anyOf`; the Countries entry uses `Globe`.
   - New cases in `lib/route-access.test.ts`: both pages resolve to the four-grant `anyOf`, and a city-only grant set
     passes.
4. **Countries page** (spec §6.2, §6.4, §6.5). `components/countries/country-columns.tsx`, `country-form-dialog.tsx`
   and `app/[locale]/dashboard/settings/countries/page.tsx`, on the Nationalities shell:
   - rows open the country page through `rowHref`;
   - the deactivate copy says the three facts and "sign-up does not check";
   - the `countries` namespace and `nav.countries` go in `en.json` and `de.json`, key for key.
5. **Country page** (spec §6.3).
   - `components/countries/city-columns.tsx`, `city-form-dialog.tsx` and `…/countries/[id]/page.tsx`.
   - The header is found in the countries list. Not in the list, or `404 country_not_found`, shows the not-found state.
   - The cities card has New city in its `actions` slot.
   - Skeletons while loading; row-cards below 768px.
6. **Audit labels** (spec §7.6). Add `COUNTRY_CREATED`, `COUNTRY_UPDATED`, `CITY_CREATED` and `CITY_UPDATED` to
   `AUDIT_FILTER_ACTIONS`, the frozen member list in `filters.test.ts`, and both message files.
7. **Verify.**
   - Run `tsc`, `npm test`, `npm run lint` and `npm run build`.
   - In the browser, look at both pages beside Nationalities at desktop width and below 768px, in English and German,
     with the dialogs open and the refusals shown client-side.
   - **Production writes only with the user's go-ahead** (spec §8): one real entry they name, plus edit-revert and
     deactivate-reactivate.
8. **Ledger.** In `BACKEND-REVISIONS.md`:
   - mark WP15 built;
   - the §2 `fnd-1` row;
   - a §4 entry with what was seen;
   - §5 guide gaps 1–6;
   - §6 the sidebar Settings entry, the filters' inactive rows, and the unlabelled `PropertyCategory*` / `Profession*`
     actions.
