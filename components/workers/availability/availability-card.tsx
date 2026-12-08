"use client";

import { useState } from "react";
import { CalendarClock, Pencil, Plus, RotateCcw, X } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardAction, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { InfoHint } from "@/components/ui/info-hint";
import { Skeleton } from "@/components/ui/skeleton";
import { Can } from "@/components/auth/can";
import { CardState } from "@/components/detail/card-state";
import {
  AvailabilityDialog,
  type AvailabilityDialogState,
  type AvailabilityEditError,
} from "@/components/workers/availability/availability-dialogs";
import {
  useAvailabilityWrite,
  useWorkerAvailability,
  type AvailabilityWrite,
} from "@/hooks/use-worker-availability";
import { getApiErrorCode, getValidationMessage } from "@/lib/http/api-error";
import { isPermissionDenied } from "@/lib/onboarding/errors";
import { addDays, fromDayKey, toDayKey } from "@/lib/ui/week";
import { cn } from "@/lib/utils";
import type { AvailabilityDayDto, AvailabilityExceptionDto } from "@/lib/types/availability.types";
import { WEEKDAY, shortTime, type Weekday } from "@/lib/workers/availability";
import { availabilityErrorKey } from "@/lib/workers/availability-edit";

/** The UTC day the server compares an exception's date against. */
function utcToday(): string {
  return new Date().toISOString().slice(0, 10);
}

/**
 * The worker's declared availability on Worker Detail (`f-04b` §3, §7): the
 * effective week with who set each day, the next 90 days' date overrides, the
 * weekly total, the monthly maximum and whether the worker may edit — and the
 * admin's eight doors onto them, all behind `worker:profile:update_any`.
 *
 * ⚠ The week rows are `days` (the effective week); the base dialog fills from
 * `base` (the template). A hand-set day carries its setter as the row's one badge,
 * and the reset that returns it to the base.
 */
