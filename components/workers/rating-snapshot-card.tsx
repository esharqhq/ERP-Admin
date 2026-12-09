"use client";

import { ClipboardCheck, Sparkles, Star, TrendingUp } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import type { WorkerRatingDto } from "@/lib/types/worker.types";

/**
 * One cell of the strip: a small icon tile beside a short label over a mono value.
 * The tile is 28px, not the DS's 36px, and it shows only when the strip is at
 * least 30rem wide (a container query): in the ≈400px side column of a wide screen
 * three tiles cut "Completion rate" and "17 / 17" short, and the numbers matter
 * more than the pictures.
 */
function Metric({
  icon,
  label,
  value,
  muted,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  muted?: boolean;
}) {
  return (
    <div className="flex min-w-0 items-center gap-2.5 px-3 py-2.5 first:pl-0">
      <span className="hidden size-7 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground ring-1 ring-border @min-[30rem]/strip:flex">
        {icon}
      </span>
      <span className="flex min-w-0 flex-col gap-1">
        <span className="truncate text-[11px] leading-none text-muted-foreground">{label}</span>
        <span
          className={cn(
            "truncate font-mono text-base font-semibold leading-none tabular-nums",
            muted && "text-muted-foreground",
          )}
        >
          {value}
        </span>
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
        <Skeleton className="h-[50px] w-full rounded-lg" />
      ) : (
        <div className="@container/strip grid grid-cols-3 divide-x divide-border border-y border-border">
          <Metric
            icon={
              <Star
                className={cn(
                  "size-3.5",
                  rating.displayRating !== null && "fill-status-pending text-status-pending",
                )}
              />
            }
            label={t("score")}
            value={rating.displayRating === null ? "–" : rating.displayRating.toFixed(2)}
            muted={rating.displayRating === null}
          />
          <Metric
            icon={<TrendingUp className="size-3.5" />}
            label={t("completionRate")}
            value={`${(rating.completionRate * 100).toFixed(0)}%`}
          />
          <Metric
            icon={<ClipboardCheck className="size-3.5" />}
            label={t("tasks")}
            value={`${rating.completedTasks} / ${rating.totalTasks}`}
          />
        </div>
      )}
    </div>
  );
}
