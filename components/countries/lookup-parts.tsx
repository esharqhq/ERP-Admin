"use client";

import type { ReactNode } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { lookupName } from "@/lib/countries/countries";

/** The one badge per row, for a country or a city. */
export function LookupStatusBadge({ isActive }: { isActive: boolean }) {
  const t = useTranslations("countries");
  return isActive ? (
    <Badge tone="success">{t("status.active")}</Badge>
  ) : (
    <Badge tone="neutral">{t("status.inactive")}</Badge>
  );
}

/**
 * The name in the reading locale, the other language underneath — as on the
 * nationality and skills screens. A missing name is the dash.
 */
export function LookupNameCell({ row }: { row: { nameDe: string | null; nameEn: string | null } }) {
  const locale = useLocale();
  const name = lookupName(row, locale);
  const other = lookupName(row, locale === "de" ? "en" : "de");
  return (
    <div className="flex min-w-0 flex-col gap-px">
      {name ? (
        <span className="truncate font-medium">{name}</span>
      ) : (
        <span className="text-muted-foreground">–</span>
      )}
      <span className="truncate text-xs text-muted-foreground">{other || "–"}</span>
    </div>
  );
}

/** Mirrors the `Field` in `components/nationalities/nationality-form-dialog.tsx`. */
export function LookupField({
  label,
  required,
  hint,
  problem,
  children,
}: {
  label: string;
  required?: boolean;
  hint?: string;
  problem?: string | null;
  children: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <Label>
        {label}
        {required ? (
          <span aria-hidden className="text-destructive">
            *
          </span>
        ) : null}
      </Label>
      {children}
      {problem ? (
        <p className="text-[11px] text-destructive">{problem}</p>
      ) : hint ? (
        <p className="text-[11px] text-muted-foreground">{hint}</p>
      ) : null}
    </div>
  );
}
