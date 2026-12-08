"use client";

import { useEffect, useState, type ReactNode } from "react";
import { Building2, FileText, Star } from "lucide-react";
import { useTranslations } from "next-intl";

import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

export type WorkerRecordsTab = "documents" | "rating" | "agency";

/** The attention strip's "review documents" link (`lib/workers/attention.ts`). */
const DOCS_ANCHOR = "#worker-documents";

/**
 * Documents, rating and agency in one card, one tab each: three short reads an
 * admin wants one at a time, which as three stacked cards pushed everything
 * below them off the screen.
 *
 * Documents is first and the default, because it is the one with decisions on it.
 * Each tab carries what used to sit in its card's header and would otherwise be
 * hidden: the pending documents count, and a dot when the agency link waits on an
 * admin. The rating tab is absent on a settled refusal of `worker_rating:read_any`,
 * as the card was.
 *
 * The card answers `#worker-documents`: the attention strip links there, and the
 * link opens the Documents tab, whichever tab was showing.
 */
export function WorkerRecordsCard({
  documents,
  pendingDocs,
  rating,
  agency,
  agencyNeedsAdmin,
}: {
  documents: ReactNode;
  pendingDocs: number;
  /** `null` hides the tab. */
  rating: ReactNode | null;
  agency: ReactNode;
  agencyNeedsAdmin: boolean;
}) {
  const t = useTranslations("workers");
  const [tab, setTab] = useState<WorkerRecordsTab>("documents");

  // A link to the anchor opens the Documents tab — on arrival, on a hash change,
  // and on a click while the hash is already there (no `hashchange` then).
  useEffect(() => {
    const open = () => setTab("documents");
    if (window.location.hash === DOCS_ANCHOR) open();
    const onHash = () => window.location.hash === DOCS_ANCHOR && open();
    const onClick = (e: MouseEvent) => {
      const a = (e.target as Element | null)?.closest?.("a[href]");
      if (a?.getAttribute("href")?.endsWith(DOCS_ANCHOR)) open();
    };
    window.addEventListener("hashchange", onHash);
    document.addEventListener("click", onClick, true);
    return () => {
      window.removeEventListener("hashchange", onHash);
      document.removeEventListener("click", onClick, true);
    };
  }, []);

  // The tab disappearing under the admin (a refusal settling) falls back.
  const value = tab === "rating" && rating === null ? "documents" : tab;

  return (
    <Card id="worker-documents" className="scroll-mt-24">
      <Tabs value={value} onValueChange={(v) => setTab(v as WorkerRecordsTab)} className="gap-0">
        <CardHeader className="border-b pb-3">
          <TabsList variant="line">
            <TabsTrigger value="documents" className="gap-2">
              <FileText className="size-4" />
              {t("docs.title")}
              {pendingDocs > 0 ? (
                <span className="rounded-full bg-status-pending-tint px-1.5 font-mono text-[11px] leading-4 tabular-nums text-status-pending-deep">
                  {pendingDocs}
                </span>
              ) : null}
            </TabsTrigger>
            {rating !== null ? (
              <TabsTrigger value="rating" className="gap-2">
                <Star className="size-4" />
                {t("rating.title")}
              </TabsTrigger>
            ) : null}
            <TabsTrigger value="agency" className="gap-2">
              <Building2 className="size-4" />
              {t("agencyLink.title")}
              {agencyNeedsAdmin ? (
                <span
                  aria-label={t("agencyLink.needsAdmin")}
                  className="size-1.5 rounded-full bg-status-pending"
                />
              ) : null}
            </TabsTrigger>
          </TabsList>
        </CardHeader>

        <CardContent className="pt-4">
          <TabsContent value="documents">{documents}</TabsContent>
          {rating !== null ? <TabsContent value="rating">{rating}</TabsContent> : null}
          <TabsContent value="agency">{agency}</TabsContent>
        </CardContent>
      </Tabs>
    </Card>
  );
}
