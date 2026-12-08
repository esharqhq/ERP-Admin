import { describe, expect, it } from "vitest";
import {
  buildWorkerProfileEdit,
  formatIban,
  formatSocialSecurityNumber,
  isCalendarDay,
  workerProfileDraftFrom,
  workerProfileErrorKey,
  type WorkerProfileDraft,
} from "@/lib/workers/profile-edit";
import type { WorkerDetailDto } from "@/lib/types/worker.types";

const TODAY = "2026-12-08";

type Stored = Pick<WorkerDetailDto, "countryId" | "cityId" | "personalDetails">;

const STORED: Stored = {
  countryId: "at",
  cityId: "wien",
  personalDetails: {
    dateOfBirth: "1998-04-12",
    nationality: { id: "ua", nameDe: "Ukraine", nameEn: "Ukraine" },
    socialSecurityNumber: "1234120498",
    homeStreet: "Hauptstraße 12/4",
    homePostalCode: "1010",
    homeCity: "Wien",
    iban: "AT611904300234573201",
    accountHolder: "Ahmed Karim",
    maritalStatus: "Single",
    childrenCount: 0,
  },
};

const EMPTY: Stored = { countryId: null, cityId: null, personalDetails: null };

function draft(patch: Partial<WorkerProfileDraft> = {}, from: Stored = STORED): WorkerProfileDraft {
  return { ...workerProfileDraftFrom(from), reason: "Ticket #4711", ...patch };
}

describe("buildWorkerProfileEdit", () => {
  it("sends only the changed field, with the trimmed reason", () => {
    expect(buildWorkerProfileEdit(STORED, draft({ dateOfBirth: "1998-04-21", reason: " typo " }), TODAY)).toEqual({
      kind: "ok",
      body: { dateOfBirth: "1998-04-21", reason: "typo" },
    });
  });

  it("sends the date as a plain day, never a timestamp", () => {
    const built = buildWorkerProfileEdit(STORED, draft({ dateOfBirth: "1990-01-01" }), TODAY);
    expect(built.kind === "ok" && built.body.dateOfBirth).toBe("1990-01-01");
  });

  it("reads spaces in the social security number as no change, and sends it without them", () => {
    expect(buildWorkerProfileEdit(STORED, draft({ socialSecurityNumber: "1234 120498" }), TODAY)).toEqual({
      kind: "nothing",
    });
    expect(buildWorkerProfileEdit(STORED, draft({ socialSecurityNumber: "4321 120498" }), TODAY)).toEqual({
      kind: "ok",
      body: { socialSecurityNumber: "4321120498", reason: "Ticket #4711" },
    });
  });

  it("sends both location ids when the city changes, none when it does not", () => {
    expect(buildWorkerProfileEdit(STORED, draft({ cityId: "graz" }), TODAY)).toEqual({
      kind: "ok",
      body: { countryId: "at", cityId: "graz", reason: "Ticket #4711" },
    });
  });

  it("seeds both ids on a worker with no stored location", () => {
    expect(
      buildWorkerProfileEdit(EMPTY, draft({ countryId: "at", cityId: "wien" }, EMPTY), TODAY),
    ).toEqual({ kind: "ok", body: { countryId: "at", cityId: "wien", reason: "Ticket #4711" } });
  });

  it("refuses a country without a city", () => {
    expect(buildWorkerProfileEdit(STORED, draft({ countryId: "de", cityId: "" }), TODAY)).toEqual({
      kind: "invalid",
      problems: { location: "cityRequired" },
    });
  });

  it("fills an empty field on a worker who has none", () => {
    expect(
      buildWorkerProfileEdit(EMPTY, draft({ nationalityId: "at", socialSecurityNumber: "1234010190" }, EMPTY), TODAY),
    ).toEqual({
      kind: "ok",
      body: { nationalityId: "at", socialSecurityNumber: "1234010190", reason: "Ticket #4711" },
    });
  });

  it("refuses to clear a stored value — blank means unchanged on the wire", () => {
    expect(
      buildWorkerProfileEdit(
        STORED,
        draft({ dateOfBirth: "", nationalityId: "", socialSecurityNumber: " ", countryId: "", cityId: "" }),
        TODAY,
      ),
    ).toEqual({
      kind: "invalid",
      problems: {
        location: "cannotClear",
        dateOfBirth: "cannotClear",
        nationality: "cannotClear",
        socialSecurityNumber: "cannotClear",
      },
    });
  });

  it("refuses a malformed or out-of-range date of birth", () => {
    const at = (dateOfBirth: string) =>
      buildWorkerProfileEdit(STORED, draft({ dateOfBirth }), TODAY);
    expect(at("12.04.1998")).toEqual({ kind: "invalid", problems: { dateOfBirth: "dateFormat" } });
    expect(at("1998-02-30")).toEqual({ kind: "invalid", problems: { dateOfBirth: "dateFormat" } });
    expect(at("1899-12-31")).toEqual({ kind: "invalid", problems: { dateOfBirth: "dateRange" } });
    expect(at("2026-12-09")).toEqual({ kind: "invalid", problems: { dateOfBirth: "dateRange" } });
    expect(at("2026-12-08").kind).toBe("ok");
    expect(at("1900-01-01").kind).toBe("ok");
  });

  it("refuses a social security number that is not ten digits", () => {
    expect(buildWorkerProfileEdit(STORED, draft({ socialSecurityNumber: "1234 1204" }), TODAY)).toEqual({
      kind: "invalid",
      problems: { socialSecurityNumber: "ssnFormat" },
    });
    expect(buildWorkerProfileEdit(STORED, draft({ socialSecurityNumber: "1234-120498" }), TODAY)).toEqual({
      kind: "invalid",
      problems: { socialSecurityNumber: "ssnFormat" },
    });
  });

  it("needs a reason for a real change", () => {
    expect(buildWorkerProfileEdit(STORED, draft({ nationalityId: "at", reason: "  " }), TODAY)).toEqual({
      kind: "invalid",
      problems: { reason: "required" },
    });
  });

  it("says nothing to save when nothing changed, reason or not", () => {
    expect(buildWorkerProfileEdit(STORED, draft(), TODAY)).toEqual({ kind: "nothing" });
    expect(buildWorkerProfileEdit(STORED, draft({ reason: "" }), TODAY)).toEqual({ kind: "nothing" });
  });

  it("keeps an unchanged nationality out of the body, so a deactivated one is never re-sent", () => {
    const built = buildWorkerProfileEdit(STORED, draft({ dateOfBirth: "1998-04-13" }), TODAY);
    expect(built.kind === "ok" && "nationalityId" in built.body).toBe(false);
  });
});

