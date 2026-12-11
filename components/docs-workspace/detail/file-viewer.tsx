"use client";

import { useState } from "react";
import {
  CreditCard,
  ExternalLink,
  EyeOff,
  FileText,
  FlipHorizontal2,
  RefreshCw,
  RotateCw,
  TriangleAlert,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { ViewSwitch } from "@/components/ui/view-switch";
import { formatDate } from "@/components/docs-workspace/queue-cells";
import { openableFileUrl, resolveFileUrl } from "@/lib/http/files";
import {
  serverTypeName,
  sidesOf,
  viewerKind,
  type DocSide,
} from "@/lib/onboarding/doc-set";
import type { ReviewDoc } from "@/lib/types/review-doc.types";
import { cn } from "@/lib/utils";

/**
 * The file being read — the centre column, and the reason the screen is laid out
 * the way it is.
 *
 * **It grows to the screen's bottom, never to a hardcoded height.** The page and
 * its row are `flex-1` down from the dashboard's `min-h-svh` shell, so on a wide
 * screen the three columns reach the bottom of the window (before 2026-12-11 they
 * stopped halfway). This pane takes what the column leaves: `flex-1` with a 26rem
 * floor. The shell gives no definite height for a percentage to resolve against,
 * so the file sits in an absolutely placed layer that fills the box by its insets
 * — a PDF frame or an image then fills whatever height the box grew to. A
 * `calc(100svh - …)` would hardcode a header height that changes when it wraps.
 */
export function FileViewer({
  doc,
  typeLabel,
  brokenBody,
  onReload,
}: {
  doc: ReviewDoc | null;
  /**
   * The header's document-type line, when the caller's types are not the KYC set.
   *
   * ⚠ Without it the header reads `t("type.<doc.type>")` out of
   * `docsWorkspace.detail`, which holds the **seven KYC types only**. An agency
   * application's `RegistrationCertificate` and `Licence` have no key there, so
   * that caller must pass its own label rather than have two agency types added
   * to a KYC namespace.
   */
  typeLabel?: string;
  /**
   * Replaces the broken state's sentence. The default names a file missing from
   * storage and says not to retry, which is true for a durable storage key and
   * false for a caller whose URL simply expired.
   */
  brokenBody?: string;
  /**
   * Offered in the broken state, where the caller can fix it.
   *
   * ⚠ The agency-application case is why this exists: those previews are signed
   * URLs minted per read and valid about five minutes, so a viewer left open
   * stops loading and the repair is to **re-read the detail**, not to re-request
   * an image whose signature has expired (`f-05-a-application-review.md`: *"If a
   * preview 404s or 401s, re-fetch the detail."*). Absent for callers whose
   * `fileUrl` is a durable storage key, where a reload would change nothing.
   */
  onReload?: () => void;
}) {
  const t = useTranslations("docsWorkspace.detail");
  const locale = useLocale();

  const [zoom, setZoom] = useState(1);
  const [rotation, setRotation] = useState(0);
  const [broken, setBroken] = useState(false);
  /**
   * Which side of a two-sided document is showing (ID card, residence permit —
   * 2026-12-08). `broken` belongs to the side on screen, so a switch clears it, and
   * the zoom and rotation start over as they do for a new file.
   */
  const [side, setSide] = useState<DocSide>("front");

  /**
   * A new file starts fresh — carrying a 200% zoom from the last document over to
   * this one shows an admin the middle of a page they have not seen the top of.
   *
   * Adjusted **during render** rather than in an effect: React re-runs the
   * component immediately with the new values, so nothing is ever painted at the
   * previous file's zoom and then corrected.
   */
  const [shownId, setShownId] = useState(doc?.id ?? null);
  if ((doc?.id ?? null) !== shownId) {
    setShownId(doc?.id ?? null);
    setZoom(1);
    setRotation(0);
    setBroken(false);
    setSide("front");
  }

  /**
   * ⚠ **A second tracker, and it clears `broken` only.**
   *
   * A re-signed URL arrives with the **same document id**, so the reset above
   * never fires for it — which would leave `broken` true after `onReload` had
   * fetched a working URL, and the admin would click Reload and watch nothing
   * happen. It cannot be folded into the comparison above either: every detail
   * read mints fresh URLs, so a review verb's cache write changes `fileUrl` on
   * every document and would throw away the zoom on the scan being read.
   *
   * A no-op for a caller whose `fileUrl` is durable — a storage key, or the
   * unsigned, non-expiring link KYC and worker documents answer.
   */
  const [shownUrl, setShownUrl] = useState(doc?.fileUrl ?? null);
  if ((doc?.fileUrl ?? null) !== shownUrl) {
    setShownUrl(doc?.fileUrl ?? null);
    setBroken(false);
  }

  if (!doc) {
    return (
      <Frame>
        <Empty
          icon={<FileText className="size-5" />}
          title={t("viewerNoneTitle")}
          body={t("viewerNoneBody")}
        />
      </Frame>
    );
  }

  /**
   * The file on screen. Every check below runs on **this side's** name and link:
   * the back is its own upload, so a `.pdf` front says nothing about the back.
   */
  const files = sidesOf(doc);
  const file = files.find((f) => f.side === side) ?? files[0];
  const kind = viewerKind(file.fileName, file.fileUrl);
  const url = resolveFileUrl(file.fileUrl);
  // "Open original" leaves the panel's frame, so an uploaded `.html` or `.svg`
  // key would run as a page on the API origin (`openableFileUrl`).
  const originalUrl = openableFileUrl(url);
  /**
   * Zoom and rotate exist for an image and not for a PDF. A PDF renders inside
   * the browser's own viewer, which owns its zoom and cannot be driven from
   * outside it — the controls would be furniture that does nothing. The design
   * draws them on a PDF; drawing dead buttons is the worse of the two errors.
   */
  const canTransform = kind === "image" && !broken;

  return (
    <Frame>
      <header className="flex h-[50px] shrink-0 items-center gap-2.5 border-b border-border/60 px-3.5">
        <div className="flex min-w-0 flex-1 flex-col gap-px">
          <span className="truncate text-[13.5px] font-semibold leading-tight">
            {typeLabel ??
              serverTypeName(doc.typeName, locale) ??
              t(`type.${doc.type ?? "Other"}` as "type.Passport")}
          </span>
          <span className="flex min-w-0 items-baseline gap-2">
            <span
              className="truncate font-mono text-[10.5px] text-muted-foreground"
              title={file.fileName ?? undefined}
            >
              {file.fileName ?? "—"}
            </span>
            <span className="shrink-0 text-[10.5px] text-ink-soft">
              {t("uploadedOn", { date: formatDate(doc.createdAt, locale) })}
            </span>
          </span>
        </div>

        {/* Only when there is a back: a one-sided document, or one uploaded before
            2026-12-08, has nothing to switch to. */}
        {files.length > 1 && (
          <ViewSwitch<DocSide>
            label={t("sideSwitch")}
            value={file.side}
            items={[
              { key: "front", label: t("sideFront"), Icon: CreditCard },
              { key: "back", label: t("sideBack"), Icon: FlipHorizontal2 },
            ]}
            onChange={(next) => {
              setSide(next);
              setZoom(1);
              setRotation(0);
              setBroken(false);
            }}
          />
        )}

        {canTransform && (
          <div className="flex shrink-0 items-center gap-0.5 rounded-[9px] bg-muted p-0.5">
            <IconStep
              label={t("zoomOut")}
              onClick={() => setZoom((z) => Math.max(0.5, +(z - 0.25).toFixed(2)))}
              disabled={zoom <= 0.5}
            >
              <ZoomOut className="size-[15px]" />
            </IconStep>
            <span className="min-w-[38px] text-center font-mono text-[11.5px] tabular-nums">
              {Math.round(zoom * 100)}%
            </span>
            <IconStep
              label={t("zoomIn")}
              onClick={() => setZoom((z) => Math.min(3, +(z + 0.25).toFixed(2)))}
              disabled={zoom >= 3}
            >
              <ZoomIn className="size-[15px]" />
            </IconStep>
            <span aria-hidden className="mx-0.5 h-4 w-px bg-border" />
            <IconStep
              label={t("rotate")}
              onClick={() => setRotation((r) => (r + 90) % 360)}
            >
              <RotateCw className="size-[15px]" />
            </IconStep>
          </div>
        )}

        {originalUrl && (
          <Button
            variant="outline"
            size="sm"
            nativeButton={false}
            className="h-[30px] shrink-0 gap-1.5 rounded-[9px] px-2.5 text-[12.5px]"
            render={<a href={originalUrl} target="_blank" rel="noreferrer" />}
          >
            <ExternalLink className="size-3.5" />
            {t("openOriginal")}
          </Button>
        )}
      </header>

      {/*
        Grows with the column; `min-h` keeps a one-page scan from collapsing to
        nothing. An explicit min-height also stops the file's own size from
        stretching the box: a long scan scrolls inside it instead.
      */}
      <div className="scrollbar-slim relative flex min-h-[26rem] flex-1 items-center justify-center overflow-auto bg-muted/60 p-4">
        {broken || !url ? (
          <Empty
            icon={<TriangleAlert className="size-5" />}
            title={t("viewerBrokenTitle")}
            body={brokenBody ?? t("viewerBrokenBody")}
            action={
              onReload ? (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={onReload}
                  className="mt-1 gap-1.5"
                >
                  <RefreshCw className="size-3.5" />
                  {t("reloadPreview")}
                </Button>
              ) : undefined
            }
          />
        ) : kind === "unsupported" ? (
          <Empty
            icon={<EyeOff className="size-5" />}
            title={t("viewerUnsupportedTitle")}
            body={t("viewerUnsupportedBody")}
          />
        ) : kind === "image" ? (
          <div className="absolute inset-4 flex items-center justify-center">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={url}
              alt={file.fileName ?? ""}
              onError={() => setBroken(true)}
              style={{
                transform: `scale(${zoom}) rotate(${rotation}deg)`,
                transformOrigin: "center",
              }}
              className="max-h-full max-w-full object-contain shadow-lg transition-transform"
            />
          </div>
        ) : (
          /*
            An iframe cannot report a cross-origin load failure, so a missing PDF
            shows the browser's own error inside this frame rather than the panel
            above. Accepted rather than papered over: the alternative is a
            probe-then-render that delays every good file to catch a rare bad one,
            and "Open original" is beside it either way.
          */
          <iframe
            src={url}
            title={file.fileName ?? t("filesTitle")}
            className="absolute inset-4 h-[calc(100%-2rem)] w-[calc(100%-2rem)] rounded-md bg-card shadow-lg"
          />
        )}
      </div>
    </Frame>
  );
}

function Frame({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-w-0 flex-1 flex-col overflow-hidden rounded-xl bg-card shadow-card ring-1 ring-foreground/10">
      {children}
    </div>
  );
}

function Empty({
  icon,
  title,
  body,
  action,
}: {
  icon: React.ReactNode;
  title: string;
  body: string;
  /** A repair the caller can offer — today only the broken state's Reload. */
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center gap-2 px-6 py-16 text-center">
      <span className="flex size-10 items-center justify-center rounded-full bg-card text-muted-foreground ring-1 ring-foreground/10">
        {icon}
      </span>
      <p className="text-sm font-semibold">{title}</p>
      <p className="max-w-sm text-sm text-muted-foreground text-pretty">{body}</p>
      {action}
    </div>
  );
}

function IconStep({
  label,
  onClick,
  disabled,
  children,
}: {
  label: string;
  onClick: () => void;
  disabled?: boolean;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      disabled={disabled}
      className={cn(
        "flex size-7 items-center justify-center rounded-[7px] transition-colors",
        disabled
          ? "text-muted-foreground/40"
          : "text-foreground/80 hover:bg-card hover:text-foreground",
      )}
    >
      {children}
    </button>
  );
}
