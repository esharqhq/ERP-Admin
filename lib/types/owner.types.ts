import type { AccountStatusFilter, OnboardingStatus } from "@/lib/types/onboarding.types";
import type { PagedQuery } from "@/lib/types/paged.types";
import type { CompanyType, OwnerCompanyDto } from "@/lib/types/identity.types";

/**
 * Owner-account directory (distinct from the KYC verification queue).
 * Backed by `GET /api/admin/owners/bosses` — an **unpaginated, unfiltered**
 * list meant for pickers. For the owners *table*, use `OwnerRowDto` below;
 * this shape carries no status, no onboarding stage and no property count.
 * Also backs `GET /api/owners/{id}` (`owner:read`).
 */
export interface OwnerSummaryDto {
  id: string;
  fullName: string;
  email: string;
  phoneNumber: string;
  isVerified: boolean;
  /** BaseRole code, e.g. "BOSS" | "MANAGER" | "PROPERTY_ADMIN"; null if unset. */
  roleCode: string | null;
  createdAt: string;
  /**
   * Where the owner operates (`owner-location-model.md` §3): ids, not names — the
   * label comes from the FND-1 lists. `null` when unset (owners registered before
   * 2026-08-13). Only an admin changes them, at `PUT /api/owners/{id}`.
   */
  countryId: string | null;
  cityId: string | null;
}

/**
 * `"Default"` marks the single permanent "Walk-in / Manual Orders" account
 * (F-02b·6). Derived server-side from `OwnerUser.IsSystem`, never stored as
 * this string.
 *
 * It is the **one check** that should hide Edit, Delete, Message and Create
 * contract: each of those has its own refusal against this account
 * (`owner_is_system`), and discovering four separate errors is worse than
 * seeing three disabled buttons.
 */
export type OwnerType = "Regular" | "Default";

/**
 * One row of `GET /api/admin/owners` (`PagedResult<OwnerRowDto>`, FND-3).
 * BOSS-owners only — sub-accounts never appear.
 */
export interface OwnerRowDto {
  id: string;
  /**
   * ⚠ Set only on a soft-deleted row, and only reachable through
   * `?status=Deleted` (re-enabled 2026-09-07 — it used to answer `total: 0`).
   * `deletedBy` is the admin who did it. Both are what the restore screen shows.
   */
  deletedAt?: string | null;
  deletedBy?: string | null;
  fullName: string;
  email: string;
  phoneNumber: string;
  /**
   * Coarse account lifecycle: `Active` | `Pending` | `Deleted` | `Lapsed`.
   * ⚠ `Lapsed` was called `Blocked` until 2026-08-28 — same rows, new word. The
   * owner table has no administrative block, so `Blocked` here is a `400`.
   */
  status: string;
  /**
   * ⚠ A **string**, deliberately not `OnboardingStatus`. The Default Owner has
   * no onboarding record at all and reports `"NotApplicable"` — a seventh value
   * the stored state machine's enum does not have and must never gain
   * (F-02b·6 §4.1). Typing this as the union would make an exhaustive `switch`
   * look safe while the walk-in row falls straight through it.
   */
  onboardingStatus: string;
  isVerified: boolean;
  propertyCount: number;
  createdAt: string;
  ownerType: OwnerType;
  /**
   * owner-location-model (2026-08-13). The owner's own city and country **names**
   * (not their company's). `null` when the owner has not set a location.
   *
   * ⚠ Render the column **including its blanks** (f-02-4 §2.1): a blank is exactly
   * the row a city/country filter can never return, which is what lets a short
   * filtered list explain itself.
   */
  city: string | null;
  country: string | null;
  /**
   * F-02 #4. When the owner last **placed an order** — created a task group on one
   * of their properties. `null` when they never have.
   *
   * ⚠ **Not** a last-seen or last-login value. Label it "Last order", never "Last
   * activity": an owner who signs in daily but never orders reads as dormant here,
   * and one who never signs in because their managers order for them reads as
   * active. There is no login-recency data in this API for any user type.
   */
  lastOrderedAt: string | null;
  /** F-02 #4. Tasks across the properties they own; `0` if none. */
  taskCount: number;
}

/**
 * `GET /api/admin/owners` query.
 *
 * `status` (coarse) and `onboardingStatus` (exact stage) AND together — pick
 * one axis per control rather than mixing them.
 *
 * ⚠ Omitting `ownerType` returns **both** types, so the walk-in row is included
 * by default and every unfiltered count is one higher than it was before
 * F-02b·6. That is deliberate: hiding it would make a search for "Walk-in"
 * return nothing and read as "no such account". Pass `Regular` for the old
 * population exactly.
 *
 * There is no `onboardingStatus=NotApplicable` — the filter accepts only the
 * six stored stages. Use `ownerType=Default` to reach the walk-in row.
 */
