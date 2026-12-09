"use client";

import { useState, type ReactNode } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Loader2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { ChoiceGroup } from "@/components/ui/choice-group";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { FormField } from "@/components/ui/form-field";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import type { AvailabilityWrite } from "@/hooks/use-worker-availability";
import type {
  AvailabilityDayDto,
  AvailabilityDto,
} from "@/lib/types/availability.types";
import { AVAILABILITY_EDIT_ACCESS } from "@/lib/types/availability.types";
import { WEEKDAY, type Weekday } from "@/lib/workers/availability";
import {
  baseDraftFrom,
  baseSkippedDays,
  buildBaseEdit,
  buildDayEdit,
  buildEditAccessEdit,
  buildExceptionEdit,
  buildMonthlyMaxEdit,
  dayDraftFrom,
  hoursText,
  type AvailabilityBuild,
  type AvailabilityField,
  type AvailabilityProblem,
  type WindowDraft,
} from "@/lib/workers/availability-edit";

/** A refusal from the save, placed beside its field or form-wide. */
export interface AvailabilityEditError {
  text: string;
  field: AvailabilityField | null;
}

/** What the card opens. One dialog at a time; each is mounted only while open. */
export type AvailabilityDialogState =
  | { kind: "base" }
  | { kind: "day"; day: Weekday }
  | { kind: "exception" }
  | { kind: "resetDay"; day: Weekday }
  | { kind: "removeException"; date: string; label: string }
  | { kind: "editAccess" }
  | { kind: "monthlyMax" };

interface Props {
  state: AvailabilityDialogState;
  data: AvailabilityDto | undefined;
  /** `"Monday"` → the admin's own word for it. */
  dayName: (day: Weekday) => string;
  /** The UTC day, for the exception date's floor. */
  today: string;
  pending: boolean;
  error: AvailabilityEditError | null;
  onClose: () => void;
  onSubmit: (write: AvailabilityWrite) => void;
}

type Problems = Partial<Record<AvailabilityField, AvailabilityProblem>>;

/**
 * The admin's availability dialogs (`f-04b` §7), one per write. Each seeds its
 * draft once from the read, checks it with the `lib/workers/availability-edit.ts`
 * builder, and hands the parent a ready `AvailabilityWrite`.
 *
 * The three schedule writes say the worker will be notified (bell + push with the
 * reason); the lock and the monthly maximum say they will not.
 */
export function AvailabilityDialog(props: Props) {
  const { state } = props;
  switch (state.kind) {
    case "base":
      return <BaseDialog {...props} />;
    case "day":
      return <DayDialog {...props} day={state.day} />;
    case "exception":
      return <ExceptionDialog {...props} />;
    case "resetDay":
      return <ReasonDialog {...props} target={state} />;
    case "removeException":
      return <ReasonDialog {...props} target={state} />;
    case "editAccess":
      return <EditAccessDialog {...props} />;
    case "monthlyMax":
      return <MonthlyMaxDialog {...props} />;
  }
}

// ── Shared pieces ───────────────────────────────────────────────────────────

/**
 * The draft's problems, its form-wide line, and the step that turns a build into
 * a write — the same in every dialog.
 */
function useDialogForm(error: AvailabilityEditError | null) {
  const t = useTranslations("workers.availability.dialog");
  const [problems, setProblems] = useState<Problems>({});
  const [localError, setLocalError] = useState<string | null>(null);

  function clear(...fields: AvailabilityField[]) {
    setLocalError(null);
    setProblems((prev) => {
      const next = { ...prev };
      for (const f of fields) delete next[f];
      return next;
    });
  }

  function submit<T>(built: AvailabilityBuild<T>, send: (body: T) => void) {
    setLocalError(null);
    if (built.kind === "nothing") return setLocalError(t("nothingToSave"));
    if (built.kind === "invalid") {
      setProblems(built.problems);
      const onlyReason = Object.keys(built.problems).every((k) => k === "reason");
      return onlyReason ? undefined : setLocalError(t("fixFields"));
    }
    setProblems({});
    send(built.body);
  }

  /** The line under a field: this form's check first, then the server's. */
  function note(f: AvailabilityField): string | null {
    const p = problems[f];
    if (p) return t(`problems.${p}`);
    if (error?.field === f) return error.text;
    return null;
  }

  const formError = localError ?? (error && error.field === null ? error.text : null);
  return { clear, submit, note, formError, problems };
}

