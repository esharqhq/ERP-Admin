import type {
  ContractPeriodDto,
  ContractPeriodRequest,
  ContractPeriodUnit,
  WorkerNoticeDto,
  WorkerProbationDto,
} from "@/lib/types/contract.types";

/**
 * The contract's term, probation and notice: what the authoring form collects,
 * how it is checked, and the body it becomes.
 *
 * `contract-lifecycle.md` §7.8 (2026-12-01). Three rules shape everything here:
 *
 * 1. **The term is sent whole, every time.** Exactly one of a date or
 *    `isPermanent: true`. Both, or neither, is `400 invalid_contract_period`,
 *    and a draft edit is no exception (§7.3).
 * 2. **A probation or notice left out means three different things.** On create
 *    it is a one-month probation for a first contract; on renew it is none; on a
 *    draft edit it is "keep what is stored". So the form never leaves them out.
 *    It sends what it shows, and an empty probation goes as `{ length: 0 }`.
 * 3. **Probation and notice are worker-only.** An owner body never carries them.
 */

export type ContractTerm = "fixed" | "permanent";
export type ContractVariant = "owner" | "worker";
/** Which route the body is for. Only a draft edit can carry `clearNotice`. */
export type ContractWriteMode = "create" | "renew" | "edit";

/** The two units the form offers. Reads may carry others (open union). */
export const PERIOD_UNITS = ["Weeks", "Months"] as const satisfies readonly ContractPeriodUnit[];
export type PeriodUnit = (typeof PERIOD_UNITS)[number];

/** §7.8: 1–52 weeks or 1–12 months. 0 is "none" and is checked separately. */
const MAX_LENGTH: Record<PeriodUnit, number> = { Weeks: 52, Months: 12 };
export const NOTICE_NOTE_MAX = 500;

/**
 * Everything the form holds, as the raw strings its inputs give. Owner
 * contracts use the first five; the probation and notice fields are ignored
 * on that side.
 */
export interface ContractFormValues {
  /** `null` until the admin picks one. Nothing is preselected (DS ChoiceGroup rule). */
  term: ContractTerm | null;
  /** `<input type="date">` values, `YYYY-MM-DD` or `""`. */
  eligibleFrom: string;
  eligibleTo: string;
  generalTerms: string;
  extraClauses: string;
  /** `""` or `"0"` is no probation. */
  probationLength: string;
  probationUnit: PeriodUnit;
  noticeEmployerLength: string;
  noticeEmployerUnit: PeriodUnit;
  noticeEmployeeLength: string;
  noticeEmployeeUnit: PeriodUnit;
  noticeNote: string;
}

export const EMPTY_CONTRACT_FORM: ContractFormValues = {
  term: null,
  eligibleFrom: "",
  eligibleTo: "",
  generalTerms: "",
  extraClauses: "",
  probationLength: "",
  probationUnit: "Months",
  noticeEmployerLength: "",
  noticeEmployerUnit: "Weeks",
  noticeEmployeeLength: "",
  noticeEmployeeUnit: "Weeks",
  noticeNote: "",
};

/** A date input gives `YYYY-MM-DD`; the API rejects a naive datetime with a 500. */
export function toUtcIso(date: string, endOfDay = false): string {
  return new Date(`${date}T${endOfDay ? "23:59:59" : "00:00:00"}Z`).toISOString();
}

export function isoToDateInput(iso: string | null | undefined): string {
  if (!iso) return "";
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? "" : d.toISOString().slice(0, 10);
}

// ── Periods ──────────────────────────────────────────────────────────────────

/**
 * One length-and-unit pair as typed. `"none"` is an empty or zero length;
 * `"invalid"` is anything the server would refuse (not a whole number, out of
 * range for its unit).
 */
export type ParsedPeriod =
  | { kind: "none" }
  | { kind: "invalid" }
  | { kind: "period"; length: number; unit: PeriodUnit };

export function parsePeriod(length: string, unit: PeriodUnit): ParsedPeriod {
  const raw = length.trim();
  if (raw === "" || raw === "0") return { kind: "none" };
  if (!/^\d+$/.test(raw)) return { kind: "invalid" };
  const n = Number(raw);
  if (n < 1 || n > MAX_LENGTH[unit]) return { kind: "invalid" };
  return { kind: "period", length: n, unit };
}

