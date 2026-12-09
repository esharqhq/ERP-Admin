"use client";

import { useTranslations } from "next-intl";
import { CalendarSearch, Search, Users } from "lucide-react";

import { Button } from "@/components/ui/button";
import { DayControl } from "@/components/ui/date-range-field";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Skeleton } from "@/components/ui/skeleton";
import { WorkerStatusBadge } from "@/components/workers/worker-status-badge";
import { initials } from "@/lib/ui/initials";
import { ROSTER_PAGE_SIZE } from "@/lib/workers/availability-roster";
import type { WorkerRowDto } from "@/lib/types/worker.types";
import { cn } from "@/lib/utils";

interface Props {
  rows: WorkerRowDto[];
  total: number;
  page: number;
  isLoading: boolean;
  isError: boolean;
  isForbidden: boolean;
  search: string;
  onSearch: (next: string) => void;
  availableOn: string;
  onAvailableOn: (day: string) => void;
  onPage: (page: number) => void;
  selectedId: string | null;
  onSelect: (workerId: string) => void;
}

/**
 * The roster beside the availability pane: every worker by name, narrowed by a
 * name search and by "who said they can work on this day" (`availableOn`).
 *
 * A row names the worker and shows their status and phone — nothing about their
 * days, which only the pane reads (no route answers many workers' days at once).
 */
export function RosterList({
  rows,
  total,
  page,
  isLoading,
  isError,
  isForbidden,
  search,
  onSearch,
  availableOn,
  onAvailableOn,
  onPage,
  selectedId,
  onSelect,
}: Props) {
  const t = useTranslations("availabilityRoster");
  const pageCount = Math.max(1, Math.ceil(total / ROSTER_PAGE_SIZE));

  return (
    <div className="flex h-full min-h-0 flex-col bg-background">
      <div className="flex shrink-0 flex-col gap-2 border-b border-border px-3 pb-3 pt-3">
        <div className="relative">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => onSearch(e.target.value)}
            placeholder={t("searchPlaceholder")}
            aria-label={t("searchPlaceholder")}
            className="pl-8"
          />
        </div>
        <div className="flex items-center gap-2">
          <span className="shrink-0 text-xs text-muted-foreground">{t("availableOn")}</span>
          <DayControl
            label={t("availableOn")}
            value={availableOn}
            onChange={onAvailableOn}
            placeholder={t("anyDay")}
          />
        </div>
      </div>

      <ScrollArea className="min-h-0 flex-1">
        {isLoading ? (
          <div className="flex flex-col">
            {Array.from({ length: 8 }).map((_, i) => (
              <div key={i} className="flex items-center gap-2.5 border-b border-border px-4 py-3">
                <Skeleton className="size-8 shrink-0 rounded-full" />
                <div className="flex flex-1 flex-col gap-1.5">
                  <Skeleton className="h-3.5 w-2/3" />
                  <Skeleton className="h-2.5 w-1/3" />
                </div>
              </div>
            ))}
          </div>
        ) : isForbidden ? (
          <p className="px-6 py-10 text-center text-sm text-muted-foreground">{t("forbidden")}</p>
        ) : isError ? (
          <p className="px-6 py-10 text-center text-sm text-destructive">{t("listError")}</p>
        ) : rows.length === 0 ? (
          <div className="flex flex-col items-center gap-3 px-6 py-10 text-center">
            <span className="flex size-9 items-center justify-center rounded-[10px] bg-muted text-muted-foreground">
              {availableOn ? <CalendarSearch className="size-4" /> : <Users className="size-4" />}
            </span>
            <p className="text-sm text-muted-foreground text-pretty">
              {availableOn ? t("emptyOnDay") : search ? t("emptySearch") : t("empty")}
            </p>
            {availableOn ? (
              <Button variant="outline" size="sm" onClick={() => onAvailableOn("")}>
                {t("clearDay")}
              </Button>
            ) : null}
          </div>
        ) : (
          rows.map((w) => {
            const selected = w.id === selectedId;
            return (
              <button
                key={w.id}
                type="button"
                onClick={() => onSelect(w.id)}
                aria-current={selected ? "true" : undefined}
                className={cn(
                  "relative flex w-full items-center gap-2.5 border-b border-border px-4 py-2.5 text-left transition-colors",
                  selected ? "bg-accent/60" : "hover:bg-accent/30",
                )}
              >
                {selected ? (
                  <span aria-hidden className="absolute inset-y-0 left-0 w-[3px] bg-primary" />
                ) : null}
                <span
                  aria-hidden
                  className="flex size-8 shrink-0 items-center justify-center rounded-full bg-muted text-[11px] font-semibold text-muted-foreground"
                >
                  {initials(w.fullName ?? "")}
                </span>
                <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <span className="truncate text-sm font-medium">{w.fullName || "–"}</span>
                  <span className="truncate font-mono text-[11px] tabular-nums text-muted-foreground">
                    {w.phoneNumber || "–"}
                  </span>
                </span>
                <WorkerStatusBadge worker={w} />
              </button>
            );
          })
        )}
      </ScrollArea>

      {!isLoading && !isError && total > 0 ? (
        <div className="flex shrink-0 items-center justify-between gap-2 border-t border-border px-3 py-2">
          <span className="font-mono text-[11px] tabular-nums text-muted-foreground">
            {t("range", {
              from: (page - 1) * ROSTER_PAGE_SIZE + 1,
              to: Math.min(page * ROSTER_PAGE_SIZE, total),
              total,
            })}
          </span>
          <div className="flex items-center gap-1">
            <Button variant="ghost" size="sm" disabled={page <= 1} onClick={() => onPage(page - 1)}>
              {t("previous")}
            </Button>
            <Button
              variant="ghost"
              size="sm"
              disabled={page >= pageCount}
              onClick={() => onPage(page + 1)}
            >
              {t("next")}
            </Button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
