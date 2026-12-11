import { describe, expect, it } from "vitest";
import { buildOwnerLocationEdit, ownerLocationErrorKey, ownerLocationLine } from "@/lib/owners/location-edit";

const STORED = { countryId: "de", cityId: "berlin" };
const NONE = { countryId: null, cityId: null };

describe("buildOwnerLocationEdit", () => {
  it("sends nothing when the pair is unchanged", () => {
    expect(buildOwnerLocationEdit(STORED, { countryId: "de", cityId: "berlin" })).toEqual({ kind: "ok", pair: null });
    expect(buildOwnerLocationEdit(NONE, { countryId: "", cityId: "" })).toEqual({ kind: "ok", pair: null });
  });

  it("sends both ids when only the city changes — a lone cityId can 400", () => {
    expect(buildOwnerLocationEdit(STORED, { countryId: "de", cityId: "hamburg" })).toEqual({
      kind: "ok",
      pair: { countryId: "de", cityId: "hamburg" },
    });
  });

  it("sends both ids when the country changes", () => {
    expect(buildOwnerLocationEdit(STORED, { countryId: "at", cityId: "graz" })).toEqual({
      kind: "ok",
      pair: { countryId: "at", cityId: "graz" },
    });
  });

  it("sets a location for an owner who had none", () => {
    expect(buildOwnerLocationEdit(NONE, { countryId: "at", cityId: "wien" })).toEqual({
      kind: "ok",
      pair: { countryId: "at", cityId: "wien" },
    });
  });

  it("refuses a country without a city", () => {
    expect(buildOwnerLocationEdit(STORED, { countryId: "at", cityId: "" })).toEqual({
      kind: "invalid",
      problem: "cityRequired",
    });
  });

  it("refuses to blank a stored location — the route cannot clear one", () => {
    expect(buildOwnerLocationEdit(STORED, { countryId: "", cityId: "" })).toEqual({
      kind: "invalid",
      problem: "cannotClear",
    });
  });
});

describe("ownerLocationErrorKey", () => {
  it.each([
    ["city_country_mismatch", "cityCountryMismatch"],
    ["country_not_found", "countryNotFound"],
    ["city_not_found", "cityNotFound"],
    ["country_inactive", "countryInactive"],
    ["city_inactive", "cityInactive"],
  ])("maps %s", (code, key) => {
    expect(ownerLocationErrorKey(code)).toBe(key);
  });

  it("leaves every other code to the form's own mapping", () => {
    expect(ownerLocationErrorKey("reason_required")).toBeNull();
    expect(ownerLocationErrorKey(null)).toBeNull();
  });
});

describe("ownerLocationLine", () => {
  const germany = { nameDe: "Deutschland", nameEn: "Germany" };
  const munich = { nameDe: "München", nameEn: "Munich" };

  it("reads City, Country in the reading locale", () => {
    expect(ownerLocationLine(germany, munich, "en")).toBe("Munich, Germany");
    expect(ownerLocationLine(germany, munich, "de")).toBe("München, Deutschland");
  });

  it("shows what resolved, and nothing for neither", () => {
    expect(ownerLocationLine(germany, null, "en")).toBe("Germany");
    expect(ownerLocationLine(null, munich, "en")).toBe("Munich");
    expect(ownerLocationLine(null, null, "en")).toBeNull();
  });
});
