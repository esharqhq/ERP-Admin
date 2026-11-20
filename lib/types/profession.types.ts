// ── Profession types ───────────────────────────────────────────────────────
// Guide: profession-fnd1-retrofit.md
//
// ⚠ FND-1 turned this into a lookup and the change was BREAKING on the one route
// every client reads: `GET /api/professions` renamed `name` to `nameEn` and added
// `nameDe` and `isActive`. A client still reading `.name` gets `undefined` — no
// error, just a blank label. `DELETE /api/professions/{id}` is **gone (405)**;
// deactivating is `PUT { "isActive": false }`, and `profession:delete` (140003)
// was retired as a permission.

export interface ProfessionDto {
  id: string;
  /** UPPER_SNAKE machine handle. **Immutable** — safe to key logic on. */
  code: string;
  /** German label. Never null or empty on a seeded row. */
  nameDe: string;
  /** English label. **This is the old `name`, renamed** — same values. */
  nameEn: string;
  /**
   * ⚠ Genuinely unpredictable across environments — rows seeded before
   * 2026-08-14 carry a legacy auto-generated string, later ones `null`. Both are
   * correct. Treat it as optional free text; do not code against it.
   */
  description: string | null;
  /**
   * `false` is the retrofit's "deleted". Inactive rows are hidden from every
   * picker and are only returned to an admin who asks with `?includeInactive=true`.
   */
  isActive: boolean;
  /**
   * `#RRGGBB`, upper case, always present (CHANGELOG 2026-11-19). Skills created
   * before that date are `#9E9E9E` until an admin changes them. Render it through
   * `professionSwatch` (`lib/professions/color.ts`), never straight into `style`.
   */
  color: string;
}

/**
 * Create body. `code`, `nameDe`, `nameEn` and `color` are all **required**. A
 * missing name or code is ASP.NET model validation (problem-details); a missing
 * colour is `400 color_required` and a malformed one `400 invalid_color`, both
 * `{error, detail}` — ⚠ Swagger shows `color` as optional, the server does not.
 * Build it with `toProfessionColor`. `code` is trimmed and upper-cased
 * server-side. New rows are always born active; you cannot set `isActive` here.
 */
export interface CreateProfessionRequest {
  code: string;
  nameDe: string;
  nameEn: string;
  description?: string | null;
  color: string;
}

/**
 * Update body — `code` is immutable, so it is not here. Every field is optional
 * and a present one replaces that value.
 *
 * `isActive` is the deactivate/reactivate switch, and reactivation is lossless.
 * ⚠ Deactivating `GENERAL` is `400 profession_protected`: it is the default skill
 * every worker is registered with and it cannot be removed.
 */
export interface UpdateProfessionRequest {
  nameDe?: string;
  nameEn?: string;
  description?: string | null;
  isActive?: boolean;
  /**
   * Omitted or `null` keeps the colour, so a rename or a deactivate needs none.
   * `""` or any other shape is `400 invalid_color` — a colour can be changed,
   * never removed.
   */
  color?: string | null;
}

/** The code the backend protects — see `profession_protected`. */
export const PROTECTED_PROFESSION_CODE = "GENERAL";

/** The label for the reading locale. One place, so no screen picks its own. */
export function professionLabel(p: ProfessionDto, locale: string): string {
  return locale === "de" ? p.nameDe : p.nameEn;
}
