# Owner Detail — the owner's location, shown and corrected (WP2 remainder)

**Date:** 2026-12-11 · **Ledger:** `BACKEND-REVISIONS.md` §3 *WP2 remainder* · **Contract:** `owner-location-model.md`
§3 and §6, with `f-02b-7-admin-owner-edit.md` §7 (the route's other refusals). Backend `origin/main` `94167e4c`.
**Approach chosen by the user (2026-12-11): A**, with the location in the owner header's info line and a Location
section in the existing Edit dialog.

## 1. Intent

An owner picks a country and a city once, at registration, and can never change them (`owner-location-model` §3).
The guide calls the admin route the *whole remedy*: without it, one wrong dropdown at signup mis-targets the owner
for good. That matters because:
- the owner's city drives the Owners-table filter;
- it drives broadcast audiences;
- it is the default for each new property's city, and the city gates which workers see a job.

Today the panel can do neither half. Owner Detail does not **show** the owner's location anywhere, and nothing can
**correct** it. `PUT /api/owners/{id}` has taken `countryId`/`cityId` since 2026-08-13.

## 2. Goals

- Owner Detail shows "City, Country" for every owner who has one.
- An admin with `owner:profile:update_any` can correct it from the Edit dialog, with the mandatory reason. This
  works for every owner except the walk-in owner, **whatever their KYC state**.
- Every refusal the route has for a location shows beside the location field.
- After a save, the detail page and the Owners table show the new location without a reload.

## 3. Non-goals

- Clearing a location. The route has no way to clear one (`null` = keep).
- The walk-in owner. The route refuses it outright (`409 owner_is_system`), so its Edit stays hidden, as today.
- A sub-account's location. It is copied from its boss at creation and never re-synced (`owner-location-model` §5).
  The route can correct a sub-account's own location; this design does not add anything for that case.
- Moving the owner's properties along with the owner. A property keeps its own location (R10).

## 4. Anti-goals

- A location section that locks with the name fields. A location is not identity data: the route accepts it at every
  onboarding status and without a KYC profile (`owner_profile_not_found` and `owner_can_self_edit` fire only when a
  name or company field is sent, `f-02b-7` §7). Hiding Edit for an owner with no profile, as today, would leave
  exactly those owners uncorrectable.
- A picker that forces a change. If the stored city was deactivated since, it must stay selectable unchanged. The
  route checks only a value that is *sent* (`country_inactive` / `city_inactive`).
- A save that sends a lone `cityId`. It is validated against the stored country and can 400.

## 5. Approaches (the user picked A)

- **A — chosen.** Show the location in the header's info line; edit it in a Location section of the existing Edit
  dialog. One edit door, one reason field, as on Worker Detail, where location sits in the same correction form
  (D3).
- **B — not chosen.** A separate "Change location" action with its own small dialog. It is simpler to gate, but it
  adds a second button that asks for a reason, and it splits one correction ("wrong city and wrong name") across two
  saves and two audit rows.

## 6. Design

### 6.1 Showing it

- The header's info line (`components/owners/hero-card.tsx`, `meta`) becomes
  **"Berlin, Germany · HRB 1234 · Joined on 3 Aug 2026"**: location first, then the registry numbers, then the join
  date.
- An owner with no location shows nothing extra. Owners registered before 2026-08-13 may have none.
- The names come from the ids on `OwnerSummaryDto` (`countryId`, `cityId`; add both to our type and to
  `verify-v2.mjs`). They are resolved against `useCountries(true)` / `useCities(countryId, true)`, in the reading
  locale (`lookupName`).
- **A stored pair that is deactivated** resolves only for an admin holding `country:update` / `city:update`, because
  the server hides inactive rows from everyone else. When a name cannot be resolved, the line shows what resolved
  (the country alone), or nothing. It never shows a raw id.

### 6.2 Correcting it

- **When Edit is offered** (`lib/owners/detail-actions.ts`, tested):
  - Edit shows for every non-walk-in owner, also when the KYC read is `absent` or `forbidden`. Today it is hidden in
    both cases.
  - The dialog then opens in a **location-only** mode: no name fields and no company section, just Location and
    Reason.
  - When the names are locked for another reason (`self-editable`, `no-profile`), the dialog shows the lock note as
    today, and the Location section stays editable.
- **The Location section:**
  - It uses the existing `CountryCityField`, pre-selected from the stored ids.
  - `keep` carries the stored pair, so a deactivated stored city stays selectable.
  - There is no clear button.
  - The hint says that the owner cannot change it themselves, and that their properties keep their own location.
- **The body** comes from `buildOwnerLocationEdit(stored, draft)` in `lib/owners/location-edit.ts` (tested):
  - unchanged → no location fields;
  - any change → **both** ids;
  - a country without a city → refused beside the field before sending;
  - a stored pair cannot be blanked: the field has no clear, and the builder refuses it if it happens anyway.
- The existing name/company builder and this one merge into one `PUT` body. "Nothing to save" counts the location.
- **Refusals,** mapped by a tested helper and shown beside the location field:
  - `city_country_mismatch`
  - `country_not_found`
  - `city_not_found`
  - `country_inactive`
  - `city_inactive`

  The rest keep their current mapping (`reason_required`, `owner_is_system`, …). `propertyLocationErrorKey` already
  words these five codes; reuse it with `sent: true` if its copy fits an owner, or else add an owner variant.
- **After a save:**
  - `useUpdateOwner` already writes the KYC cache. It must also refresh the owner summary (so the header line
    updates) and the Owners list (its Location column shows server-resolved names).
  - The response (`AdminOwnerProfileDto`) carries `countryId`/`cityId`.

### 6.3 Copy

Add en and de keys for:
- the section heading and hint;
- the location-only mode's intro ("This owner has no identity record yet, so only the location can be corrected
  here");
- the five refusals, if `properties.locationErrors` does not fit.

## 7. Constraints

- Uyer DS: tokens only, one primary action, sentence case, Lucide, `–` for empty.
- Reuse `CountryCityField`. Do not add a second picker.
- The rules live in `lib/owners/` with tests. Verify with `tsc`, the suite, lint, `build` and `verify:api`, then look
  at it in a browser.
- **A live save changes a real owner's location**, so it needs the user's go-ahead. Edit-and-revert on one owner
  is the obvious check.

## 8. Left to the builder

- The exact wording.
- Whether the location-only mode is a prop on `OwnerEditDialog` or derived from the actions it already receives.
- Whether to reuse `propertyLocationErrorKey` or write an owner-worded twin, so long as each of the five codes has a
  message that names the owner's location, not a property's.
