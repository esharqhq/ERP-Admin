"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Loader2 } from "lucide-react";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { LookupField } from "@/components/countries/lookup-parts";
import {
  buildCityCreate,
  buildCityUpdate,
  type CityField,
  type LookupProblem,
} from "@/lib/countries/countries";
import type { CityDto, CreateCityRequest, UpdateCityRequest } from "@/lib/types/lookup.types";

export type CitySubmit =
  | { mode: "create"; body: CreateCityRequest }
  | { mode: "edit"; body: UpdateCityRequest };

interface Props {
  /** Edit mode when a city is passed; create mode when null. */
  city: CityDto | null;
  /** The country's name in the reading locale — the city's country is fixed by the page. */
  countryName: string;
  pending: boolean;
  error?: string | null;
  onClose: () => void;
  onSubmit: (submit: CitySubmit) => void;
}

/**
 * Add or rename one city (`fnd-1` §6.4–6.5). Its country comes from the route and
 * never changes. The English name is unique within the country (`name_exists`).
 * A blank name is refused on edit too; an edit that changes nothing just closes.
 *
 * Mount only while open: the fields are seeded once.
 */
export function CityFormDialog({ city, countryName, pending, error, onClose, onSubmit }: Props) {
  const t = useTranslations("countries");
  const tCommon = useTranslations("common");
  const isEdit = !!city;

  const [nameDe, setNameDe] = useState(city?.nameDe ?? "");
  const [nameEn, setNameEn] = useState(city?.nameEn ?? "");
  const [problems, setProblems] = useState<Partial<Record<CityField, LookupProblem>>>({});

  const problemText = (f: CityField) => {
    const p = problems[f];
    return p ? t(`form.problems.${p}`) : null;
  };

  function clear(f: CityField) {
    setProblems((prev) => {
      const next = { ...prev };
      delete next[f];
      return next;
    });
  }

  function handleSave() {
    if (city) {
      const built = buildCityUpdate(city, { nameDe, nameEn });
      if (built.kind === "invalid") return setProblems(built.problems);
      if (built.body === null) return onClose();
      onSubmit({ mode: "edit", body: built.body });
    } else {
      const built = buildCityCreate({ nameDe, nameEn });
      if (built.kind === "invalid") return setProblems(built.problems);
      onSubmit({ mode: "create", body: built.body });
    }
  }

  return (
    <Dialog open onOpenChange={(v) => !v && !pending && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>
            {isEdit ? t("cities.form.editTitle") : t("cities.form.createTitle", { country: countryName })}
          </DialogTitle>
        </DialogHeader>

        <div className="flex flex-col gap-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <LookupField label={t("form.nameDe")} required problem={problemText("nameDe")}>
              <Input
                value={nameDe}
                onChange={(e) => {
                  setNameDe(e.target.value);
                  clear("nameDe");
                }}
                placeholder={t("cities.form.nameDePlaceholder")}
                maxLength={100}
                aria-invalid={problems.nameDe ? true : undefined}
                autoFocus
              />
            </LookupField>
            <LookupField
              label={t("form.nameEn")}
              required
              hint={t("cities.form.nameEnHint", { country: countryName })}
              problem={problemText("nameEn")}
            >
              <Input
                value={nameEn}
                onChange={(e) => {
                  setNameEn(e.target.value);
                  clear("nameEn");
                }}
                placeholder={t("cities.form.nameEnPlaceholder")}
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
            {isEdit ? tCommon("save") : t("cities.form.create")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
