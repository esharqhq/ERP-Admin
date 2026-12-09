import { apiClient } from "@/lib/http/client";
import type {
  CreateWorkerDocTypeRequest,
  UpdateWorkerDocTypeRequest,
  WorkerDocTypeDto,
} from "@/lib/types/worker-doc-type.types";

export const workerDocTypeService = {
  /**
   * Any signed-in caller; active types only, in the server's order.
   * `includeInactive` is honoured only for a caller who may edit types.
   */
  list: async (includeInactive = false): Promise<WorkerDocTypeDto[]> => {
    const { data } = await apiClient.get<WorkerDocTypeDto[]>("/api/worker-doc-types", {
      params: includeInactive ? { includeInactive: true } : undefined,
    });
    return data;
  },

  /** `worker_doc_type:create` — `400 invalid_sides`. Answers `201` with the type. */
  create: async (body: CreateWorkerDocTypeRequest): Promise<WorkerDocTypeDto> => {
    const { data } = await apiClient.post<WorkerDocTypeDto>("/api/worker-doc-types", body);
    return data;
  },

  /**
   * `worker_doc_type:update` — `400 invalid_name`, `invalid_sides`,
   * `document_type_locked`, `document_type_cannot_be_required`; `404 document_type_not_found`.
   */
  update: async (id: string, body: UpdateWorkerDocTypeRequest): Promise<WorkerDocTypeDto> => {
    const { data } = await apiClient.put<WorkerDocTypeDto>(`/api/worker-doc-types/${id}`, body);
    return data;
  },
};
