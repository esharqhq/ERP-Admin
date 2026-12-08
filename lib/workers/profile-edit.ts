/**
 * The admin's worker correction, `PUT /api/admin/workers/{id}`
 * (`f-04a-worker-location.md` §7): the service location and the three **fixed**
 * personal details a worker can no longer change themselves — date of birth,
 * nationality, social security number (`worker-personal-details.md` §2.3).
 *
 * In `lib/` so the rules have tests:
 * - **Only what changed is sent.** The server logs only a real change, and a save
 *   that changes nothing answers `200` and leaves no trace — so it is refused here
 *   as "nothing to save" rather than sent.
 * - **Nothing can be cleared.** Omitted or `null` means "leave unchanged" on this
 *   route, so blanking a stored value would be a silent no-op; it is refused beside
 *   its field (`G_LockedFixedPersonalFieldCannotBeEmptied`).
 * - **The location goes as a pair, or not at all** (`buildEditLocation`): the
 *   server checks the city against the *resulting* country, so a changed country
 *   needs its city in the same body, and a worker with no stored country needs both.
 * - **The date of birth is a plain `YYYY-MM-DD`.** It binds to a `DateOnly`; the
 *   owner company's `T00:00:00Z` form would be refused as problem-details.
 */
import { buildEditLocation, type LocationRefusal } from "@/lib/properties/location-fields";
import type {
  AdminUpdateWorkerProfileRequest,
  WorkerDetailDto,
} from "@/lib/types/worker.types";

/** The form's state — all strings, so every control stays controlled; `""` is "none". */
export interface WorkerProfileDraft {
  countryId: string;
  cityId: string;
  /** `YYYY-MM-DD` as typed. */
  dateOfBirth: string;
  nationalityId: string;
  /** As typed: spaces allowed. */
  socialSecurityNumber: string;
  reason: string;
}

export type WorkerProfileField =
  | "location"
  | "dateOfBirth"
  | "nationality"
  | "socialSecurityNumber"
  | "reason";

export type WorkerProfileProblem =
  | LocationRefusal
  | "dateFormat"
  | "dateRange"
  | "ssnFormat"
  | "required";

export type WorkerProfileBuild =
  | { kind: "ok"; body: AdminUpdateWorkerProfileRequest }
  | { kind: "nothing" }
  | { kind: "invalid"; problems: Partial<Record<WorkerProfileField, WorkerProfileProblem>> };

/** The earliest date of birth the server takes (`date_of_birth_invalid` below it). */
export const EARLIEST_BIRTH_DAY = "1900-01-01";

export function workerProfileDraftFrom(
  w: Pick<WorkerDetailDto, "countryId" | "cityId" | "personalDetails">,
): WorkerProfileDraft {
  const p = w.personalDetails;
  return {
    countryId: w.countryId ?? "",
    cityId: w.cityId ?? "",
    dateOfBirth: p?.dateOfBirth ?? "",
    nationalityId: p?.nationality?.id ?? "",
    socialSecurityNumber: p?.socialSecurityNumber ?? "",
    reason: "",
  };
}

/** The number as the server compares it: spaces removed. */
export function normalizeSocialSecurityNumber(raw: string): string {
  return raw.replace(/\s+/g, "");
}

/** `YYYY-MM-DD` naming a real calendar day. */
export function isCalendarDay(value: string): boolean {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!m) return false;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const date = new Date(Date.UTC(y, mo - 1, d));
  return date.getUTCFullYear() === y && date.getUTCMonth() === mo - 1 && date.getUTCDate() === d;
}

/**
 * Builds the body, or says why not. `today` is the UTC day (`YYYY-MM-DD`): the
 * server refuses a date of birth after today in UTC.
 */
