"use client";

import { useState, type ReactNode } from "react";
import { Check, CircleAlert, FileText, Paperclip, X } from "lucide-react";
import { useTranslations } from "next-intl";

import { Button } from "@/components/ui/button";
import { ChoiceGroup } from "@/components/ui/choice-group";
import { DayControl } from "@/components/ui/date-range-field";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import {
  addMonths,
  formSections,
  noticeChoice,
  noticeFields,
  NOTICE_PRESETS,
  probationChoice,
  probationFields,
  PROBATION_PRESETS,
  sectionStates,
  termLengthOf,
  TERM_LENGTHS,
  type FormSection,
  type PeriodPreset,
  type SectionState,
} from "@/lib/contracts/form-sections";
import {
  NOTICE_NOTE_MAX,
  parsePeriod,
  PERIOD_UNITS,
  type ContractFormValues,
  type ContractTerm,
  type ContractVariant,
  type PeriodUnit,
} from "@/lib/contracts/term";
import { cn } from "@/lib/utils";

type Patch = (patch: Partial<ContractFormValues>) => void;

/**
 * The contract being written, as numbered sections (2026-12-11): the period, then
 * on a worker's contract the probation and the notice, on an owner's the clauses,
 * then the source PDF. Each section says in one line what it is for, and its
 * number turns into a tick when it is complete or a warning when it is what stands
 * in the way. Periods are picked from the usual lengths, with "custom" for the
 * rest; the fields and the bodies sent are unchanged (`lib/contracts/term.ts`).
 */
export function ContractDraftForm({
  variant,
  values,
  patch,
  file,
  onFile,
  firstContract,
}: {
  variant: ContractVariant;
  values: ContractFormValues;
  patch: Patch;
  file: File | null;
  onFile: (file: File | null) => void;
  firstContract: boolean;
}) {
  const t = useTranslations("docsWorkspace.contract");
  const sections = formSections(variant);
  const states = sectionStates(values, variant);

  const body: Record<FormSection, ReactNode> = {
    term: <TermSection values={values} patch={patch} />,
    probation: <ProbationSection values={values} patch={patch} firstContract={firstContract} />,
    notice: <NoticeSection values={values} patch={patch} />,
    clauses: <ClausesSection values={values} patch={patch} />,
    file: <FileSection file={file} onFile={onFile} />,
  };

  return (
    <div className="flex flex-col">
      {sections.map((s, i) => (
        <Section
          key={s}
          n={i + 1}
          state={states[s]}
          title={t(`form.sections.${s}.title`)}
          hint={t(`form.sections.${s}.hint`)}
        >
          {body[s]}
        </Section>
      ))}
    </div>
  );
}

function Section({
  n,
  state,
  title,
  hint,
  children,
}: {
  n: number;
  state: SectionState;
  title: string;
  hint: string;
  children: ReactNode;
}) {
  return (
    <section className="flex gap-3 border-t border-border/70 py-4 first:border-t-0 first:pt-0">
      <span
        aria-hidden
        className={cn(
          "mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full font-mono text-[11px] font-semibold tabular-nums",
          state === "done"
            ? "bg-status-active-tint text-status-active"
            : state === "error"
              ? "bg-status-cancelled-tint text-status-cancelled-deep"
              : "bg-muted text-muted-foreground",
        )}
      >
        {state === "done" ? (
          <Check className="size-3.5" />
        ) : state === "error" ? (
          <CircleAlert className="size-3.5" />
        ) : (
          n
        )}
      </span>
      <div className="flex min-w-0 flex-1 flex-col gap-3">
        <div className="flex flex-col gap-0.5">
          <h3 className="text-sm font-semibold">{title}</h3>
          <p className="text-xs text-muted-foreground text-pretty">{hint}</p>
        </div>
        {children}
      </div>
    </section>
  );
}

// ── 1 · The period ───────────────────────────────────────────────────────────

