"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { nationalityService } from "@/lib/services/nationality.service";
import type {
  CreateNationalityRequest,
  UpdateNationalityRequest,
} from "@/lib/types/nationality.types";

const KEY = ["nationalities"] as const;

/**
 * The nationality list. `includeInactive` is part of the key: the inclusive list is
 * a superset, and sharing one entry would leak retired entries into a picker that
 * must not offer them. Same rule as `useProfessions`.
 */
export function useNationalities(includeInactive = false) {
  return useQuery({
    queryKey: [...KEY, includeInactive],
    queryFn: () => nationalityService.list(includeInactive),
    staleTime: 60 * 60 * 1000,
  });
}

/** Both mutations invalidate the prefix, so every picker's active-only list refreshes. */
function useInvalidateNationalities() {
  const qc = useQueryClient();
  return () => qc.invalidateQueries({ queryKey: KEY });
}

export function useCreateNationality() {
  const invalidate = useInvalidateNationalities();
  return useMutation({
    mutationFn: (body: CreateNationalityRequest) => nationalityService.create(body),
    onSuccess: invalidate,
  });
}

/** Also the deactivate/reactivate path — `isActive` is a normal field on this patch. */
export function useUpdateNationality() {
  const invalidate = useInvalidateNationalities();
  return useMutation({
    mutationFn: ({ id, body }: { id: string; body: UpdateNationalityRequest }) =>
      nationalityService.update(id, body),
    onSuccess: invalidate,
  });
}