export function AvailabilityCard({
  workerId,
  deleted,
}: {
  workerId: string;
  /** A deleted worker answers `404 worker_not_found` to every write. */
  deleted: boolean;
}) {
  const t = useTranslations("workers.availability");
  const locale = useLocale();

  // The server's own default window for exceptions, made explicit so the key says
  // what was read.
  const [range] = useState(() => {
    const from = utcToday();
    return { from, to: toDayKey(addDays(fromDayKey(from), 89)) };
  });
  const { data, isLoading, isError } = useWorkerAvailability(workerId, range, true);
  const write = useAvailabilityWrite(workerId);

  const [dialog, setDialog] = useState<AvailabilityDialogState | null>(null);
  const [editError, setEditError] = useState<AvailabilityEditError | null>(null);

  // Monday 2024-01-01 → the admin's own weekday names.
  const dayName = (day: Weekday) =>
    new Date(Date.UTC(2024, 0, 1 + WEEKDAY.indexOf(day))).toLocaleDateString(locale, {
      weekday: "long",
      timeZone: "UTC",
    });

  const formatDate = (iso: string) =>
    new Date(`${iso}T00:00:00Z`).toLocaleDateString(locale, {
      weekday: "short",
      day: "2-digit",
      month: "short",
      year: "numeric",
      timeZone: "UTC",
    });

  /** In the repo's order: a code, problem-details, the bare 403, generic. */
  function mapError(err: unknown): AvailabilityEditError {
    const mapped = availabilityErrorKey(getApiErrorCode(err));
    if (mapped) return { text: t(`dialog.errors.${mapped.key}`), field: mapped.field };
    const validation = getValidationMessage(err);
    if (validation) return { text: validation, field: null };
    if (isPermissionDenied(err)) return { text: t("dialog.errors.forbidden"), field: null };
    return { text: t("dialog.errors.generic"), field: null };
  }

  function open(next: AvailabilityDialogState) {
    setEditError(null);
    write.reset();
    setDialog(next);
  }

  function submit(w: AvailabilityWrite) {
    setEditError(null);
    write.mutate(w, {
      onSuccess: () => setDialog(null),
      onError: (err) => {
        const mapped = mapError(err);
        setEditError(mapped);
        // The date is already gone: the refreshed list says so.
        if (getApiErrorCode(err) === "availability_exception_not_found") write.reset();
      },
    });
  }

  const canWrite = !deleted;
  const hours = (n: number) => t("hoursValue", { hours: n });

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-1.5 text-base">
          {t("title")}
          <InfoHint text={t("hint")} />
        </CardTitle>
        {canWrite && data?.isSet ? (
          <Can permission="worker:profile:update_any">
            <CardAction>
              <Button
                variant="ghost"
                size="icon-sm"
                title={t("editBase")}
                aria-label={t("editBase")}
                className="text-muted-foreground hover:text-foreground"
                onClick={() => open({ kind: "base" })}
              >
                <Pencil className="size-4" />
              </Button>
            </CardAction>
          </Can>
        ) : null}
      </CardHeader>

      <CardContent>
        {isLoading ? (
          <div className="flex flex-col gap-3">
            <Skeleton className="h-[52px] w-full rounded-lg" />
            <Skeleton className="h-[196px] w-full rounded-lg" />
          </div>
        ) : isError || !data ? (
          <CardState icon={<CalendarClock className="size-7" />} title={t("failed")} note="read failed" />
        ) : !data.isSet ? (
          <div className="flex flex-col items-center gap-3">
            <CardState
              icon={<CalendarClock className="size-7" />}
              title={t("notSet")}
              hint={t("notSetHint")}
              note="isSet · false"
            />
            {canWrite ? (
              <Can permission="worker:profile:update_any">
                <Button size="sm" variant="outline" onClick={() => open({ kind: "base" })}>
                  {t("setBase")}
                </Button>
              </Can>
            ) : null}
          </div>
        ) : (
          <div className="flex flex-col gap-5">
            {/* The three facts about the week as one strip, like the rating's. */}
            <div className="grid grid-cols-3 divide-x divide-border border-y border-border">
              <StripCell label={t("weeklyHours")}>
                {data.weeklyHours === null ? "–" : hours(data.weeklyHours)}
              </StripCell>
              <StripCell
                label={t("monthlyMax")}
                action={
                  canWrite ? (
                    <EditIcon label={t("editMonthlyMax")} onClick={() => open({ kind: "monthlyMax" })} />
                  ) : null
                }
              >
                {data.monthlyMaxHours === null ? (
                  <span className="text-muted-foreground">–</span>
                ) : (
                  hours(data.monthlyMaxHours)
                )}
              </StripCell>
              <StripCell
                label={t("workerEditing")}
                mono={false}
                action={
                  canWrite ? (
                    <EditIcon label={t("editAccess")} onClick={() => open({ kind: "editAccess" })} />
                  ) : null
                }
              >
                <span className="flex items-center gap-1.5" title={t(`mayEditNow.${data.workerMayEdit ? "yes" : "no"}`)}>
                  <span
                    aria-hidden
                    className={cn(
                      "size-1.5 shrink-0 rounded-full",
                      data.workerMayEdit ? "bg-status-active" : "bg-status-cancelled",
                    )}
                  />
                  <span className="truncate">
                    {(["FollowSetting", "MayEdit", "MayNot"] as const).includes(
                      data.workerEditAccess as "MayEdit",
                    )
                      ? t(`access.${data.workerEditAccess as "MayEdit"}`)
                      : // An answer this build has not met: its own name.
                        data.workerEditAccess}
                  </span>
                </span>
              </StripCell>
            </div>

            <ul className="flex flex-col divide-y divide-border">
              {WEEKDAY.map((day) => (
                <DayRow
                  key={day}
                  name={dayName(day)}
                  row={data.days.find((d) => d.dayOfWeek === day)}
                  canWrite={canWrite}
                  onEdit={() => open({ kind: "day", day })}
                  onReset={() => open({ kind: "resetDay", day })}
                />
              ))}
            </ul>

            <section className="flex flex-col gap-2">
              <div className="flex items-center justify-between gap-2">
                <div className="flex flex-col">
                  <h3 className="overline-label">{t("datesTitle")}</h3>
                  <span className="text-[11px] text-muted-foreground">{t("datesHint")}</span>
                </div>
                {canWrite ? (
                  <Can permission="worker:profile:update_any">
                    <Button size="sm" variant="outline" className="gap-1.5" onClick={() => open({ kind: "exception" })}>
                      <Plus className="size-3.5" />
                      {t("addDate")}
                    </Button>
                  </Can>
                ) : null}
              </div>
              {data.exceptions.length === 0 ? (
                <p className="text-sm text-muted-foreground">{t("noDates")}</p>
              ) : (
                <ul className="flex flex-col gap-1.5">
                  {[...data.exceptions]
                    .sort((a, b) => a.date.localeCompare(b.date))
                    .map((e) => (
                      <ExceptionRow
                        key={e.date}
                        exception={e}
                        label={formatDate(e.date)}
                        canWrite={canWrite}
                        onRemove={() =>
                          open({ kind: "removeException", date: e.date, label: formatDate(e.date) })
                        }
                      />
                    ))}
                </ul>
              )}
            </section>
          </div>
        )}
      </CardContent>

      {/* Mounted only while open: each dialog seeds its draft once. */}
      {dialog ? (
        <AvailabilityDialog
          state={dialog}
          data={data}
          dayName={dayName}
          today={utcToday()}
          pending={write.isPending}
          error={editError}
          onClose={() => !write.isPending && setDialog(null)}
          onSubmit={submit}
        />
      ) : null}
    </Card>
  );
}

