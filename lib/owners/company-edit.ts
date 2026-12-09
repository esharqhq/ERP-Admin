/**
 * The admin's correction of an owner's company block — `PUT /api/owners/{id}` →
 * `company` (`f-02b-7-admin-owner-edit.md` §4.1, 2026-11-29).
 *
 * Lives in `lib/` because every rule here is one the server enforces, and vitest
 * only covers `lib/**`. The dialog renders what these functions decide.
 *
 * Three facts shape the builder:
 *
 * - **Blank or absent leaves a field unchanged; an admin can never clear one.** So
 *   emptying a stored value is not a correction the server can make. It is refused
 *   here (`cannotClear`) rather than sent and silently ignored, which would read as
 *   a successful save that brought the old value back.
 * - **Only the difference is sent.** A saved change to any company field sends the
 *   owner a bell and a push naming it (§4.2), so the request says what the admin
 *   changed and nothing more. Dates are compared by calendar day: the stored value
 *   is a date-time, and comparing the raw strings would resend an untouched date.
 * - **The registration-date rule is checked on the company as it will be after the
 *   edit**: the new legal form if changed, else the stored one; the new date if given,
 *   else the stored one.
 */
import type { AdminCorrectOwnerCompanyRequest } from "@/lib/types/owner.types";
import type { CompanyType, OwnerCompanyDto } from "@/lib/types/identity.types";

/**
 * The forms an admin may pick: the ten Austrian forms plus `Other`, the same ones the
 * owner's own form offers (`f-03-1-structured-document-data.md` §4.2). `Llc`,
 * `IndividualEntrepreneur` and `SoleTrader` are still accepted and shown, no longer
 * offered — a company stored with one keeps it until the admin picks another.
 */
export const OFFERED_COMPANY_TYPES = [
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
] as const;

/**
 * What the picker shows for each offered form, before one is saved — the same words
 * as the server's `typeDisplayName` (`f-03-1` §4.2 table). `Other` is translated by
 * the caller. ⚠ **Drift risk:** no endpoint lists the forms with their names, so a
 * renamed display name shows here only after this table is edited. A stored company
 * always shows its own `typeDisplayName`.
 */
export const COMPANY_TYPE_NAMES: Readonly<Record<string, string>> = {
  Einzelunternehmen: "Einzelunternehmen",
  EingetragenesUnternehmen: "e.U.",
  Gesbr: "GesbR",
  Og: "OG",
  Kg: "KG",
  Gmbh: "GmbH",
  FlexCo: "FlexCo",
  Ag: "AG",
  Genossenschaft: "Genossenschaft",
  StilleGesellschaft: "stille Gesellschaft",
};

/** The forms that need no registration date. Every other form needs one. */
const DATE_OPTIONAL: ReadonlySet<string> = new Set([
  "Einzelunternehmen",
  "Gesbr",
  "StilleGesellschaft",
  "Other",
]);

export function registrationDateRequired(type: CompanyType | null | undefined): boolean {
  return !!type && !DATE_OPTIONAL.has(type);
}

/** The form's state: every field a string, dates as `YYYY-MM-DD`, `""` for none. */
export interface CompanyDraft {
  name: string;
  type: string;
  licenseNumber: string;
  licenseExpiry: string;
  registrationDate: string;
  registrationAddress: string;
  postalCode: string;
  city: string;
  taxNumber: string;
  vatNumber: string;
}

export type CompanyField = keyof CompanyDraft;

const FIELDS: CompanyField[] = [
  "name",
  "type",
  "registrationDate",
  "licenseNumber",
  "licenseExpiry",
  "registrationAddress",
  "postalCode",
  "city",
  "taxNumber",
  "vatNumber",
];

const DATE_FIELDS: ReadonlySet<CompanyField> = new Set(["licenseExpiry", "registrationDate"]);

/** The calendar day of a stored date-time, `""` when there is none. */
function dayOf(iso: string | null | undefined): string {
  return iso ? iso.slice(0, 10) : "";
}

function storedValue(c: OwnerCompanyDto, f: CompanyField): string {
  const v = c[f];
  if (DATE_FIELDS.has(f)) return dayOf(v);
  return (v ?? "").trim();
}

