"use client";

import { useTranslations } from "next-intl";
import { Badge } from "@/components/ui/badge";
import { stageTone, workerStatusPresentation } from "@/lib/workers/worker-status";
import type { OnboardingStatus } from "@/lib/types/onboarding.types";

/**
 * A worker's one status badge: the account state when it overrides, else the
 * onboarding stage. Lifted out of the workers table when the availability roster
 * needed the same badge, so the two read the same colour for the same worker.
 */
export function WorkerStatusBadge({
  worker,
}: {
  worker: { status: string | null; onboardingStatus: OnboardingStatus };
}) {
  const tStage = useTranslations("workers.stage");
  const tAccount = useTranslations("workers.account");
  const s = workerStatusPresentation(worker);
  return (
    <Badge
      tone={
        s.tone === "solidCritical"
          ? "danger"
          : s.tone === "outlineWarning"
            ? "warning"
            : stageTone(s.labelKey)
      }
      className="h-5 rounded-md px-2 text-[11px]"
    >
      <span aria-hidden className="size-1.5 shrink-0 rounded-full bg-current opacity-70" />
      {s.kind === "stage" ? tStage(s.labelKey as "kyc") : tAccount(s.labelKey as "blocked")}
    </Badge>
  );
}
