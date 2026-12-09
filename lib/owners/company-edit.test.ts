import { describe, expect, it } from "vitest";
import {
  buildCompanyCorrection,
  companyDraftFrom,
  companyEditError,
  OFFERED_COMPANY_TYPES,
  registrationDateRequired,
} from "@/lib/owners/company-edit";
import type { OwnerCompanyDto } from "@/lib/types/identity.types";

const STORED: OwnerCompanyDto = {
  id: "c1",
  name: "Müller Bau GmbH",
  type: "Gmbh",
  typeDisplayName: "GmbH",
  licenseNumber: "HRB-114723",
  licenseExpiry: "2027-09-30T00:00:00Z",
  registrationDate: "2019-03-12T00:00:00Z",
  registrationAddress: "Musterstraße 1",
  postalCode: "1010",
  city: "Wien",
  taxNumber: "12 345/6789",
  vatNumber: "ATU12345678",
};

describe("companyDraftFrom", () => {
  it("reads dates as calendar days and nulls as empty strings", () => {
    const draft = companyDraftFrom({ ...STORED, vatNumber: null, licenseExpiry: null });
    expect(draft.registrationDate).toBe("2019-03-12");
    expect(draft.licenseExpiry).toBe("");
    expect(draft.vatNumber).toBe("");
    expect(draft.type).toBe("Gmbh");
  });
});

describe("buildCompanyCorrection", () => {
  it("asks nothing when nothing changed, dates included", () => {
    // The stored dates are date-times; the draft holds days. A raw compare would
    // resend both dates and tell the owner they were corrected.
    expect(buildCompanyCorrection(STORED, companyDraftFrom(STORED))).toEqual({
      kind: "ok",
      company: null,
    });
  });

  it("sends only the changed fields, trimmed", () => {
    const draft = { ...companyDraftFrom(STORED), vatNumber: "  ATU99999999 ", city: "Graz" };
    expect(buildCompanyCorrection(STORED, draft)).toEqual({
      kind: "ok",
      company: { vatNumber: "ATU99999999", city: "Graz" },
    });
  });

  it("sends a changed date as a date-time at midnight UTC", () => {
    const draft = { ...companyDraftFrom(STORED), registrationDate: "2020-01-15" };
    expect(buildCompanyCorrection(STORED, draft)).toEqual({
      kind: "ok",
      company: { registrationDate: "2020-01-15T00:00:00Z" },
    });
  });

  it("fills a field that was empty", () => {
    const stored = { ...STORED, vatNumber: null };
    const draft = { ...companyDraftFrom(stored), vatNumber: "ATU1" };
    expect(buildCompanyCorrection(stored, draft)).toEqual({
      kind: "ok",
      company: { vatNumber: "ATU1" },
    });
  });

  it("refuses to empty a stored field — the server would keep it", () => {
    const draft = { ...companyDraftFrom(STORED), vatNumber: "  ", city: "Graz" };
    expect(buildCompanyCorrection(STORED, draft)).toEqual({
      kind: "invalid",
      problems: { vatNumber: "cannotClear" },
    });
  });

  it("checks the postal code is 4 or 5 digits, keeping a leading zero", () => {
    const bad = { ...companyDraftFrom(STORED), postalCode: "10 10" };
    expect(buildCompanyCorrection(STORED, bad)).toEqual({
      kind: "invalid",
      problems: { postalCode: "postalCode" },
    });
    const good = { ...companyDraftFrom(STORED), postalCode: "01067" };
    expect(buildCompanyCorrection(STORED, good)).toEqual({
      kind: "ok",
      company: { postalCode: "01067" },
    });
  });

  it("checks the lengths: city 100, tax and VAT 50", () => {
    const draft = {
      ...companyDraftFrom(STORED),
      city: "x".repeat(101),
      taxNumber: "x".repeat(51),
      vatNumber: "x".repeat(50),
    };
    expect(buildCompanyCorrection(STORED, draft)).toEqual({
      kind: "invalid",
      problems: { city: "tooLong", taxNumber: "tooLong" },
    });
  });

  it("needs a date when the new form needs one and none is stored", () => {
    const stored = { ...STORED, type: "Einzelunternehmen", registrationDate: null };
    const draft = { ...companyDraftFrom(stored), type: "Gmbh" };
    expect(buildCompanyCorrection(stored, draft)).toEqual({
      kind: "invalid",
      problems: { registrationDate: "dateRequired" },
    });
  });

  it("counts a stored date for the new form", () => {
    const stored = { ...STORED, type: "Einzelunternehmen" };
    const draft = { ...companyDraftFrom(stored), type: "Og" };
    expect(buildCompanyCorrection(stored, draft)).toEqual({
      kind: "ok",
      company: { type: "Og" },
    });
  });

  it("checks the date rule on the stored form when only another field changes", () => {
    // The server checks the company as it will be after the edit, not the fields sent.
    const stored = { ...STORED, registrationDate: null };
    const draft = { ...companyDraftFrom(stored), city: "Graz" };
    expect(buildCompanyCorrection(stored, draft)).toEqual({
      kind: "invalid",
      problems: { registrationDate: "dateRequired" },
    });
  });

  it("lets a date-optional form go without one", () => {
    const stored = { ...STORED, registrationDate: null };
    const draft = { ...companyDraftFrom(stored), type: "Other" };
    expect(buildCompanyCorrection(stored, draft)).toEqual({
      kind: "ok",
      company: { type: "Other" },
    });
  });
});

