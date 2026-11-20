import { describe, expect, it } from "vitest";
import {
  adminNoteLabelKey,
  canOfferRevoke,
  isAdminGrant,
} from "@/lib/skill-requests/display";
import type { SkillRequestStatus } from "@/lib/types/skill-request.types";

describe("adminNoteLabelKey", () => {
  const ask = (status: SkillRequestStatus) => ({ status, origin: "WorkerRequest" });
  const grant = (status: SkillRequestStatus) => ({ status, origin: "AdminGrant" });

  /**
   * `adminNote` is one field with three meanings: the admin's question while
   * InfoRequested, the rejection reason once Rejected (reject overwrites the same
   * column), and the grant's reason on a row an admin gave. One generic label is
   * wrong in every state.
   */
  it("calls it a question while the worker is being asked", () => {
    expect(adminNoteLabelKey(ask("InfoRequested"))).toBe("adminQuestion");
  });

  it("calls it the rejection reason once rejected", () => {
    expect(adminNoteLabelKey(ask("Rejected"))).toBe("rejectionReason");
  });

  /** f-06-a §5.1: on an `AdminGrant` row the note is the grant's reason. */
  it("calls it the grant's reason on a row an admin gave", () => {
    expect(adminNoteLabelKey(grant("Approved"))).toBe("grantReason");
  });

  /** Revoke does not clear it, and why the skill was given is still true history. */
  it("keeps the grant's reason on a granted row that was later revoked", () => {
    expect(adminNoteLabelKey(grant("Revoked"))).toBe("grantReason");
  });

  /**
   * ⚠ The trap the guide names: approving never clears `adminNote`, so a worker's
   * own request that went through InfoRequested still carries the old question. It
   * must not be shown, and certainly not as a grant reason.
   */
  it("has no label for a worker's own approved or revoked request", () => {
    expect(adminNoteLabelKey(ask("Approved"))).toBeNull();
    expect(adminNoteLabelKey(ask("Revoked"))).toBeNull();
    expect(adminNoteLabelKey(ask("Pending"))).toBeNull();
  });

  it("treats an origin this build does not know as a worker's request", () => {
    expect(adminNoteLabelKey({ status: "Approved", origin: "SomethingNew" })).toBeNull();
  });
});

describe("isAdminGrant", () => {
  it("is true only for exactly AdminGrant", () => {
    expect(isAdminGrant("AdminGrant")).toBe(true);
    expect(isAdminGrant("WorkerRequest")).toBe(false);
    expect(isAdminGrant("adminGrant")).toBe(false);
    expect(isAdminGrant(undefined)).toBe(false);
    expect(isAdminGrant(null)).toBe(false);
  });
});

describe("canOfferRevoke", () => {
  const APPROVED = {
    status: "Approved" as const,
    professionCode: "WINDOW_CLEANING",
    heldSkillCount: 2,
  };

  it("offers revoke on an approved request", () => {
    expect(canOfferRevoke(APPROVED)).toBe(true);
  });

  /** Revoke acts from `Approved` only — every other state is a 400. */
  it("never offers revoke from any other status", () => {
    for (const status of [
      "Pending",
      "InfoRequested",
      "Rejected",
      "Revoked",
    ] as const) {
      expect(canOfferRevoke({ ...APPROVED, status })).toBe(false);
    }
  });

  /**
   * `cannot_revoke_general` — GENERAL is the protected default every worker is
   * registered with, so the control is hidden rather than allowed to fail. Keyed on
   * `code`, never on a display name, because the name is admin-editable.
   */
  it("never offers revoke on the protected default skill", () => {
    expect(canOfferRevoke({ ...APPROVED, professionCode: "GENERAL" })).toBe(false);
  });

  /** `cannot_revoke_last_skill` — a worker with no skills could join nothing. */
  it("never offers revoke when it is the worker's only skill", () => {
    expect(canOfferRevoke({ ...APPROVED, heldSkillCount: 1 })).toBe(false);
    expect(canOfferRevoke({ ...APPROVED, heldSkillCount: 0 })).toBe(false);
  });
});
