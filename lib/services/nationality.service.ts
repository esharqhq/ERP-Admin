import { apiClient } from "@/lib/http/client";
import type {
  CreateNationalityRequest,
  NationalityDto,
  UpdateNationalityRequest,
} from "@/lib/types/nationality.types";

export const nationalityService = {
  /**
   * Any signed-in caller. Active entries only, ordered by `nameEn`.
   * `includeInactive` is honoured **only for a caller holding `nationality:update`**;
   * for anyone else it is silently ignored.
   */
  list: async (includeInactive = false): Promise<NationalityDto[]> => {
    const { data } = await apiClient.get<NationalityDto[]>("/api/nationalities", {
      params: includeInactive ? { includeInactive: true } : undefined,
    });
    return data;
  },

  /** `nationality:create` — `400 invalid_code`, `400 code_exists` (deactivated rows count). */
  create: async (body: CreateNationalityRequest): Promise<NationalityDto> => {
    const { data } = await apiClient.post<NationalityDto>("/api/nationalities", body);
    return data;
  },

  /** `nationality:update` — names and `isActive`; the code never changes. `404 not_found`. */
  update: async (id: string, body: UpdateNationalityRequest): Promise<NationalityDto> => {
    const { data } = await apiClient.put<NationalityDto>(`/api/nationalities/${id}`, body);
    return data;
  },
};
