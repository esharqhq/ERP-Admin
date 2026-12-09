"use client";

import { useState, type ReactNode } from "react";
import { Pencil } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";

import { Button } from "@/components/ui/button";
import {
  Card,
  CardAction,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Fact } from "@/components/ui/fact";
import { InfoHint } from "@/components/ui/info-hint";
import { Can } from "@/components/auth/can";
import {
  WorkerEditDialog,
  type WorkerEditError,
} from "@/components/workers/worker-edit-dialog";
import { useUpdateWorkerProfile } from "@/hooks/use-worker-actions";
import { getApiErrorCode, getValidationMessage } from "@/lib/http/api-error";
import { isPermissionDenied } from "@/lib/onboarding/errors";
import { nationalityName } from "@/lib/nationalities/nationality";
import {
  formatIban,
  formatSocialSecurityNumber,
  workerProfileErrorKey,
} from "@/lib/workers/profile-edit";
import {
  MARITAL_STATUSES,
  type AdminUpdateWorkerProfileRequest,
  type WorkerDetailDto,
} from "@/lib/types/worker.types";

/**
 * A `DateOnly` read in UTC: `formatDay` reads the local zone, which would show the
 * day before west of Greenwich.
 */
function formatBirthDay(day: string, locale: string): string {
  const d = new Date(`${day}T00:00:00Z`);
  return Number.isNaN(d.getTime())
    ? day
    : d.toLocaleDateString(locale, { day: "2-digit", month: "short", year: "numeric", timeZone: "UTC" });
}

/** The empty cell (DS §09). */
const DASH = <span className="text-muted-foreground">–</span>;

function orDash(value: string | null | undefined, render?: (v: string) => ReactNode): ReactNode {
  return value ? (render ? render(value) : value) : DASH;
}

/**
 * The worker's personal and payroll details (`worker-personal-details.md` §4) and
 * their service location (`f-04a-worker-location.md` §6.2), with the one correction
 * door: `PUT /api/admin/workers/{id}`, SUPER_ADMIN only.
 *
 * ⚠ The social security number and the bank details are shown **here and nowhere
 * else** — not the table, not the export. Keep it that way.
 *
 * The edit corrects only what the worker can no longer change themselves: the
 * location and the three fixed fields. The address, bank details, marital status
 * and children are the worker's own, so they are read-only here.
 */
export function PersonalDetailsCard({ worker }: { worker: WorkerDetailDto }) {
  const t = useTranslations("workers.personal");
  const locale = useLocale();

  const [editOpen, setEditOpen] = useState(false);
  const [editError, setEditError] = useState<WorkerEditError | null>(null);
  const update = useUpdateWorkerProfile(worker.id);

  const p = worker.personalDetails;

  /** In the repo's order: a code, problem-details, the bare 403, generic. */
  function mapError(err: unknown): WorkerEditError {
    const mapped = workerProfileErrorKey(getApiErrorCode(err));
    if (mapped) return { text: t(`edit.errors.${mapped.key}`), field: mapped.field };
    const validation = getValidationMessage(err);
    if (validation) return { text: validation, field: null };
    if (isPermissionDenied(err)) return { text: t("edit.errors.forbidden"), field: null };
    return { text: t("edit.errors.generic"), field: null };
  }

  function handleSubmit(body: AdminUpdateWorkerProfileRequest) {
    setEditError(null);
    update.mutate(body, {
      onSuccess: () => setEditOpen(false),
      onError: (err) => setEditError(mapError(err)),
    });
  }

  const marital = p?.maritalStatus
    ? (MARITAL_STATUSES as readonly string[]).includes(p.maritalStatus)
      ? t(`marital.${p.maritalStatus as (typeof MARITAL_STATUSES)[number]}`)
      : // An answer this build has not met: its own name, never nothing.
        p.maritalStatus
    : null;

  const children =
    p?.childrenCount === null || p?.childrenCount === undefined
      ? DASH
      : p.childrenCount === 0
        ? t("childrenNone")
        : <span className="font-mono tabular-nums">{p.childrenCount}</span>;

  const location = worker.city
    ? worker.country
      ? `${worker.city}, ${worker.country}`
      : worker.city
    : worker.country;

  const hasAddress = Boolean(p?.homeStreet || p?.homePostalCode || p?.homeCity);

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-1.5 text-base">
          {t("title")}
          <InfoHint text={t("subtitle")} />
        </CardTitle>
        {/* No correction for a deleted account: the read resolves one, the write
            answers `404 worker_not_found`. */}
        {!worker.deletedAt ? (
          <Can permission="worker:profile:update_any">
            <CardAction>
              {/* Icon-only, as the edit verb on a table row: a labelled outline
                  button outweighed the card title in a side column. */}
              <Button
                variant="ghost"
                size="icon-sm"
                title={t("edit.action")}
                aria-label={t("edit.action")}
                className="text-muted-foreground hover:text-foreground"
                onClick={() => {
                  setEditError(null);
                  update.reset();
                  setEditOpen(true);
                }}
              >
                <Pencil className="size-4" />
              </Button>
            </CardAction>
          </Can>
        ) : null}
      </CardHeader>

      <CardContent>
        <dl className="grid gap-x-6 gap-y-3.5 sm:grid-cols-2">
          <Fact label={t("dateOfBirth")} mono>
            {orDash(p?.dateOfBirth, (d) => formatBirthDay(d, locale))}
          </Fact>
          <Fact label={t("nationality")}>
            {orDash(p?.nationality ? nationalityName(p.nationality, locale) : null)}
          </Fact>
          <Fact label={t("socialSecurityNumber")} mono>
            {orDash(p?.socialSecurityNumber, formatSocialSecurityNumber)}
          </Fact>
          <Fact label={t("location")}>
            {orDash(location)}
          </Fact>
          <Fact label={t("homeAddress")}>
            {hasAddress ? (
              <span className="flex flex-col">
                <span>{p?.homeStreet || "–"}</span>
                <span>
                  <span className="font-mono tabular-nums">{p?.homePostalCode || "–"}</span>{" "}
                  {p?.homeCity || ""}
                </span>
              </span>
            ) : (
              DASH
            )}
          </Fact>
          <Fact label={t("bank")}>
            {p?.iban || p?.accountHolder ? (
              <span className="flex flex-col">
                <span className="font-mono text-[12.5px] tabular-nums">
                  {p?.iban ? formatIban(p.iban) : "–"}
                </span>
                <span>{p?.accountHolder || "–"}</span>
              </span>
            ) : (
              DASH
            )}
          </Fact>
          <Fact label={t("maritalStatus")}>{orDash(marital)}</Fact>
          <Fact label={t("children")}>{children}</Fact>
        </dl>
      </CardContent>

      {/* Mounted only while open: the draft is seeded once and never resynced. */}
      {editOpen ? (
        <WorkerEditDialog
          open={editOpen}
          onClose={() => !update.isPending && setEditOpen(false)}
          worker={worker}
          pending={update.isPending}
          error={editError}
          onSubmit={handleSubmit}
        />
      ) : null}
    </Card>
  );
}
