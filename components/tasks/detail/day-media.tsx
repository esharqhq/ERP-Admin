"use client";

import { CalendarX2, ShieldOff } from "lucide-react";
import { useTranslations } from "next-intl";
import { PhotoGrid } from "@/components/complaints/photo-grid";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useTaskMedia } from "@/hooks/use-complaints";
import { useHasPermission } from "@/hooks/use-current-permissions";
import { dayMediaErrorKind, groupDayMedia, showsDayMedia } from "@/lib/tasks/detail/day-media";
import { canonicalTaskStatus } from "@/lib/tasks/status-vocab";
import type { TaskItemDto } from "@/lib/types/task.types";

/**
 * The team's Before / After photos for the selected day —
 * `GET /api/tasks/{taskId}/media` (`task:media:read_any`, §5e). Hidden for a
 * role without the grant (an unknown grant set reads as no grant: fail closed),
 * and on days that cannot have photos (`showsDayMedia`).
 */
export function DayMedia({ task }: { task: TaskItemDto }) {
  const t = useTranslations("tasks.detail.media");
  const canRead = useHasPermission("task:media:read_any");
  const visible = canRead && showsDayMedia(task);
  const media = useTaskMedia(task.id, visible);

  if (!visible) return null;

  // While the team is still working photos keep arriving; once handed in they are frozen.
  const open = canonicalTaskStatus(task.status) === "checkedIn";
  const groups = groupDayMedia(media.data ?? []);

  return (
    <div className="flex flex-col gap-3 rounded-xl bg-muted/40 p-3 ring-1 ring-inset ring-border">
      <span className="overline-label text-muted-foreground">{t("title")}</span>
      {media.isLoading ? (
        <div className="grid grid-cols-4 gap-2">
          {Array.from({ length: 4 }, (_, i) => (
            <Skeleton key={i} className="aspect-square w-full rounded-md" />
          ))}
        </div>
      ) : media.isError ? (
        <DayMediaError kind={dayMediaErrorKind(media.error)} onRetry={() => media.refetch()} />
      ) : groups.length === 0 ? (
        <span className="text-[13px] text-muted-foreground">{open ? t("emptyOpen") : t("empty")}</span>
      ) : (
        groups.map((g) => (
          <div key={g.key} className="flex flex-col gap-1.5">
            <span className="text-xs font-semibold">
              {t(g.key)} <span className="font-mono font-normal text-muted-foreground tabular-nums">{g.items.length}</span>
            </span>
            <PhotoGrid
              emptyText=""
              photos={g.items.map((m) => ({
                id: m.id,
                // ⚠ The URL rides in `storageKey` on this route (absolute).
                url: m.storageKey,
                name: m.originalFileName,
                mimeType: m.mimeType,
              }))}
            />
          </div>
        ))
      )}
    </div>
  );
}

/**
 * A day that is gone or a grant that was withdrawn will answer the same again,
 * so only the generic failure offers a retry.
 */
function DayMediaError({
  kind,
  onRetry,
}: {
  kind: ReturnType<typeof dayMediaErrorKind>;
  onRetry: () => void;
}) {
  const t = useTranslations("tasks.detail.media");
  if (kind === "generic") {
    return (
      <div className="flex flex-wrap items-center gap-2 text-[13px] text-muted-foreground">
        {t("error")}
        <Button variant="outline" size="sm" onClick={onRetry}>
          {t("retry")}
        </Button>
      </div>
    );
  }
  const Icon = kind === "notFound" ? CalendarX2 : ShieldOff;
  return (
    <div className="flex items-center gap-2 text-[13px] text-muted-foreground">
      <Icon className="size-4 shrink-0" aria-hidden />
      {kind === "notFound" ? t("notFound") : t("forbidden")}
    </div>
  );
}
