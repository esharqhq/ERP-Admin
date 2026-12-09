/**
 * The nationality list's rules (`worker-personal-details.md` §3.2), in `lib/` so
 * they are tested: the code's shape, the names the server would store blank, the
 * order a German screen reads, and the refusal codes.
 */
import type {
  CreateNationalityRequest,
  NationalityDto,
  UpdateNationalityRequest,
} from "@/lib/types/nationality.types";

const MAX_NAME = 100;

/**
 * The code as typed, made into what the server will store: upper case, letters
 * A–Z only, at most three. The server trims and upper-cases and then refuses
 * anything but two or three letters (`400 invalid_code`); the code can never be
 * changed afterwards, so the field shows the stored value while it is typed.
 */
export function normalizeNationalityCode(raw: string): string {
  return raw.toUpperCase().replace(/[^A-Z]/g, "").slice(0, 3);
}

export function isValidNationalityCode(code: string): boolean {
  return /^[A-Z]{2,3}$/.test(code);
}

/** The name in the reading locale, falling back to the other one. */
export function nationalityName(n: Pick<NationalityDto, "nameDe" | "nameEn">, locale: string): string {
  const de = n.nameDe?.trim() ?? "";
  const en = n.nameEn?.trim() ?? "";
  return locale === "de" ? de || en : en || de;
}

/**
 * The reading locale's alphabetical order. The server orders by `nameEn` only, so a
 * German screen would otherwise read German words in English order. Retired entries
 * keep their place; the row dims instead.
 */
export function compareNationalities(a: NationalityDto, b: NationalityDto, locale: string): number {
  return nationalityName(a, locale).localeCompare(nationalityName(b, locale), locale, {
    sensitivity: "base",
  });
}

export function orderNationalities(list: NationalityDto[], locale: string): NationalityDto[] {
  return [...list].sort((a, b) => compareNationalities(a, b, locale));
}

export interface NationalityDraft {
  code: string;
  nameDe: string;
  nameEn: string;
}

export type NationalityProblem = "codeInvalid" | "required" | "tooLong";
export type NationalityField = keyof NationalityDraft;

export type NationalityBuild<T> =
  | { kind: "ok"; body: T }
  | { kind: "invalid"; problems: Partial<Record<NationalityField, NationalityProblem>> };

function nameProblem(value: string): NationalityProblem | null {
  if (value === "") return "required";
  if (value.length > MAX_NAME) return "tooLong";
  return null;
}

export function buildNationalityCreate(
  draft: NationalityDraft,
): NationalityBuild<CreateNationalityRequest> {
  const code = normalizeNationalityCode(draft.code);
  const nameDe = draft.nameDe.trim();
  const nameEn = draft.nameEn.trim();
  const problems: Partial<Record<NationalityField, NationalityProblem>> = {};
  if (!isValidNationalityCode(code)) problems.code = "codeInvalid";
  const de = nameProblem(nameDe);
  if (de) problems.nameDe = de;
  const en = nameProblem(nameEn);
  if (en) problems.nameEn = en;
  if (Object.keys(problems).length > 0) return { kind: "invalid", problems };
  return { kind: "ok", body: { code, nameDe, nameEn } };
}

/**
 * The edit's body: the names that changed, or `body: null` when nothing did.
 *
 * ⚠ A blank name is refused here — the server would store it empty
 * (`G_LookupUpdateAcceptsBlankName`) and the worker's picker would show a blank row.
 */
export function buildNationalityUpdate(
  stored: NationalityDto,
  draft: Pick<NationalityDraft, "nameDe" | "nameEn">,
): NationalityBuild<UpdateNationalityRequest | null> {
  const nameDe = draft.nameDe.trim();
  const nameEn = draft.nameEn.trim();
  const problems: Partial<Record<NationalityField, NationalityProblem>> = {};
  const de = nameProblem(nameDe);
  if (de) problems.nameDe = de;
  const en = nameProblem(nameEn);
  if (en) problems.nameEn = en;
  if (Object.keys(problems).length > 0) return { kind: "invalid", problems };

  const body: UpdateNationalityRequest = {};
  if (nameDe !== (stored.nameDe ?? "").trim()) body.nameDe = nameDe;
  if (nameEn !== (stored.nameEn ?? "").trim()) body.nameEn = nameEn;
  return { kind: "ok", body: Object.keys(body).length > 0 ? body : null };
}

/**
 * A refusal's message key under `nationalities.errors`, or `null` for one this
 * screen does not own (the caller then tries problem-details, the bare 403, generic).
 */
export function nationalityErrorKey(code: string | null): string | null {
  switch (code) {
    case "invalid_code":
      return "invalidCode";
    case "code_exists":
      return "codeExists";
    case "not_found":
      return "notFound";
    default:
      return null;
  }
}