export function buildWorkerProfileEdit(
  stored: Pick<WorkerDetailDto, "countryId" | "cityId" | "personalDetails">,
  draft: WorkerProfileDraft,
  today: string,
): WorkerProfileBuild {
  const problems: Partial<Record<WorkerProfileField, WorkerProfileProblem>> = {};
  const body: Omit<AdminUpdateWorkerProfileRequest, "reason"> = {};
  const p = stored.personalDetails;

  const location = buildEditLocation(
    { countryId: draft.countryId, cityId: draft.cityId },
    { countryId: stored.countryId, cityId: stored.cityId },
  );
  if (location.ok) Object.assign(body, location.fields);
  else problems.location = location.reason;

  const storedDob = p?.dateOfBirth ?? "";
  const dob = draft.dateOfBirth.trim();
  if (dob !== storedDob) {
    if (dob === "") problems.dateOfBirth = "cannotClear";
    else if (!isCalendarDay(dob)) problems.dateOfBirth = "dateFormat";
    else if (dob < EARLIEST_BIRTH_DAY || dob > today) problems.dateOfBirth = "dateRange";
    else body.dateOfBirth = dob;
  }

  const storedNationality = p?.nationality?.id ?? "";
  if (draft.nationalityId !== storedNationality) {
    if (draft.nationalityId === "") problems.nationality = "cannotClear";
    else body.nationalityId = draft.nationalityId;
  }

  const storedSsn = normalizeSocialSecurityNumber(p?.socialSecurityNumber ?? "");
  const ssn = normalizeSocialSecurityNumber(draft.socialSecurityNumber);
  if (ssn !== storedSsn) {
    if (ssn === "") problems.socialSecurityNumber = "cannotClear";
    else if (!/^\d{10}$/.test(ssn)) problems.socialSecurityNumber = "ssnFormat";
    else body.socialSecurityNumber = ssn;
  }

  const reason = draft.reason.trim();
  if (!reason) problems.reason = "required";

  if (Object.keys(problems).length > 0) {
    // A missing reason alone, on a form with nothing changed, is "nothing to save".
    if (Object.keys(body).length === 0 && Object.keys(problems).length === 1 && problems.reason) {
      return { kind: "nothing" };
    }
    return { kind: "invalid", problems };
  }
  if (Object.keys(body).length === 0) return { kind: "nothing" };
  return { kind: "ok", body: { ...body, reason } };
}

/** The social security number for reading: `NNNN DDMMYY`, as on the Austrian e-card. */
export function formatSocialSecurityNumber(value: string): string {
  const v = normalizeSocialSecurityNumber(value);
  return /^\d{10}$/.test(v) ? `${v.slice(0, 4)} ${v.slice(4)}` : v;
}

/** An IBAN for reading: groups of four. */
export function formatIban(value: string): string {
  return value.replace(/\s+/g, "").replace(/(.{4})(?=.)/g, "$1 ");
}

/**
 * A refusal of the save, placed beside its field — or `null` for one this form does
 * not own (the caller then tries problem-details, the bare 403, generic).
 * The four personal-details codes carry a `detail`; the rest do not.
 */
export function workerProfileErrorKey(
  code: string | null,
): { field: WorkerProfileField | null; key: string } | null {
  switch (code) {
    case "reason_required":
      return { field: "reason", key: "reasonRequired" };
    case "date_of_birth_invalid":
      return { field: "dateOfBirth", key: "dateOfBirthInvalid" };
    case "nationality_not_found":
      return { field: "nationality", key: "nationalityNotFound" };
    case "nationality_inactive":
      return { field: "nationality", key: "nationalityInactive" };
    case "invalid_social_security_number":
      return { field: "socialSecurityNumber", key: "ssnInvalid" };
    case "country_not_found":
    case "city_not_found":
      return { field: "location", key: "locationNotFound" };
    case "country_inactive":
    case "city_inactive":
      return { field: "location", key: "locationInactive" };
    case "city_country_mismatch":
      return { field: "location", key: "cityCountryMismatch" };
    case "worker_not_found":
      return { field: null, key: "notFound" };
    default:
      return null;
  }
}
