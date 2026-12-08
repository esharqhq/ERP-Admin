"use client";

import { useEffect, useState, type ReactNode } from "react";

import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";

export interface CardTab {
  value: string;
  label: string;
  icon: ReactNode;
  /**
   * What would otherwise hide behind an unopened tab: a count (`count` + `tone`)
   * or a dot (`dot`). The tab's `aria-label` carries it for a screen reader.
   */
  marker?: { count?: number; dot?: boolean; tone: "warning" | "danger"; label: string } | null;
  content: ReactNode;
}

const COUNT_TONE = {
  warning: "bg-status-pending-tint text-status-pending-deep",
  danger: "bg-status-cancelled-tint text-status-cancelled-deep",
} as const;

const DOT_TONE = {
  warning: "bg-status-pending",
  danger: "bg-status-cancelled",
} as const;

/**
 * Several short reads in one card, one tab each, for a detail page's side column:
 * stacked as cards they pushed everything below them off the screen. The tab bar
 * is the shifts card's (`line` variant in the header).
 *
 * The first tab opens by default. `anchor` makes the card answer a link: on
 * arrival, on a hash change, and on a click while the hash is already there (no
 * `hashchange` then), it opens `anchor.tab`.
 */
export function TabbedCard({
  tabs,
  anchor,
}: {
  tabs: CardTab[];
  anchor?: { id: string; tab: string };
}) {
  const [tab, setTab] = useState<string | null>(null);

  // By value: callers pass a fresh object each render.
  const anchorId = anchor?.id;
  const anchorTab = anchor?.tab;
  useEffect(() => {
    if (!anchorId || !anchorTab) return;
    const hash = `#${anchorId}`;
    const open = () => setTab(anchorTab);
    if (window.location.hash === hash) open();
    const onHash = () => window.location.hash === hash && open();
    const onClick = (e: MouseEvent) => {
      const a = (e.target as Element | null)?.closest?.("a[href]");
      if (a?.getAttribute("href")?.endsWith(hash)) open();
    };
    window.addEventListener("hashchange", onHash);
    document.addEventListener("click", onClick, true);
    return () => {
      window.removeEventListener("hashchange", onHash);
      document.removeEventListener("click", onClick, true);
    };
  }, [anchorId, anchorTab]);

  if (tabs.length === 0) return null;
  // A tab disappearing under the admin (a refusal settling) falls back to the first.
  const value = tab && tabs.some((t) => t.value === tab) ? tab : tabs[0].value;

  return (
    <Card id={anchor?.id} className={anchor ? "scroll-mt-24" : undefined}>
      <Tabs value={value} onValueChange={(v) => setTab(String(v))} className="gap-0">
        <CardHeader className="border-b pb-3">
          <TabsList variant="line">
            {tabs.map((t) => (
              <TabsTrigger
                key={t.value}
                value={t.value}
                className="gap-2"
                aria-label={t.marker ? `${t.label} · ${t.marker.label}` : undefined}
              >
                {t.icon}
                {t.label}
                {t.marker?.count ? (
                  <span
                    className={cn(
                      "rounded-full px-1.5 font-mono text-[11px] leading-4 tabular-nums",
                      COUNT_TONE[t.marker.tone],
                    )}
                  >
                    {t.marker.count}
                  </span>
                ) : t.marker?.dot ? (
                  <span className={cn("size-1.5 rounded-full", DOT_TONE[t.marker.tone])} />
                ) : null}
              </TabsTrigger>
            ))}
          </TabsList>
        </CardHeader>

        <CardContent className="pt-4">
          {tabs.map((t) => (
            <TabsContent key={t.value} value={t.value}>
              {t.content}
            </TabsContent>
          ))}
        </CardContent>
      </Tabs>
    </Card>
  );
}
