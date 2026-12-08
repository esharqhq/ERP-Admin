import type {
  ContractPrefillDto,
  OnboardingStatus,
  WorkerStatusFilter,
} from "@/lib/types/onboarding.types";
import type { PagedQuery } from "@/lib/types/paged.types";
import type { WorkerIdentityDto } from "@/lib/types/identity.types";
import type { WorkerAgencyLinkDto } from "@/lib/types/agency.types";

export interface WorkerProfessionDto {
  /** The **profession** id (`WorkerAdminService.cs`, `Id: p.Profession.Id`). */
  id: string;
  code: string | null;
  name: string | null;
  /** `#RRGGBB` upper case (2026-11-19). */
  color: string;
}

/**
 * Per-doc decision now persists (backend ask (e), verified live 2026-06-11):
 * `status` is `Pending` | `Approved` | `Rejected`. Drive button state off it —
 * hide Approve/Reject (or show the decision) once `status != "Pending"`.
 */
export interface WorkerDocumentDto {
  id: string;
  /**
   * ⚠ The old three-value name, kept for old apps: `Passport`, `IdCard`, and `Other`
   * for **every** other type, the residence permit included (2026-12-08). Never group
   * or label by it when `docTypeGroup` / `docTypeName*` are there — `doc-set.ts`.
   */
  type: string | null;
  fileName: string | null;
  /**
   * The front side, as an absolute, unsigned link that does not expire — on both
   * `GET /api/admin/workers/{workerId}/docs` and, since 2026-12-08, the worker page's
   * `documents[]` (which used to answer the storage key). `resolveFileUrl` passes an
   * `http(s)` value through untouched and still copes with a bare key.
   */
  fileUrl: string | null;
  status: string;
  rejectReason: string | null;
  reviewedAt: string | null;
  reviewedByAdminId: string | null;
  createdAt: string;
  /**
   * The document's type from `GET /api/worker-doc-types` (2026-12-08,
   * onboarding-and-active-gate.md §5.3). The names are read from the type on every
   * request, so an admin's rename shows here too. Optional: a document read before
   * that deploy, or a cached one, may lack them.
   */
  docTypeId?: string | null;
  docTypeNameDe?: string | null;
  docTypeNameEn?: string | null;
  /** `Identity` (ID card, passport, residence permit) or `Other`. Open: never switch on it exhaustively. */
  docTypeGroup?: WorkerDocGroup | null;
  /**
   * The back side of a two-sided type (ID card, residence permit), a link like
   * `fileUrl`. `null` for a one-sided type and for every document uploaded before
   * 2026-12-08, an ID card included. One `status` covers both sides.
   */
  backFileName?: string | null;
  backFileUrl?: string | null;
}

/** `WorkerDocGroup` on the wire. Open on purpose: a third value must not break the rail. */
export type WorkerDocGroup = "Identity" | "Other" | (string & {});

