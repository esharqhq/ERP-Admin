"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { CountryCityField } from "@/components/location/country-city-field";
import { useCities, useCountries } from "@/hooks/use-lookups";
import { buildOwnerLocationEdit, type OwnerLocationProblem } from "@/lib/owners/location-edit";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { DayControl } from "@/components/ui/date-range-field";
import { buildOwnerUpdateBody } from "@/lib/owners/detail-actions";
import type { NameLock, OwnerUpdateBody } from "@/lib/owners/detail-actions";
import {
  buildCompanyCorrection,
  companyDraftFrom,
  COMPANY_TYPE_NAMES,
  OFFERED_COMPANY_TYPES,
  type CompanyDraft,
  type CompanyField,
  type CompanyFieldProblem,
} from "@/lib/owners/company-edit";
import type { OwnerCompanyDto } from "@/lib/types/identity.types";

/** A refusal from the save, placed beside its company field, the location, or form-wide. */
export interface OwnerEditError {
  text: string;
  field: CompanyField | "location" | null;
}

interface Props {
  open: boolean;
  onClose: () => void;
  identity: { firstName: string | null; lastName: string | null };
  /** Non-null means the fields are read-only, and says why. */
  nameLock: NameLock;
  /**
   * The KYC read is absent or refused: only the location (and the reason) are
   * offered — no name fields, no company block (`ownerDetailActions`).
   */
  locationOnly: boolean;
  /** The stored location ids (`OwnerSummaryDto`); `null` when unset. */
  location: { countryId: string | null; cityId: string | null };
  /** The stored company; `null` for a private person, who has no company block. */
  company: OwnerCompanyDto | null;
  /**
   * Whether a contract waits for the owner's signature, which blocks the company
   * correction (`409 contract_out_for_signature`). `null` when unknown — then the
   * block is offered and the server's refusal answers.
   */
  companyOutForSignature: boolean | null;
  pending: boolean;
  /** Localized parent-mutation error. */
  error?: OwnerEditError | null;
  onSubmit: (body: OwnerUpdateBody) => void;
}

const MAX: Partial<Record<CompanyField, number>> = { city: 100, taxNumber: 50, vatNumber: 50 };

/**
 * Corrects the owner's **legal** details: the passport name pair (not the display
 * name they chose at registration — the two are deliberately never reconciled) and,
 * since 2026-11-29, the company block (`f-02b-7-admin-owner-edit.md` §4.1) — and
 * where the owner operates (`owner-location-model.md` §3). The location is not
 * identity data: the route takes it at any status and without a profile, so its
 * section stays editable when the names are locked, and is the whole form when
 * the KYC read is absent or refused (`locationOnly`).
 *
 * It opens even when the fields are locked. At `Kyc`/`Rejected` the owner can
 * still fix both themselves, so the admin route answers `409`; an admin who
 * simply finds no Edit button has no way to learn that, and the dialog is
 * where the answer lives.
 *
 * **Mount this only while open.** Its state is seeded from `identity` and
 * `company` on first render and never resynchronised, so a parent that keeps it
 * mounted would show a cancelled attempt's text on the next open.
 */
