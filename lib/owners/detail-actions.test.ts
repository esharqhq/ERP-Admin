import { describe, expect, it } from "vitest";
import {
  buildOwnerUpdateBody,
  ownerDetailActions,
} from "@/lib/owners/detail-actions";

const WALK_IN = "00000000-0000-0000-0000-00000000dead";
const REGULAR = "11111111-1111-1111-1111-111111111111";

describe("ownerDetailActions", () => {
  it("refuses everything on the walk-in account, and wins over the KYC read", () => {
    // The server returns owner_is_system ahead of every other check, so a
    // 404 from the KYC read must not reclassify this as a sub-account.
    expect(
      ownerDetailActions({
        ownerId: WALK_IN,
        walkInId: WALK_IN,
        kycRead: "absent",
        onboardingStatus: null,
      }),
    ).toEqual({
      isWalkIn: true,
      canEdit: false,
      canDelete: false,
      nameLock: "system",
      locationOnly: false,
    });
  });

  it("offers a location-only edit when no profile row exists", () => {
    // owner-location-model §3: a location is not identity data. owner_profile_not_found
    // fires only for a name or company field (f-02b-7 §7), so the location stays editable.
    expect(
      ownerDetailActions({
        ownerId: REGULAR,
        walkInId: WALK_IN,
        kycRead: "absent",
        onboardingStatus: null,
      }),
    ).toEqual({
      isWalkIn: false,
      canEdit: true,
      canDelete: true,
      nameLock: "no-profile",
      locationOnly: true,
    });
  });

  it("offers a location-only edit when the KYC read is forbidden", () => {
    // Without the read the names cannot be prefilled or known to be writable,
    // but the location needs neither.
    expect(
      ownerDetailActions({
        ownerId: REGULAR,
        walkInId: WALK_IN,
        kycRead: "forbidden",
        onboardingStatus: null,
      }),
    ).toEqual({
      isWalkIn: false,
      canEdit: true,
      canDelete: true,
      nameLock: null,
      locationOnly: true,
    });
  });

  it.each(["Kyc", "Rejected"])(
    "locks the name at %s because the owner can still fix it themselves",
    (status) => {
      expect(
        ownerDetailActions({
          ownerId: REGULAR,
          walkInId: WALK_IN,
          kycRead: "visible",
          onboardingStatus: status,
        }),
      ).toEqual({
        isWalkIn: false,
        canEdit: true,
        canDelete: true,
        nameLock: "self-editable",
        locationOnly: false,
      });
    },
  );

  it.each(["Review", "Approved", "Contract", "Active"])(
    "opens the name at %s, where the owner is frozen out",
    (status) => {
      expect(
        ownerDetailActions({
          ownerId: REGULAR,
          walkInId: WALK_IN,
          kycRead: "visible",
          onboardingStatus: status,
        }),
      ).toEqual({
        isWalkIn: false,
        canEdit: true,
        canDelete: true,
        nameLock: null,
        locationOnly: false,
      });
    },
  );

  it("still hides edit for the walk-in account when walkInId is unknown", () => {
    // The lookup 403s or the environment is unseeded. The walk-in account has
    // no onboarding record either way, so the KYC 404 catches it — Edit stays
    // hidden with a message that is still true. Only Delete is exposed.
    const a = ownerDetailActions({
      ownerId: WALK_IN,
      walkInId: null,
      kycRead: "absent",
      onboardingStatus: null,
    });
    expect(a.canEdit).toBe(false);
    expect(a.nameLock).toBe("no-profile");
    expect(a.canDelete).toBe(true);
  });

  it("hides edit when the KYC read is forbidden and the walk-in account cannot be ruled out", () => {
    // The walk-in lookup failed (walkInId null) and the KYC read was refused: this
    // may be the walk-in account, which refuses every edit (owner_is_system).
    const a = ownerDetailActions({
      ownerId: WALK_IN,
      walkInId: null,
      kycRead: "forbidden",
      onboardingStatus: null,
    });
    expect(a.canEdit).toBe(false);
    expect(a.locationOnly).toBe(false);
    expect(a.canDelete).toBe(true);
  });

  it("treats an unrecognised status as editable", () => {
    // The two locking stages are a closed, named set. A stage added later is
    // far likelier to be a later one, where admin edit is legal — and the
    // server still refuses with 409 if that guess is wrong.
    expect(
      ownerDetailActions({
        ownerId: REGULAR,
        walkInId: WALK_IN,
        kycRead: "visible",
        onboardingStatus: "SomethingNew",
      }).nameLock,
    ).toBeNull();
  });
});

