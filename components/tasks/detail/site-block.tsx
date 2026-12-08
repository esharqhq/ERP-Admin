"use client";

import dynamic from "next/dynamic";
import { ExternalLink, MapPinOff } from "lucide-react";
import { useTranslations } from "next-intl";
import { Skeleton } from "@/components/ui/skeleton";
import { mapLink, type SiteFact } from "@/lib/tasks/detail/site-location";

// The read-only Leaflet map the property page uses. Client-only: leaflet touches
// `window` while its module is evaluating.
const LocationMap = dynamic(
  () => import("@/components/properties/location-map").then((m) => m.LocationMap),
  { ssr: false, loading: () => <Skeleton className="h-full w-full" /> },
);

/**
 * Where the job is (task-lifecycle.md §0l): the pin check-in tests, the street when
 * there is a real one, and a link out. Drawn like the instructions box beside it.
 *
 * Renders nothing for a day with no location unless it is a walk-in order: an order
 * filed without one is refused at every check-in (`geofence_target_missing`), and
 * that is worth saying; an ordinary booking's header already names its property.
 */
export function SiteBlock({ site, walkIn }: { site: SiteFact; walkIn: boolean | null }) {
  const t = useTranslations("tasks.detail.site");
  if (site.kind === "none" && walkIn !== true) return null;

  return (
    <div className="flex flex-col gap-3 rounded-xl bg-muted/40 p-3 ring-1 ring-inset ring-border sm:flex-row">
      {site.kind === "point" ? (
        <div className="h-36 w-full shrink-0 overflow-hidden rounded-lg ring-1 ring-border sm:w-64">
          <LocationMap value={{ lat: site.point.lat, long: site.point.lng }} readOnly className="h-full w-full" />
        </div>
      ) : null}

      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <span className="overline-label text-muted-foreground">{t("title")}</span>

        {site.kind === "point" ? (
          <>
            {site.address ? <span className="text-[13px] font-semibold">{site.address}</span> : null}
            <span className="font-mono text-[12px] tabular-nums">
              {site.point.lat.toFixed(6)}, {site.point.lng.toFixed(6)}
            </span>
            <span className="text-[11px] text-muted-foreground">{t("checkinPoint")}</span>
            <a
              href={mapLink(site.point)}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-1 inline-flex w-fit items-center gap-1 text-[12px] font-medium text-primary hover:underline"
            >
              {t("openMap")}
              <ExternalLink className="size-3.5" />
            </a>
          </>
        ) : site.kind === "addressOnly" ? (
          <>
            <span className="text-[13px] font-semibold">{site.address}</span>
            <span className="text-[11px] text-muted-foreground">{t("noPoint")}</span>
          </>
        ) : (
          <span className="flex items-center gap-1.5 text-[13px] text-status-cancelled-deep">
            <MapPinOff className="size-3.5 shrink-0" />
            {t("none")}
          </span>
        )}
      </div>
    </div>
  );
}