function TermSection({ values, patch }: { values: ContractFormValues; patch: Patch }) {
  const t = useTranslations("docsWorkspace.contract");
  const length = termLengthOf(values.eligibleFrom, values.eligibleTo);

  return (
    <div className="flex flex-col gap-3">
      {/* Nothing preselected: a permanent contract and a fixed one are different
          legal acts, and a default would be sent without anyone deciding it. */}
      <ChoiceGroup<ContractTerm>
        aria-labelledby="contract-term-label"
        value={values.term}
        onValueChange={(term) => patch({ term })}
        options={[
          { value: "fixed", label: t("termFixed") },
          { value: "permanent", label: t("termPermanent") },
        ]}
      />
      <span id="contract-term-label" className="sr-only">
        {t("term")}
      </span>

      {values.term !== null && (
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="flex flex-col gap-1.5">
            <span className="text-sm font-medium">{t("from")}</span>
            <DayControl
              variant="field"
              label={t("from")}
              value={values.eligibleFrom}
              onChange={(day) =>
                patch(
                  // A picked length follows the new start.
                  length && day
                    ? { eligibleFrom: day, eligibleTo: addMonths(day, length) }
                    : { eligibleFrom: day },
                )
              }
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <span className="text-sm font-medium">{t("to")}</span>
            {values.term === "permanent" ? (
              <p className="flex h-10 items-center text-sm text-muted-foreground">{t("noEnd")}</p>
            ) : (
              <DayControl
                variant="field"
                label={t("to")}
                value={values.eligibleTo}
                onChange={(day) => patch({ eligibleTo: day })}
              />
            )}
          </div>
        </div>
      )}

      {values.term === "fixed" && (
        <div className="flex flex-col gap-1.5">
          <span id="term-length-label" className="text-xs text-muted-foreground">
            {t("form.length")}
          </span>
          <ChoiceGroup<string>
            aria-labelledby="term-length-label"
            value={length ? String(length) : null}
            disabled={!values.eligibleFrom}
            onValueChange={(v) => patch({ eligibleTo: addMonths(values.eligibleFrom, Number(v)) })}
            options={TERM_LENGTHS.map((n) => ({
              value: String(n),
              label: n % 12 === 0 ? t("form.years", { count: n / 12 }) : t("period.Months", { count: n }),
            }))}
          />
          {!values.eligibleFrom && (
            <p className="text-xs text-muted-foreground">{t("form.lengthNeedsStart")}</p>
          )}
        </div>
      )}
    </div>
  );
}

// ── 2 · Probation ────────────────────────────────────────────────────────────

function presetLabel(t: ReturnType<typeof useTranslations>, p: PeriodPreset): string {
  return t(`period.${p.unit}`, { count: p.length });
}

function ProbationSection({
  values,
  patch,
  firstContract,
}: {
  values: ContractFormValues;
  patch: Patch;
  firstContract: boolean;
}) {
  const t = useTranslations("docsWorkspace.contract");
  const derived = probationChoice(values);
  const [customOpen, setCustomOpen] = useState(derived.kind === "custom");
  const choice = customOpen ? "custom" : derived.kind === "preset" ? derived.id : derived.kind;

  return (
    <div className="flex flex-col gap-2.5">
      <ChoiceGroup<string>
        aria-labelledby="probation-label"
        value={choice}
        onValueChange={(v) => {
          if (v === "custom") return setCustomOpen(true);
          setCustomOpen(false);
          patch(probationFields(PROBATION_PRESETS.find((p) => p.id === v) ?? null));
        }}
        options={[
          { value: "none", label: t("form.none") },
          ...PROBATION_PRESETS.map((p) => ({ value: p.id, label: presetLabel(t, p) })),
          { value: "custom", label: t("form.custom") },
        ]}
      />
      <span id="probation-label" className="sr-only">
        {t("probation")}
      </span>
      {choice === "custom" && (
        <PeriodInput
          id="probation"
          label={t("probation")}
          length={values.probationLength}
          unit={values.probationUnit}
          onLength={(probationLength) => patch({ probationLength })}
          onUnit={(probationUnit) => patch({ probationUnit })}
        />
      )}
      {firstContract && (
        <p className="text-xs text-muted-foreground text-pretty">{t("form.firstContractDefault")}</p>
      )}
    </div>
  );
}

// ── 3 · Notice ───────────────────────────────────────────────────────────────

