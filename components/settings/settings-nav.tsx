"use client"

import { Link } from "@/i18n/navigation";
import { usePathname } from "next/navigation"
import { useLocale, useTranslations } from "next-intl"
import { Settings, UserCog, ShieldCheck, Briefcase, Tag, Flag, FileStack, CalendarClock, Globe } from "lucide-react"
import { useCurrentPermissions } from "@/hooks/use-current-permissions"
import { Skeleton } from "@/components/ui/skeleton"
import { cn } from "@/lib/utils"
import { SETTINGS_PAGES, canOpenSettingsPage } from "@/lib/settings/settings-pages"

/** The sub-nav's icon per page. Pages, order and gates live in `lib/settings/settings-pages.ts`. */
const ICONS: Record<string, React.ElementType> = {
  "/dashboard/settings": Settings,
  "/dashboard/settings/admins": UserCog,
  "/dashboard/settings/professions": Briefcase,
  "/dashboard/settings/property-categories": Tag,
  "/dashboard/settings/nationalities": Flag,
  "/dashboard/settings/document-types": FileStack,
  "/dashboard/settings/countries": Globe,
  "/dashboard/settings/availability": CalendarClock,
  "/dashboard/settings/audit": ShieldCheck,
}

const NAV_ITEMS = SETTINGS_PAGES.filter((p) => p.inNav && p.labelKey)

export function SettingsNav() {
  const rawPathname = usePathname()
  const locale = useLocale()
  const pathname = rawPathname.replace(`/${locale}`, "") || "/"
  const { permissions } = useCurrentPermissions()
  const t = useTranslations("nav")

  // Fail CLOSED on cold start (null) so a limited admin never flashes settings
  // tabs they can't open; a refresh hydrates the set from cache, so null is
  // rare and rendered as a short skeleton below.

  if (permissions === null) {
    return (
      <nav className="flex flex-row flex-nowrap gap-1 md:flex-col md:gap-0.5">
        {Array.from({ length: 4 }).map((_, i) => (
          <Skeleton key={i} className="h-9 w-full rounded-md" />
        ))}
      </nav>
    )
  }

  return (
    <nav className="flex flex-row flex-nowrap gap-1 overflow-x-auto md:flex-col md:gap-0.5 md:overflow-x-visible">
      {NAV_ITEMS.filter((item) => canOpenSettingsPage(item, permissions)).map((item) => {
        const Icon = ICONS[item.href] ?? Settings
        const isActive = item.exact
          ? pathname === item.href
          : pathname.startsWith(item.href)
        return (
          <Link
            key={item.href}
            href={item.href}
            className={cn(
              "relative flex h-9 shrink-0 items-center gap-2.5 rounded-md px-2.5 text-[13px] font-medium transition-colors",
              "text-muted-foreground hover:bg-accent/60 hover:text-foreground",
              "[&_svg]:size-[18px] [&_svg]:opacity-75",
              isActive && "bg-primary/10 text-primary font-semibold [&_svg]:opacity-100",
              isActive && "md:before:absolute md:before:left-0 md:before:top-1/2 md:before:-translate-y-1/2 md:before:h-5 md:before:w-[3px] md:before:rounded-r-full md:before:bg-primary",
            )}
          >
            <Icon />
            <span>{t(item.labelKey as string)}</span>
          </Link>
        )
      })}
    </nav>
  )
}