/** One row of `GET /api/admin/workers` (`PagedResult<WorkerRowDto>`). */
export interface WorkerRowDto {
  id: string;
  /**
   * ⚠ Set only on a soft-deleted row, and only reachable through
   * `?status=Deleted` (re-enabled 2026-09-07 — it used to answer `total: 0`).
   * `deletedBy` is the admin who did it. Both are what the restore screen shows.
   */
  deletedAt?: string | null;
  deletedBy?: string | null;
  fullName: string | null;
  email: string | null;
  phoneNumber: string | null;
  /**
   * Worker's own driving licence expiry. Byte-identical to
   * WorkerIdentityDto.licenseExpiry — same server column, same serializer,
   * so the two can never disagree. Null at KYC stage or when no licence
   * has been captured yet. No filter or sort key on the backend
   * (?sortBy=licenseExpiry returns 400 invalid_sort_column); the 30-day
   * red-lapse rule in the worker queue is a client-side decision.
   *
   * Added 2026-09-03 per B10 handoff (docs/handoff/CHANGELOG.md).
   */
  licenseExpiry: string | null;
  /**
   * Coarse account status: `Active` | `Pending` | `Deleted` | `Lapsed` |
   * `Blocked`. ⚠ The old `Blocked` is now `Lapsed` (contract ran out); the new
   * `Blocked` is an admin sanction. The export's `Status` column prints the same
   * words. See `WORKER_STATUS_FILTERS`.
   */
  status: string | null;
  onboardingStatus: OnboardingStatus;
  /**
   * Profession **names**, English only. ⚠ `register-merge` (2026-08-19) shrank the
   * seeded profession table to `GENERAL` alone, so today every worker realistically
   * holds exactly `["General Worker"]` — a screen showing one chip on every row is
   * correct, not broken. Still an array, and an admin can still add more.
   */
  skills: string[] | null;
  rating: number;
  experience: number | null;
  completedTasks: number;
  /**
   * Reconciled mirror of the contract's `isActive` flag, refreshed hourly —
   * can lag real cover by up to an hour. Never use it to decide whether a
   * worker is covered right now; read their contract list for `phase: "InForce"`.
   */
  hasActiveContract: boolean;
  /**
   * Assigned to a task whose status is ACTIVE. ⚠ **Renamed from `onTask` on
   * 2026-08-27 (F-06d).** It means **booked, never working** — it never looks at
   * check-in, which is what the agency portal's `onJob` means. Exported as
   * `Booked`/`Free`.
   */
  booked: boolean;
  createdAt: string;
  /**
   * Last sign-in **or** background token refresh. `null` means **never**, not
   * "unknown" — it is the dormancy signal, and the only recency field that can be
   * filtered or sorted. Label it "Last seen", never "Last activity".
   *
   * ⚠ Unrelated to worker-chat presence, which is a live 90-second socket signal.
   */
  lastSeenAt: string | null;
  /**
   * Last actual sign-in; a refresh does not count. `lastSeenAt >= lastLoginAt`
   * always holds, so the pair side by side is meaningful rather than redundant.
   * ⚠ Read-only — neither filterable nor sortable (`400 invalid_sort_column`).
   */
  lastLoginAt: string | null;
  /**
   * Service country/city **names**, not ids (F-04a). `null` for a worker with no
   * service location — every worker who finished their profile before 2026-08-15
   * is in that state, and ⚠ **either location filter excludes them**, so a
   * location-filtered count is never "all workers". The **ids**, for pre-selecting
   * an edit form, come from `GET /api/admin/workers/{id}`.
   */
  country: string | null;
  city: string | null;
  /**
   * Legal name of a **confirmed** agency link, or `null`. ⚠ A worker whose agency
   * was soft-deleted reads `null`.
   */
  agency: string | null;
  /**
   * Legal name of a link that is **not yet confirmed**, or `null`.
   *
   * ⚠ **Mutually exclusive with `agency`** — the database guarantees at most one
   * live link, so `agency` set ⇒ both pending fields `null`, and `pendingAgency`
   * set ⇒ `agency` is `null`. Render **one slot with two appearances**, never two
   * columns: drawing both is the bug the backend's own first draft had.
   */
  pendingAgency: string | null;
  /** Moves with `pendingAgency`. **Never `"Confirmed"`** — that is what `agency` is for. */
  pendingAgencyStatus: "Proposed" | "Disputed" | null;
}

/**
 * `GET /api/admin/workers` query. `status` (coarse) and `onboardingStatus`
 * (exact stage) AND together. `?onboardingStatus=Review` **is** the review queue.
 */
