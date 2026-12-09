import { describe, expect, it } from "vitest";
import {
  buildTermBody,
  buildWorkerExtras,
  contractEnd,
  defaultProbationFields,
  EMPTY_CONTRACT_FORM,
  isFirstContract,
  newContractFields,
  parsePeriod,
  termBlocker,
  termFieldsFrom,
  type ContractFormValues,
} from "@/lib/contracts/term";

const form = (over: Partial<ContractFormValues> = {}): ContractFormValues => ({
  ...EMPTY_CONTRACT_FORM,
  term: "fixed",
  eligibleFrom: "2026-12-10",
  eligibleTo: "2027-12-09",
  ...over,
});

describe("parsePeriod", () => {
  it("reads empty and zero as no period", () => {
    expect(parsePeriod("", "Months")).toEqual({ kind: "none" });
    expect(parsePeriod(" 0 ", "Weeks")).toEqual({ kind: "none" });
  });

  it("holds each unit to its own range — 52 weeks, 12 months", () => {
    expect(parsePeriod("52", "Weeks")).toEqual({ kind: "period", length: 52, unit: "Weeks" });
    expect(parsePeriod("53", "Weeks")).toEqual({ kind: "invalid" });
    expect(parsePeriod("12", "Months")).toEqual({ kind: "period", length: 12, unit: "Months" });
    expect(parsePeriod("13", "Months")).toEqual({ kind: "invalid" });
  });

  it("refuses anything that is not a whole number", () => {
    expect(parsePeriod("1.5", "Months")).toEqual({ kind: "invalid" });
    expect(parsePeriod("-1", "Months")).toEqual({ kind: "invalid" });
    expect(parsePeriod("two", "Weeks")).toEqual({ kind: "invalid" });
  });
});

describe("termBlocker", () => {
  it("asks for a term before anything else", () => {
    expect(termBlocker({ ...form(), term: null }, "worker")).toBe("termMissing");
  });

  it("does not ask a permanent contract for an end date", () => {
    expect(termBlocker(form({ term: "permanent", eligibleTo: "" }), "owner")).toBeNull();
  });

  it("ignores probation and notice on the owner side", () => {
    expect(
      termBlocker(form({ probationLength: "99", noticeEmployerLength: "3" }), "owner"),
    ).toBeNull();
  });

  it("refuses a probation the server would refuse", () => {
    expect(termBlocker(form({ probationLength: "13", probationUnit: "Months" }), "worker")).toBe(
      "probationInvalid",
    );
  });

  it("wants both notice periods or neither", () => {
    expect(termBlocker(form({ noticeEmployerLength: "4" }), "worker")).toBe("noticeIncomplete");
    // A note alone has no periods to annotate.
    expect(termBlocker(form({ noticeNote: "by letter" }), "worker")).toBe("noticeIncomplete");
    expect(
      termBlocker(form({ noticeEmployerLength: "4", noticeEmployeeLength: "2" }), "worker"),
    ).toBeNull();
  });

  it("names a bad notice length before a missing side", () => {
    expect(termBlocker(form({ noticeEmployerLength: "60" }), "worker")).toBe("noticeInvalid");
  });

  it("caps the note at 500 characters", () => {
    const v = form({
      noticeEmployerLength: "4",
      noticeEmployeeLength: "2",
      noticeNote: "x".repeat(501),
    });
    expect(termBlocker(v, "worker")).toBe("noteTooLong");
    expect(termBlocker({ ...v, noticeNote: "x".repeat(500) }, "worker")).toBeNull();
  });
});

describe("buildTermBody", () => {
  it("sends a date and isPermanent false for a fixed term", () => {
    expect(buildTermBody(form())).toEqual({
      eligibleFrom: "2026-12-10T00:00:00.000Z",
      eligibleTo: "2027-12-09T23:59:59.000Z",
      isPermanent: false,
    });
  });

  it("leaves the date out entirely for a permanent term — exactly one of the two", () => {
    // The end-date input still holds a value here; it must not reach the body,
    // or the server sees both and answers 400 invalid_contract_period.
    const body = buildTermBody(form({ term: "permanent" }));
    expect(body).toEqual({ eligibleFrom: "2026-12-10T00:00:00.000Z", isPermanent: true });
    expect("eligibleTo" in body).toBe(false);
  });

  it("does not throw on an empty end date when permanent", () => {
    // `toUtcIso("")` throws a RangeError; a permanent term must never reach it.
    expect(() => buildTermBody(form({ term: "permanent", eligibleTo: "" }))).not.toThrow();
  });
});

