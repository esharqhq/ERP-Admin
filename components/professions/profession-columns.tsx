"use client";

import { useMemo, type ReactNode } from "react";
import { useLocale, useTranslations } from "next-intl";

import { Badge } from "@/components/ui/badge";
import type { DataColumn } from "@/components/ui/data-table/types";
import { professionSwatch } from "@/lib/professions/color";
import { compareProfessions } from "@/lib/professions/order";
import { professionLabel, type ProfessionDto } from "@/lib/types/profession.types";

/**
 * The skill's own colour. It is data, not a theme colour, so it is the one inline
 * style on this screen (as `PropertyCategoryDot`), and only ever a value that
 * passed `professionSwatch`.
 */
export function ProfessionSwatch({ color }: { color: string | null | undefined }) {
  return (
    <span
      aria-hidden
      className="inline-block size-2.5 shrink-0 rounded-full"
      style={{ background: professionSwatch(color) }}
    />
  );
}

/** The one badge per row. */
export function ProfessionStatusBadge({ profession }: { profession: ProfessionDto }) {
  const t = useTranslations("professions");
  return profession.isActive ? (
    <Badge tone="success">{t("status.active")}</Badge>
  ) : (
    <Badge tone="neutral">{t("status.inactive")}</Badge>
  );
}

/**
 * Four data columns and the actions: the whole `ProfessionDto` but `id`.
 *
 * The name is the locked identity column: in the reading locale, because the
 * German screen should read German labels in German order (`compareProfessions`,
 * `profession-fnd1-retrofit.md` §3.1). The other language's label is the second
 * line, so an admin sees both names a worker or owner might read.
 *
 * `actions` arrives as an argument, as in `useAgencyColumns`: its buttons open
 * dialogs that the page owns.
 */
export function useProfessionColumns(
  actions: (profession: ProfessionDto) => ReactNode,
): DataColumn<ProfessionDto>[] {
  const t = useTranslations("professions");
  const locale = useLocale();
  const otherLocale = locale === "de" ? "en" : "de";

  return useMemo(
    () => [
      {
        id: "name",
        label: t("columns.name"),
        locked: true,
        className: "min-w-[220px]",
        cell: (p) => (
          <div className="flex min-w-0 items-center gap-2">
            <ProfessionSwatch color={p.color} />
            <div className="flex min-w-0 flex-col gap-px">
              {/* ⚠ `nameEn`/`nameDe`, never `name` — the FND-1 rename. */}
              <span className="truncate font-medium">{professionLabel(p, locale)}</span>
              <span className="truncate text-xs text-muted-foreground">
                {professionLabel(p, otherLocale)}
              </span>
            </div>
          </div>
        ),
        compare: (a, b) => compareProfessions(a, b, locale),
      },
      {
        id: "code",
        label: t("columns.code"),
        className: "w-[180px]",
        cell: (p) => <span className="font-mono text-sm">{p.code}</span>,
        compare: (a, b) => a.code.localeCompare(b.code),
      },
      {
        id: "description",
        label: t("columns.description"),
        className: "max-w-[360px]",
        cell: (p) =>
          p.description ? (
            <span className="block truncate text-sm text-muted-foreground" title={p.description}>
              {p.description}
            </span>
          ) : (
            <span className="text-muted-foreground">–</span>
          ),
      },
      {
        id: "status",
        label: t("columns.status"),
        className: "w-[120px]",
        cell: (p) => <ProfessionStatusBadge profession={p} />,
        // Active first in ascending order.
        compare: (a, b) => Number(b.isActive) - Number(a.isActive),
      },
      {
        id: "actions",
        label: t("columns.actions"),
        className: "w-[96px]",
        align: "right",
        cell: (p) => actions(p),
      },
    ],
    [t, locale, otherLocale, actions],
  );
}

/**
 * One skill below 768px: a stacked row-card, never a scrolling table. Identity
 * (swatch, name, code) opposite the one badge, actions underneath.
 */
export function ProfessionRowCard({
  profession,
  actions,
}: {
  profession: ProfessionDto;
  actions: ReactNode;
}) {
  const locale = useLocale();
  return (
    <div className="flex min-w-0 flex-col gap-2.5 px-4 py-3.5">
      <div className="flex min-w-0 items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2">
          <ProfessionSwatch color={profession.color} />
          <div className="flex min-w-0 flex-col gap-px">
            <span className="truncate font-medium">{professionLabel(profession, locale)}</span>
            <span className="truncate font-mono text-xs text-muted-foreground">
              {profession.code}
            </span>
          </div>
        </div>
        <ProfessionStatusBadge profession={profession} />
      </div>
      {profession.description ? (
        <p className="line-clamp-2 text-sm text-muted-foreground">{profession.description}</p>
      ) : null}
      <div className="flex justify-end">{actions}</div>
    </div>
  );
}