function StripCell({
  label,
  action,
  mono = true,
  children,
}: {
  label: string;
  action?: React.ReactNode;
  mono?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-w-0 flex-col gap-1 px-3 py-2.5 first:pl-0">
      <span className="flex items-center justify-between gap-1">
        <span className="truncate text-[11px] leading-none text-muted-foreground">{label}</span>
        {action}
      </span>
      <span
        className={cn(
          "truncate text-sm font-semibold leading-tight",
          mono && "font-mono tabular-nums",
        )}
      >
        {children}
      </span>
    </div>
  );
}

function EditIcon({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <Can permission="worker:profile:update_any">
      <button
        type="button"
        title={label}
        aria-label={label}
        onClick={onClick}
        className="-my-1 rounded p-0.5 text-muted-foreground/70 transition-colors hover:text-foreground"
      >
        <Pencil className="size-3" />
      </button>
    </Can>
  );
}

function DayRow({
  name,
  row,
  canWrite,
  onEdit,
  onReset,
}: {
  name: string;
  row: AvailabilityDayDto | undefined;
  canWrite: boolean;
  onEdit: () => void;
  onReset: () => void;
}) {
  const t = useTranslations("workers.availability");
  const handSet = row && row.source !== "Base";
  return (
    <li className="group flex min-h-10 items-center gap-3 py-1.5">
      <span className={cn("w-24 shrink-0 text-sm", !row?.isAvailable && "text-muted-foreground")}>
        {name}
      </span>
      <span className="flex min-w-0 flex-1 items-center gap-2 text-sm">
        {!row ? (
          <span className="text-muted-foreground">–</span>
        ) : row.isAvailable ? (
          <>
            <span className="font-mono text-[13px] tabular-nums">
              {row.startTime && row.endTime
                ? `${shortTime(row.startTime)} – ${shortTime(row.endTime)}`
                : t("allDay")}
            </span>
            {row.hours !== null ? (
              <span className="font-mono text-xs text-muted-foreground tabular-nums">
                {t("hoursValue", { hours: row.hours })}
              </span>
            ) : null}
          </>
        ) : (
          <span className="text-muted-foreground">{t("off")}</span>
        )}
      </span>
      {handSet ? (
        <Badge tone={row.source === "Admin" ? "primary" : "info"} className="shrink-0">
          {row.source === "Admin" || row.source === "Worker" ? t(`source.${row.source}`) : row.source}
        </Badge>
      ) : null}
      {canWrite ? (
        <Can permission="worker:profile:update_any">
          <span className="flex shrink-0 items-center">
            {handSet ? (
              <Button
                variant="ghost"
                size="icon-xs"
                title={t("resetDay", { day: name })}
                aria-label={t("resetDay", { day: name })}
                className="text-muted-foreground hover:text-foreground"
                onClick={onReset}
              >
                <RotateCcw className="size-3.5" />
              </Button>
            ) : null}
            <Button
              variant="ghost"
              size="icon-xs"
              title={t("editDay", { day: name })}
              aria-label={t("editDay", { day: name })}
              className="text-muted-foreground hover:text-foreground"
              onClick={onEdit}
            >
              <Pencil className="size-3.5" />
            </Button>
          </span>
        </Can>
      ) : null}
    </li>
  );
}

function ExceptionRow({
  exception,
  label,
  canWrite,
  onRemove,
}: {
  exception: AvailabilityExceptionDto;
  label: string;
  canWrite: boolean;
  onRemove: () => void;
}) {
  const t = useTranslations("workers.availability");
  const span =
    exception.startTime && exception.endTime
      ? `${shortTime(exception.startTime)} – ${shortTime(exception.endTime)}`
      : t("allDay");
  return (
    <li className="flex items-center gap-2.5 rounded-lg px-2.5 py-2 ring-1 ring-border ring-inset">
      <span
        aria-hidden
        className={cn(
          "size-[7px] shrink-0 rounded-full",
          exception.isAvailable ? "bg-status-active" : "bg-muted-foreground/40",
        )}
      />
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="truncate font-mono text-xs font-semibold tabular-nums">{label}</span>
        <span className="truncate text-[11px] text-muted-foreground">
          {exception.isAvailable ? `${t("open")} · ${span}` : t("off")} ·{" "}
          {t(`dateSetBy.${exception.setByAdmin ? "admin" : "worker"}`)}
        </span>
      </span>
      {canWrite ? (
        <Can permission="worker:profile:update_any">
          <Button
            variant="ghost"
            size="icon-xs"
            title={t("removeDate", { date: label })}
            aria-label={t("removeDate", { date: label })}
            className="text-muted-foreground hover:text-foreground"
            onClick={onRemove}
          >
            <X className="size-3.5" />
          </Button>
        </Can>
      ) : null}
    </li>
  );
}