export function companyDraftFrom(c: OwnerCompanyDto): CompanyDraft {
  const draft = {} as CompanyDraft;
  for (const f of FIELDS) draft[f] = storedValue(c, f);
  return draft;
}

/**
 * Why a field cannot be sent as typed.
 *
 * - `cannotClear` — a stored value was emptied; the server leaves blank fields alone.
 * - `postalCode` — not 4 or 5 digits (`invalid_postal_code`).
 * - `tooLong` — city over 100, tax or VAT number over 50 (`field_too_long`).
 * - `dateRequired` — the legal form after the edit needs a registration date and
 *   none would be stored (`company_registration_date_required`).
 */
export type CompanyFieldProblem = "cannotClear" | "postalCode" | "tooLong" | "dateRequired";

export type CompanyCorrection =
  /** `company` is `null` when nothing in the block changed. */
  | { kind: "ok"; company: AdminCorrectOwnerCompanyRequest | null }
  | { kind: "invalid"; problems: Partial<Record<CompanyField, CompanyFieldProblem>> };

const MAX_LENGTH: Partial<Record<CompanyField, number>> = {
  city: 100,
  taxNumber: 50,
  vatNumber: 50,
};

/** The date the wire takes, in the form the owner's own form sends it. */
function wireDate(day: string): string {
  return `${day}T00:00:00Z`;
}

export function buildCompanyCorrection(
  stored: OwnerCompanyDto,
  draft: CompanyDraft,
): CompanyCorrection {
  const problems: Partial<Record<CompanyField, CompanyFieldProblem>> = {};
  const company: AdminCorrectOwnerCompanyRequest = {};
  let changed = false;

  for (const f of FIELDS) {
    const before = storedValue(stored, f);
    const after = draft[f].trim();
    if (after === before) continue;
    if (after === "") {
      problems[f] = "cannotClear";
      continue;
    }
    if (f === "postalCode" && !/^\d{4,5}$/.test(after)) {
      problems[f] = "postalCode";
      continue;
    }
    const max = MAX_LENGTH[f];
    if (max !== undefined && after.length > max) {
      problems[f] = "tooLong";
      continue;
    }
    changed = true;
    if (DATE_FIELDS.has(f)) {
      (company as Record<string, string>)[f] = wireDate(after);
    } else {
      (company as Record<string, string>)[f] = after;
    }
  }

  if (changed || Object.keys(problems).length > 0) {
    const typeAfter = company.type ?? stored.type;
    const dateAfter = draft.registrationDate.trim() || dayOf(stored.registrationDate);
    if (registrationDateRequired(typeAfter) && !dateAfter) {
      problems.registrationDate = "dateRequired";
    }
  }

  if (Object.keys(problems).length > 0) return { kind: "invalid", problems };
  return { kind: "ok", company: changed ? company : null };
}

/**
 * A company refusal from the server, placed where the admin will look for it:
 * beside the field it is about, or `field: null` for one about the whole block.
 *
 * `key` names a message under `owners.edit.company.errors`. Returns `null` for a
 * code this block does not own (the name and reason codes are mapped by the caller).
 */
export function companyEditError(
  code: string | null,
  detail?: string | null,
): { field: CompanyField | null; key: string } | null {
  switch (code) {
    case "invalid_postal_code":
      return { field: "postalCode", key: "postalCode" };
    case "field_too_long":
      // `detail` names the field ("city must be at most 100 characters."). The
      // guide gives no literal per field, so it is matched loosely, and a detail
      // naming none of the three still says what went wrong, form-wide.
      return { field: fieldNamedIn(detail), key: "tooLong" };
    case "company_registration_date_required":
      return { field: "registrationDate", key: "dateRequired" };
    case "invalid_company_type":
      return { field: "type", key: "invalidType" };
    case "contract_out_for_signature":
      return { field: null, key: "outForSignature" };
    case "company_not_found":
      return { field: null, key: "noCompany" };
    default:
      return null;
  }
}

function fieldNamedIn(detail: string | null | undefined): CompanyField | null {
  const d = (detail ?? "").toLowerCase();
  if (d.includes("vat")) return "vatNumber";
  if (d.includes("tax")) return "taxNumber";
  if (d.includes("city")) return "city";
  return null;
}
