"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Loader2 } from "lucide-react";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { LookupField } from "@/components/countries/lookup-parts";
import {
  buildCountryCreate,
  buildCountryUpdate,
  normalizeCountryCode,
  normalizeCurrencyCode,
  type CountryField,
  type LookupProblem,
} from "@/lib/countries/countries";
import type { CountryDto, CreateCountryRequest, UpdateCountryRequest } from "@/lib/types/lookup.types";

export type CountrySubmit =
  | { mode: "create"; body: CreateCountryRequest }
  | { mode: "edit"; body: UpdateCountryRequest };

interface Props {
  /** Edit mode when a country is passed; create mode when null. */
  country: CountryDto | null;
  pending: boolean;
  /** Localized parent-mutation error. */
  error?: string | null;
  onClose: () => void;
  onSubmit: (submit: CountrySubmit) => void;
}

/**
 * Add or edit one country (`fnd-1` §6.3; the edit body from the swagger).
 *
 * ⚠ **The code is a one-way door**: `UpdateCountryDto` has no `code`, so the
 * create form says so, and both codes are normalised as typed to what the server
 * stores. ⚠ A blank name is refused on edit too — the server would store it.
 * An edit that changes nothing just closes.
 *
 * Mount only while open: the fields are seeded once.
 */
export function CountryFormDialog({ country, pending, error, onClose, onSubmit }: Props) {
  const t = useTranslations("countries");
  const tCommon = useTranslations("common");
  const isEdit = !!country;

  const [code, setCode] = useState(country?.code ?? "");
  const [currencyCode, setCurrencyCode] = useState(country?.currencyCode ?? "");
  const [nameDe, setNameDe] = useState(country?.nameDe ?? "");
  const [nameEn, setNameEn] = useState(country?.nameEn ?? "");
  const [problems, setProblems] = useState<Partial<Record<CountryField, LookupProblem>>>({});

  const problemText = (f: CountryField) => {
    const p = problems[f];
    return p ? t(`form.problems.${p}`) : null;
  };

  function clear(f: CountryField) {
    setProblems((prev) => {
      const next = { ...prev };
      delete next[f];
      return next;
    });
  }

  function handleSave() {
    if (country) {
      const built = buildCountryUpdate(country, { nameDe, nameEn, currencyCode });
      if (built.kind === "invalid") return setProblems(built.problems);
      if (built.body === null) return onClose();
      onSubmit({ mode: "edit", body: built.body });
    } else {
      const built = buildCountryCreate({ code, nameDe, nameEn, currencyCode });
      if (built.kind === "invalid") return setProblems(built.problems);
      onSubmit({ mode: "create", body: built.body });
    }
  }

  return (
    <Dialog open onOpenChange={(v) => !v && !pending && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{isEdit ? t("form.editTitle") : t("form.createTitle")}</DialogTitle>
        </DialogHeader>

        <div className="flex flex-col gap-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <LookupField
              label={t("form.code")}
              required={!isEdit}
              hint={isEdit ? t("form.codeImmutable") : t("form.codeHint")}
              problem={problemText("code")}
            >
              {isEdit ? (
                <p className="rounded-md border border-border bg-muted/40 px-3 py-2 font-mono text-sm">
                  {country.code || "–"}
                </p>
              ) : (
                <Input
                  value={code}
                  onChange={(e) => {
                    setCode(normalizeCountryCode(e.target.value));
                    clear("code");
                  }}
                  placeholder={t("form.codePlaceholder")}
                  maxLength={2}
                  className="font-mono"
                  aria-invalid={problems.code ? true : undefined}
                  autoFocus
                />
              )}
            </LookupField>
            <LookupField
              label={t("form.currency")}
              required
              hint={t("form.currencyHint")}
              problem={problemText("currencyCode")}
            >
              <Input
                value={currencyCode}
                onChange={(e) => {
                  setCurrencyCode(normalizeCurrencyCode(e.target.value));
                  clear("currencyCode");
                }}
                placeholder={t("form.currencyPlaceholder")}
                maxLength={3}
                className="font-mono"
                aria-invalid={problems.currencyCode ? true : undefined}
                autoFocus={isEdit}
              />
            </LookupField>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <LookupField label={t("form.nameDe")} required problem={problemText("nameDe")}>
              <Input
                value={nameDe}
                onChange={(e) => {
                  setNameDe(e.target.value);
                  clear("nameDe");
                }}
                placeholder={t("form.nameDePlaceholder")}
                maxLength={100}
                aria-invalid={problems.nameDe ? true : undefined}
              />
            </LookupField>
            <LookupField label={t("form.nameEn")} required problem={problemText("nameEn")}>
              <Input
                value={nameEn}
                onChange={(e) => {
                  setNameEn(e.target.value);
                  clear("nameEn");
                }}
                placeholder={t("form.nameEnPlaceholder")}
                maxLength={100}
                aria-invalid={problems.nameEn ? true : undefined}
              />
            </LookupField>
          </div>

          {error ? <p className="text-sm text-destructive">{error}</p> : null}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={pending}>
            {tCommon("cancel")}
          </Button>
          <Button onClick={handleSave} disabled={pending}>
            {pending && <Loader2 className="mr-2 size-4 animate-spin" />}
            {isEdit ? tCommon("save") : t("form.create")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
