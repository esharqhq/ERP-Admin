"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { workerDocTypeService } from "@/lib/services/worker-doc-type.service";
import type {
  CreateWorkerDocTypeRequest,
  UpdateWorkerDocTypeRequest,
} from "@/lib/types/worker-doc-type.types";

const KEY = ["worker-doc-types"] as const;

/**
 * The worker document types. `includeInactive` is in the key: the inclusive list is
 * a superset, and the review rail's required set must not count a switched-off type.
 */
export function useWorkerDocTypes(includeInactive = false, enabled = true) {
  return useQuery({
    queryKey: [...KEY, includeInactive],
    queryFn: () => workerDocTypeService.list(includeInactive),
    staleTime: 10 * 60 * 1000,
    enabled,
  });
}

function useInvalidateWorkerDocTypes() {
  const qc = useQueryClient();
  return () => {
    qc.invalidateQueries({ queryKey: KEY });
    // Each write is audited (WorkerDocTypeCreated / WorkerDocTypeUpdated).
    qc.invalidateQueries({ queryKey: ["audit-log"] });
  };
}

export function useCreateWorkerDocType() {
  const invalidate = useInvalidateWorkerDocTypes();
  return useMutation({
    mutationFn: (body: CreateWorkerDocTypeRequest) => workerDocTypeService.create(body),
    onSuccess: invalidate,
  });
}

/** Also the switch-off / switch-on path — `isActive` is a field on this patch. */
export function useUpdateWorkerDocType() {
  const invalidate = useInvalidateWorkerDocTypes();
  return useMutation({
    mutationFn: ({ id, body }: { id: string; body: UpdateWorkerDocTypeRequest }) =>
      workerDocTypeService.update(id, body),
    onSuccess: invalidate,
  });
}
