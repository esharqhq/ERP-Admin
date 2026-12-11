import { describe, expect, it } from "vitest";
import {
  addMonths,
  formSections,
  noticeChoice,
  noticeFields,
  NOTICE_PRESETS,
  probationChoice,
  probationFields,
  PROBATION_PRESETS,
  sectionOfBlocker,
  sectionStates,
  termLengthOf,
} from "@/lib/contracts/form-sections";
import { EMPTY_CONTRACT_FORM, type ContractFormValues } from "@/lib/contracts/term";

const form = (patch: Partial<ContractFormValues> = {}): ContractFormValues => ({
  ...EMPTY_CONTRACT_FORM,
  ...patch,
});

describe("formSections", () => {
  it("lists the worker's four and the owner's three", () => {
    expect(formSections("worker")).toEqual(["term", "probation", "notice", "file"]);
    expect(formSections("owner")).toEqual(["term", "clauses", "file"]);
  });
});

describe("probationChoice", () => {
  it("reads none, a preset and anything else", () => {
    expect(probationChoice(form())).toEqual({ kind: "none" });
    expect(probationChoice(form({ probationLength: "0" }))).toEqual({ kind: "none" });
    expect(probationChoice(form({ probationLength: "3", probationUnit: "Months" }))).toEqual({
      kind: "preset",
      id: "3m",
    });
    expect(probationChoice(form({ probationLength: "5", probationUnit: "Weeks" }))).toEqual({
      kind: "custom",
    });
    expect(probationChoice(form({ probationLength: "abc" }))).toEqual({ kind: "custom" });
  });

  it("writes a pick back as fields", () => {
    expect(probationFields(PROBATION_PRESETS[0])).toEqual({ probationLength: "1", probationUnit: "Months" });
    expect(probationFields(null)).toEqual({ probationLength: "", probationUnit: "Months" });
  });
});

describe("noticeChoice", () => {
  it("is a preset only when both sides match it and there is no note", () => {
    const two = noticeFields(NOTICE_PRESETS[0]);
    expect(noticeChoice(form(two))).toEqual({ kind: "preset", id: "2w" });
    expect(noticeChoice(form({ ...two, noticeNote: "x" }))).toEqual({ kind: "custom" });
    expect(noticeChoice(form({ ...two, noticeEmployeeLength: "4" }))).toEqual({ kind: "custom" });
  });

  it("is none when every notice field is empty", () => {
    expect(noticeChoice(form())).toEqual({ kind: "none" });
    expect(noticeChoice(form(noticeFields(null)))).toEqual({ kind: "none" });
  });

  it("is custom for one side only", () => {
    expect(noticeChoice(form({ noticeEmployerLength: "2" }))).toEqual({ kind: "custom" });
  });
});

describe("addMonths", () => {
  it("keeps the day of the month", () => {
    expect(addMonths("2026-12-09", 12)).toBe("2027-12-09");
    expect(addMonths("2026-11-07", 6)).toBe("2027-05-07");
  });

  it("clamps to a shorter month's last day", () => {
    expect(addMonths("2026-01-31", 1)).toBe("2026-02-28");
    expect(addMonths("2027-08-31", 6)).toBe("2028-02-29");
  });

  it("answers empty for a start that is not a date", () => {
    expect(addMonths("", 6)).toBe("");
  });
});

describe("termLengthOf", () => {
  it("finds the picked length, else null", () => {
    expect(termLengthOf("2026-12-09", "2027-12-09")).toBe(12);
    expect(termLengthOf("2026-12-09", "2027-12-10")).toBeNull();
    expect(termLengthOf("", "2027-12-09")).toBeNull();
  });
});

describe("sectionOfBlocker", () => {
  it("points each blocker at its section", () => {
    expect(sectionOfBlocker("periodBackwards")).toBe("term");
    expect(sectionOfBlocker("probationInvalid")).toBe("probation");
    expect(sectionOfBlocker("noticeIncomplete")).toBe("notice");
  });
});

describe("sectionStates", () => {
  it("leaves a term being filled in open, not in error", () => {
    expect(sectionStates(form(), "worker").term).toBe("open");
    expect(sectionStates(form({ term: "fixed", eligibleFrom: "2026-12-09" }), "worker").term).toBe("open");
  });

  it("marks the term done once complete, and the first blocker's section in error", () => {
    const term = form({ term: "permanent", eligibleFrom: "2026-12-09" });
    expect(sectionStates(term, "worker")).toMatchObject({ term: "done", probation: "done", notice: "done" });
    const oneSide = form({ term: "permanent", eligibleFrom: "2026-12-09", noticeEmployerLength: "2" });
    expect(sectionStates(oneSide, "worker").notice).toBe("error");
  });

  it("flags backwards dates on the term", () => {
    const back = form({ term: "fixed", eligibleFrom: "2026-12-09", eligibleTo: "2026-12-01" });
    expect(sectionStates(back, "worker").term).toBe("error");
  });
});
