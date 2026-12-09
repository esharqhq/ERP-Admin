"use client";

import { useMemo, type ReactNode } from "react";
import { useLocale, useTranslations } from "next-intl";
import type { DataColumn } from "@/components/ui/data-table/types";
import { LookupNameCell, LookupStatusBadge } from "@/components/countries/lookup-parts";
import { lookupName } from "@/lib/countries/countries";
import type { CityDto } from "@/lib/types/lookup.types";

/** Name (reading locale, the other underneath), state, actions. A city has no code. */
export function useCityColumns(actions: (c: CityDto) => ReactNode): DataColumn<CityDto>[] {
  const t = useTranslations("countries.cities");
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

/** One city below 768px: a stacked row-card. */
export function CityRowCard({ city, actions }: { city: CityDto; actions: ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col gap-2.5 px-4 py-3.5">
      <div className="flex min-w-0 items-start justify-between gap-3">
        <LookupNameCell row={city} />
        <LookupStatusBadge isActive={city.isActive} />
      </div>
      <div className="flex justify-end">{actions}</div>
    </div>
  );
}