export interface OwnerListQuery extends PagedQuery {
  search?: string;
  status?: AccountStatusFilter;
  onboardingStatus?: OnboardingStatus;
  ownerType?: OwnerType;
  registeredFrom?: string;
  registeredTo?: string;
  propertyCountMin?: number;
  propertyCountMax?: number;
  /**
   * owner-location-model (2026-08-13). The owner **operates** in this country /
   * city — the owner's own account, not their company, so it reaches every owner.
   * AND-combined. Ids from `GET /api/countries` and `/api/countries/{id}/cities`.
   *
   * ⚠ An unrecognised id returns an **empty page, not an error**, so clear
   * `cityId` whenever the country changes.
   */
  countryId?: string;
  cityId?: string;
  lastOrderedFrom?: string;
  lastOrderedTo?: string;
  /**
   * F-02 #4, and **three-state**. `true` → only owners who have never ordered ·
   * `false` → only those who have · **omitted → both**.
   *
   * ⚠ Omitting is NOT the same as sending `false`. `false` hides every owner who
   * has never ordered, which is usually the exact group being hunted for — so an
   * unchecked control must send nothing at all.
   *
   * ⚠ Sending `true` together with `lastOrderedFrom` or `lastOrderedTo` is
   * `400 invalid_filter_value`: an owner with no order has no date to compare, so
   * the pair is a contradiction rather than an empty result.
   */
  neverOrdered?: boolean;
  taskCountMin?: number;
  taskCountMax?: number;
}

// ── Admin owner profile edit (F-02b·7, PUT /api/owners/{id}) ────────────────

/**
 * Body of `PUT /api/owners/{id}`.
 *
 * Every field is optional and an omitted or blank one means **leave
 * unchanged** — there is deliberately no way to clear a value here, so a form
 * that sends all fields on every save cannot wipe the ones it did not touch.
 *
 * `reason` is typed as required even though the schema marks it optional: it
 * is validated in the service rather than by model attributes, specifically so
 * the failure keeps this API's `{error}` envelope, and a blank one is
 * `400 reason_required`.
 */
export interface AdminUpdateOwnerProfileRequest {
  firstName?: string;
  lastName?: string;
  profilePictureUrl?: string;
  reason: string;
  /**
   * The company block correction (`f-02b-7-admin-owner-edit.md` §4.1, 2026-11-29).
   * Accepted only past review, like the names; refused for a private person
   * (`404 company_not_found`) and while a contract waits for the owner's signature
   * (`409 contract_out_for_signature`). `null`, `{}` or all blank asks nothing.
   */
  company?: AdminCorrectOwnerCompanyRequest;
}

/**
 * `AdminCorrectOwnerCompanyRequest`. Every field optional; **blank or absent leaves
 * a field unchanged, never clears it**. Dates are date-times; `type` is the
 * `CompanyType` member **name** (an unknown name fails model binding as
 * problem-details, a number outside 1–14 is `400 invalid_company_type`). Built by
 * `buildCompanyCorrection` (`lib/owners/company-edit.ts`).
 */
export interface AdminCorrectOwnerCompanyRequest {
  name?: string;
  type?: CompanyType;
  licenseNumber?: string;
  licenseExpiry?: string;
  registrationDate?: string;
  /** The street and number only; `postalCode` and `city` are their own fields. */
  registrationAddress?: string;
  /** 4 or 5 digits (`400 invalid_postal_code`). */
  postalCode?: string;
  /** Free text, at most 100 characters — not an FND-1 city id. */
  city?: string;
  /** At most 50 characters. */
  taxNumber?: string;
  /** At most 50 characters. */
  vatNumber?: string;
}

/**
 * Response of `PUT /api/owners/{id}`.
 *
 * `fullName` is the **display** name the owner chose at registration. It is
 * returned for context, is not editable here, and is deliberately never
 * reconciled with the legal `firstName`/`lastName` pair — expect the two to
 * differ legitimately; that is not a data error.
 *
 * `firstName`, `lastName` and `onboardingStatus` are all `null` for a
 * sub-account, which has no identity record at all.
 */
export interface AdminOwnerProfileDto {
  id: string;
  fullName: string;
  firstName: string | null;
  lastName: string | null;
  profilePictureUrl: string | null;
  /** Serialized by name (`"Kyc"` … `"Active"`), never as a number. */
  onboardingStatus: string | null;
  updatedAt: string | null;
  /**
   * The company as stored after the edit, whether or not the request corrected it;
   * `null` for a private person and for a sub-account (§5).
   */
  company?: OwnerCompanyDto | null;
  /** The location as stored after the edit (`owner-location-model.md` §3); `null` when unset. */
  countryId?: string | null;
  cityId?: string | null;
}
