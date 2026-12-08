"use client";

import { useState, type ReactNode } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Loader2 } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { CountryCityField } from "@/components/location/country-city-field";
import { useNationalities } from "@/hooks/use-nationalities";
import { nationalityName, orderNationalities } from "@/lib/nationalities/nationality";
import {
  buildWorkerProfileEdit,
  workerProfileDraftFrom,
  type WorkerProfileDraft,
  type WorkerProfileField,
  type WorkerProfileProblem,
} from "@/lib/workers/profile-edit";
import type {
  AdminUpdateWorkerProfileRequest,
  WorkerDetailDto,
} from "@/lib/types/worker.types";

/** A refusal from the save, placed beside its field or form-wide. */
export interface WorkerEditError {
  text: string;
  field: WorkerProfileField | null;
}

interface Props {
  open: boolean;
  onClose: () => void;
  worker: WorkerDetailDto;
  pending: boolean;
  /** Localized parent-mutation error. */
  error?: WorkerEditError | null;
  onSubmit: (body: AdminUpdateWorkerProfileRequest) => void;
}

/** The UTC day the server compares a date of birth against. */
function utcToday(): string {
  return new Date().toISOString().slice(0, 10);
}

/**
 * Corrects a worker's service location and the three fixed personal details —
 * date of birth, nationality, social security number — at any onboarding status,
 * including a field the worker can no longer change (`f-04a-worker-location.md` §7).
 *
 * Only changed fields are sent, and nothing can be cleared (the builder says why).
 * The worker is **not** notified; the reason goes to the audit log, where the date
 * of birth and nationality are kept with old and new values and the social security
 * number only as "changed".
 *
 * The date of birth is a mono `YYYY-MM-DD` box rather than `DayControl`: the month
 * grid starts at the current month, and a birth year is decades away.
 *
 * **Mount this only while open.** Its state is seeded once from `worker`.
 */
