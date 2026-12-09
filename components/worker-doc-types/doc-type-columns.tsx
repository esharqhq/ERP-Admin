"use client";

import { useMemo, type ReactNode } from "react";
import { Lock } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";

import { Badge } from "@/components/ui/badge";
import type { DataColumn } from "@/components/ui/data-table/types";
import { docTypeName } from "@/lib/worker-doc-types/doc-type";
import type { WorkerDocTypeDto } from "@/lib/types/worker-doc-type.types";

/** The one badge per row: the state. */
export function DocTypeStatusBadge({ type }: { type: WorkerDocTypeDto }) {
  const t = useTranslations("docTypes");
  return type.isActive ? (
    <Badge tone="success">{t("status.active")}</Badge>
  ) : (
    <Badge tone="neutral">{t("status.inactive")}</Badge>
  );
}

function groupLabel(t: ReturnType<typeof useTranslations<"docTypes">>, group: string): string {
  return group === "Identity" || group === "Other" ? t(`group.${group}`) : group;
}

/**
 * Whether submit asks for it. An identity type answers `isRequired: false` on its
 * own, yet one of the three is always required — so the cell says that instead.
 */
function RequiredCell({ type }: { type: WorkerDocTypeDto }) {
  const t = useTranslations("docTypes");
  if (type.group === "Identity") {
    return <span className="text-sm text-muted-foreground">{t("required.identity")}</span>;
  }
  return type.isRequired ? (
    <span className="text-sm font-medium">{t("required.yes")}</span>
  ) : (
    <span className="text-sm text-muted-foreground">{t("required.no")}</span>
  );
}

function NameCell({ type }: { type: WorkerDocTypeDto }) {
  const t = useTranslations("docTypes");
  const locale = useLocale();
  const other = locale === "de" ? "en" : "de";
  return (
    <div className="flex min-w-0 flex-col gap-px">
      <span className="flex min-w-0 items-center gap-1.5">
        <span className="truncate font-medium">{docTypeName(type, locale) || "–"}</span>
        {type.isLocked ? (
          <Lock
            className="size-3 shrink-0 text-muted-foreground"
            aria-label={t("lockedHint")}
          >
            <title>{t("lockedHint")}</title>
          </Lock>
        ) : null}
      </span>
      <span className="truncate text-xs text-muted-foreground">{docTypeName(type, other) || "–"}</span>
    </div>
  );
}

/**
 * Name (locked, the other language under it), group, sides, required, state,
 * actions. Kept in the server's order — identity first, "Other document" last —
 * which is the order the worker's app shows; sorting by a column is still offered.
 */
export function useDocTypeColumns(
  actions: (row: WorkerDocTypeDto) => ReactNode,
): DataColumn<WorkerDocTypeDto>[] {
  const t = useTranslations("docTypes");
  const locale = useLocale();

  return useMemo(
    () => [
      {
        id: "name",
        label: t("columns.name"),
        locked: true,
        className: "min-w-[240px]",
        cell: (row) => <NameCell type={row} />,
        compare: (a, b) => docTypeName(a, locale).localeCompare(docTypeName(b, locale), locale),
      },
      {
        id: "group",
        label: t("columns.group"),
        className: "w-[120px]",
        cell: (row) => <span className="text-sm">{groupLabel(t, row.group)}</span>,
        compare: (a, b) => String(a.group).localeCompare(String(b.group)),
      },
      {
        id: "sides",
        label: t("columns.sides"),
        className: "w-[170px]",
        cell: (row) => (
          <span className="text-sm">{row.sides === 2 ? t("sides.two") : t("sides.one")}</span>
        ),
        compare: (a, b) => a.sides - b.sides,
      },
      {
        id: "required",
        label: t("columns.required"),
        className: "w-[200px]",
        cell: (row) => <RequiredCell type={row} />,
        compare: (a, b) => Number(b.isRequired) - Number(a.isRequired),
      },
      {
        id: "status",
        label: t("columns.status"),
        className: "w-[130px]",
        cell: (row) => <DocTypeStatusBadge type={row} />,
        compare: (a, b) => Number(b.isActive) - Number(a.isActive),
      },
      {
        id: "actions",
        label: t("columns.actions"),
        className: "w-[96px]",
        align: "right",
        cell: (row) => actions(row),
      },
    ],
    [t, locale, actions],
  );
}

/** One type below 768px: a stacked row-card, never a scrolling table. */
export function DocTypeRowCard({ type, actions }: { type: WorkerDocTypeDto; actions: ReactNode }) {
  const t = useTranslations("docTypes");
  return (
    <div className="flex min-w-0 flex-col gap-2.5 px-4 py-3.5">
      <div className="flex min-w-0 items-start justify-between gap-3">
        <NameCell type={type} />
        <DocTypeStatusBadge type={type} />
      </div>
      <div className="flex items-center justify-between gap-3 text-xs text-muted-foreground">
        <span>
          {groupLabel(t, type.group)} · {type.sides === 2 ? t("sides.two") : t("sides.one")}
        </span>
        {actions}
      </div>
    </div>
  );
}