describe("registrationDateRequired", () => {
  it("exempts the four date-optional forms", () => {
    for (const t of ["Einzelunternehmen", "Gesbr", "StilleGesellschaft", "Other"]) {
      expect(registrationDateRequired(t)).toBe(false);
    }
    expect(registrationDateRequired("Gmbh")).toBe(true);
    expect(registrationDateRequired("Llc")).toBe(true);
  });
});

describe("OFFERED_COMPANY_TYPES", () => {
  it("offers the ten Austrian forms plus Other, not the three legacy ones", () => {
    expect(OFFERED_COMPANY_TYPES).toHaveLength(11);
    for (const legacy of ["Llc", "IndividualEntrepreneur", "SoleTrader"]) {
      expect(OFFERED_COMPANY_TYPES as readonly string[]).not.toContain(legacy);
    }
  });
});

describe("companyEditError", () => {
  it("places field refusals beside their field", () => {
    expect(companyEditError("invalid_postal_code")).toEqual({ field: "postalCode", key: "postalCode" });
    expect(companyEditError("company_registration_date_required")).toEqual({
      field: "registrationDate",
      key: "dateRequired",
    });
    expect(companyEditError("invalid_company_type")).toEqual({ field: "type", key: "invalidType" });
  });

  it("reads which field was too long from the detail", () => {
    expect(companyEditError("field_too_long", "city must be at most 100 characters.")).toEqual({
      field: "city",
      key: "tooLong",
    });
    expect(companyEditError("field_too_long", "vatNumber must be at most 50 characters.")?.field).toBe(
      "vatNumber",
    );
    expect(companyEditError("field_too_long", "taxNumber must be at most 50 characters.")?.field).toBe(
      "taxNumber",
    );
    expect(companyEditError("field_too_long", null)).toEqual({ field: null, key: "tooLong" });
  });

  it("states the block-wide refusals form-wide", () => {
    expect(companyEditError("contract_out_for_signature")).toEqual({ field: null, key: "outForSignature" });
    expect(companyEditError("company_not_found")).toEqual({ field: null, key: "noCompany" });
  });

  it("leaves the codes it does not own to the caller", () => {
    expect(companyEditError("reason_required")).toBeNull();
    expect(companyEditError(null)).toBeNull();
  });
});
