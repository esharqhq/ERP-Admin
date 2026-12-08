import { describe, expect, it } from "vitest";
import {
  buildNationalityCreate,
  buildNationalityUpdate,
  isValidNationalityCode,
  nationalityErrorKey,
  nationalityName,
  normalizeNationalityCode,
  orderNationalities,
} from "@/lib/nationalities/nationality";
import type { NationalityDto } from "@/lib/types/nationality.types";

const AT: NationalityDto = { id: "1", code: "AT", nameDe: "Österreich", nameEn: "Austria", isActive: true };
const DE: NationalityDto = { id: "2", code: "DE", nameDe: "Deutschland", nameEn: "Germany", isActive: true };
const UA: NationalityDto = { id: "3", code: "UA", nameDe: "Ukraine", nameEn: "Ukraine", isActive: false };

describe("normalizeNationalityCode", () => {
  it("upper-cases, keeps letters A–Z only, at most three", () => {
    expect(normalizeNationalityCode(" at ")).toBe("AT");
    expect(normalizeNationalityCode("d-e1u")).toBe("DEU");
    expect(normalizeNationalityCode("abcd")).toBe("ABC");
    expect(normalizeNationalityCode("ö")).toBe("");
  });

  it("accepts two or three letters only", () => {
    expect(isValidNationalityCode("AT")).toBe(true);
    expect(isValidNationalityCode("AUT")).toBe(true);
    expect(isValidNationalityCode("A")).toBe(false);
    expect(isValidNationalityCode("")).toBe(false);
  });
});

describe("nationalityName", () => {
  it("reads the locale's word and falls back to the other", () => {
    expect(nationalityName(AT, "de")).toBe("Österreich");
    expect(nationalityName(AT, "en")).toBe("Austria");
    expect(nationalityName({ nameDe: null, nameEn: "Austria" }, "de")).toBe("Austria");
    expect(nationalityName({ nameDe: "  ", nameEn: null }, "en")).toBe("");
  });
});

describe("orderNationalities", () => {
  it("sorts by the reading locale's word, umlauts in place, retired rows kept", () => {
    // German: Deutschland, Österreich, Ukraine — "Ö" collates with "O", not past "Z".
    expect(orderNationalities([UA, AT, DE], "de").map((n) => n.code)).toEqual(["DE", "AT", "UA"]);
    // English: Austria, Germany, Ukraine.
    expect(orderNationalities([UA, DE, AT], "en").map((n) => n.code)).toEqual(["AT", "DE", "UA"]);
  });

  it("does not reorder the array it was given", () => {
    const list = [UA, AT];
    orderNationalities(list, "en");
    expect(list.map((n) => n.code)).toEqual(["UA", "AT"]);
  });
});

describe("buildNationalityCreate", () => {
  it("sends the normalised code and trimmed names", () => {
    expect(buildNationalityCreate({ code: "at", nameDe: " Österreich ", nameEn: "Austria" })).toEqual({
      kind: "ok",
      body: { code: "AT", nameDe: "Österreich", nameEn: "Austria" },
    });
  });

  it("refuses a short code and blank or long names", () => {
    expect(buildNationalityCreate({ code: "a", nameDe: " ", nameEn: "x".repeat(101) })).toEqual({
      kind: "invalid",
      problems: { code: "codeInvalid", nameDe: "required", nameEn: "tooLong" },
    });
  });
});

describe("buildNationalityUpdate", () => {
  it("sends only the changed name", () => {
    expect(buildNationalityUpdate(AT, { nameDe: "Österreich", nameEn: "Republic of Austria" })).toEqual({
      kind: "ok",
      body: { nameEn: "Republic of Austria" },
    });
  });

  it("asks nothing when nothing changed", () => {
    expect(buildNationalityUpdate(AT, { nameDe: " Österreich", nameEn: "Austria" })).toEqual({
      kind: "ok",
      body: null,
    });
  });

  it("refuses a blank name — the server would store it empty", () => {
    expect(buildNationalityUpdate(AT, { nameDe: "", nameEn: "Austria" })).toEqual({
      kind: "invalid",
      problems: { nameDe: "required" },
    });
  });
});

describe("nationalityErrorKey", () => {
  it("maps the three coded refusals", () => {
    expect(nationalityErrorKey("invalid_code")).toBe("invalidCode");
    expect(nationalityErrorKey("code_exists")).toBe("codeExists");
    expect(nationalityErrorKey("not_found")).toBe("notFound");
    expect(nationalityErrorKey("something_else")).toBeNull();
    expect(nationalityErrorKey(null)).toBeNull();
  });
});