export interface WorkerListQuery extends PagedQuery {
  search?: string;
  status?: WorkerStatusFilter;
  onboardingStatus?: OnboardingStatus;
  /** Repeatable, match-any — `?professionIds=a&professionIds=b`. */
  professionIds?: string[];
  /** 0–5. Outside that range is `400 invalid_filter_value`. */
  ratingMin?: number;
  /** When true, unrated workers are kept alongside the ratingMin set. */
  includeUnrated?: boolean;
  experienceMin?: number;
  experienceMax?: number;
  completedMin?: number;
  completedMax?: number;
  registeredFrom?: string;
  registeredTo?: string;
  /** ⚠ Reads the hourly mirror above, not live cover. */
  hasActiveContract?: boolean;
  /** ⚠ Was `onTask` until 2026-08-27. See the row field. */
  booked?: boolean;
  /**
   * Has a job starting **within 3 days**, both ends included. The 3 is fixed
   * server-side and is not a parameter.
   */
  startingSoon?: boolean;
  /**
   * Has had **no booking** on any non-cancelled task since `now − 7 days`. ⚠ It
   * counts bookings, not work finished, and it is the one filter whose `true` arm
   * is the negative predicate.
   */
  idleWeek?: boolean;
  /**
   * `YYYY-MM-DD`. Who **told us** they can work that day; a dated exception beats
   * the normal week in either direction.
   *
   * ⚠ A worker who has never filled in a schedule **never matches** — absence is
   * unknown, not unavailable. ⚠ It recommends and does **not** gate: nothing stops
   * an "unavailable" worker being assigned.
   */
  availableOn?: string;
  /**
   * Range over `lastSeenAt`. ⚠ Never matches a worker who has never signed in
   * (`NULL <= x` is false in SQL) — use `neverLoggedIn` for that population, and
   * ⚠ pairing either bound with `neverLoggedIn=true` is `400 invalid_filter_value`.
   */
  lastSeenFrom?: string;
  lastSeenTo?: string;
  /**
   * Three-state: `true` never seen · `false` has been seen · **omit → both**. An
   * unchecked control must send *nothing*, not `false`.
   */
  neverLoggedIn?: boolean;
  /**
   * The worker's service country/city, by **id** while the row returns names
   * (F-04a). An unknown id is an empty page, not a `400`, and a deactivated city
   * still matches the workers holding it.
   */
  countryId?: string;
  cityId?: string;
  /** **Confirmed links only** — a claim is not membership (F-05c). */
  agencyId?: string;
  /**
   * ⚠ Both arms key on a **confirmed** link, so a Proposed or Disputed worker
   * counts as `Independent` — which matches the row's own “AGENCY —” reading, so
   * the two can never disagree. AND-combines with `agencyId`, so `Independent` plus
   * an id is an empty page; an unparseable value **is** a 400.
   */
  agencySource?: WorkerAgencySource;
}

/** `?agencySource=` — the third arm of the agency filter (2026-08-27). */
export const WORKER_AGENCY_SOURCES = ["Independent", "ViaAgency"] as const;
export type WorkerAgencySource = (typeof WORKER_AGENCY_SOURCES)[number];

/** `sortBy` whitelist — anything else is `400 invalid_sort_column`. */
export const WORKER_SORT_COLUMNS = [
  "fullName",
  "createdAt",
  "rating",
  "experience",
  "completedTasks",
  /** ⚠ Under `Desc` the never-seen workers come **first** — `NULL`s sort first. */
  "lastSeenAt",
] as const;

export interface WorkerDetailDto {
  id: string;
  fullName: string | null;
  email: string | null;
  phoneNumber: string | null;
  // `age` was removed by the backend on 2026-11-25: the date of birth is in
  // `personalDetails` now.
  gender: string | null;
  experience: number | null;
  onboardingStatus: OnboardingStatus;
  onboardingRejectReason: string | null;
  onboardingReviewedAt: string | null;
  isVerified: boolean;
  rating: number;
  profilePictureUrl: string | null;
  professions: WorkerProfessionDto[] | null;
  documents: WorkerDocumentDto[] | null;
  /**
   * F-03·1. The admin read is one of only two places this block is served — the worker
   * app itself has no self-read route for it.
   */
  identity: WorkerIdentityDto;
  /**
   * F-05c. The worker↔agency link, `null` when there is no live one.
   *
   * ⚠ **`null` does NOT mean "came independently."** It covers three states the
   * backend cannot tell apart — never asked · asked and said no · had a link that was
   * rejected and is now back to nothing — and there is deliberately no "I came
   * independently" answer to record. Never render the absence as a positive statement
   * about the worker (`f-05-c-worker-agency-link.md` §1).
   *
   * ⚠ **Populated for any live link, including unconfirmed ones**, because this admin
   * is the person who resolves claims and disputes — a confirmed-only view here would
   * hide exactly the rows they have work to do on (§5.4). That is the opposite of the
   * flat `agency` / `pendingAgency` pair on `WorkerRowDto`, which splits confirmed
   * from pending precisely so a table cannot draw both.
   */
  agencyLink: WorkerAgencyLinkDto | null;
  /**
   * The service location (`f-04a-worker-location.md` §6.2): ids to pre-fill the edit
   * form, `NameEn` words to display. `null` for a worker who registered before F-04a.
   * A name may be a lookup deactivated since — correct, not stale.
   */
  countryId: string | null;
  cityId: string | null;
  country: string | null;
  city: string | null;
  /**
   * Set on a soft-deleted worker: this read resolves one (so the deleted list links
   * somewhere), but `PUT /api/admin/workers/{id}` answers `404 worker_not_found`.
   */
  deletedAt: string | null;
  /**
   * The worker's personal and payroll details (`worker-personal-details.md` §4), the
   * same shape the worker reads. ⚠ The social security number and bank details are on
   * no other admin answer — never copy them into a table, an export or a log.
   * Typed nullable as the record is; the server fills it on this page.
   */
  personalDetails: WorkerPersonalDetailsDto | null;
}

