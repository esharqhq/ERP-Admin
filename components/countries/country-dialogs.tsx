"use client";

import { useCallback } from "react";
import { useLocale, useTranslations } from "next-intl";
import { ConfirmDialog } from "@/components/tasks/confirm-dialog";
import { CountryFormDialog, type CountrySubmit } from "@/components/countries/country-form-dialog";
import { useCreateCountry, useUpdateCountry } from "@/hooks/use-lookups";
import { countryErrorKey, lookupName } from "@/lib/countries/countries";
import { getValidationMessage } from "@/lib/http/api-error";
import { isPermissionDenied } from "@/lib/onboarding/errors";
import type { CountryDto } from "@/lib/types/lookup.types";

export type CountryDialog =
  | { mode: "create" }
  | { mode: "edit"; country: CountryDto }
  | { mode: "toggle"; country: CountryDto }
  | null;

/**
 * The country's three dialogs — add, edit, deactivate/reactivate — shared by the
 * Countries list and a country's own page. The caller holds which one is open.
 *
 * The deactivate copy says what deactivating does NOT do (`fnd-1` §7.2, §9.3): the
 * cities stay active, and sign-up does not check the flag.
 */
export function CountryDialogs({ dialog, onClose }: { dialog: CountryDialog; onClose: () => void }) {
  const t = useTranslations("countries");
  const locale = useLocale();
  const create = useCreateCountry();
  const update = useUpdateCountry();

  /** In the repo's order: a code, problem-details, the bare 403, generic. */
  const describe = useCallback(
    (err: unknown, generic: string) => {
      const key = countryErrorKey(err);
      if (key) return t(`errors.${key}`);
      const validation = getValidationMessage(err);
      if (validation) return validation;
      if (isPermissionDenied(err)) return t("errors.forbidden");
      return generic;
    },
    [t],
  );

  const close = () => {
    create.reset();
    update.reset();
    onClose();
  };

  if (!dialog) return null;

  if (dialog.mode === "toggle") {
    const { country } = dialog;
    const name = lookupName(country, locale) || country.code;
    return (
      <ConfirmDialog
        open
        title={country.isActive ? t("deactivate.title") : t("activate.title")}
        description={
          country.isActive ? t("deactivate.confirm", { name }) : t("activate.confirm", { name })
        }
        confirmLabel={country.isActive ? t("deactivate.action") : t("activate.action")}
        destructive={country.isActive}
        isPending={update.isPending}
        error={update.isError ? describe(update.error, t("errors.toggleGeneric")) : null}
        onClose={close}
        onConfirm={() =>
          update.mutate({ id: country.id, body: { isActive: !country.isActive } }, { onSuccess: close })
        }
      />
    );
  }

  const mut = dialog.mode === "edit" ? update : create;
  function handleSubmit(submit: CountrySubmit) {
    if (submit.mode === "edit" && dialog?.mode === "edit") {
      update.mutate({ id: dialog.country.id, body: submit.body }, { onSuccess: close });
    } else if (submit.mode === "create") {
      create.mutate(submit.body, { onSuccess: close });
    }
  }

  return (
    <CountryFormDialog
      country={dialog.mode === "edit" ? dialog.country : null}
      pending={mut.isPending}
      error={mut.isError ? describe(mut.error, t("errors.generic")) : null}
      onClose={close}
      onSubmit={handleSubmit}
    />
  );
}