function noticeIsEmpty(v: ContractFormValues): boolean {
  return (
    parsePeriod(v.noticeEmployerLength, v.noticeEmployerUnit).kind === "none" &&
    parsePeriod(v.noticeEmployeeLength, v.noticeEmployeeUnit).kind === "none" &&
    v.noticeNote.trim() === ""
  );
}

// ── What stands in the way ───────────────────────────────────────────────────

/**
 * Why the term part of the form cannot be saved, or `null`. Ordered: the first
 * problem is the one reported, because it is the one the admin fixes next.
 * Each member is an i18n key suffix under `docsWorkspace.contract.blocked`.
 */
export type TermBlocker =
  | "termMissing"
  | "periodMissing"
  | "periodBackwards"
  | "probationInvalid"
  | "noticeIncomplete"
  | "noticeInvalid"
  | "noteTooLong";

export function termBlocker(
  v: ContractFormValues,
  variant: ContractVariant,
): TermBlocker | null {
  if (v.term === null) return "termMissing";
  if (!v.eligibleFrom) return "periodMissing";
  if (v.term === "fixed") {
    if (!v.eligibleTo) return "periodMissing";
    // `YYYY-MM-DD` sorts as a string. A same-day period is allowed: the end is
    // sent at 23:59:59, so it is a real 24-hour period on the wire.
    if (v.eligibleTo < v.eligibleFrom) return "periodBackwards";
  }
  if (variant === "owner") return null;

  if (parsePeriod(v.probationLength, v.probationUnit).kind === "invalid")
    return "probationInvalid";

  if (!noticeIsEmpty(v)) {
    const employer = parsePeriod(v.noticeEmployerLength, v.noticeEmployerUnit);
    const employee = parsePeriod(v.noticeEmployeeLength, v.noticeEmployeeUnit);
    if (employer.kind === "invalid" || employee.kind === "invalid") return "noticeInvalid";
    // Both sides or neither: one side, or a note with no periods, is refused.
    if (employer.kind === "none" || employee.kind === "none") return "noticeIncomplete";
  }
  if (v.noticeNote.trim().length > NOTICE_NOTE_MAX) return "noteTooLong";
  return null;
}

// ── The body ─────────────────────────────────────────────────────────────────

export interface ContractTermBody {
  eligibleFrom: string;
  eligibleTo?: string;
  isPermanent: boolean;
}

export interface WorkerTermExtras {
  probation: ContractPeriodRequest;
  notice?: { employer: ContractPeriodRequest; employee: ContractPeriodRequest; note: string | null };
  clearNotice?: true;
}

/** The term half of every body, both sides. Call only once `termBlocker` is `null`. */
export function buildTermBody(v: ContractFormValues): ContractTermBody {
  const eligibleFrom = toUtcIso(v.eligibleFrom);
  // The date key is left out, not sent as null, for a permanent contract: the
  // rule is "exactly one", and leaving it out cannot be read as sending both.
  return v.term === "permanent"
    ? { eligibleFrom, isPermanent: true }
    : { eligibleFrom, eligibleTo: toUtcIso(v.eligibleTo, true), isPermanent: false };
}

/**
 * The worker's probation and notice. `storedNotice` is whether the draft being
 * edited already has a notice: only then does an empty form mean "clear it",
 * and only a draft edit may say so (`clearNotice` with a `notice` is a 400).
 */
export function buildWorkerExtras(
  v: ContractFormValues,
  mode: ContractWriteMode,
  storedNotice: boolean,
): WorkerTermExtras {
  const probation = parsePeriod(v.probationLength, v.probationUnit);
  const extras: WorkerTermExtras = {
    probation:
      probation.kind === "period"
        ? { length: probation.length, unit: probation.unit }
        : { length: 0 },
  };

  if (noticeIsEmpty(v)) {
    if (mode === "edit" && storedNotice) extras.clearNotice = true;
    return extras;
  }

  const employer = parsePeriod(v.noticeEmployerLength, v.noticeEmployerUnit);
  const employee = parsePeriod(v.noticeEmployeeLength, v.noticeEmployeeUnit);
  if (employer.kind === "period" && employee.kind === "period") {
    extras.notice = {
      employer: { length: employer.length, unit: employer.unit },
      employee: { length: employee.length, unit: employee.unit },
      note: v.noticeNote.trim() || null,
    };
  }
  return extras;
}