describe("buildOwnerUpdateBody", () => {
  it("sends both names with the reason", () => {
    expect(
      buildOwnerUpdateBody({
        firstName: "Hans",
        lastName: "Schmidt",
        reason: "Ticket #4412",
      }),
    ).toEqual({ firstName: "Hans", lastName: "Schmidt", reason: "Ticket #4412" });
  });

  it("omits a blank field rather than sending an empty string", () => {
    // "" is read as "leave unchanged", so sending it is harmless — but omitting
    // it keeps the request honest about what is being changed.
    expect(
      buildOwnerUpdateBody({ firstName: "Hans", lastName: "   ", reason: "typo" }),
    ).toEqual({ firstName: "Hans", reason: "typo" });
  });

  it("trims before deciding a field is blank", () => {
    expect(
      buildOwnerUpdateBody({ firstName: "  Hans  ", lastName: "", reason: "  typo  " }),
    ).toEqual({ firstName: "Hans", reason: "typo" });
  });

  it("refuses a blank reason", () => {
    // Validated in the service, not by model attributes — a blank one is a
    // 400 reason_required. Refuse before the round trip.
    expect(
      buildOwnerUpdateBody({ firstName: "Hans", lastName: "Schmidt", reason: "  " }),
    ).toBeNull();
  });

  it("refuses a body with no name at all", () => {
    // Two blanks would change nothing, write no audit entry, and still return
    // 200 — a silent no-op that reads as success.
    expect(
      buildOwnerUpdateBody({ firstName: "", lastName: "", reason: "typo" }),
    ).toBeNull();
  });

  const stored = { firstName: "Hans", lastName: "Schmidt" };

  it("leaves out a name equal to the stored one", () => {
    expect(
      buildOwnerUpdateBody({ firstName: "Hans", lastName: "Schmidt-Weber", reason: "typo", stored }),
    ).toEqual({ lastName: "Schmidt-Weber", reason: "typo" });
  });

  it("refuses when nothing differs from what is stored", () => {
    // Prefilled names that were never touched are not a correction.
    expect(
      buildOwnerUpdateBody({ firstName: "Hans ", lastName: "Schmidt", reason: "typo", stored }),
    ).toBeNull();
  });

  it("sends a company-only correction without the names", () => {
    expect(
      buildOwnerUpdateBody({
        firstName: "Hans",
        lastName: "Schmidt",
        reason: "Register extract",
        stored,
        company: { vatNumber: "ATU1" },
      }),
    ).toEqual({ company: { vatNumber: "ATU1" }, reason: "Register extract" });
  });

  it("still refuses a blank reason with a company change", () => {
    expect(
      buildOwnerUpdateBody({
        firstName: "Hans",
        lastName: "Schmidt",
        reason: " ",
        stored,
        company: { vatNumber: "ATU1" },
      }),
    ).toBeNull();
  });
});

describe("buildOwnerUpdateBody with a location", () => {
  const stored = { firstName: "Hans", lastName: "Schmidt" };
  const location = { countryId: "at", cityId: "graz" };

  it("sends a location-only correction without the names", () => {
    expect(
      buildOwnerUpdateBody({ firstName: "Hans", lastName: "Schmidt", reason: "Wrong city", stored, location }),
    ).toEqual({ countryId: "at", cityId: "graz", reason: "Wrong city" });
  });

  it("sends a location with no names at all, as the location-only dialog does", () => {
    expect(buildOwnerUpdateBody({ firstName: "", lastName: "", reason: "Wrong city", location })).toEqual({
      countryId: "at",
      cityId: "graz",
      reason: "Wrong city",
    });
  });

  it("sends a name and a location together", () => {
    expect(
      buildOwnerUpdateBody({ firstName: "Hans", lastName: "Schmid", reason: "Ticket", stored, location }),
    ).toEqual({ lastName: "Schmid", countryId: "at", cityId: "graz", reason: "Ticket" });
  });

  it("still refuses a blank reason with a location change", () => {
    expect(buildOwnerUpdateBody({ firstName: "", lastName: "", reason: " ", location })).toBeNull();
  });
});
