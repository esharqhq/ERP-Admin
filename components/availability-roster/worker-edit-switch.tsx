"use client";

import { useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { useQueryClient } from "@tanstack/react-query";
import { LockKeyhole } from "lucide-react";

import { Can } from "@/components/auth/can";
import { ConfirmDialog } from "@/components/tasks/confirm-dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { useSettings, useUpsertSetting } from "@/hooks/use-settings";
import { holdKey, type HeldKey } from "@/lib/http/idempotency";
import { AVAILABILITY_WORKER_EDIT, settingError } from "@/lib/settings/setting-errors";
import {
  workerEditSetting,
  workersMayEdit,
} from "@/lib/workers/availability-roster";

/**
 * The system-wide answer to "may workers edit their own availability?" —
 * `availability.worker_edit.enabled` (`f-04b` §7.1). The same row the General
 * settings page lists; shown here because it is what this page is about. A
 * per-worker override (in the card) beats it either way.
 *
 * Read with `system:settings:read`, written with `system:settings:write`. Turning
 * it off locks every worker who follows the setting out of their next save, so the
 * flip is confirmed first. Admins are never locked.
 */
export function WorkerEditSwitch() {
  const t = useTranslations("availabilityRoster.switch");
  const tSettings = useTranslations("settings.errors");
  const qc = useQueryClient();
  const { data, isLoading, isError } = useSettings();
  const { mutate, isPending, reset } = useUpsertSetting();
  const key = useRef<HeldKey | null>(null);

  const setting = workerEditSetting(data);
  const mayEdit = workersMayEdit(setting);
  const [confirm, setConfirm] = useState<boolean | null>(null);
  const [error, setError] = useState<string | null>(null);

  function close() {
    setConfirm(null);
    setError(null);
    reset();
  }

  function save(next: boolean) {
    const body = { key: AVAILABILITY_WORKER_EDIT, value: next ? "true" : "false" };
    setError(null);
    mutate(
      { body, idempotencyKey: holdKey(key, JSON.stringify(body)) },
      {
        onSuccess: () => {
          key.current = null;
          // The open card's "may edit now" line follows this setting.
          qc.invalidateQueries({ queryKey: ["worker-availability"] });
          close();
        },
        onError: (err) => {
          const e = settingError(err, AVAILABILITY_WORKER_EDIT);
          setError(
            e.kind === "booleanOnly"
              ? tSettings("booleanOnly")
              : e.kind === "forbidden"
                ? tSettings("forbidden")
                : e.kind === "emptyValue"
                  ? tSettings("emptyValue")
                  : e.kind === "invalidValue" && e.detail
                    ? tSettings("invalidValueDetail", { detail: e.detail })
                    : t("saveFailed"),
          );
        },
      },
    );
  }

  return (
    <div className="flex items-center gap-3 rounded-xl bg-card px-4 py-3 shadow-card ring-1 ring-foreground/10">
      <span className="flex size-9 shrink-0 items-center justify-center rounded-[10px] bg-muted text-muted-foreground">
        <LockKeyhole className="size-4" />
      </span>
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="text-sm font-medium">{t("title")}</span>
        <span className="text-xs text-muted-foreground text-pretty">
          {isLoading
            ? t("loading")
            : isError
              ? t("loadError")
              : setting.kind === "odd"
                ? t("odd", { value: setting.value })
                : mayEdit
                  ? t("onBody")
                  : t("offBody")}
        </span>
      </div>
      {isLoading ? (
        <Skeleton className="h-5 w-9 rounded-full" />
      ) : isError || mayEdit === null ? null : (
        <Can
          permission="system:settings:write"
          fallback={
            <span className="text-xs font-medium text-muted-foreground">
              {mayEdit ? t("on") : t("off")}
            </span>
          }
        >
          <Switch
            checked={mayEdit}
            onCheckedChange={(v: boolean) => setConfirm(v)}
            disabled={isPending}
            aria-label={t("title")}
          />
        </Can>
      )}

      {confirm !== null ? (
        <ConfirmDialog
          open
          title={confirm ? t("confirmOnTitle") : t("confirmOffTitle")}
          description={confirm ? t("confirmOnBody") : t("confirmOffBody")}
          confirmLabel={confirm ? t("turnOn") : t("turnOff")}
          destructive={!confirm}
          isPending={isPending}
          error={error}
          onClose={close}
          onConfirm={() => save(confirm)}
        />
      ) : null}
    </div>
  );
}
