import { AxiosError } from "axios";
import { describe, expect, it } from "vitest";
import {
  buildCityCreate,
  buildCityUpdate,
  buildCountryCreate,
  buildCountryUpdate,
  cityErrorKey,
  countryPageState,
  countryErrorKey,
  lookupName,
  normalizeCountryCode,
  normalizeCurrencyCode,
  orderByName,
} from "@/lib/countries/countries";
import type { CityDto, CountryDto } from "@/lib/types/lookup.types";

/** A real `AxiosError` — `getApiErrorCode` narrows with `instanceof`. */
function apiError(data: unknown, status = 400): AxiosError {
  const err = new AxiosError("request failed");
  err.response = { data, status, statusText: "", headers: {}, config: {} as never };
  return err;
}

const germany: CountryDto = {
  id: "c1",
  code: "DE",
  nameDe: "Deutschland",
  nameEn: "Germany",
  currencyCode: "EUR",
  isActive: true,
};

const munich: CityDto = { id: "m1", countryId: "c1", nameDe: "München", nameEn: "Munich", isActive: true };

const long = "x".repeat(101);

describe("code normalisation", () => {
  it("keeps upper-case letters only, at most two, for a country code", () => {
    expect(normalizeCountryCode("de1")).toBe("DE");
    expect(normalizeCountryCode(" f-r x")).toBe("FR");
  });

  it("keeps upper-case letters only, at most three, for a currency", () => {
    expect(normalizeCurrencyCode("eur")).toBe("EUR");
    expect(normalizeCurrencyCode("ch f!x")).toBe("CHF");
  });
});

describe("buildCountryCreate", () => {
  it("sends the normalised body", () => {
    expect(
      buildCountryCreate({ code: "fr", nameDe: " Frankreich ", nameEn: "France", currencyCode: "eur" }),
    ).toEqual({
      kind: "ok",
      body: { code: "FR", nameDe: "Frankreich", nameEn: "France", currencyCode: "EUR" },
    });
  });

  it("refuses a one-letter code and a two-letter currency", () => {
    const built = buildCountryCreate({ code: "f", nameDe: "Frankreich", nameEn: "France", currencyCode: "eu" });
    expect(built).toEqual({
      kind: "invalid",
      problems: { code: "codeInvalid", currencyCode: "currencyInvalid" },
    });
  });

  it("refuses a blank and an over-long name", () => {
    const built = buildCountryCreate({ code: "FR", nameDe: "  ", nameEn: long, currencyCode: "EUR" });
    expect(built).toEqual({ kind: "invalid", problems: { nameDe: "required", nameEn: "tooLong" } });
  });
});

describe("buildCountryUpdate", () => {
  it("gives no body when nothing changed", () => {
    expect(
      buildCountryUpdate(germany, { nameDe: "Deutschland", nameEn: "Germany ", currencyCode: "eur" }),
    ).toEqual({ kind: "ok", body: null });
  });

  it("sends only the changed field", () => {
    expect(
      buildCountryUpdate(germany, { nameDe: "Deutschland", nameEn: "Germany", currencyCode: "chf" }),
    ).toEqual({ kind: "ok", body: { currencyCode: "CHF" } });
  });

  it("refuses a blank name on edit — the server would store it blank", () => {
    expect(buildCountryUpdate(germany, { nameDe: "", nameEn: "Germany", currencyCode: "EUR" })).toEqual({
      kind: "invalid",
      problems: { nameDe: "required" },
    });
  });

  it("refuses a short currency on edit", () => {
    expect(buildCountryUpdate(germany, { nameDe: "Deutschland", nameEn: "Germany", currencyCode: "EU" })).toEqual({
      kind: "invalid",
      problems: { currencyCode: "currencyInvalid" },
    });
  });
});

describe("buildCityCreate / buildCityUpdate", () => {
  it("trims the names on create", () => {
    expect(buildCityCreate({ nameDe: " Köln", nameEn: "Cologne " })).toEqual({
      kind: "ok",
      body: { nameDe: "Köln", nameEn: "Cologne" },
    });
  });

  it("refuses a blank and an over-long name on create", () => {
    expect(buildCityCreate({ nameDe: long, nameEn: "" })).toEqual({
      kind: "invalid",
      problems: { nameDe: "tooLong", nameEn: "required" },
    });
  });

  it("sends only the changed name, and nothing when unchanged", () => {
    expect(buildCityUpdate(munich, { nameDe: "München", nameEn: "Munich (Bavaria)" })).toEqual({
      kind: "ok",
      body: { nameEn: "Munich (Bavaria)" },
    });
    expect(buildCityUpdate(munich, { nameDe: "München", nameEn: "Munich" })).toEqual({ kind: "ok", body: null });
  });

  it("refuses a blank name on edit", () => {
    expect(buildCityUpdate(munich, { nameDe: "München", nameEn: " " })).toEqual({
      kind: "invalid",
      problems: { nameEn: "required" },
    });
  });
});

describe("names and order", () => {
  const rows = [
    { nameDe: "Österreich", nameEn: "Austria" },
    { nameDe: "Deutschland", nameEn: "Germany" },
  ];

  it("orders by the reading locale's name", () => {
    expect(orderByName(rows, "en").map((r) => r.nameEn)).toEqual(["Austria", "Germany"]);
    expect(orderByName(rows, "de").map((r) => r.nameDe)).toEqual(["Deutschland", "Österreich"]);
  });

  it("falls back to the other language, and gives empty for none", () => {
    expect(lookupName({ nameDe: "Berlin", nameEn: "" }, "en")).toBe("Berlin");
    expect(lookupName({ nameDe: "", nameEn: "" }, "de")).toBe("");
  });
});

describe("countryErrorKey", () => {
  it("maps a taken code", () => {
    expect(countryErrorKey(apiError({ error: "code_exists" }))).toBe("codeExists");
  });

  it("maps a 404 with no body to not found", () => {
    expect(countryErrorKey(apiError("", 404))).toBe("notFound");
  });

  it("leaves a 404 with an unrelated code to the fallbacks", () => {
    expect(countryErrorKey(apiError({ error: "something_else" }, 404))).toBeNull();
  });

  it("leaves a bare 403 to the fallbacks", () => {
    expect(countryErrorKey(apiError("", 403))).toBeNull();
  });
});

describe("cityErrorKey", () => {
  it("maps a taken name", () => {
    expect(cityErrorKey(apiError({ error: "name_exists" }))).toBe("nameExists");
  });

  it("maps a missing country and a bodiless 404 to not found", () => {
    expect(cityErrorKey(apiError({ error: "country_not_found" }, 404))).toBe("countryNotFound");
    expect(cityErrorKey(apiError(undefined, 404))).toBe("notFound");
  });
});

describe("countryPageState", () => {
  const base = { loading: false, hasData: true, failed: false, found: true, citiesErrorCode: null };

  it("waits while the countries list loads", () => {
    expect(countryPageState({ ...base, loading: true, hasData: false })).toBe("loading");
  });

  it("calls a failed first load an error, never a missing country", () => {
    expect(countryPageState({ ...base, failed: true, hasData: false, found: false })).toBe("error");
  });

  it("keeps showing the country when only a background refetch failed", () => {
    expect(countryPageState({ ...base, failed: true })).toBe("ready");
  });

  it("is not found when the list has no such country", () => {
    expect(countryPageState({ ...base, found: false })).toBe("notFound");
  });

  it("is not found when the cities read says the country is gone", () => {
    expect(countryPageState({ ...base, citiesErrorCode: "country_not_found" })).toBe("notFound");
  });
});
