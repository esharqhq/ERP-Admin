"use client";

import { Sparkles } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import type { WorkerRatingDto } from "@/lib/types/worker.types";

/**
 * One cell of the strip: a short label over a mono value. No icon tile — in a
 * side column three of those pushed the labels onto two lines.
 */
function Metric({
  label,
  value,
  muted,
}: {
  label: string;
  value: string;
  muted?: boolean;
}) {
  return (
    <div className="flex min-w-0 flex-col gap-1 px-3 py-2.5 first:pl-0">
      <span className="truncate text-[11px] leading-none text-muted-foreground">{label}</span>
      <span
        className={cn(
          "truncate font-mono text-lg font-semibold leading-none tabular-nums",
          muted && "text-muted-foreground",
        )}
      >
        {value}
      </span>
    </div>
  );
}

/**
 * The rating snapshot, for its tab on Worker Detail: when it was calculated and
 * the verdict, then score, completion and tasks as one strip. A new worker's score
 * is a dash — the `New` chip above already says why.
 */
export function RatingSnapshotPanel({
  rating,
  isLoading,
}: {
  rating: WorkerRatingDto | undefined;
  isLoading: boolean;
}) {
  const t = useTranslations("workers.rating");
  const locale = useLocale();

  return (
    <div className="flex flex-col gap-3">
      <div className="flex min-h-5 items-center justify-between gap-2">
        <span className="text-[11px] text-muted-foreground">
          {rating
            ? t("calculatedAt", {
                date: new Date(rating.calculatedAt).toLocaleDateString(locale),
              })
            : null}
        </span>
        {rating ? (
          rating.isNew ? (
            <Badge tone="info" className="gap-1">
              <Sparkles className="size-3" />
              {t("new")}
            </Badge>
          ) : (
            <Badge tone="neutral">{rating.label}</Badge>
          )
        ) : null}
      </div>

      {isLoading || !rating ? (
        <Skeleton className="h-[52px] w-full rounded-lg" />
      ) : (
        <div className="grid grid-cols-3 divide-x divide-border border-y border-border">
          <Metric
            label={t("score")}
            value={rating.displayRating === null ? "–" : rating.displayRating.toFixed(2)}
            muted={rating.displayRating === null}
          />
          <Metric
            label={t("completionRate")}
            value={`${(rating.completionRate * 100).toFixed(0)}%`}
          />
          <Metric
            label={t("tasks")}
            value={`${rating.completedTasks} / ${rating.totalTasks}`}
          />
        </div>
      )}
    </div>
  );
}