function NoticeSection({ values, patch }: { values: ContractFormValues; patch: Patch }) {
  const t = useTranslations("docsWorkspace.contract");
  const derived = noticeChoice(values);
  const [customOpen, setCustomOpen] = useState(derived.kind === "custom");
  const choice = customOpen || derived.kind === "custom"
    ? "custom"
    : derived.kind === "preset"
      ? derived.id
      : "none";
  const noteLength = values.noticeNote.trim().length;

  return (
    <div className="flex flex-col gap-2.5">
      <ChoiceGroup<string>
        aria-labelledby="notice-label"
        value={choice}
        onValueChange={(v) => {
          if (v === "custom") return setCustomOpen(true);
          setCustomOpen(false);
          patch(noticeFields(NOTICE_PRESETS.find((p) => p.id === v) ?? null));
        }}
        options={[
          { value: "none", label: t("form.none") },
          ...NOTICE_PRESETS.map((p) => ({ value: p.id, label: presetLabel(t, p) })),
          { value: "custom", label: t("form.custom") },
        ]}
      />
      <span id="notice-label" className="sr-only">
        {t("notice")}
      </span>
      {choice !== "custom" ? (
        <p className="text-xs text-muted-foreground">
          {choice === "none" ? t("form.noticeNoneLine") : t("form.noticeBothLine")}
        </p>
      ) : (
        <div className="flex flex-col gap-3 rounded-lg bg-muted/40 p-3 ring-1 ring-border/60">
          <div className="grid gap-3 sm:grid-cols-2">
            <PeriodInput
              id="notice-employer"
              label={t("noticeEmployer")}
              length={values.noticeEmployerLength}
              unit={values.noticeEmployerUnit}
              onLength={(noticeEmployerLength) => patch({ noticeEmployerLength })}
              onUnit={(noticeEmployerUnit) => patch({ noticeEmployerUnit })}
            />
            <PeriodInput
              id="notice-employee"
              label={t("noticeEmployee")}
              length={values.noticeEmployeeLength}
              unit={values.noticeEmployeeUnit}
              onLength={(noticeEmployeeLength) => patch({ noticeEmployeeLength })}
              onUnit={(noticeEmployeeUnit) => patch({ noticeEmployeeUnit })}
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <div className="flex items-baseline justify-between gap-2">
              <Label htmlFor="notice-note">{t("noticeNote")}</Label>
              <span
                className={cn(
                  "font-mono text-xs tabular-nums",
                  noteLength > NOTICE_NOTE_MAX ? "text-destructive" : "text-muted-foreground",
                )}
              >
                {noteLength}/{NOTICE_NOTE_MAX}
              </span>
            </div>
            <Textarea
              id="notice-note"
              rows={2}
              value={values.noticeNote}
              onChange={(e) => patch({ noticeNote: e.target.value })}
            />
          </div>
          <p className="text-xs text-muted-foreground">{t("noticeHint")}</p>
        </div>
      )}
    </div>
  );
}

