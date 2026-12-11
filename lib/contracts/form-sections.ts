/**
 * The contract form's sections (2026-12-11 redesign): the quick picks, the end date
 * worked out from a length, and which section is done, open or in the way. The
 * form's values, checks and bodies stay in `term.ts`; this file only reads them.
 */
import {
  parsePeriod,
  termBlocker,
  type ContractFormValues,
  type ContractVariant,
  type PeriodUnit,
  type TermBlocker,
} from "@/lib/contracts/term";

export type FormSection = "term" | "probation" | "notice" | "clauses" | "file";

/** The sections a variant shows, in order. The number beside each is its place here. */
export function formSections(variant: ContractVariant): FormSection[] {
  return variant === "worker" ? ["term", "probation", "notice", "file"] : ["term", "clauses", "file"];
}

export interface PeriodPreset {
  id: string;
  length: number;
  unit: PeriodUnit;
}

/** "None" is not a preset: it is its own choice, an empty length. */
export const PROBATION_PRESETS: PeriodPreset[] = [
  { id: "1m", length: 1, unit: "Months" },
  { id: "3m", length: 3, unit: "Months" },
  { id: "6m", length: 6, unit: "Months" },
];

export const NOTICE_PRESETS: PeriodPreset[] = [
  { id: "2w", length: 2, unit: "Weeks" },
  { id: "4w", length: 4, unit: "Weeks" },
  { id: "1m", length: 1, unit: "Months" },
];

/** Lengths a fixed term can be picked by, in months. */
export const TERM_LENGTHS = [6, 12, 24] as const;

export type PeriodChoice = { kind: "none" } | { kind: "preset"; id: string } | { kind: "custom" };

function matchPreset(length: string, unit: PeriodUnit, presets: PeriodPreset[]): PeriodChoice {
  const p = parsePeriod(length, unit);
  if (p.kind === "none") return { kind: "none" };
  if (p.kind === "invalid") return { kind: "custom" };
  const hit = presets.find((x) => x.length === p.length && x.unit === p.unit);
  return hit ? { kind: "preset", id: hit.id } : { kind: "custom" };
}

export function probationChoice(v: ContractFormValues): PeriodChoice {
  return matchPreset(v.probationLength, v.probationUnit, PROBATION_PRESETS);
}

/**
 * Notice is picked for both sides at once — they are usually the same, and the
 * server takes both or neither. Anything else (the sides differ, a note, a length
 * that is no preset) is "custom", which shows the two sides and the note.
 */
export function noticeChoice(v: ContractFormValues): PeriodChoice {
  const employer = matchPreset(v.noticeEmployerLength, v.noticeEmployerUnit, NOTICE_PRESETS);
  const employee = matchPreset(v.noticeEmployeeLength, v.noticeEmployeeUnit, NOTICE_PRESETS);
  const note = v.noticeNote.trim() !== "";
  if (employer.kind === "none" && employee.kind === "none" && !note) return { kind: "none" };
  if (
    !note &&
    employer.kind === "preset" &&
    employee.kind === "preset" &&
    employer.id === employee.id
  ) {
    return employer;
  }
  return { kind: "custom" };
}

/** The form fields a probation pick writes. `null` is "none". */
export function probationFields(
  preset: PeriodPreset | null,
): Pick<ContractFormValues, "probationLength" | "probationUnit"> {
  return preset
    ? { probationLength: String(preset.length), probationUnit: preset.unit }
    : { probationLength: "", probationUnit: "Months" };
}

/** The form fields a notice pick writes: both sides alike, the note cleared. */
export function noticeFields(
  preset: PeriodPreset | null,
): Pick<
  ContractFormValues,
  | "noticeEmployerLength"
  | "noticeEmployerUnit"
  | "noticeEmployeeLength"
  | "noticeEmployeeUnit"
  | "noticeNote"
> {
  const length = preset ? String(preset.length) : "";
  const unit = preset?.unit ?? "Weeks";
  return {
    noticeEmployerLength: length,
    noticeEmployerUnit: unit,
    noticeEmployeeLength: length,
    noticeEmployeeUnit: unit,
    noticeNote: "",
  };
}

/**
 * `YYYY-MM-DD` plus whole months, the same day of the month — clamped to the last
 * day when the month is shorter (31 Jan + 1 month → 28/29 Feb). `""` for a start
 * that is not a date.
 */
export function addMonths(day: string, months: number): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(day);
  if (!m) return "";
  const y = Number(m[1]);
  const mo = Number(m[2]) - 1 + months;
  const d = Number(m[3]);
  const year = y + Math.floor(mo / 12);
  const month = ((mo % 12) + 12) % 12;
  const last = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  const out = new Date(Date.UTC(year, month, Math.min(d, last)));
  return out.toISOString().slice(0, 10);
}

/** Which fixed length, if any, the two dates are. */
export function termLengthOf(from: string, to: string): number | null {
  if (!from || !to) return null;
  return TERM_LENGTHS.find((n) => addMonths(from, n) === to) ?? null;
}

/** The section a save blocker points at, so the form can mark it. */
export function sectionOfBlocker(blocker: TermBlocker): FormSection {
  switch (blocker) {
    case "termMissing":
    case "periodMissing":
    case "periodBackwards":
      return "term";
    case "probationInvalid":
      return "probation";
    case "noticeIncomplete":
    case "noticeInvalid":
    case "noteTooLong":
      return "notice";
  }
}

export type SectionState = "done" | "open" | "error";

/**
 * Each section's state for its number badge. The term is open until it is
 * complete; probation and notice are optional, so they are done unless they hold
 * something the server would refuse; clauses and the file are optional.
 * Only the **first** blocker is an error — the one the admin fixes next.
 */
export function sectionStates(
  v: ContractFormValues,
  variant: ContractVariant,
): Record<FormSection, SectionState> {
  const blocker = termBlocker(v, variant);
  const errorAt = blocker ? sectionOfBlocker(blocker) : null;
  const termDone = blocker === null || sectionOfBlocker(blocker) !== "term";
  // A term still being filled in is open, not wrong: only dates that run
  // backwards are an error there.
  const state = (s: FormSection, done: boolean): SectionState =>
    errorAt === s && (s !== "term" || blocker === "periodBackwards")
      ? "error"
      : done
        ? "done"
        : "open";
  return {
    term: state("term", termDone),
    probation: state("probation", true),
    notice: state("notice", true),
    clauses: "done",
    file: "done",
  };
}
