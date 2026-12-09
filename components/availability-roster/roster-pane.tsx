"use client";

import { useTranslations } from "next-intl";
import { ArrowLeft, ExternalLink } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { AvailabilityCard } from "@/components/workers/availability/availability-card";
import { Link } from "@/i18n/navigation";
import { useWorkerDetail } from "@/hooks/use-worker-detail";

/**
 * The picked worker's availability — Worker Detail's card, unchanged — under a
 * header that names whose it is. Every write pushes a bell to that worker, so the
 * name is never left to the roster's highlight alone.
 *
 * The header reads the worker itself rather than the roster row: a `?worker=`
 * link can name someone the current page or date filter does not list, and the
 * card needs to know if the worker is deleted.
 */
export function RosterPane({ workerId, onBack }: { workerId: string; onBack: () => void }) {
  const t = useTranslations("availabilityRoster");
  const { data: worker, isLoading } = useWorkerDetail(workerId);

  return (
    <div className="flex min-w-0 flex-col gap-3">
      <div className="flex items-center gap-2">
        <Button
          variant="ghost"
          size="icon-sm"
          className="xl:hidden"
          title={t("back")}
          aria-label={t("back")}
          onClick={onBack}
        >
          <ArrowLeft className="size-4" />
        </Button>
        <div className="flex min-w-0 flex-1 items-center gap-2">
          {isLoading ? (
            <Skeleton className="h-6 w-48" />
          ) : (
            <h2 className="truncate font-heading text-lg font-semibold">
              {worker?.fullName || "–"}
            </h2>
          )}
        </div>
        <Button
          variant="outline"
          size="sm"
          className="gap-1.5"
          nativeButton={false}
          render={<Link href={`/dashboard/workers/${workerId}`} />}
        >
          {t("openWorker")}
          <ExternalLink className="size-3.5" />
        </Button>
      </div>

      {/* Keyed on the worker: dialogs and errors must not follow the admin to the next one. */}
      <AvailabilityCard
        key={workerId}
        workerId={workerId}
        deleted={Boolean(worker?.deletedAt)}
      />
    </div>
  );
}
