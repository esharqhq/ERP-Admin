# Owner location — build order (WP2 remainder)

**Spec:** `docs/superpowers/specs/2026-12-11-owner-location-edit-design.md`. This file is only the order. Each task
ends green on `npx tsc --noEmit` and `npm test`, and is committed on its own.

1. **Contract.**
   - Add `countryId` and `cityId` to `OwnerSummaryDto` (`lib/types/owner.types.ts`).
   - Pin both, plus `AdminOwnerProfileDto.countryId/cityId`, in `verify-v2.mjs`. Run `npm run verify:api`; expect
     ALL PASS.
2. **Rules, test first** (`lib/owners/`):
   - `buildOwnerLocationEdit(stored, draft)`:
     - unchanged → nothing;
     - any change → both ids;
     - a country without a city → refused;
     - blanking a stored pair → refused.
   - The five location refusals, mapped to keys.
   - `ownerDetailActions` gains the location-only mode: Edit offered when the KYC read is `absent` or `forbidden`
     (never for the walk-in owner). Its existing tests change with it.
3. **Showing it.** The header's info line in `hero-card.tsx` becomes location · registry · joined date, with names
   resolved from the inclusive lists. It shows nothing for a name that cannot be resolved.
4. **Correcting it.**
   - Add the Location section to `OwnerEditDialog`, with `CountryCityField`, `keep` set to the stored pair, and no
     clear.
   - The dialog has a location-only mode. "Nothing to save" counts the location.
   - The two builders merge into one `PUT` body.
   - The refusals show beside the field.
   - `useUpdateOwner` refreshes the owner summary and the Owners list.
   - Add the copy in en and de.
5. **Verify.**
   - `tsc`, the suite, lint, `build`, `verify:api`.
   - In the browser, the header line and the dialog in each mode (full, names locked, location-only), in English
     and German.
   - **One live edit-and-revert on an owner, only with the user's go-ahead.**
6. **Ledger.** Close WP2 in §3, add a §4 entry, and set the `owner-location-model` row in §2.
