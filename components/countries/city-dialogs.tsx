"use client";

import { useCallback } from "react";
import { useLocale, useTranslations } from "next-intl";
import { ConfirmDialog } from "@/components/tasks/confirm-dialog";
import { CityFormDialog, type CitySubmit } from "@/components/countries/city-form-dialog";
import { useCreateCity, useUpdateCity } from "@/hooks/use-lookups";
import { cityErrorKey, lookupName } from "@/lib/countries/countries";
import { getValidationMessage } from "@/lib/http/api-error";
import { isPermissionDenied } from "@/lib/onboarding/errors";
import type { CityDto } from "@/lib/types/lookup.types";

export type CityDialog =
  | { mode: "create" }
  | { mode: "edit"; city: CityDto }
  | { mode: "toggle"; city: CityDto }
  | null;

/**
 * A city's three dialogs on its country's page. The deactivate copy says what it
 * does not do (`fnd-1` §7.1, §9.3): records keep the city, sign-up does not check.
 */
export function CityDialogs({
  countryId,
  countryName,
  dialog,
  onClose,
}: {
  countryId: string;
  countryName: string;
  dialog: CityDialog;
  onClose: () => void;
}) {
  const t = useTranslations("countries.cities");
  const tCountries = useTranslations("countries");
  const locale = useLocale();
  const create = useCreateCity(countryId);
  const update = useUpdateCity(countryId);

  /** In the repo's order: a code, problem-details, the bare 403, generic. */
  const describe = useCallback(
    (err: unknown, generic: string) => {
      const key = cityErrorKey(err);
      if (key) return t(`errors.${key}`, { country: countryName });
      const validation = getValidationMessage(err);
      if (validation) return validation;
      if (isPermissionDenied(err)) return t("errors.forbidden");
      return generic;
    },
    [t, countryName],
  );

  const close = () => {
    create.reset();
    update.reset();
    onClose();
  };

  if (!dialog) return null;

  if (dialog.mode === "toggle") {
    const { city } = dialog;
    const name = lookupName(city, locale);
    return (
      <ConfirmDialog
        open
        title={city.isActive ? t("deactivate.title") : t("activate.title")}
        description={city.isActive ? t("deactivate.confirm", { name }) : t("activate.confirm", { name })}
        confirmLabel={city.isActive ? tCountries("deactivate.action") : tCountries("activate.action")}
        destructive={city.isActive}
        isPending={update.isPending}
        error={update.isError ? describe(update.error, t("errors.toggleGeneric")) : null}
        onClose={close}
        onConfirm={() =>
          update.mutate({ id: city.id, body: { isActive: !city.isActive } }, { onSuccess: close })
        }
      />
    );
  }

  const mut = dialog.mode === "edit" ? update : create;
  function handleSubmit(submit: CitySubmit) {
    if (submit.mode === "edit" && dialog?.mode === "edit") {
      update.mutate({ id: dialog.city.id, body: submit.body }, { onSuccess: close });
    } else if (submit.mode === "create") {
      create.mutate(submit.body, { onSuccess: close });
    }
  }

  return (
    <CityFormDialog
      city={dialog.mode === "edit" ? dialog.city : null}
      countryName={countryName}
      pending={mut.isPending}
      error={mut.isError ? describe(mut.error, t("errors.generic")) : null}
      onClose={close}
      onSubmit={handleSubmit}
    />
  );
}
