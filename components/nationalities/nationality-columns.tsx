"use client";

import { useMemo, type ReactNode } from "react";
import { useLocale, useTranslations } from "next-intl";

import { Badge } from "@/components/ui/badge";
import type { DataColumn } from "@/components/ui/data-table/types";
import { compareNationalities, nationalityName } from "@/lib/nationalities/nationality";
import type { NationalityDto } from "@/lib/types/nationality.types";

/** The one badge per row. */
export function NationalityStatusBadge({ nationality }: { nationality: NationalityDto }) {
  const t = useTranslations("nationalities");
  return nationality.isActive ? (
    <Badge tone="success">{t("status.active")}</Badge>
  ) : (
    <Badge tone="neutral">{t("status.inactive")}</Badge>
  );
}

/** A name, or the dash for an empty cell. */
function NameOrDash({ value, className }: { value: string; className?: string }) {
  return value ? (
    <span className={className}>{value}</span>
  ) : (
    <span className="text-muted-foreground">–</span>
  );
}

/**
 * The name in the reading locale (locked, with the other language underneath, as
 * on the skills screen), the code, the state and the actions. `actions` arrives as
 * an argument: its buttons open dialogs the page owns.
 */
export function useNationalityColumns(
  actions: (n: NationalityDto) => ReactNode,
): DataColumn<NationalityDto>[] {
  const t = useTranslations("nationalities");
  const locale = useLocale();
  const otherLocale = locale === "de" ? "en" : "de";

  return useMemo(
    () => [
      {
        id: "name",
        label: t("columns.name"),
        locked: true,
        className: "min-w-[220px]",
        cell: (n) => (
          <div className="flex min-w-0 flex-col gap-px">
            <NameOrDash value={nationalityName(n, locale)} className="truncate font-medium" />
            <span className="truncate text-xs text-muted-foreground">
              {nationalityName(n, otherLocale) || "–"}
            </span>
          </div>
        ),
        compare: (a, b) => compareNationalities(a, b, locale),
      },
      {
        id: "code",
        label: t("columns.code"),
        className: "w-[140px]",
        cell: (n) => <span className="font-mono text-sm">{n.code}</span>,
        compare: (a, b) => a.code.localeCompare(b.code),
      },
      {
        id: "status",
        label: t("columns.status"),
        className: "w-[120px]",
        cell: (n) => <NationalityStatusBadge nationality={n} />,
        compare: (a, b) => Number(b.isActive) - Number(a.isActive),
      },
      {
        id: "actions",
        label: t("columns.actions"),
        className: "w-[96px]",
        align: "right",
        cell: (n) => actions(n),
      },
    ],
    [t, locale, otherLocale, actions],
  );
}

/** One entry below 768px: a stacked row-card, never a scrolling table. */
export function NationalityRowCard({
  nationality,
  actions,
}: {
  nationality: NationalityDto;
  actions: ReactNode;
}) {
  const locale = useLocale();
  return (
    <div className="flex min-w-0 flex-col gap-2.5 px-4 py-3.5">
      <div className="flex min-w-0 items-start justify-between gap-3">
        <div className="flex min-w-0 flex-col gap-px">
          <NameOrDash value={nationalityName(nationality, locale)} className="truncate font-medium" />
          <span className="truncate font-mono text-xs text-muted-foreground">{nationality.code}</span>
        </div>
        <NationalityStatusBadge nationality={nationality} />
      </div>
      <div className="flex justify-end">{actions}</div>
    </div>
  );
}
