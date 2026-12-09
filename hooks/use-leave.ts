"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { leaveService } from "@/lib/services/leave.service";

export function useLeaveRequests(status?: string) {
  return useQuery({
    queryKey: ["leave-requests", status ?? "all"],
    queryFn: () => leaveService.listAll(status),
  });
}

/**
 * One request, read only when a `?request=` link names one the tab's list does not
 * hold (`needsSingleRead`). Under the list's prefix, so a decision refreshes it too.
 * No retry: a `404` is the answer, not a hiccup.
 */
export function useLeaveRequest(id: string | null, enabled: boolean) {
  return useQuery({
    queryKey: ["leave-requests", "single", id],
    queryFn: () => leaveService.get(id as string),
    enabled: enabled && !!id,
    retry: false,
  });
}

function useInvalidateLeave() {
  const qc = useQueryClient();
  return () => {
    qc.invalidateQueries({ queryKey: ["leave-requests"] });
    // Approve resolves the linked support ticket server-side; refresh tickets too.
    qc.invalidateQueries({ queryKey: ["support-tickets"] });
  };
}

export function useApproveLeave() {
  const invalidate = useInvalidateLeave();
  return useMutation({
    mutationFn: ({ id, note }: { id: string; note?: string | null }) =>
      leaveService.approve(id, note),
    onSuccess: invalidate,
  });
}

export function useRejectLeave() {
  const invalidate = useInvalidateLeave();
  return useMutation({
    mutationFn: ({ id, note }: { id: string; note?: string | null }) =>
      leaveService.reject(id, note),
    onSuccess: invalidate,
  });
}