export function OwnerEditDialog({
  open,
  onClose,
  identity,
  nameLock,
  locationOnly,
  location,
  company,
  companyOutForSignature,
  pending,
  error,
  onSubmit,
}: Props) {
  const t = useTranslations("owners");
  const tCommon = useTranslations("common");

  const [firstName, setFirstName] = useState(identity.firstName ?? "");
  const [lastName, setLastName] = useState(identity.lastName ?? "");
  const [draft, setDraft] = useState<CompanyDraft | null>(() =>
    company ? companyDraftFrom(company) : null,
  );
  const [problems, setProblems] = useState<Partial<Record<CompanyField, CompanyFieldProblem>>>(
    {},
  );
  const [reason, setReason] = useState("");
  const [countryId, setCountryId] = useState(location.countryId ?? "");
  const [cityId, setCityId] = useState(location.cityId ?? "");
  const [locationProblem, setLocationProblem] = useState<OwnerLocationProblem | null>(null);

  // The stored pair, named, so a since-deactivated city stays selectable as it is
  // (the route checks only a value that is sent) and never renders as a raw id.
  const countries = useCountries(true);
  const storedCities = useCities(location.countryId ?? undefined, true);
  const keep = {
    country: countries.data?.find((c) => c.id === location.countryId) ?? null,
    city: storedCities.data?.find((c) => c.id === location.cityId) ?? null,
  };
  const [localError, setLocalError] = useState<string | null>(null);

  const locked = nameLock !== null;
  const showNames = !locationOnly;
  // No company section for a private person, nor while the names are locked: the
  // same guard refuses both, and the lock note already says why.
  const showCompany = !locationOnly && company !== null && draft !== null && !locked;
  const companyBlocked = companyOutForSignature === true;
  const companyDisabled = pending || companyBlocked;

  function patch(p: Partial<CompanyDraft>) {
    setDraft((d) => (d ? { ...d, ...p } : d));
    setProblems((prev) => {
      const next = { ...prev };
      for (const k of Object.keys(p) as CompanyField[]) delete next[k];
      return next;
    });
  }

  function handleSubmit() {
    setLocalError(null);
    const builtLocation = buildOwnerLocationEdit(location, { countryId, cityId });
    if (builtLocation.kind === "invalid") {
      setLocationProblem(builtLocation.problem);
      setLocalError(t("edit.fixFields"));
      return;
    }
    let correction = null;
    if (showCompany && !companyBlocked && company && draft) {
      const built = buildCompanyCorrection(company, draft);
      if (built.kind === "invalid") {
        setProblems(built.problems);
        setLocalError(t("edit.fixFields"));
        return;
      }
      correction = built.company;
    }
    const body = buildOwnerUpdateBody({
      firstName,
      lastName,
      reason,
      stored: identity,
      company: correction,
      location: builtLocation.pair,
    });
    if (!body) {
      // The builder refuses exactly two things — say which one happened.
      setLocalError(reason.trim() ? t("edit.nothingToSave") : t("edit.reasonRequired"));
      return;
    }
    onSubmit(body);
  }

  /** The line under a company field: this form's own check first, then the server's. */
  function fieldNote(f: CompanyField): string | null {
    const p = problems[f];
    if (p) return t(`edit.company.problems.${p}`, { max: MAX[f] ?? 0 });
    if (error?.field === f) return error.text;
    return null;
  }

  const formError = localError ?? (error && error.field === null ? error.text : null);
  const locationNote = locationProblem
    ? t(`edit.location.problems.${locationProblem}`)
    : error?.field === "location"
      ? error.text
      : null;

  // The stored form stays selectable even when it is no longer offered (`Llc` and
  // the other two), shown with the server's own name for it.
  const typeItems = OFFERED_COMPANY_TYPES.map((v) => ({
    value: v as string,
    label: v === "Other" ? t("edit.company.typeOther") : COMPANY_TYPE_NAMES[v],
  }));
  if (company && !typeItems.some((i) => i.value === company.type)) {
    typeItems.push({ value: company.type, label: company.typeDisplayName ?? company.type });
  }

  return (
    <Dialog open={open} onOpenChange={(v) => !v && !pending && onClose()}>
      <DialogContent
        className={showCompany ? "max-h-[90vh] overflow-y-auto sm:max-w-2xl" : undefined}
      >
        <DialogHeader>
          <DialogTitle>{t("edit.title")}</DialogTitle>
          <DialogDescription>
            {locationOnly ? t("edit.location.description") : t("edit.description")}
          </DialogDescription>
        </DialogHeader>

        {locationOnly ? (
          <p className="rounded-lg border border-border bg-muted/40 px-3.5 py-2.5 text-sm text-muted-foreground">
            {t("edit.location.onlyNote")}
          </p>
        ) : locked ? (
          <p className="rounded-lg border border-border bg-muted/40 px-3.5 py-2.5 text-sm text-muted-foreground">
            {nameLock === "self-editable"
              ? t("edit.locks.selfEditable")
              : t("edit.locks.noProfile")}
          </p>
        ) : null}

        {showNames ? (
          <div className="grid gap-3.5 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="owner-first-name">{t("edit.firstName")}</Label>
              <Input
                id="owner-first-name"
                value={firstName}
                onChange={(e) => setFirstName(e.target.value)}
                disabled={locked || pending}
                readOnly={locked}
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="owner-last-name">{t("edit.lastName")}</Label>
              <Input
                id="owner-last-name"
                value={lastName}
                onChange={(e) => setLastName(e.target.value)}
                disabled={locked || pending}
                readOnly={locked}
              />
            </div>
          </div>
        ) : null}

        {showCompany && draft ? (
          <section className="flex flex-col gap-3.5 rounded-xl bg-muted/40 p-4 ring-1 ring-inset ring-border">
            <div className="flex flex-col gap-1">
              <span className="overline-label text-muted-foreground">
                {t("edit.company.heading")}
              </span>
              <p className="text-[11px] leading-relaxed text-muted-foreground">
                {companyBlocked ? t("edit.company.outForSignature") : t("edit.company.hint")}
              </p>
            </div>

            <div className="grid gap-3.5 sm:grid-cols-2">
              <CompanyText
                id="name"
                className="sm:col-span-2"
                label={t("edit.company.name")}
                value={draft.name}
                note={fieldNote("name")}
                disabled={companyDisabled}
                onChange={(v) => patch({ name: v })}
              />

              <Field label={t("edit.company.type")} note={fieldNote("type")}>
                <Select
                  items={typeItems}
                  value={draft.type}
                  disabled={companyDisabled}
                  onValueChange={(v) => patch({ type: v ?? "" })}
                >
                  <SelectTrigger className="w-full">
                    <SelectValue placeholder={t("edit.company.typePlaceholder")} />
                  </SelectTrigger>
                  <SelectContent>
                    {typeItems.map((i) => (
                      <SelectItem key={i.value} value={i.value}>
                        {i.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>

              <Field label={t("edit.company.registrationDate")} note={fieldNote("registrationDate")}>
                <DayControl
                  variant="field"
                  label={t("edit.company.registrationDate")}
                  value={draft.registrationDate}
                  disabled={companyDisabled}
                  onChange={(day) => patch({ registrationDate: day })}
                />
              </Field>

              <CompanyText
                id="license-number"
                label={t("edit.company.licenseNumber")}
                value={draft.licenseNumber}
                note={fieldNote("licenseNumber")}
                disabled={companyDisabled}
                onChange={(v) => patch({ licenseNumber: v })}
              />

              <Field label={t("edit.company.licenseExpiry")} note={fieldNote("licenseExpiry")}>
                <DayControl
                  variant="field"
                  label={t("edit.company.licenseExpiry")}
                  value={draft.licenseExpiry}
                  disabled={companyDisabled}
                  onChange={(day) => patch({ licenseExpiry: day })}
                />
              </Field>

              <CompanyText
                id="address"
                className="sm:col-span-2"
                label={t("edit.company.registrationAddress")}
                value={draft.registrationAddress}
                note={fieldNote("registrationAddress")}
                disabled={companyDisabled}
                onChange={(v) => patch({ registrationAddress: v })}
              />

              <CompanyText
                id="postal-code"
                mono
                label={t("edit.company.postalCode")}
                value={draft.postalCode}
                note={fieldNote("postalCode")}
                disabled={companyDisabled}
                onChange={(v) => patch({ postalCode: v })}
              />

              <CompanyText
                id="city"
                label={t("edit.company.city")}
                value={draft.city}
                note={fieldNote("city")}
                disabled={companyDisabled}
                onChange={(v) => patch({ city: v })}
              />

              <CompanyText
                id="tax-number"
                mono
                label={t("edit.company.taxNumber")}
                value={draft.taxNumber}
                note={fieldNote("taxNumber")}
                disabled={companyDisabled}
                onChange={(v) => patch({ taxNumber: v })}
              />

              <CompanyText
                id="vat-number"
                mono
                label={t("edit.company.vatNumber")}
                value={draft.vatNumber}
                note={fieldNote("vatNumber")}
                disabled={companyDisabled}
                onChange={(v) => patch({ vatNumber: v })}
              />
            </div>
          </section>
        ) : null}

        <section className="flex flex-col gap-2">
          <p className="overline-label text-muted-foreground">{t("edit.location.heading")}</p>
          <CountryCityField
            idPrefix="owner-location"
            countryId={countryId}
            cityId={cityId}
            onChange={(next) => {
              setCountryId(next.countryId);
              setCityId(next.cityId);
              setLocationProblem(null);
            }}
            disabled={pending}
            labels={{
              country: t("edit.location.country"),
              countryPlaceholder: t("edit.location.countryPlaceholder"),
              city: t("edit.location.city"),
              cityPlaceholder: t("edit.location.cityPlaceholder"),
            }}
            hint={locationNote ? undefined : t("edit.location.hint")}
            keep={keep}
          />
          {locationNote ? <p className="text-[11px] text-destructive">{locationNote}</p> : null}
        </section>

        {/* The reason is always asked: the location stays writable even when the
            names are locked, so there is always something that can be saved. */}
        <div className="flex flex-col gap-1.5">
            <Label htmlFor="owner-edit-reason">{t("edit.reasonLabel")}</Label>
            <textarea
              id="owner-edit-reason"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder={t("edit.reasonPlaceholder")}
              disabled={pending}
              className="min-h-[72px] w-full resize-none rounded-md border border-input bg-background px-3 py-2 text-sm placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring"
            />
          </div>

        {formError ? <p className="text-sm text-destructive">{formError}</p> : null}

        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={pending}>
            {tCommon("cancel")}
          </Button>
          <Button onClick={handleSubmit} disabled={pending}>
            {pending && <Loader2 className="mr-2 size-4 animate-spin" />}
            {t("edit.confirm")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function Field({
  label,
  note,
  className,
  htmlFor,
  children,
}: {
  label: string;
  note: string | null;
  className?: string;
  htmlFor?: string;
  children: React.ReactNode;
}) {
  return (
    <div className={`flex flex-col gap-1.5 ${className ?? ""}`}>
      <Label htmlFor={htmlFor}>{label}</Label>
      {children}
      {note ? <p className="text-[11px] text-destructive">{note}</p> : null}
    </div>
  );
}

function CompanyText({
  id,
  label,
  value,
  note,
  disabled,
  mono,
  className,
  onChange,
}: {
  id: string;
  label: string;
  value: string;
  note: string | null;
  disabled: boolean;
  mono?: boolean;
  className?: string;
  onChange: (v: string) => void;
}) {
  const inputId = `owner-company-${id}`;
  return (
    <Field label={label} note={note} className={className} htmlFor={inputId}>
      <Input
        id={inputId}
        value={value}
        disabled={disabled}
        aria-invalid={note ? true : undefined}
        className={mono ? "font-mono tabular-nums" : undefined}
        onChange={(e) => onChange(e.target.value)}
      />
    </Field>
  );
}
