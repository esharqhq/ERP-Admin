"use client";

import { useCallback, useMemo, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { EyeOff, Globe, Pencil, Plus, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DataTable } from "@/components/ui/data-table/data-table";
import type { FilterField } from "@/components/ui/filter-bar";
import { Can } from "@/components/auth/can";
import { CountryRowCard, useCountryColumns } from "@/components/countries/country-columns";
import { CountryDialogs, type CountryDialog } from "@/components/countries/country-dialogs";
import { ActionsOrDash } from "@/components/countries/lookup-parts";
import { useCountries } from "@/hooks/use-lookups";
import { useTableUrlState } from "@/hooks/use-table-url-state";
import { isPermissionDenied } from "@/lib/onboarding/errors";
import { lookupName, orderByName } from "@/lib/countries/countries";
import { looseIncludes } from "@/lib/ui/table-rows";
import type { CountryDto } from "@/lib/types/lookup.types";

const FILTER_KEYS = ["status"] as const;

/**
 * Settings → Countries (`fnd-1-configurable-lookups.md` §5–§8, WP15): the
 * countries owners, workers and properties are placed in. A row opens the
 * country's own page, which lists its cities.
 *
 * On the shared `DataTable` in client mode, as the nationality screen: the route
 * takes no paging, search or sort and answers one bare array. There is no delete —
 * a country is retired with `isActive: false` and stays on everything that has it.
 */
export default function CountriesPage() {
  const t = useTranslations("countries");
  const tCommon = useTranslations("common");
  const locale = useLocale();

  const state = useTableUrlState({
    filterKeys: [...FILTER_KEYS],
    defaultSort: { key: "name", dir: "asc" },
  });

  // Inactive rows included: this is the only screen that can bring one back. The
  // server honours the flag only for `country:update`; anyone else gets active rows.
  const { data, isLoading, isError, error } = useCountries(true);
  const countries = useMemo(() => orderByName(data ?? [], locale), [data, locale]);

  const [dialog, setDialog] = useState<CountryDialog>(null);

  const renderActions = useCallback(
    (c: CountryDto) => (
      // Above the row's link overlay (`z-[1]`), or the overlay takes the click.
      <div className="relative z-[2] flex items-center justify-end gap-0.5">
        <ActionsOrDash permission="country:update">
          <Button
            variant="ghost"
            size="icon-sm"
            title={tCommon("edit")}
            aria-label={tCommon("edit")}
            className="text-muted-foreground"
            onClick={() => setDialog({ mode: "edit", country: c })}
          >
            <Pencil className="size-4" />
          </Button>
          <Button
            variant="ghost"
            size="icon-sm"
            title={c.isActive ? t("deactivate.action") : t("activate.action")}
            aria-label={c.isActive ? t("deactivate.action") : t("activate.action")}
            className={c.isActive ? "text-destructive" : "text-muted-foreground"}
            onClick={() => setDialog({ mode: "toggle", country: c })}
          >
            {c.isActive ? <EyeOff className="size-4" /> : <RotateCcw className="size-4" />}
          </Button>
        </ActionsOrDash>
      </div>
    ),
    [t, tCommon],
  );
  const columns = useCountryColumns(renderActions);

  const fields = useMemo<FilterField[]>(
    () => [
      {
        key: "status",
        label: t("filters.status"),
        options: [
          { value: "active", label: t("status.active") },
          { value: "inactive", label: t("status.inactive") },
        ],
      },
    ],
    [t],
  );

  const createButton = (
    <Can permission="country:create">
      <Button size="sm" className="gap-1.5" onClick={() => setDialog({ mode: "create" })}>
        <Plus className="size-4" />
        {t("new")}
      </Button>
    </Can>
  );

  return (
    <div className="flex grow flex-col gap-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex flex-col gap-1">
          <h1 className="font-heading text-3xl font-bold leading-tight tracking-tight">{t("title")}</h1>
          <p className="text-sm text-muted-foreground">{t("subtitle")}</p>
        </div>
        {createButton}
      </div>

      <DataTable
        state={state}
        scope="countries"
        columns={columns}
        source={{
          mode: "client",
          rows: countries,
          isLoading,
          isError,
          isForbidden: isPermissionDenied(error),
          // Both names and the code, whatever the reading locale.
          matches: (c, needle) =>
            looseIncludes(c.nameEn ?? "", needle) ||
            looseIncludes(c.nameDe ?? "", needle) ||
            looseIncludes(c.code ?? "", needle),
          filter: (c, values) => !values.status || (values.status === "active") === c.isActive,
        }}
        rowKey={(c) => c.id}
        rowHref={(c) => `/dashboard/settings/countries/${c.id}`}
        rowLabel={(c) => lookupName(c, locale) || c.code}
        rowClassName={(c) => (c.isActive ? undefined : "opacity-60")}
        mobileCard={(c) => <CountryRowCard country={c} actions={renderActions(c)} />}
        title={t("list")}
        fields={fields}
        searchPlaceholder={t("searchPlaceholder")}
        empty={{
          title: t("emptyTitle"),
          body: t("emptyBody"),
          action: createButton,
          icon: <Globe className="size-4" />,
        }}
      />

      <CountryDialogs dialog={dialog} onClose={() => setDialog(null)} />
    </div>
  );
}
