/**
 * The owner's location correction (`owner-location-model.md` §3, §6): what the
 * Edit dialog sends for it, and the five refusals that belong beside the field.
 * In `lib/` so the rules are tested.
 */
import { lookupName } from "@/lib/countries/countries";

export type OwnerLocationProblem = "cityRequired" | "cannotClear";

export type OwnerLocationBuild =
  | { kind: "ok"; pair: { countryId: string; cityId: string } | null }
  | { kind: "invalid"; problem: OwnerLocationProblem };

/**
 * `pair: null` when nothing changed. Any change sends **both** ids: a lone
 * `cityId` is validated against the stored country and can 400. A country with no
 * city is refused before sending, and so is blanking a stored location — the
 * route has no way to clear one (`null` means "keep").
 *
 * A stored pair that was deactivated since is sent only if the admin changes it,
 * so an unchanged one never meets `country_inactive` / `city_inactive`.
 */
export function buildOwnerLocationEdit(
  stored: { countryId: string | null; cityId: string | null },
  draft: { countryId: string; cityId: string },
): OwnerLocationBuild {
  const had = { countryId: stored.countryId ?? "", cityId: stored.cityId ?? "" };
  if (draft.countryId === had.countryId && draft.cityId === had.cityId) return { kind: "ok", pair: null };
  if (!draft.countryId) return { kind: "invalid", problem: "cannotClear" };
  if (!draft.cityId) return { kind: "invalid", problem: "cityRequired" };
  return { kind: "ok", pair: { countryId: draft.countryId, cityId: draft.cityId } };
}

/**
 * The key under `owners.edit.location.errors` for a refusal about the location,
 * or `null` for any other code (the form's own mapping takes it).
 */
export function ownerLocationErrorKey(
  code: string | null,
): "cityCountryMismatch" | "countryNotFound" | "cityNotFound" | "countryInactive" | "cityInactive" | null {
  switch (code) {
    case "city_country_mismatch":
      return "cityCountryMismatch";
    case "country_not_found":
      return "countryNotFound";
    case "city_not_found":
      return "cityNotFound";
    case "country_inactive":
      return "countryInactive";
    case "city_inactive":
      return "cityInactive";
    default:
      return null;
  }
}

/**
 * "City, Country" for the owner header, in the reading locale. Each half comes
 * from the FND-1 lists, which hide a deactivated row from an admin without its
 * `:update` grant — so a half may not resolve. The line then shows what did,
 * or `null`, and never a raw id.
 */
export function ownerLocationLine(
  country: { nameDe: string | null; nameEn: string | null } | null,
  city: { nameDe: string | null; nameEn: string | null } | null,
  locale: string,
): string | null {
  const parts = [city ? lookupName(city, locale) : "", country ? lookupName(country, locale) : ""].filter(Boolean);
  return parts.length > 0 ? parts.join(", ") : null;
}
