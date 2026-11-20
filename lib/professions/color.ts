/**
 * A skill's colour — `profession-fnd1-retrofit.md` §3.2, CHANGELOG 2026-11-19.
 *
 * ⚠ **Required on create, although Swagger shows it as optional.** `POST
 * /api/professions` without one is `400 color_required`; anything that is not
 * `#RRGGBB` after trimming is `400 invalid_color`. On `PUT` it is optional
 * (omitted or `null` keeps the colour) and it can be changed, never removed.
 *
 * ⚠ **Stricter than the property-category colour** (`lib/properties/category-color.ts`):
 * the short `#rgb` form is refused here, so it is not expanded on our side either —
 * the admin sees exactly what will be sent. Either letter case is accepted; the
 * server stores and returns upper case, so we send upper case too.
 */

const RRGGBB = /^#[0-9a-f]{6}$/i;

/** What every skill created before 2026-11-19 (and `GENERAL`) carries. */
export const PROFESSION_DEFAULT_COLOR = "#9E9E9E";

/** The value to send, upper-cased — or `null` when the server would refuse it. */
export function toProfessionColor(input: string | null | undefined): string | null {
  if (typeof input !== "string") return null;
  const value = input.trim();
  return RRGGBB.test(value) ? value.toUpperCase() : null;
}

/** A colour safe to put in a `style` attribute — the default when the value is unusable. */
export function professionSwatch(color: string | null | undefined): string {
  return toProfessionColor(color) ?? PROFESSION_DEFAULT_COLOR;
}
