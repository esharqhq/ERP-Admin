"use client";

import { useCallback, useEffect, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { CalendarClock } from "lucide-react";

import { RosterList } from "@/components/availability-roster/roster-list";
import { RosterPane } from "@/components/availability-roster/roster-pane";
import { WorkerEditSwitch } from "@/components/availability-roster/worker-edit-switch";
import { useCurrentPermissions } from "@/hooks/use-current-permissions";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { useWorkers } from "@/hooks/use-workers";
import { isPermissionDenied } from "@/lib/onboarding/errors";
import { rosterDay, rosterPage, rosterQuery } from "@/lib/workers/availability-roster";
import { cn } from "@/lib/utils";

/**
 * Settings → Availability (`f-04b-worker-availability.md` §7): the system-wide
 * "workers may edit their own availability" switch, then a roster of workers and,
 * beside it, the picked worker's availability — the same card as Worker Detail,
 * with the same writes.
 *
 * Everything that picks lives in the URL (`?q`, `?availableOn`, `?page`, `?worker`),
 * so a link opens the same worker on the same narrowing. The picked worker is
 * **not** dropped when a search or date leaves them off the list: their pane reads
 * them by id, and a dead id shows the card's own not-found state.
 *
 * The settings column is narrow (≈730px at a 1250px window), so the roster and the
 * pane sit side by side only from `xl`; below that one shows at a time.
 */
export default function AvailabilitySettingsPage() {
  const t = useTranslations("availabilityRoster");
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { permissions } = useCurrentPermissions();

  const q = searchParams.get("q") ?? "";
  const availableOn = rosterDay(searchParams.get("availableOn")) ?? "";
  const page = rosterPage(searchParams.get("page"));
  const selectedId = searchParams.get("worker");

  const patch = useCallback(
    (next: Record<string, string | null>) => {
      const params = new URLSearchParams(searchParams.toString());
      for (const [k, v] of Object.entries(next)) {
        if (v) params.set(k, v);
        else params.delete(k);
      }
      const qs = params.toString();
      router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
    },
    [router, pathname, searchParams],
  );

  // The box types freely; the URL (and the request) follow once typing pauses.
  const [search, setSearch] = useState(q);
  const debounced = useDebouncedValue(search, 300);
  useEffect(() => {
    if (debounced.trim() !== q.trim()) patch({ q: debounced.trim() || null, page: null });
  }, [debounced, q, patch]);

  const { data, isLoading, isError, error } = useWorkers(
    rosterQuery({ search: q, availableOn, page }),
  );
  const rows = data?.items ?? [];

  const canReadSettings =
    permissions !== null && permissions.has("system:settings:read");

  return (
    <div className="flex grow flex-col gap-5">
      <div className="flex max-w-3xl flex-col gap-1">
        <h1 className="font-heading text-3xl font-bold leading-tight tracking-tight">
          {t("title")}
        </h1>
        <p className="text-sm text-muted-foreground">{t("subtitle")}</p>
      </div>

      {/* Unknown grants read as "hide" (fail closed). */}
      {canReadSettings ? <WorkerEditSwitch /> : null}

      <div className="grid grid-cols-1 items-start gap-4 xl:grid-cols-[21rem_1fr] 2xl:grid-cols-[24rem_1fr]">
        <div
          className={cn(
            "h-[36rem] overflow-hidden rounded-xl bg-card shadow-card ring-1 ring-foreground/10 xl:h-[calc(100vh-18rem)] xl:min-h-[32rem]",
            selectedId ? "hidden xl:block" : "block",
          )}
        >
          <RosterList
            rows={rows}
            total={data?.total ?? 0}
            page={page}
            isLoading={isLoading}
            isError={isError}
            isForbidden={isPermissionDenied(error)}
            search={search}
            onSearch={setSearch}
            availableOn={availableOn}
            onAvailableOn={(day) => patch({ availableOn: day || null, page: null })}
            onPage={(next) => patch({ page: next > 1 ? String(next) : null })}
            selectedId={selectedId}
            onSelect={(id) => patch({ worker: id })}
          />
        </div>

        <div className={cn("min-w-0", selectedId ? "block" : "hidden xl:block")}>
          {selectedId ? (
            <RosterPane workerId={selectedId} onBack={() => patch({ worker: null })} />
          ) : (
            <div className="flex h-full min-h-[20rem] flex-col items-center justify-center gap-3 rounded-xl bg-muted/30 p-8 text-center ring-1 ring-foreground/5">
              <span className="flex size-9 items-center justify-center rounded-[10px] bg-muted text-muted-foreground">
                <CalendarClock className="size-4" />
              </span>
              <p className="max-w-xs text-sm text-muted-foreground text-pretty">{t("pick")}</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
