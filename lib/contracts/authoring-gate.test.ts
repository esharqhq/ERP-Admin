import { describe, expect, it } from "vitest";
import { saveDraftBlocker, sendBlocker } from "@/lib/contracts/authoring-gate";
import { EMPTY_CONTRACT_FORM, type ContractFormValues } from "@/lib/contracts/term";

const form = (over: Partial<ContractFormValues> = {}): ContractFormValues => ({
  ...EMPTY_CONTRACT_FORM,
  term: "fixed",
  ...over,
});
const fixed = (from: string, to: string) =>
  form({ eligibleFrom: from, eligibleTo: to });

describe("saveDraftBlocker", () => {
  it("blocks on the account, not the form, when authoring is illegal", () => {
    // The blocker the admin can act on is the account one — reporting the empty
    // period to someone who cannot author at all sends them to the wrong problem.
    expect(saveDraftBlocker(false, fixed("", ""), "owner")).toBe("locked");
    expect(saveDraftBlocker(false, fixed("2026-09-01", "2027-09-01"), "owner")).toBe("locked");
  });

  it("asks for the term first — nothing is preselected", () => {
    expect(saveDraftBlocker(true, EMPTY_CONTRACT_FORM, "owner")).toBe("termMissing");
  });

  it("names the empty period — the state every newly approved owner starts in", () => {
    expect(saveDraftBlocker(true, fixed("", ""), "owner")).toBe("periodMissing");
    expect(saveDraftBlocker(true, fixed("2026-09-01", ""), "owner")).toBe("periodMissing");
    expect(saveDraftBlocker(true, fixed("", "2027-09-01"), "owner")).toBe("periodMissing");
  });

  it("tells a backwards period apart from a missing one", () => {
    expect(saveDraftBlocker(true, fixed("2027-09-01", "2026-09-01"), "owner")).toBe(
      "periodBackwards",
    );
  });

  it("allows a same-day period", () => {
    // `toUtcIso(to, true)` ends the day at 23:59:59, so from === to is a real
    // 24h period on the wire, not an empty one. The old strict `from < to`
    // killed Save draft for it with no explanation.
    expect(saveDraftBlocker(true, fixed("2026-09-01", "2026-09-01"), "owner")).toBeNull();
  });

  it("allows an ordinary period", () => {
    expect(saveDraftBlocker(true, fixed("2026-09-01", "2027-09-01"), "owner")).toBeNull();
  });

  it("needs only the start for a permanent contract", () => {
    const permanent = form({ term: "permanent", eligibleFrom: "2026-09-01" });
    expect(saveDraftBlocker(true, permanent, "owner")).toBeNull();
    expect(saveDraftBlocker(true, { ...permanent, eligibleFrom: "" }, "owner")).toBe(
      "periodMissing",
    );
  });
});

describe("sendBlocker", () => {
  it("blocks on the account first", () => {
    expect(sendBlocker(false, "Draft")).toBe("locked");
  });

  it("asks for a draft when nothing has been saved yet", () => {
    expect(sendBlocker(true, null)).toBe("needsDraft");
  });

  it("asks for a draft when the newest contract has already ended", () => {
    // These phases fall through to the authoring form (they are neither Sent nor
    // live), where saving writes a *new* contract — so the way forward is the
    // same sentence as having no contract at all.
    expect(sendBlocker(true, "Expired")).toBe("needsDraft");
    expect(sendBlocker(true, "Lapsed")).toBe("needsDraft");
    expect(sendBlocker(true, "Terminated")).toBe("needsDraft");
  });

  it("allows sending a saved draft", () => {
    expect(sendBlocker(true, "Draft")).toBeNull();
  });
});
