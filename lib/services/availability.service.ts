import { apiClient } from "@/lib/http/client";
import type {
  AdminSetAvailabilityBaseRequest,
  AdminSetAvailabilityDayRequest,
  AdminSetAvailabilityEditAccessRequest,
  AdminSetAvailabilityExceptionRequest,
  AdminSetAvailabilityMonthlyMaxRequest,
  AvailabilityDto,
} from "@/lib/types/availability.types";

const base = (workerId: string) => `/api/admin/workers/${workerId}/availability`;

/** Every write answers the full object (`f-04b` §3) — exceptions in the default window. */
async function put<T>(url: string, body: T): Promise<AvailabilityDto> {
  const { data } = await apiClient.put<AvailabilityDto>(url, body);
  return data;
}

export const availabilityService = {
  /**
   * One worker's declared schedule. `worker:read`.
   *
   * ⚠ **One worker per request — there is no bulk read.** That single fact is why
   * the Matrix draws booked work as its ground and layers availability on one
   * expanded row at a time: a 25-row page would otherwise be 25 requests and a
   * 100-row page 100, for one screen.
   *
   * ⚠ `from`/`to` bound the **exceptions only** — the base and the seven weekday
   * rows always come back in full. The server's default window is *today … +90
   * days*, so a read of a **past** week that omits the bounds returns no
   * exceptions at all and the caller silently draws the plain weekday pattern with
   * every override missing. Always pass the week.
   */
  getWorkerAvailability: async (
    workerId: string,
    from?: string,
    to?: string,
  ): Promise<AvailabilityDto> => {
    const { data } = await apiClient.get<AvailabilityDto>(
      base(workerId),
      { params: from && to ? { from, to } : undefined },
    );
    return data;
  },

  // ── The admin's writes (`f-04b` §7) — `worker:profile:update_any`, each with a
  // reason. The three schedule writes send the worker a bell and a push; the lock
  // and the monthly maximum send nothing.

  /** The template. Skips every hand-set day (§4). */
  setBase: (workerId: string, body: AdminSetAvailabilityBaseRequest) =>
    put(`${base(workerId)}/base`, body),

  /** One weekday, which becomes hand-set (`source: "Admin"`). */
  setDay: (workerId: string, day: string, body: AdminSetAvailabilityDayRequest) =>
    put(`${base(workerId)}/days/${day}`, body),

  /**
   * Puts a hand-set day back under the base. ⚠ The reason rides a `DELETE` body:
   * axios sends one only as `data` in the config — a second positional argument
   * would be read as the config and the body silently dropped.
   */
  resetDay: async (workerId: string, day: string, reason: string): Promise<AvailabilityDto> => {
    const { data } = await apiClient.delete<AvailabilityDto>(`${base(workerId)}/days/${day}`, {
      data: { reason },
    });
    return data;
  },

  /** A dated override (`YYYY-MM-DD`, today or later). */
  setException: (workerId: string, date: string, body: AdminSetAvailabilityExceptionRequest) =>
    put(`${base(workerId)}/exceptions/${date}`, body),

  /** Removes a dated override; `404 availability_exception_not_found` if none is live. */
  removeException: async (
    workerId: string,
    date: string,
    reason: string,
  ): Promise<AvailabilityDto> => {
    const { data } = await apiClient.delete<AvailabilityDto>(
      `${base(workerId)}/exceptions/${date}`,
      { data: { reason } },
    );
    return data;
  },

  /** Whether the worker may edit their own availability (§7.1). No bell. */
  setEditAccess: (workerId: string, body: AdminSetAvailabilityEditAccessRequest) =>
    put(`${base(workerId)}/edit-access`, body),

  /** The worker's stated monthly maximum, shown only (§7.1). No bell. */
  setMonthlyMax: (workerId: string, body: AdminSetAvailabilityMonthlyMaxRequest) =>
    put(`${base(workerId)}/monthly-max`, body),
};
