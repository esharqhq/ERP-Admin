"use client";

import { useMemo, type ReactNode } from "react";
import { useLocale, useTranslations } from "next-intl";
import type { DataColumn } from "@/components/ui/data-table/types";
import { LookupNameCell, LookupStatusBadge } from "@/components/countries/lookup-parts";
import { lookupName } from "@/lib/countries/countries";
import type { CountryDto } from "@/lib/types/lookup.types";

/**
 * Name (reading locale, the other underneath), code, currency, state, actions.
 * `actions` arrives as an argument: its buttons open dialogs the page owns.
 */
export function useCountryColumns(actions: (c: CountryDto) => ReactNode): DataColumn<CountryDto>[] {
  const t = useTranslations("countries");
  const locale = useLocale();

  return useMemo(
    () => [
      {
        id: "name",
        label: t("columns.name"),
        locked: true,
        className: "min-w-[220px]",
        cell: (c) => <LookupNameCell row={c} />,
        compare: (a, b) =>
          lookupName(a, locale).localeCompare(lookupName(b, locale), locale, { sensitivity: "base" }),
      },
      {
        id: "code",
        label: t("columns.code"),
        className: "w-[110px]",
        cell: (c) => <span className="font-mono text-sm">{c.code || "–"}</span>,
        compare: (a, b) => (a.code ?? "").localeCompare(b.code ?? ""),
      },
      {
        id: "currency",
        label: t("columns.currency"),
        className: "w-[120px]",
        cell: (c) => <span className="font-mono text-sm">{c.currencyCode || "–"}</span>,
        compare: (a, b) => (a.currencyCode ?? "").localeCompare(b.currencyCode ?? ""),
      },
      {
        id: "status",
        label: t("columns.status"),
        className: "w-[120px]",
        cell: (c) => <LookupStatusBadge isActive={c.isActive} />,
        compare: (a, b) => Number(b.isActive) - Number(a.isActive),
      },
      {
        id: "actions",
        label: t("columns.actions"),
        className: "w-[96px]",
        align: "right",
        cell: (c) => actions(c),
      },
    ],
    [t, locale, actions],
  );
}

/** One country below 768px: a stacked row-card, never a scrolling table. */
export function CountryRowCard({ country, actions }: { country: CountryDto; actions: ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col gap-2.5 px-4 py-3.5">
      <div className="flex min-w-0 items-start justify-between gap-3">
        <div className="flex min-w-0 flex-col gap-1">
          <LookupNameCell row={country} />
          <span className="font-mono text-xs text-muted-foreground tabular-nums">
            {country.code || "–"} · {country.currencyCode || "–"}
          </span>
        </div>
        <LookupStatusBadge isActive={country.isActive} />
      </div>
      <div className="flex justify-end">{actions}</div>
    </div>
  );
}
