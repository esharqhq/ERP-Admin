import { describe, expect, it } from "vitest";
import { companyAddressLine, companyLegalForm } from "./company";

describe("companyLegalForm", () => {
  it("shows the backend's name for a form added on 2026-11-29", () => {
    expect(companyLegalForm({ type: "EingetragenesUnternehmen", typeDisplayName: "e.U." })).toEqual({
      text: "e.U.",
    });
    expect(companyLegalForm({ type: "Gmbh", typeDisplayName: "GmbH" })).toEqual({ text: "GmbH" });
  });

  it("shows the backend's name for a member this build has never heard of", () => {
    expect(companyLegalForm({ type: "Societas", typeDisplayName: "SE" })).toEqual({ text: "SE" });
  });

  it("trims the backend's name", () => {
    expect(companyLegalForm({ type: "Og", typeDisplayName: "  OG " })).toEqual({ text: "OG" });
  });

  it("falls back to our own words for a known member when the name is missing or blank", () => {
    expect(companyLegalForm({ type: "Gmbh", typeDisplayName: null })).toEqual({ labelKey: "gmbh" });
    expect(companyLegalForm({ type: "Llc", typeDisplayName: "   " })).toEqual({ labelKey: "llc" });
  });

  it("never prints a raw member name: an unnamed new member reads as unknown", () => {
    expect(companyLegalForm({ type: "FlexCo", typeDisplayName: null })).toEqual({
      labelKey: "unknown",
    });
  });
});

describe("companyAddressLine", () => {
  it("joins street, postal code and city the way the contract prints them", () => {
    expect(
      companyAddressLine({
        registrationAddress: "Musterstraße 1",
        postalCode: "1010",
        city: "Wien",
      }),
    ).toBe("Musterstraße 1, 1010 Wien");
  });

  it("trims each part", () => {
    expect(
      companyAddressLine({ registrationAddress: " Hauptplatz 3 ", postalCode: " 8010", city: "Graz " }),
    ).toBe("Hauptplatz 3, 8010 Graz");
  });

  it("leaves a missing part out with its separator", () => {
    expect(companyAddressLine({ registrationAddress: "Musterstraße 1", postalCode: null, city: "Wien" })).toBe(
      "Musterstraße 1, Wien",
    );
    expect(companyAddressLine({ registrationAddress: null, postalCode: "1010", city: "Wien" })).toBe(
      "1010 Wien",
    );
    expect(companyAddressLine({ registrationAddress: "Musterstraße 1", postalCode: "", city: null })).toBe(
      "Musterstraße 1",
    );
  });

  it("is null when there is nothing to show", () => {
    expect(companyAddressLine({ registrationAddress: null, postalCode: null, city: null })).toBeNull();
    expect(companyAddressLine({ registrationAddress: "  ", postalCode: "", city: " " })).toBeNull();
  });
});
