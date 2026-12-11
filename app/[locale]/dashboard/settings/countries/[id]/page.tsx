"use client";

import { use, useCallback, useMemo, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { AlertTriangle, ArrowLeft, EyeOff, Globe, MapPin, Pencil, Plus, RotateCcw } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { DataTable } from "@/components/ui/data-table/data-table";
import { TableEmpty } from "@/components/ui/data-table/table-states";
import type { FilterField } from "@/components/ui/filter-bar";
import { Can } from "@/components/auth/can";
import { CityRowCard, useCityColumns } from "@/components/countries/city-columns";
import { CityDialogs, type CityDialog } from "@/components/countries/city-dialogs";
import { CountryDialogs, type CountryDialog } from "@/components/countries/country-dialogs";
import { ActionsOrDash, LookupStatusBadge } from "@/components/countries/lookup-parts";
import { useCities, useCountries } from "@/hooks/use-lookups";
import { useTableUrlState } from "@/hooks/use-table-url-state";
import { getApiErrorCode } from "@/lib/http/api-error";
import { isPermissionDenied } from "@/lib/onboarding/errors";
import { countryPageState, lookupName, orderByName } from "@/lib/countries/countries";
import { looseIncludes } from "@/lib/ui/table-rows";
import type { CityDto } from "@/lib/types/lookup.types";

const FILTER_KEYS = ["status"] as const;

/**
 * One country and its cities (`fnd-1-configurable-lookups.md` §5.3, §6.4–6.5).
 *
 * ⚠ **There is no `GET /api/countries/{id}`.** The header is found in the same
 * countries list the list page reads (same query key, so usually cached). A
 * country not in that list — or a cities read answering `404 country_not_found` —
 * shows the not-found state; that includes a deactivated country reached by an
 * admin without `country:update`, whose list omits inactive rows.
 */
export default function CountryPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const t = useTranslations("countries");
  const tCities = useTranslations("countries.cities");
  const tCommon = useTranslations("common");
  const locale = useLocale();

  const state = useTableUrlState({
    filterKeys: [...FILTER_KEYS],
    defaultSort: { key: "name", dir: "asc" },
  });

  const countries = useCountries(true);
  const country = countries.data?.find((c) => c.id === id) ?? null;
  // Inactive cities included; the server honours the flag only for `city:update`.
  const cities = useCities(country ? id : undefined, true);
  const rows = useMemo(() => orderByName(cities.data ?? [], locale), [cities.data, locale]);

  const [countryDialog, setCountryDialog] = useState<CountryDialog>(null);
  const [cityDialog, setCityDialog] = useState<CityDialog>(null);

  const countryName = country ? lookupName(country, locale) || country.code : "";

  const renderActions = useCallback(
    (c: CityDto) => (
      <div className="flex items-center justify-end gap-0.5">
        <ActionsOrDash permission="city:update">
          <Button
            variant="ghost"
            size="icon-sm"
            title={tCommon("edit")}
            aria-label={tCommon("edit")}
            className="text-muted-foreground"
            onClick={() => setCityDialog({ mode: "edit", city: c })}
          >
            <Pencil className="size-4" />
          </Button>
          <Button
            variant="ghost"
            size="icon-sm"
            title={c.isActive ? t("deactivate.action") : t("activate.action")}
            aria-label={c.isActive ? t("deactivate.action") : t("activate.action")}
            className={c.isActive ? "text-destructive" : "text-muted-foreground"}
            onClick={() => setCityDialog({ mode: "toggle", city: c })}
          >
            {c.isActive ? <EyeOff className="size-4" /> : <RotateCcw className="size-4" />}
          </Button>
        </ActionsOrDash>
      </div>
    ),
    [t, tCommon, setCityDialog],
  );
  const columns = useCityColumns(renderActions);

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

  const backLink = (
    <Button
      variant="ghost"
      size="sm"
      nativeButton={false}
      className="gap-1.5 self-start"
      render={<Link href="/dashboard/settings/countries" />}
    >
      <ArrowLeft className="size-4" />
      {t("back")}
    </Button>
  );

  const view = countryPageState({
    loading: countries.isLoading,
    hasData: countries.data !== undefined,
    failed: countries.isError,
    found: country !== null,
    citiesErrorCode: getApiErrorCode(cities.error),
  });

  if (view === "loading") {
    return (
      <div className="flex grow flex-col gap-5">
        {backLink}
        <div className="flex flex-col gap-2">
          <Skeleton className="h-9 w-64" />
          <Skeleton className="h-4 w-40" />
        </div>
        <Skeleton className="h-72 w-full rounded-xl" />
      </div>
    );
  }

  // A failed first load of the list is not a missing country: say so, and retry.
  if (view === "error") {
    return (
      <div className="flex grow flex-col gap-5">
        {backLink}
        <Card>
          <TableEmpty
            title={t("loadError.title")}
            body={t("loadError.body")}
            icon={<AlertTriangle className="size-4" />}
            action={
              <Button size="sm" variant="outline" onClick={() => void countries.refetch()}>
                {t("loadError.retry")}
              </Button>
            }
          />
        </Card>
      </div>
    );
  }

  if (view === "notFound" || !country) {
    return (
      <div className="flex grow flex-col gap-5">
        {backLink}
        <Card>
          <TableEmpty title={t("notFound.title")} body={t("notFound.body")} icon={<Globe className="size-4" />} />
        </Card>
      </div>
    );
  }

  const otherName = lookupName(country, locale === "de" ? "en" : "de");
  const newCityButton = (
    <Can permission="city:create">
      <Button size="sm" className="gap-1.5" onClick={() => setCityDialog({ mode: "create" })}>
        <Plus className="size-4" />
        {tCities("new")}
      </Button>
    </Can>
  );

  return (
    <div className="flex grow flex-col gap-5">
      {backLink}

      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex flex-col gap-1">
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="font-heading text-3xl font-bold leading-tight tracking-tight">{countryName}</h1>
            <LookupStatusBadge isActive={country.isActive} />
          </div>
          <p className="text-sm text-muted-foreground">
            {otherName && otherName !== countryName ? `${otherName} · ` : ""}
            <span className="font-mono tabular-nums">
              {country.code || "–"} · {country.currencyCode || "–"}
            </span>
          </p>
        </div>
        <Can permission="country:update">
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              className="gap-1.5"
              onClick={() => setCountryDialog({ mode: "edit", country })}
            >
              <Pencil className="size-4" />
              {tCommon("edit")}
            </Button>
            <Button
              variant="outline"
              size="sm"
              className={country.isActive ? "gap-1.5 text-destructive" : "gap-1.5"}
              onClick={() => setCountryDialog({ mode: "toggle", country })}
            >
              {country.isActive ? <EyeOff className="size-4" /> : <RotateCcw className="size-4" />}
              {country.isActive ? t("deactivate.action") : t("activate.action")}
            </Button>
          </div>
        </Can>
      </div>

      <DataTable
        state={state}
        scope="country-cities"
        columns={columns}
        source={{
          mode: "client",
          rows,
          isLoading: cities.isLoading,
          isError: cities.isError,
          isForbidden: isPermissionDenied(cities.error),
          matches: (c, needle) => looseIncludes(c.nameEn ?? "", needle) || looseIncludes(c.nameDe ?? "", needle),
          filter: (c, values) => !values.status || (values.status === "active") === c.isActive,
        }}
        rowKey={(c) => c.id}
        rowLabel={(c) => lookupName(c, locale)}
        rowClassName={(c) => (c.isActive ? undefined : "opacity-60")}
        mobileCard={(c) => <CityRowCard city={c} actions={renderActions(c)} />}
        title={tCities("title")}
        actions={newCityButton}
        fields={fields}
        searchPlaceholder={tCities("searchPlaceholder")}
        empty={{
          title: tCities("emptyTitle", { country: countryName }),
          body: tCities("emptyBody", { country: countryName }),
          action: newCityButton,
          icon: <MapPin className="size-4" />,
        }}
      />

      <CountryDialogs dialog={countryDialog} onClose={() => setCountryDialog(null)} />
      <CityDialogs
        countryId={id}
        countryName={countryName}
        dialog={cityDialog}
        onClose={() => setCityDialog(null)}
      />
    </div>
  );
}
