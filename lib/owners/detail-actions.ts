import type { AdminCorrectOwnerCompanyRequest } from "@/lib/types/owner.types";

/**
 * What Owner Detail may offer, derived from three reads that arrive separately.
 *
 * This lives in `lib/` rather than inside the component because vitest in this
 * repo runs node-only over `lib/**` and `hooks/**` — logic left in a component
 * is logic left unverified, and every rule below is one the server enforces.
 */

/**
 * The three outcomes of `GET /api/admin/kyc/owner/{id}`, which are three
 * different facts and must not be collapsed into a boolean:
 *
 * - `visible`   — 200. The owner has an `OwnerProfile`. Its `identity` fields
 *                 may still be all null; an unfilled profile is still a profile.
 * - `absent`    — 404. No profile row. This is the state behind the endpoint's
 *                 `400 owner_profile_not_found`.
 * - `forbidden` — 403, or any other failure. Says nothing about the owner.
 */
export type KycRead = "visible" | "forbidden" | "absent";

/** Why the legal-name fields are not writable. Three reasons, three messages. */
export type NameLock = "self-editable" | "no-profile" | "system" | null;

export interface OwnerDetailActions {
  isWalkIn: boolean;
  canEdit: boolean;
  canDelete: boolean;
  nameLock: NameLock;
  /**
   * Edit offers only the location (and the reason): the KYC read is absent or
   * forbidden, so the names cannot be prefilled — but a location is not identity
   * data, and the route takes it at any status and without a profile
   * (`owner-location-model.md` §3; `owner_profile_not_found` fires only for a
   * name or company field, `f-02b-7` §7).
   */
  locationOnly: boolean;
}

export interface OwnerUpdateBody {
  firstName?: string;
  lastName?: string;
  reason: string;
  company?: AdminCorrectOwnerCompanyRequest;
  countryId?: string;
  cityId?: string;
}

/**
 * The only two stages where the owner can still write their own legal name via
 * `PUT /api/kyc/identity`. The admin endpoint and the owner endpoint are exact
 * complements — exactly one party can write at any moment — so these are the
 * two stages where the admin route answers `409 owner_can_self_edit`.
 */
const SELF_EDITABLE = new Set(["Kyc", "Rejected"]);

export function ownerDetailActions(input: {
  ownerId: string;
  walkInId: string | null;
  kycRead: KycRead;
  /** Meaningful only when `kycRead === "visible"`. */
  onboardingStatus: string | null;
}): OwnerDetailActions {
  const { ownerId, walkInId, kycRead, onboardingStatus } = input;

  // First, mirroring the server: owner_is_system is returned ahead of the
  // subject lookup on both routes, so it wins over everything below.
  if (walkInId !== null && ownerId === walkInId) {
    return { isWalkIn: true, canEdit: false, canDelete: false, nameLock: "system", locationOnly: false };
  }

  if (kycRead === "absent") {
    // The walk-in account has no onboarding record either, so with its id unknown
    // (the lookup 403s, or an unseeded environment) a 404 here cannot rule it out:
    // Edit stays hidden rather than opening onto a certain `owner_is_system`.
    const canEdit = walkInId !== null;
    return { isWalkIn: false, canEdit, canDelete: true, nameLock: "no-profile", locationOnly: canEdit };
  }

  // Nothing to prefill and no way to know whether the name is writable — but the
  // location needs neither, so Edit opens on the location alone. Not while the
  // walk-in id is unknown: as above, this could be the walk-in account.
  if (kycRead === "forbidden") {
    const canEdit = walkInId !== null;
    return { isWalkIn: false, canEdit, canDelete: true, nameLock: null, locationOnly: canEdit };
  }

  const locked = onboardingStatus !== null && SELF_EDITABLE.has(onboardingStatus);
  return {
    isWalkIn: false,
    canEdit: true,
    canDelete: true,
    nameLock: locked ? "self-editable" : null,
    locationOnly: false,
  };
}

/**
 * Build the PUT body, or `null` when it must not be sent.
 *
 * Two refusals, both because the endpoint would otherwise accept the request
 * and do nothing: a blank `reason` is `400 reason_required` (validated in the
 * service, not by model attributes), and a body that changes nothing is a
 * silent no-op — it writes no audit entry and still returns `200`.
 *
 * With `stored`, a name equal to the stored one is left out, so a company-only
 * correction says only that and "nothing to save" means nothing differs. A blank
 * name is always left out: `""` means "leave unchanged".
 *
 * `company` is the already-built correction (`buildCompanyCorrection`), `null`
 * when the block is unchanged; `location` likewise (`buildOwnerLocationEdit`),
 * always both ids when sent.
 */
export function buildOwnerUpdateBody(input: {
  firstName: string;
  lastName: string;
  reason: string;
  stored?: { firstName: string | null; lastName: string | null };
  company?: AdminCorrectOwnerCompanyRequest | null;
  location?: { countryId: string; cityId: string } | null;
}): OwnerUpdateBody | null {
  const firstName = input.firstName.trim();
  const lastName = input.lastName.trim();
  const reason = input.reason.trim();
  const same = (typed: string, held: string | null | undefined) =>
    input.stored !== undefined && typed === (held ?? "").trim();

  const sendFirst = !!firstName && !same(firstName, input.stored?.firstName);
  const sendLast = !!lastName && !same(lastName, input.stored?.lastName);
  const company = input.company ?? null;
  const location = input.location ?? null;

  if (!reason) return null;
  if (!sendFirst && !sendLast && !company && !location) return null;

  return {
    ...(sendFirst ? { firstName } : {}),
    ...(sendLast ? { lastName } : {}),
    ...(company ? { company } : {}),
    ...(location ? { countryId: location.countryId, cityId: location.cityId } : {}),
    reason,
  };
}