describe("isCalendarDay", () => {
  it("accepts real days only", () => {
    expect(isCalendarDay("2024-02-29")).toBe(true);
    expect(isCalendarDay("2023-02-29")).toBe(false);
    expect(isCalendarDay("2024-2-9")).toBe(false);
  });
});

describe("formatting", () => {
  it("groups the social security number and the IBAN for reading", () => {
    expect(formatSocialSecurityNumber("1234120498")).toBe("1234 120498");
    expect(formatSocialSecurityNumber("12345")).toBe("12345");
    expect(formatIban("AT611904300234573201")).toBe("AT61 1904 3002 3457 3201");
  });
});

describe("workerProfileErrorKey", () => {
  it("places each refusal beside its field", () => {
    expect(workerProfileErrorKey("date_of_birth_invalid")).toEqual({ field: "dateOfBirth", key: "dateOfBirthInvalid" });
    expect(workerProfileErrorKey("nationality_inactive")).toEqual({ field: "nationality", key: "nationalityInactive" });
    expect(workerProfileErrorKey("invalid_social_security_number")).toEqual({
      field: "socialSecurityNumber",
      key: "ssnInvalid",
    });
    expect(workerProfileErrorKey("city_country_mismatch")).toEqual({ field: "location", key: "cityCountryMismatch" });
    expect(workerProfileErrorKey("city_inactive")).toEqual({ field: "location", key: "locationInactive" });
    expect(workerProfileErrorKey("reason_required")).toEqual({ field: "reason", key: "reasonRequired" });
    expect(workerProfileErrorKey("worker_not_found")).toEqual({ field: null, key: "notFound" });
    expect(workerProfileErrorKey("something_else")).toBeNull();
    expect(workerProfileErrorKey(null)).toBeNull();
  });
});