function Shell({
  title,
  description,
  notifies,
  pending,
  onClose,
  onSubmit,
  submitLabel,
  formError,
  children,
  wide,
}: {
  title: string;
  description: string;
  notifies: boolean;
  pending: boolean;
  onClose: () => void;
  onSubmit: () => void;
  submitLabel?: string;
  formError: string | null;
  children: ReactNode;
  wide?: boolean;
}) {
  const t = useTranslations("workers.availability.dialog");
  const tCommon = useTranslations("common");
  return (
    <Dialog open onOpenChange={(v) => !v && !pending && onClose()}>
      <DialogContent className={cn("max-h-[90vh] overflow-y-auto", wide ? "sm:max-w-xl" : "sm:max-w-md")}>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        <form
          id="availability-form"
          className="flex flex-col gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            onSubmit();
          }}
        >
          {children}
          <p className="text-[11px] text-muted-foreground">
            {notifies ? t("notifies") : t("silent")}
          </p>
          {formError ? <p className="text-sm text-destructive">{formError}</p> : null}
        </form>
        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={pending}>
            {tCommon("cancel")}
          </Button>
          <Button type="submit" form="availability-form" disabled={pending}>
            {pending && <Loader2 className="mr-2 size-4 animate-spin" />}
            {submitLabel ?? tCommon("save")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function ReasonField({
  value,
  onChange,
  note,
  notifies,
  disabled,
}: {
  value: string;
  onChange: (v: string) => void;
  note: string | null;
  notifies: boolean;
  disabled: boolean;
}) {
  const t = useTranslations("workers.availability.dialog");
  return (
    <FormField label={t("reasonLabel")} htmlFor="availability-reason" note={note}>
      <Textarea
        id="availability-reason"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={notifies ? t("reasonPlaceholder") : t("reasonPlaceholderSilent")}
        disabled={disabled}
        className="min-h-[64px] resize-none"
        aria-invalid={note ? true : undefined}
      />
    </FormField>
  );
}

function WindowFields({
  value,
  onChange,
  note,
  disabled,
}: {
  value: WindowDraft;
  onChange: (w: WindowDraft) => void;
  note: string | null;
  disabled: boolean;
}) {
  const t = useTranslations("workers.availability.dialog");
  return (
    <FormField note={note} hint={t("windowHint")}>
      <div className="grid grid-cols-2 gap-3">
        <FormField label={t("windowFrom")} htmlFor="availability-from">
          <Input
            id="availability-from"
            type="time"
            value={value.start}
            onChange={(e) => onChange({ ...value, start: e.target.value })}
            disabled={disabled}
            className="font-mono tabular-nums"
            aria-invalid={note ? true : undefined}
          />
        </FormField>
        <FormField label={t("windowTo")} htmlFor="availability-to">
          <Input
            id="availability-to"
            type="time"
            value={value.end}
            onChange={(e) => onChange({ ...value, end: e.target.value })}
            disabled={disabled}
            className="font-mono tabular-nums"
            aria-invalid={note ? true : undefined}
          />
        </FormField>
      </div>
    </FormField>
  );
}

function HoursInput({
  id,
  value,
  onChange,
  disabled,
  invalid,
  className,
  label,
}: {
  id: string;
  value: string;
  onChange: (v: string) => void;
  disabled: boolean;
  invalid: boolean;
  className?: string;
  label?: string;
}) {
  return (
    <Input
      id={id}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      inputMode="decimal"
      maxLength={5}
      placeholder="8"
      disabled={disabled}
      aria-label={label}
      className={cn("font-mono tabular-nums", className)}
      aria-invalid={invalid ? true : undefined}
    />
  );
}

// ── Base week ───────────────────────────────────────────────────────────────

function BaseDialog({ data, dayName, pending, error, onClose, onSubmit }: Props) {
  const t = useTranslations("workers.availability.dialog");
  const [draft, setDraft] = useState(() => baseDraftFrom(data));
  const form = useDialogForm(error);

  const locale = useLocale();
  const skipped = baseSkippedDays(data, draft);
  const listFormat = new Intl.ListFormat(locale, { type: "conjunction" });

  return (
    <Shell
      wide
      title={t("base.title")}
      description={t("base.description")}
      notifies
      pending={pending}
      onClose={onClose}
      formError={form.formError}
      onSubmit={() =>
        form.submit(buildBaseEdit(data, draft), (body) => onSubmit({ kind: "base", body }))
      }
    >
      <FormField note={form.note("hours")}>
        <div className="flex flex-col divide-y divide-border rounded-lg ring-1 ring-border ring-inset">
          {WEEKDAY.map((day) => {
            const d = draft.days[day];
            const note = form.note(`hours.${day}`);
            return (
              <div key={day} className="flex items-center gap-3 px-3 py-2">
                <Switch
                  size="sm"
                  checked={d.on}
                  onCheckedChange={(on: boolean) => {
                    setDraft((x) => ({ ...x, days: { ...x.days, [day]: { ...x.days[day], on } } }));
                    form.clear(`hours.${day}`);
                  }}
                  disabled={pending}
                  aria-label={dayName(day)}
                />
                <span className={cn("flex-1 text-sm", !d.on && "text-muted-foreground")}>
                  {dayName(day)}
                </span>
                {note ? <span className="text-[11px] text-destructive">{note}</span> : null}
                <HoursInput
                  id={`availability-hours-${day}`}
                  label={`${dayName(day)} · ${t("hoursLabel")}`}
                  value={d.on ? d.hours : ""}
                  onChange={(hours) => {
                    setDraft((x) => ({ ...x, days: { ...x.days, [day]: { ...x.days[day], hours } } }));
                    form.clear(`hours.${day}`);
                  }}
                  disabled={pending || !d.on}
                  invalid={Boolean(note)}
                  className="h-8 w-16 text-right"
                />
                <span className="w-3 text-xs text-muted-foreground">h</span>
              </div>
            );
          })}
        </div>
      </FormField>
      <p className="-mt-2 text-[11px] text-muted-foreground">{t("hoursHint")}</p>

      <WindowFields
        value={draft.window}
        onChange={(window) => {
          setDraft((x) => ({ ...x, window }));
          form.clear("window");
        }}
        note={form.note("window")}
        disabled={pending}
      />

      {skipped.length > 0 ? (
        <p className="rounded-lg bg-status-pending-tint px-3 py-2 text-xs text-status-pending-deep">
          {t("base.skipped", {
            days: listFormat.format(skipped.map(dayName)),
            count: skipped.length,
          })}
        </p>
      ) : null}

      <ReasonField
        value={draft.reason}
        onChange={(reason) => {
          setDraft((x) => ({ ...x, reason }));
          form.clear("reason");
        }}
        note={form.note("reason")}
        notifies
        disabled={pending}
      />
    </Shell>
  );
}

// ── One weekday ─────────────────────────────────────────────────────────────

function DayDialog({
  data,
  day,
  dayName,
  pending,
  error,
  onClose,
  onSubmit,
}: Props & { day: Weekday }) {
  const t = useTranslations("workers.availability.dialog");
  const stored: AvailabilityDayDto | undefined = data?.days.find((d) => d.dayOfWeek === day);
  const [draft, setDraft] = useState(() => dayDraftFrom(stored));
  const form = useDialogForm(error);

  return (
    <Shell
      title={t("day.title", { day: dayName(day) })}
      description={t("day.description")}
      notifies
      pending={pending}
      onClose={onClose}
      formError={form.formError}
      onSubmit={() =>
        form.submit(buildDayEdit(stored, draft), (body) => onSubmit({ kind: "day", day, body }))
      }
    >
      <label className="flex items-center gap-2.5 text-sm">
        <Switch
          checked={draft.on}
          onCheckedChange={(on: boolean) => {
            setDraft((x) => ({ ...x, on }));
            form.clear("hours", "window");
          }}
          disabled={pending}
        />
        {t("day.available", { day: dayName(day) })}
      </label>

      {draft.on ? (
        <>
          <FormField
            label={t("hoursLabel")}
            htmlFor="availability-day-hours"
            note={form.note("hours")}
            hint={t("hoursHint")}
          >
            <HoursInput
              id="availability-day-hours"
              value={draft.hours}
              onChange={(hours) => {
                setDraft((x) => ({ ...x, hours }));
                form.clear("hours");
              }}
              disabled={pending}
              invalid={Boolean(form.note("hours"))}
              className="w-24"
            />
          </FormField>
          <WindowFields
            value={draft.window}
            onChange={(window) => {
              setDraft((x) => ({ ...x, window }));
              form.clear("window");
            }}
            note={form.note("window")}
            disabled={pending}
          />
        </>
      ) : null}

      <ReasonField
        value={draft.reason}
        onChange={(reason) => {
          setDraft((x) => ({ ...x, reason }));
          form.clear("reason");
        }}
        note={form.note("reason")}
        notifies
        disabled={pending}
      />
    </Shell>
  );
}

// ── A dated exception ───────────────────────────────────────────────────────

function ExceptionDialog({ today, pending, error, onClose, onSubmit }: Props) {
  const t = useTranslations("workers.availability.dialog");
  const [draft, setDraft] = useState({
    date: "",
    on: false,
    window: { start: "", end: "" },
    reason: "",
  });
  const form = useDialogForm(error);

  return (
    <Shell
      title={t("exception.title")}
      description={t("exception.description")}
      notifies
      pending={pending}
      onClose={onClose}
      formError={form.formError}
      onSubmit={() =>
        form.submit(buildExceptionEdit(draft, today), ({ date, body }) =>
          onSubmit({ kind: "exception", date, body }),
        )
      }
    >
      <FormField label={t("exception.date")} htmlFor="availability-date" note={form.note("date")}>
        <Input
          id="availability-date"
          type="date"
          min={today}
          value={draft.date}
          onChange={(e) => {
            setDraft((x) => ({ ...x, date: e.target.value }));
            form.clear("date");
          }}
          disabled={pending}
          className="w-44 font-mono tabular-nums"
          aria-invalid={form.note("date") ? true : undefined}
        />
      </FormField>

      <label className="flex items-center gap-2.5 text-sm">
        <Switch
          checked={draft.on}
          onCheckedChange={(on: boolean) => {
            setDraft((x) => ({ ...x, on }));
            form.clear("window");
          }}
          disabled={pending}
        />
        {t("exception.available")}
      </label>

      {draft.on ? (
        <WindowFields
          value={draft.window}
          onChange={(window) => {
            setDraft((x) => ({ ...x, window }));
            form.clear("window");
          }}
          note={form.note("window")}
          disabled={pending}
        />
      ) : null}

      <ReasonField
        value={draft.reason}
        onChange={(reason) => {
          setDraft((x) => ({ ...x, reason }));
          form.clear("reason");
        }}
        note={form.note("reason")}
        notifies
        disabled={pending}
      />
    </Shell>
  );
}

// ── Reset a day / remove a date: a reason and a confirm ─────────────────────

function ReasonDialog({
  target,
  dayName,
  pending,
  error,
  onClose,
  onSubmit,
}: Props & {
  target:
    | { kind: "resetDay"; day: Weekday }
    | { kind: "removeException"; date: string; label: string };
}) {
  const t = useTranslations("workers.availability.dialog");
  const [reason, setReason] = useState("");
  const form = useDialogForm(error);

  const isReset = target.kind === "resetDay";
  const name = isReset ? dayName(target.day) : target.label;

  return (
    <Shell
      title={isReset ? t("reset.title", { day: name }) : t("remove.title", { date: name })}
      description={isReset ? t("reset.description", { day: name }) : t("remove.description")}
      notifies
      submitLabel={isReset ? t("reset.confirm") : t("remove.confirm")}
      pending={pending}
      onClose={onClose}
      formError={form.formError}
      onSubmit={() => {
        const r = reason.trim();
        const built: AvailabilityBuild<string> = r
          ? { kind: "ok", body: r }
          : { kind: "invalid", problems: { reason: "required" } };
        form.submit(built, (body) =>
          onSubmit(
            target.kind === "resetDay"
              ? { kind: "resetDay", day: target.day, reason: body }
              : { kind: "removeException", date: target.date, reason: body },
          ),
        );
      }}
    >
      <ReasonField
        value={reason}
        onChange={(v) => {
          setReason(v);
          form.clear("reason");
        }}
        note={form.note("reason")}
        notifies
        disabled={pending}
      />
    </Shell>
  );
}

// ── The worker's lock ───────────────────────────────────────────────────────

function EditAccessDialog({ data, pending, error, onClose, onSubmit }: Props) {
  const t = useTranslations("workers.availability.dialog");
  const stored = data?.workerEditAccess;
  const [value, setValue] = useState<string | null>(
    stored && (AVAILABILITY_EDIT_ACCESS as readonly string[]).includes(stored) ? stored : null,
  );
  const [reason, setReason] = useState("");
  const form = useDialogForm(error);

  return (
    <Shell
      title={t("access.title")}
      description={t("access.description")}
      notifies={false}
      pending={pending}
      onClose={onClose}
      formError={form.formError}
      onSubmit={() =>
        form.submit(buildEditAccessEdit(stored, { value: value ?? "", reason }), (body) =>
          onSubmit({ kind: "editAccess", body }),
        )
      }
    >
      <FormField note={form.note("access")}>
        <ChoiceGroup
          value={value}
          onValueChange={(v) => {
            setValue(v);
            form.clear("access");
          }}
          options={AVAILABILITY_EDIT_ACCESS.map((v) => ({ value: v, label: t(`access.${v}`) }))}
          disabled={pending}
          aria-invalid={form.note("access") ? true : undefined}
        />
      </FormField>
      <ReasonField
        value={reason}
        onChange={(v) => {
          setReason(v);
          form.clear("reason");
        }}
        note={form.note("reason")}
        notifies={false}
        disabled={pending}
      />
    </Shell>
  );
}

// ── The monthly maximum ─────────────────────────────────────────────────────

function MonthlyMaxDialog({ data, pending, error, onClose, onSubmit }: Props) {
  const t = useTranslations("workers.availability.dialog");
  const stored = data?.monthlyMaxHours ?? null;
  const [hours, setHours] = useState(() => hoursText(stored));
  const [reason, setReason] = useState("");
  const form = useDialogForm(error);

  return (
    <Shell
      title={t("monthly.title")}
      description={t("monthly.description")}
      notifies={false}
      pending={pending}
      onClose={onClose}
      formError={form.formError}
      onSubmit={() =>
        form.submit(buildMonthlyMaxEdit(stored, { hours, reason }), (body) =>
          onSubmit({ kind: "monthlyMax", body }),
        )
      }
    >
      <FormField
        label={t("monthly.label")}
        htmlFor="availability-monthly"
        note={form.note("monthlyMax")}
        hint={t("monthly.hint")}
      >
        <Input
          id="availability-monthly"
          value={hours}
          onChange={(e) => {
            setHours(e.target.value);
            form.clear("monthlyMax");
          }}
          inputMode="decimal"
          maxLength={5}
          placeholder="160"
          disabled={pending}
          className="w-28 font-mono tabular-nums"
          aria-invalid={form.note("monthlyMax") ? true : undefined}
        />
      </FormField>
      <ReasonField
        value={reason}
        onChange={(v) => {
          setReason(v);
          form.clear("reason");
        }}
        note={form.note("reason")}
        notifies={false}
        disabled={pending}
      />
    </Shell>
  );
}
