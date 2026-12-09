/**
 * F-03·1 structured document data (PR #47, live 2026-08-03). The subject writes all
 * of this, and while they are at `Kyc`/`Rejected` the correction loop is
 * reject-with-reason → subject edits → subject re-submits.
 *
 * Since 2026-11-29 an admin can also correct an owner's **company block** once the
 * owner is past review (`PUT /api/owners/{id}` → `company`, `f-02b-7-admin-owner-edit.md`).
 * Owner Detail offers it (`lib/owners/company-edit.ts`); the passport facts still have no admin write.
 */

/** Legal names off the passport. Allowed to differ from the account's display name; never reconciled. */
export interface OwnerIdentityDto {
  firstName: string | null;
  lastName: string | null;
  passportNumber: string | null;
  /** Not validated as future-dated by the server. The expiry ladder acts on it. */
  passportExpiry: string | null;
}

/** The owner block plus the worker's own service licence. */
export interface WorkerIdentityDto extends OwnerIdentityDto {
  /** The worker's own service licence, not a company's. Optional even at submit. */
  licenseExpiry: string | null;
}

/**
 * `CompanyType` as the wire sends it, by member name (`f-03-1-structured-document-data.md`
 * §4.2). The ten Austrian forms plus `Other` are offered since 2026-11-29; the last three
 * are still accepted and shown, no longer offered.
 *
 * ⚠ **Never print a member.** Show `OwnerCompanyDto.typeDisplayName` ("GmbH", "e.U.") —
 * see `companyLegalForm` in `lib/onboarding/company.ts`. The type stays open: this list
 * went 5 → 14 in one entry, and a member this build has not met must still render.
 */
export const COMPANY_TYPES = [
  "Einzelunternehmen",
  "EingetragenesUnternehmen",
  "Gesbr",
  "Og",
  "Kg",
  "Gmbh",
  "FlexCo",
  "Ag",
  "Genossenschaft",
  "StilleGesellschaft",
  "Other",
  "Llc",
  "IndividualEntrepreneur",
  "SoleTrader",
] as const;
export type CompanyType = (typeof COMPANY_TYPES)[number] | (string & {});

/**
 * Present only when the owner is a legal entity. **A null company means the owner is a
 * natural person** — the absence is the fact. There is no `isLegalEntity` flag and no
 * CompanyType member meaning "not a company"; never default this to an empty object.
 *
 * Shape as of 2026-11-29 (`f-03-1-structured-document-data.md` §4.2).
 */
export interface OwnerCompanyDto {
  id: string;
  name: string | null;
  /** The member name. Show `typeDisplayName` instead. */
  type: CompanyType;
  /** What to show for the legal form ("GmbH", "e.U.", "stille Gesellschaft"). */
  typeDisplayName: string | null;
  /** Optional since 2026-11-29: `null` when the owner gave none. */
  licenseNumber: string | null;
  /**
   * Optional, and **read by no rule** since 2026-11-29: nothing warns or reverts the
   * owner when it passes (the expiry ladder watches only the contract and the passport).
   * Show it as a plain date, never as an expiry warning.
   */
  licenseExpiry: string | null;
  /** `null` only for `Einzelunternehmen`, `Gesbr`, `StilleGesellschaft` and `Other`. */
  registrationDate: string | null;
  /**
   * The **street and number only** since 2026-11-29 ("Musterstraße 1"); the postal code
   * and city are their own fields. Read the whole address through `companyAddressLine`.
   */
  registrationAddress: string | null;
  /** 4 or 5 digits. Never `null` per the guide; typed nullable to render safely. */
  postalCode: string | null;
  city: string | null;
  /** Required on write since 2026-11-29, so never `null` on a company saved after it. */
  taxNumber: string | null;
  /** The VAT (UID) number. Optional: `null` when the owner gave none. */
  vatNumber: string | null;
}
