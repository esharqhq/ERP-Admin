import { AxiosError } from "axios";
import { getApiErrorCode, getValidationMessage } from "@/lib/http/api-error";

/**
 * Why `PUT /api/system/settings` refused a value, for the row that sent it.
 *
 * Mapped in the order every refusal here is mapped (CLAUDE.md → Errors): the
 * `{ error }` code first, then ASP.NET problem-details (no code), then a bodyless
 * `403`, then a generic failure.
 *
 * `invalid_setting_value` is one code for several settings, each with its own rule,
 * so the words come from the key that was being saved.
 */

/** `contract-lifecycle.md` §9.4 / §7.9: whole days from 1 to 365, comma separated (`3,7`). */
export const REMIND_DAYS = "contract.signature.remind_days";
/** `contract-lifecycle.md` §9.4 / §7.9: one whole day from 1 to 365 (`14`). */
export const WITHDRAW_DAYS = "contract.signature.withdraw_days";
/** `f-04b-worker-availability.md` §7.1: `true` or `false` only. */
export const AVAILABILITY_WORKER_EDIT = "availability.worker_edit.enabled";

export type SettingError =
  | { kind: "remindDays" }
  | { kind: "withdrawDays" }
  | { kind: "booleanOnly" }
  /** A key this panel has no words for. `detail` is the server's English sentence, when it sent one. */
  | { kind: "invalidValue"; detail?: string }
  /** Problem-details: an empty value is refused before the action runs, with no code. */
  | { kind: "emptyValue" }
  | { kind: "forbidden" }
  | { kind: "generic" };

export function settingError(err: unknown, key: string): SettingError {
  const code = getApiErrorCode(err);
  if (code === "invalid_setting_value") {
    if (key === REMIND_DAYS) return { kind: "remindDays" };
    if (key === WITHDRAW_DAYS) return { kind: "withdrawDays" };
    if (key === AVAILABILITY_WORKER_EDIT) return { kind: "booleanOnly" };
    const detail = detailOf(err);
    return detail ? { kind: "invalidValue", detail } : { kind: "invalidValue" };
  }
  if (code) return { kind: "generic" };

  // The only `[Required]` fields on this body are the key and the value, and the key
  // is never blank from this page: a problem-details refusal is the empty value.
  if (getValidationMessage(err)) return { kind: "emptyValue" };

  if (err instanceof AxiosError && err.response?.status === 403) return { kind: "forbidden" };

  return { kind: "generic" };
}

function detailOf(err: unknown): string | null {
  if (!(err instanceof AxiosError)) return null;
  const detail = (err.response?.data as { detail?: unknown } | undefined)?.detail;
  return typeof detail === "string" && detail.trim() ? detail.trim() : null;
}
