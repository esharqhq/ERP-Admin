# Countries and cities — the leftovers (WP15 follow-ups)

**Spec:** `docs/superpowers/specs/2026-12-09-countries-cities-design.md` still governs the screens. Items 2–3
below are new behaviour, and their design decisions are written here. **WP2, the owner location edit, is not
in this plan:** it needs its own short design first (see the end).

Backend `origin/main` is `94167e4c`, and nothing under `docs/handoff/` has changed since `769e6e04`. Each task ends
green on `npx tsc --noEmit` and `npm test`, and is committed on its own. Work goes on a branch.

1. **The five review minors** (ledger §6.4).
   - **Stale list after a refusal.** After `code_exists`, `name_exists`, a bodiless 404 or `country_not_found`, the
     dialog's mutation `onError` invalidates the list it is about: `["countries"]` for a country, or
     `["cities", countryId]` for a city (`["countries"]` too on `country_not_found`). Then "reactivate that one" points at
     a row the admin can actually see, and the country page falls to its not-found state behind the dialog. The
     rule is a pure function `refetchAfterRefusal(err)` in `lib/countries/countries.ts`, which returns the keys to
     invalidate; it is tested.
   - Move the misplaced comment above `COUNTRY_PAGE_GRANTS` in `lib/nav-items.ts` to its proper place.
   - **Name shown twice.** `LookupNameCell`'s second line shows the other language's own name and no fallback, so a
     row with one blank name shows `–` underneath. The helper is `otherName(row, locale)`, tested.
   - **Blank actions cell.** It shows `–` when the admin holds neither `:update` grant (country or city table).
2. **The Settings link for lookup-only admins** (ledger §6.4). Today the sidebar's Settings entry checks five grants,
   and none of them is a lookup grant. The General page's fallback knows only three sub-pages.
   - One list of settings sub-pages (href, gate, icon, label) in `lib/settings/settings-pages.ts`. Three places read
     it:
     - the settings sub-nav;
     - the sidebar Settings entry, whose `anyOf` becomes the union of every sub-page's grants;
     - the General page, which sends an admin without `system:settings:read` to the **first sub-page they can open**,
       in nav order.
   - `firstSettingsPage(permissions)` and the union are tested.
   - **Consequence to accept:** Availability is gated on `worker:list`, so a MODERATOR now sees Settings in the sidebar
     and lands on Availability. Today they can reach that page only by typing its URL.
3. **Deactivated locations in the three filters** (Owners, Workers, Agency requests; ledger §6.4).
   - The country and city filters read the inclusive lists (`useCountries(true)`, `useCities(id, true)`).
   - They show active rows first, then deactivated ones, labelled "Berlin (inactive)" / "Berlin (inaktiv)". This lets
     an admin find the people still in a deactivated city.
   - The server returns deactivated rows only to `country:update` / `city:update` holders, so nothing changes for
     anyone else.
   - The pickers that **write** a location (property, walk-in, agency forms) stay active-only.
   - The pure helper `locationFilterOptions(rows, locale, inactiveLabel)` is tested.
4. **Audit labels.** Add `PROPERTY_CATEGORY_CREATED`, `PROPERTY_CATEGORY_UPDATED`, `PROFESSION_CREATED` and
   `PROFESSION_UPDATED` in both languages. They are members of the live `SuperAdminAuditAction`.
5. **The handoff gaps go to `BACKEND-ASKS.md`** as one dated section, so they can be forwarded. The six `fnd-1` gaps
   from ledger §5 are:
   - the country edit body is named only;
   - §3 contradicts §5 on the token;
   - the guide says nothing about who holds the grants;
   - code validation is unstated;
   - a blank name on edit is stored;
   - there is no currency refusal.

   Writing the section only edits the file; forwarding it is the user's call.
6. **Browser.** Look at both countries pages at phone width, and the three filters showing a deactivated row:
   - **Phone width:** the page goes in a 400 px iframe injected into the panel's own tab, which needs no writes.
   - **Deactivated row:** this needs a live deactivate, then a reactivate, of one city. **It happens only if the user
     approves it** (earlier approval was edit-and-revert only).
7. **Ledger.** Clear §6.4, update the WP15 note and add a §4 entry. Run `verify:api`, lint and `build` at the end.

## Not in this plan: WP2, the admin owner location edit

`PUT /api/owners/{id}` takes `countryId` and `cityId` with a mandatory `reason` (`owner-location-model.md` §3).
`OwnerSummaryDto` already returns both ids. Owner Detail does not show the owner's location at all today, and the
Edit dialog is hidden when the owner has no KYC profile, although location does not depend on KYC. Where the
location shows, and where it is edited, is a design choice. It gets its own short spec once the approach is picked.
