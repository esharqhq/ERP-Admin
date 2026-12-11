/**
 * The country and city lists' rules (`fnd-1-configurable-lookups.md` §6–§8), in
 * `lib/` so they are tested: the codes' shape, the names the server would store
 * blank, the order a German screen reads, and the refusal codes.
 */
import { AxiosError } from "axios";
import { getApiErrorCode } from "@/lib/http/api-error";
import { locationName } from "@/lib/properties/location-fields";
import type {
  CityDto,
  CountryDto,
  CreateCityRequest,
  CreateCountryRequest,
  UpdateCityRequest,
  UpdateCountryRequest,
} from "@/lib/types/lookup.types";

const MAX_NAME = 100;

/**
 * As typed, made into what the server stores: upper case, A–Z, at most two. The
 * server checks only the length (exactly 2); letters-only is our call — an ISO
 * 3166-1 alpha-2 code is letters. The code can never be changed after create.
 */
export function normalizeCountryCode(raw: string): string {
  return raw.toUpperCase().replace(/[^A-Z]/g, "").slice(0, 2);
}

/** Same for the ISO 4217 currency: A–Z, at most three. */
export function normalizeCurrencyCode(raw: string): string {
  return raw.toUpperCase().replace(/[^A-Z]/g, "").slice(0, 3);
}

/** The name in the reading locale, falling back to the other; `""` for none. */
export function lookupName(row: { nameDe: string | null; nameEn: string | null }, locale: string): string {
  return locationName({ nameDe: row.nameDe?.trim() ?? "", nameEn: row.nameEn?.trim() ?? "" }, locale) ?? "";
}

/**
 * The reading locale's alphabetical order. The server's order is not ours to rely
 * on, and a German screen would otherwise read German words in English order.
 */
export function orderByName<T extends { nameDe: string | null; nameEn: string | null }>(
  list: T[],
  locale: string,
): T[] {
  return [...list].sort((a, b) =>
    lookupName(a, locale).localeCompare(lookupName(b, locale), locale, { sensitivity: "base" }),
  );
}

export type LookupProblem = "codeInvalid" | "currencyInvalid" | "required" | "tooLong";

export interface CountryDraft {
  code: string;
  nameDe: string;
  nameEn: string;
  currencyCode: string;
}
export type CountryField = keyof CountryDraft;

export interface CityDraft {
  nameDe: string;
  nameEn: string;
}
export type CityField = keyof CityDraft;

export type LookupBuild<T, F extends string> =
  | { kind: "ok"; body: T }
  | { kind: "invalid"; problems: Partial<Record<F, LookupProblem>> };

function nameProblem(value: string): LookupProblem | null {
  if (value === "") return "required";
  if (value.length > MAX_NAME) return "tooLong";
  return null;
}

/** Both names, trimmed, with their problems. */
function checkNames(draft: CityDraft): { nameDe: string; nameEn: string; problems: Partial<Record<CityField, LookupProblem>> } {
  const nameDe = draft.nameDe.trim();
  const nameEn = draft.nameEn.trim();
  const problems: Partial<Record<CityField, LookupProblem>> = {};
  const de = nameProblem(nameDe);
  if (de) problems.nameDe = de;
  const en = nameProblem(nameEn);
  if (en) problems.nameEn = en;
  return { nameDe, nameEn, problems };
}

function hasProblems(problems: object): boolean {
  return Object.keys(problems).length > 0;
}

export function buildCountryCreate(draft: CountryDraft): LookupBuild<CreateCountryRequest, CountryField> {
  const code = normalizeCountryCode(draft.code);
  const currencyCode = normalizeCurrencyCode(draft.currencyCode);
  const { nameDe, nameEn, problems: names } = checkNames(draft);
  const problems: Partial<Record<CountryField, LookupProblem>> = {};
  if (!/^[A-Z]{2}$/.test(code)) problems.code = "codeInvalid";
  Object.assign(problems, names);
  if (!/^[A-Z]{3}$/.test(currencyCode)) problems.currencyCode = "currencyInvalid";
  if (hasProblems(problems)) return { kind: "invalid", problems };
  return { kind: "ok", body: { code, nameDe, nameEn, currencyCode } };
}

/**
 * The edit's body: the fields that changed, or `body: null` when none did.
 *
 * ⚠ A blank name is refused here — the server would store it empty (the same
 * behaviour as `G_LookupUpdateAcceptsBlankName` on nationalities).
 */
export function buildCountryUpdate(
  stored: CountryDto,
  draft: Omit<CountryDraft, "code">,
): LookupBuild<UpdateCountryRequest | null, CountryField> {
  const currencyCode = normalizeCurrencyCode(draft.currencyCode);
  const { nameDe, nameEn, problems: names } = checkNames(draft);
  const problems: Partial<Record<CountryField, LookupProblem>> = { ...names };
  if (!/^[A-Z]{3}$/.test(currencyCode)) problems.currencyCode = "currencyInvalid";
  if (hasProblems(problems)) return { kind: "invalid", problems };

  const body: UpdateCountryRequest = {};
  if (nameDe !== (stored.nameDe ?? "").trim()) body.nameDe = nameDe;
  if (nameEn !== (stored.nameEn ?? "").trim()) body.nameEn = nameEn;
  if (currencyCode !== (stored.currencyCode ?? "").trim().toUpperCase()) body.currencyCode = currencyCode;
  return { kind: "ok", body: hasProblems(body) ? body : null };
}