// ── Seeding the form from a stored contract ─────────────────────────────────

/** The fields of a stored contract the form is filled from. */
export interface StoredTerm {
  eligibleFrom: string;
  eligibleTo: string | null;
  isPermanent: boolean;
  probation: WorkerProbationDto | null;
  notice: WorkerNoticeDto | null;
}

function unitOrDefault(unit: ContractPeriodUnit | undefined, fallback: PeriodUnit): PeriodUnit {
  return (PERIOD_UNITS as readonly string[]).includes(unit ?? "") ? (unit as PeriodUnit) : fallback;
}

function periodFields(p: ContractPeriodDto | null | undefined, fallback: PeriodUnit) {
  return p && p.length > 0
    ? { length: String(p.length), unit: unitOrDefault(p.unit, fallback) }
    : { length: "", unit: fallback };
}

/**
 * The term part of the form, as stored. A permanent contract that a successor
 * is replacing reads both `isPermanent` and a date (§8.2); it is still the
 * permanent term that was written, so the form shows "no end date".
 */
export function termFieldsFrom(c: StoredTerm): Partial<ContractFormValues> {
  const probation = periodFields(c.probation, "Months");
  const employer = periodFields(c.notice?.employer, "Weeks");
  const employee = periodFields(c.notice?.employee, "Weeks");
  return {
    term: c.isPermanent ? "permanent" : "fixed",
    eligibleFrom: isoToDateInput(c.eligibleFrom),
    eligibleTo: c.isPermanent ? "" : isoToDateInput(c.eligibleTo),
    probationLength: probation.length,
    probationUnit: probation.unit,
    noticeEmployerLength: employer.length,
    noticeEmployerUnit: employer.unit,
    noticeEmployeeLength: employee.length,
    noticeEmployeeUnit: employee.unit,
    noticeNote: c.notice?.note ?? "",
  };
}

/**
 * The probation a new contract starts with in the form: the server's own
 * default, shown rather than applied silently. One month on a worker's first
 * contract (they have never signed one), none otherwise (§7.8).
 */
export function defaultProbationFields(
  firstContract: boolean,
): Pick<ContractFormValues, "probationLength" | "probationUnit"> {
  return firstContract
    ? { probationLength: "1", probationUnit: "Months" }
    : { probationLength: "", probationUnit: "Months" };
}

/**
 * The form for a contract that does not exist yet — a first one, or a renewal.
 *
 * The term and dates are cleared rather than carried over from the contract on
 * screen: a renewal of a permanent contract that kept that contract's own start
 * would be refused `contract_period_overlaps` (a successor must start later, and
 * not in the past, §8.2), and a carried-over choice would be sent without anyone
 * having made it. The probation starts at the server's own default.
 */
export function newContractFields(firstContract: boolean): Partial<ContractFormValues> {
  return {
    term: null,
    eligibleFrom: "",
    eligibleTo: "",
    ...defaultProbationFields(firstContract),
    noticeEmployerLength: "",
    noticeEmployeeLength: "",
    noticeNote: "",
  };
}

/** A worker who has never signed a contract. A renewal is never a first contract. */
export function isFirstContract(contracts: readonly { signedAt: string | null }[]): boolean {
  return contracts.every((c) => !c.signedAt);
}

// ── Reading the end back ────────────────────────────────────────────────────

/**
 * What a contract's end says. `eligibleTo: null` is **not** "running": a
 * permanent contract an admin ended keeps it (§7.8), so the phase decides that,
 * not this.
 */
export type ContractEnd =
  | { kind: "date"; iso: string }
  | { kind: "permanent" }
  /** Permanent, and a signed successor replaces it on this date (§8.2). */
  | { kind: "replacedOn"; iso: string };

export function contractEnd(c: { eligibleTo: string | null; isPermanent: boolean }): ContractEnd {
  if (!c.eligibleTo) return { kind: "permanent" };
  return c.isPermanent ? { kind: "replacedOn", iso: c.eligibleTo } : { kind: "date", iso: c.eligibleTo };
}