/** A nationality as the worker page sees it: the id and the two words, no code. */
export interface WorkerNationalityDto {
  id: string;
  nameDe: string;
  nameEn: string;
}

/** The four answers; widened, because an enum is never exhaustive (`default` branch). */
export const MARITAL_STATUSES = ["Single", "Married", "Divorced", "Widowed"] as const;
export type MaritalStatus = (typeof MARITAL_STATUSES)[number] | (string & {});

/**
 * `WorkerPersonalDetailsDto` (`worker-personal-details.md` §2.1). Every field is
 * `null` until filled.
 */
export interface WorkerPersonalDetailsDto {
  /** `YYYY-MM-DD` (a `DateOnly`). */
  dateOfBirth: string | null;
  /** May name a nationality deactivated since: the worker keeps it. */
  nationality: WorkerNationalityDto | null;
  /** Ten digits, stored without spaces. */
  socialSecurityNumber: string | null;
  homeStreet: string | null;
  homePostalCode: string | null;
  homeCity: string | null;
  /** Stored without spaces, in capitals. */
  iban: string | null;
  accountHolder: string | null;
  /** `null` = not answered. */
  maritalStatus: MaritalStatus | null;
  /** `null` = not answered; `0` = "none". */
  childrenCount: number | null;
}

/**
 * `PUT /api/admin/workers/{id}` (`f-04a-worker-location.md` §7). Every field but
 * `reason` is optional, and **omitted or `null` means "leave unchanged"** — there is
 * no "clear". Built only by `buildWorkerProfileEdit`.
 */
export interface AdminUpdateWorkerProfileRequest {
  countryId?: string;
  cityId?: string;
  /** `YYYY-MM-DD`, never a timestamp: the server binds a `DateOnly`. */
  dateOfBirth?: string;
  nationalityId?: string;
  /** Ten digits; `""` is refused, never read as "clear". */
  socialSecurityNumber?: string;
  reason: string;
}

/**
 * WorkerRating snapshot (`GET /api/admin/workers/{id}/rating`). `displayRating`
 * is null when `isNew` (fewer than the spec threshold of completed tasks) — the
 * UI shows a "New" badge instead of a number. `completionRate` is a 0..1 fraction.
 */
export interface WorkerRatingDto {
  workerId: string;
  displayRating: number | null;
  isNew: boolean;
  completionRate: number;
  totalTasks: number;
  completedTasks: number;
  label: string;
  calculatedAt: string;
}

export interface WorkerApprovalDto {
  id: string;
  onboardingStatus: OnboardingStatus;
  onboardingRejectReason: string | null;
  prefill: ContractPrefillDto;
}

/** `reason` is required since F-03 — empty is `400 rejection_reason_required`. */
export interface RejectWorkerRequest {
  reason: string;
}

export interface RejectWorkerDocRequest {
  reason?: string;
}

/**
 * Body of `POST /api/admin/workers/{id}/restore` and
 * `POST /api/owners/{id}/restore` — one shape, both doors.
 *
 * ⚠ `reason` is mandatory (`400 reason_required`).
 */
export interface RestoreAccountRequest {
  reason: string;
}