export function buildCityCreate(draft: CityDraft): LookupBuild<CreateCityRequest, CityField> {
  const { nameDe, nameEn, problems } = checkNames(draft);
  if (hasProblems(problems)) return { kind: "invalid", problems };
  return { kind: "ok", body: { nameDe, nameEn } };
}

/** As `buildCountryUpdate`: changed names only, `null` when none, blank refused. */
export function buildCityUpdate(
  stored: CityDto,
  draft: CityDraft,
): LookupBuild<UpdateCityRequest | null, CityField> {
  const { nameDe, nameEn, problems } = checkNames(draft);
  if (hasProblems(problems)) return { kind: "invalid", problems };
  const body: UpdateCityRequest = {};
  if (nameDe !== (stored.nameDe ?? "").trim()) body.nameDe = nameDe;
  if (nameEn !== (stored.nameEn ?? "").trim()) body.nameEn = nameEn;
  return { kind: "ok", body: hasProblems(body) ? body : null };
}

/** A `404` whose body carries no `{error}` code — what `PUT` on an unknown id answers. */
function isBareNotFound(err: unknown): boolean {
  return err instanceof AxiosError && err.response?.status === 404 && getApiErrorCode(err) === null;
}

/**
 * A country refusal's key under `countries.errors`, or `null` for one this screen
 * does not own (the caller then tries problem-details, the bare 403, generic).
 */
export function countryErrorKey(err: unknown): "codeExists" | "notFound" | null {
  if (getApiErrorCode(err) === "code_exists") return "codeExists";
  if (isBareNotFound(err)) return "notFound";
  return null;
}

/** As `countryErrorKey`, under `countries.cityErrors`. */
export function cityErrorKey(err: unknown): "nameExists" | "countryNotFound" | "notFound" | null {
  const code = getApiErrorCode(err);
  if (code === "name_exists") return "nameExists";
  if (code === "country_not_found") return "countryNotFound";
  if (isBareNotFound(err)) return "notFound";
  return null;
}

/**
 * What a country's page shows. There is no `GET /api/countries/{id}`: the page
 * finds its row in the countries list, so a failed **first** load of that list is
 * an error to retry — never "not found", which would claim the country is gone. A
 * background refetch that fails keeps the data, and the page keeps showing it.
 */
export function countryPageState(input: {
  loading: boolean;
  hasData: boolean;
  failed: boolean;
  found: boolean;
  citiesErrorCode: string | null;
}): "loading" | "error" | "notFound" | "ready" {
  if (input.loading) return "loading";
  if (input.failed && !input.hasData) return "error";
  if (!input.found || input.citiesErrorCode === "country_not_found") return "notFound";
  return "ready";
}

/**
 * A name cell's two lines: the reading locale's name (falling back to the other
 * language's), then the other language's — but only when the first line did not
 * already fall back to it, so a row with one blank name never shows it twice.
 * `""` means the cell draws `–`.
 */
export function nameLines(
  row: { nameDe: string | null; nameEn: string | null },
  locale: string,
): { first: string; second: string } {
  const de = row.nameDe?.trim() ?? "";
  const en = row.nameEn?.trim() ?? "";
  const [own, other] = locale.startsWith("de") ? [de, en] : [en, de];
  return own ? { first: own, second: other } : { first: other, second: "" };
}

/**
 * Which lists to refetch after a refusal. The lists are cached for an hour, so a
 * refusal that names a row another admin just added ("reactivate that one") or a
 * row that has gone ("reload the list") would otherwise point at something the
 * screen does not show. A bodiless 404 answers both `PUT` routes, so it refetches
 * both; a refusal about anything else (problem-details, the bare 403) refetches
 * nothing.
 */
export function refetchAfterRefusal(err: unknown): { countries: boolean; cities: boolean } {
  const code = getApiErrorCode(err);
  if (code === "code_exists") return { countries: true, cities: false };
  if (code === "name_exists") return { countries: false, cities: true };
  if (code === "country_not_found" || isBareNotFound(err)) return { countries: true, cities: true };
  return { countries: false, cities: false };
}

/**
 * A country or city filter's options: active rows first, then deactivated ones,
 * each group in the reading locale's order, the deactivated ones marked. A
 * filter only narrows a list, so offering a deactivated city lets an admin find
 * the owners or workers still in it — unlike a picker that writes a location,
 * which must stay active-only. The server returns deactivated rows only to
 * `country:update` / `city:update`; everyone else gets the active list as before.
 */
export function locationFilterOptions(
  rows: { id: string; nameDe: string | null; nameEn: string | null; isActive: boolean }[],
  locale: string,
  inactiveLabel: (name: string) => string,
): { value: string; label: string }[] {
  const ordered = orderByName(rows, locale);
  return [
    ...ordered.filter((r) => r.isActive).map((r) => ({ value: r.id, label: lookupName(r, locale) })),
    ...ordered
      .filter((r) => !r.isActive)
      .map((r) => ({ value: r.id, label: inactiveLabel(lookupName(r, locale)) })),
  ];
}