export function WorkerEditDialog({ open, onClose, worker, pending, error, onSubmit }: Props) {
  const t = useTranslations("workers.personal");
  const tCommon = useTranslations("common");
  const locale = useLocale();

  const [draft, setDraft] = useState<WorkerProfileDraft>(() => workerProfileDraftFrom(worker));
  const [problems, setProblems] = useState<
    Partial<Record<WorkerProfileField, WorkerProfileProblem>>
  >({});
  const [localError, setLocalError] = useState<string | null>(null);

  // Active entries only — a deactivated one is refused when sent as a change — plus
  // the worker's own, which an unchanged save never re-sends.
  const { data: nationalities = [] } = useNationalities(false);
  const stored = worker.personalDetails?.nationality ?? null;
  const nationalityItems = orderNationalities(
    nationalities.filter((n) => n.isActive),
    locale,
  ).map((n) => ({ value: n.id, label: nationalityName(n, locale) || n.code }));
  if (stored && !nationalityItems.some((i) => i.value === stored.id)) {
    nationalityItems.unshift({ value: stored.id, label: nationalityName(stored, locale) });
  }

  function patch(p: Partial<WorkerProfileDraft>, fields: WorkerProfileField[]) {
    setDraft((d) => ({ ...d, ...p }));
    setLocalError(null);
    setProblems((prev) => {
      const next = { ...prev };
      for (const f of fields) delete next[f];
      return next;
    });
  }

  function handleSubmit() {
    setLocalError(null);
    const built = buildWorkerProfileEdit(worker, draft, utcToday());
    if (built.kind === "nothing") return setLocalError(t("edit.nothingToSave"));
    if (built.kind === "invalid") {
      setProblems(built.problems);
      return setLocalError(t("edit.fixFields"));
    }
    onSubmit(built.body);
  }

  /** The line under a field: this form's own check first, then the server's. */
  function note(f: WorkerProfileField): string | null {
    const p = problems[f];
    if (p) return t(`edit.problems.${p}`);
    if (error?.field === f) return error.text;
    return null;
  }

  const formError = localError ?? (error && error.field === null ? error.text : null);

  // The DTO carries the location's English words only; both slots get them.
  const keep = {
    country:
      worker.countryId && worker.country
        ? { id: worker.countryId, nameDe: worker.country, nameEn: worker.country }
        : null,
    city:
      worker.cityId && worker.city
        ? { id: worker.cityId, nameDe: worker.city, nameEn: worker.city }
        : null,
  };

  return (
    <Dialog open={open} onOpenChange={(v) => !v && !pending && onClose()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>{t("edit.title")}</DialogTitle>
          <DialogDescription>{t("edit.description")}</DialogDescription>
        </DialogHeader>

        <div className="flex flex-col gap-4">
          <Field note={note("location")}>
            <CountryCityField
              idPrefix="worker-edit"
              countryId={draft.countryId}
              cityId={draft.cityId}
              onChange={(next) => patch(next, ["location"])}
              disabled={pending}
              keep={keep}
              labels={{
                country: t("edit.country"),
                countryPlaceholder: t("edit.countryPlaceholder"),
                city: t("edit.city"),
                cityPlaceholder: t("edit.cityPlaceholder"),
              }}
            />
          </Field>

          <div className="grid gap-4 sm:grid-cols-2">
            <Field label={t("dateOfBirth")} htmlFor="worker-edit-dob" note={note("dateOfBirth")}>
              <Input
                id="worker-edit-dob"
                value={draft.dateOfBirth}
                onChange={(e) => patch({ dateOfBirth: e.target.value }, ["dateOfBirth"])}
                placeholder="YYYY-MM-DD"
                inputMode="numeric"
                maxLength={10}
                disabled={pending}
                className="font-mono tabular-nums"
                aria-invalid={note("dateOfBirth") ? true : undefined}
              />
            </Field>

            <Field label={t("nationality")} note={note("nationality")}>
              <Select
                items={nationalityItems}
                value={draft.nationalityId}
                onValueChange={(v) => patch({ nationalityId: v ?? "" }, ["nationality"])}
                disabled={pending}
              >
                <SelectTrigger className="w-full" aria-invalid={note("nationality") ? true : undefined}>
                  <SelectValue placeholder={t("edit.nationalityPlaceholder")} />
                </SelectTrigger>
                <SelectContent>
                  {nationalityItems.map((n) => (
                    <SelectItem key={n.value} value={n.value}>
                      {n.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>

            <Field
              label={t("socialSecurityNumber")}
              htmlFor="worker-edit-ssn"
              note={note("socialSecurityNumber")}
              hint={t("edit.ssnHint")}
              className="sm:col-span-2"
            >
              <Input
                id="worker-edit-ssn"
                value={draft.socialSecurityNumber}
                onChange={(e) =>
                  patch({ socialSecurityNumber: e.target.value }, ["socialSecurityNumber"])
                }
                placeholder="1234 120498"
                inputMode="numeric"
                maxLength={14}
                autoComplete="off"
                disabled={pending}
                className="font-mono tabular-nums"
                aria-invalid={note("socialSecurityNumber") ? true : undefined}
              />
            </Field>
          </div>

          <Field label={t("edit.reasonLabel")} htmlFor="worker-edit-reason" note={note("reason")}>
            <Textarea
              id="worker-edit-reason"
              value={draft.reason}
              onChange={(e) => patch({ reason: e.target.value }, ["reason"])}
              placeholder={t("edit.reasonPlaceholder")}
              disabled={pending}
              className="min-h-[72px] resize-none"
              aria-invalid={note("reason") ? true : undefined}
            />
          </Field>

          {formError ? <p className="text-sm text-destructive">{formError}</p> : null}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={pending}>
            {tCommon("cancel")}
          </Button>
          <Button onClick={handleSubmit} disabled={pending}>
            {pending && <Loader2 className="mr-2 size-4 animate-spin" />}
            {tCommon("save")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function Field({
  label,
  htmlFor,
  note,
  hint,
  className,
  children,
}: {
  label?: string;
  htmlFor?: string;
  note: string | null;
  hint?: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div className={`flex flex-col gap-1.5 ${className ?? ""}`}>
      {label ? <Label htmlFor={htmlFor}>{label}</Label> : null}
      {children}
      {note ? (
        <p className="text-[11px] text-destructive">{note}</p>
      ) : hint ? (
        <p className="text-[11px] text-muted-foreground">{hint}</p>
      ) : null}
    </div>
  );
}
