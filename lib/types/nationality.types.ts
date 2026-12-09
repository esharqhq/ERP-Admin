/**
 * The nationality list (`worker-personal-details.md` §3, 2026-11-25): the words a
 * worker picks their nationality from, in German and English, with a two- or
 * three-letter code. It starts empty, and only SUPER_ADMIN fills it.
 */

/** `NationalityDto`. The names are typed nullable by Swagger; treat a null as "". */
export interface NationalityDto {
  id: string;
  /** Two or three letters A–Z, upper case (the ISO country code where one exists). Never changes. */
  code: string;
  nameDe: string | null;
  nameEn: string | null;
  isActive: boolean;
}

/** `CreateNationalityDto`: all three required (a blank one is problem-details), names ≤ 100. */
export interface CreateNationalityRequest {
  code: string;
  nameDe: string;
  nameEn: string;
}

/**
 * `UpdateNationalityDto`: a field left out is unchanged. `isActive: false` is the
 * only way to retire an entry — there is no delete.
 *
 * ⚠ A name sent as `""` is **stored empty** today (open gap
 * `G_LookupUpdateAcceptsBlankName`); `buildNationalityUpdate` refuses it first.
 */
export interface UpdateNationalityRequest {
  nameDe?: string;
  nameEn?: string;
  isActive?: boolean;
}