describe("buildWorkerExtras", () => {
  it("always sends the probation — none goes as length 0, never left out", () => {
    // Left out, the server picks: one month on create, none on renew, keep on edit.
    expect(buildWorkerExtras(form(), "create", false).probation).toEqual({ length: 0 });
    expect(buildWorkerExtras(form(), "edit", true).probation).toEqual({ length: 0 });
    expect(
      buildWorkerExtras(form({ probationLength: "6", probationUnit: "Weeks" }), "renew", false)
        .probation,
    ).toEqual({ length: 6, unit: "Weeks" });
  });

  it("sends a notice whole, with a blank note as none", () => {
    const extras = buildWorkerExtras(
      form({
        noticeEmployerLength: "4",
        noticeEmployerUnit: "Weeks",
        noticeEmployeeLength: "1",
        noticeEmployeeUnit: "Months",
        noticeNote: "  ",
      }),
      "create",
      false,
    );
    expect(extras.notice).toEqual({
      employer: { length: 4, unit: "Weeks" },
      employee: { length: 1, unit: "Months" },
      note: null,
    });
    expect(extras.clearNotice).toBeUndefined();
  });

  it("clears a stored notice on a draft edit when the form is emptied", () => {
    const extras = buildWorkerExtras(form(), "edit", true);
    expect(extras.clearNotice).toBe(true);
    expect(extras.notice).toBeUndefined();
  });

  it("never sends clearNotice beside a notice, nor outside a draft edit", () => {
    const filled = form({ noticeEmployerLength: "4", noticeEmployeeLength: "4" });
    expect(buildWorkerExtras(filled, "edit", true).clearNotice).toBeUndefined();
    expect(buildWorkerExtras(form(), "create", true).clearNotice).toBeUndefined();
    expect(buildWorkerExtras(form(), "edit", false).clearNotice).toBeUndefined();
  });
});

describe("termFieldsFrom", () => {
  it("shows a permanent contract as no end date, even once a successor dated it", () => {
    const fields = termFieldsFrom({
      eligibleFrom: "2026-01-01T00:00:00Z",
      eligibleTo: "2027-03-01T00:00:00Z",
      isPermanent: true,
      probation: null,
      notice: null,
    });
    expect(fields).toMatchObject({ term: "permanent", eligibleTo: "", probationLength: "" });
  });

  it("fills probation and notice from the stored contract", () => {
    const fields = termFieldsFrom({
      eligibleFrom: "2026-01-01T00:00:00Z",
      eligibleTo: "2026-12-31T23:59:59Z",
      isPermanent: false,
      probation: { length: 2, unit: "Months", lastDay: "2026-02-28" },
      notice: {
        employer: { length: 4, unit: "Weeks" },
        employee: { length: 2, unit: "Weeks" },
        note: "in writing",
      },
    });
    expect(fields).toMatchObject({
      term: "fixed",
      eligibleTo: "2026-12-31",
      probationLength: "2",
      probationUnit: "Months",
      noticeEmployerLength: "4",
      noticeEmployeeLength: "2",
      noticeNote: "in writing",
    });
  });

  it("falls back to the form's unit for one it does not offer", () => {
    const fields = termFieldsFrom({
      eligibleFrom: "2026-01-01T00:00:00Z",
      eligibleTo: null,
      isPermanent: true,
      probation: { length: 3, unit: "Days", lastDay: "2026-01-03" },
      notice: null,
    });
    expect(fields.probationUnit).toBe("Months");
  });
});

describe("the first-contract default", () => {
  it("is one month only for a worker who has never signed", () => {
    expect(isFirstContract([])).toBe(true);
    expect(isFirstContract([{ signedAt: null }])).toBe(true);
    expect(isFirstContract([{ signedAt: "2026-01-02T10:00:00Z" }])).toBe(false);
    expect(defaultProbationFields(true)).toEqual({ probationLength: "1", probationUnit: "Months" });
    expect(defaultProbationFields(false).probationLength).toBe("");
  });
});

describe("newContractFields", () => {
  it("clears the term and dates, so a renewal never inherits a permanent contract's start", () => {
    const next = { ...form({ term: "permanent", eligibleFrom: "2025-01-01" }), ...newContractFields(false) };
    expect(next).toMatchObject({ term: null, eligibleFrom: "", eligibleTo: "", probationLength: "" });
    expect(termBlocker(next, "worker")).toBe("termMissing");
  });

  it("starts a first contract at the one-month probation", () => {
    expect(newContractFields(true)).toMatchObject({ probationLength: "1", probationUnit: "Months" });
  });
});

describe("contractEnd", () => {
  it("reads the three shapes §7.8 names", () => {
    expect(contractEnd({ eligibleTo: "2027-01-01T00:00:00Z", isPermanent: false })).toEqual({
      kind: "date",
      iso: "2027-01-01T00:00:00Z",
    });
    expect(contractEnd({ eligibleTo: null, isPermanent: true })).toEqual({ kind: "permanent" });
    expect(contractEnd({ eligibleTo: "2027-01-01T00:00:00Z", isPermanent: true })).toEqual({
      kind: "replacedOn",
      iso: "2027-01-01T00:00:00Z",
    });
  });
});