/** A length and a unit, side by side. Empty or 0 means none. */
function PeriodInput({
  id,
  label,
  length,
  unit,
  onLength,
  onUnit,
}: {
  id: string;
  label: string;
  length: string;
  unit: PeriodUnit;
  onLength: (value: string) => void;
  onUnit: (value: PeriodUnit) => void;
}) {
  const t = useTranslations("docsWorkspace.contract");
  const items = PERIOD_UNITS.map((u) => ({ value: u, label: t(`unit.${u}`) }));
  const invalid = parsePeriod(length, unit).kind === "invalid";
  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={id}>{label}</Label>
      <div className="flex gap-2">
        <Input
          id={id}
          type="number"
          inputMode="numeric"
          min={0}
          max={unit === "Weeks" ? 52 : 12}
          aria-invalid={invalid || undefined}
          className="w-20 font-mono tabular-nums"
          value={length}
          onChange={(e) => onLength(e.target.value)}
        />
        <Select items={items} value={unit} onValueChange={(v) => v && onUnit(v as PeriodUnit)}>
          <SelectTrigger className="w-full" aria-label={t("unitLabel")}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {items.map((i) => (
              <SelectItem key={i.value} value={i.value}>
                {i.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
    </div>
  );
}

// ── Owner: clauses ───────────────────────────────────────────────────────────

function ClausesSection({ values, patch }: { values: ContractFormValues; patch: Patch }) {
  const t = useTranslations("docsWorkspace.contract");
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="general-terms">{t("generalTerms")}</Label>
        <Textarea
          id="general-terms"
          rows={3}
          value={values.generalTerms}
          onChange={(e) => patch({ generalTerms: e.target.value })}
        />
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="extra-clauses">{t("extraClauses")}</Label>
        <Textarea
          id="extra-clauses"
          rows={3}
          value={values.extraClauses}
          onChange={(e) => patch({ extraClauses: e.target.value })}
        />
      </div>
    </div>
  );
}

// ── The source PDF ───────────────────────────────────────────────────────────

function FileSection({ file, onFile }: { file: File | null; onFile: (file: File | null) => void }) {
  const t = useTranslations("docsWorkspace.contract");
  return (
    <div className="flex flex-wrap items-center gap-2">
      {file ? (
        <span className="flex min-w-0 max-w-full items-center gap-2 rounded-lg bg-muted/50 py-1.5 pl-2.5 pr-1 ring-1 ring-border">
          <FileText className="size-4 shrink-0 text-muted-foreground" />
          <span className="truncate text-sm">{file.name}</span>
          <Button
            variant="ghost"
            size="icon-xs"
            title={t("form.fileRemove")}
            aria-label={t("form.fileRemove")}
            onClick={() => onFile(null)}
          >
            <X className="size-3.5" />
          </Button>
        </span>
      ) : null}
      <Button variant="outline" size="sm" className="gap-1.5" nativeButton={false} render={<label />}>
        <Paperclip className="size-3.5" />
        {file ? t("form.fileReplace") : t("form.fileChoose")}
        <input
          type="file"
          accept="application/pdf"
          className="sr-only"
          onChange={(e) => {
            onFile(e.target.files?.[0] ?? null);
            e.target.value = "";
          }}
        />
      </Button>
    </div>
  );
}

// ── The summary ──────────────────────────────────────────────────────────────

function day(iso: string, locale: string): string {
  const d = new Date(`${iso}T00:00:00Z`);
  if (!iso || Number.isNaN(d.getTime())) return "–";
  return d.toLocaleDateString(locale, { day: "2-digit", month: "short", year: "numeric", timeZone: "UTC" });
}

/**
 * The contract as it would be saved, in words — what the admin is about to send,
 * read back before they send it. Built from the form, so it follows every keystroke.
 */
export function DraftSummary({
  variant,
  values,
  file,
  locale,
}: {
  variant: ContractVariant;
  values: ContractFormValues;
  file: File | null;
  locale: string;
}) {
  const t = useTranslations("docsWorkspace.contract");
  const notSet = <span className="text-muted-foreground">{t("form.summary.notSet")}</span>;

  const period =
    values.term === null || !values.eligibleFrom
      ? notSet
      : values.term === "permanent"
        ? t("form.summary.permanent", { from: day(values.eligibleFrom, locale) })
        : values.eligibleTo
          ? t("form.summary.fixed", {
              from: day(values.eligibleFrom, locale),
              to: day(values.eligibleTo, locale),
            })
          : notSet;

  const probation = parsePeriod(values.probationLength, values.probationUnit);
  const employer = parsePeriod(values.noticeEmployerLength, values.noticeEmployerUnit);
  const employee = parsePeriod(values.noticeEmployeeLength, values.noticeEmployeeUnit);
  const label = (p: { length: number; unit: PeriodUnit }) => t(`period.${p.unit}`, { count: p.length });

  const rows: { key: string; label: string; value: ReactNode }[] = [
    { key: "period", label: t("form.sections.term.title"), value: period },
  ];
  if (variant === "worker") {
    rows.push({
      key: "probation",
      label: t("form.sections.probation.title"),
      value:
        probation.kind === "period"
          ? label(probation)
          : probation.kind === "none"
            ? t("probationNone")
            : <span className="text-destructive">{t("form.summary.invalid")}</span>,
    });
    rows.push({
      key: "notice",
      label: t("form.sections.notice.title"),
      value:
        employer.kind === "period" && employee.kind === "period"
          ? t("noticeLine", { employer: label(employer), employee: label(employee) })
          : employer.kind === "none" && employee.kind === "none" && !values.noticeNote.trim()
            ? t("noticeNone")
            : <span className="text-destructive">{t("form.summary.invalid")}</span>,
    });
  }
  rows.push({
    key: "file",
    label: t("form.sections.file.title"),
    value: file ? <span className="break-all">{file.name}</span> : t("form.summary.noFile"),
  });

  return (
    <div className="flex flex-col gap-3 rounded-xl bg-muted/40 p-3.5 ring-1 ring-border/70">
      <span className="overline-label text-muted-foreground">{t("form.summary.title")}</span>
      <dl className="flex flex-col gap-2.5">
        {rows.map((r) => (
          <div key={r.key} className="flex flex-col gap-0.5">
            <dt className="text-[11px] text-muted-foreground">{r.label}</dt>
            <dd className="text-[13px] leading-snug text-pretty">{r.value}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
