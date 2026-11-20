"use client";

import type { ReactNode } from "react";
import { useLocale, useTranslations } from "next-intl";

import { adminNoteLabelKey, isAdminGrant } from "@/lib/skill-requests/display";
import { formatDay } from "@/lib/ui/relative-time";
import type { SkillRequestDto } from "@/lib/types/skill-request.types";

/**
 * The claim itself — what the worker asked for and everything either side has said
 * about it since.
 *
 * ⚠ **`adminNote` is labelled by status and origin, never generically.** It is the
 * admin's *question* while `InfoRequested`, the *rejection reason* once `Rejected`,
 * and the *grant's reason* on a row an admin gave. `adminNoteLabelKey` owns that
 * rule, and returns `null` where the field means none of them — notably a worker's
 * own `Approved` request, which still carries the last question asked — in which
 * case it is not rendered at all.
 *
 * ⚠ **A granted row is not a claim** (f-06-a §9.4): nobody claimed years, wrote a
 * note or asked on a date. So it says "The grant", drops the years row instead of
 * printing "Not given", and dates the row as given rather than requested.
 *
 * ⚠ **No certificate.** Deliberate: the worker app is not building the upload, so
 * the field is `null` in practice and nothing in this feature renders it. The
 * decision on the request is itself the verdict on any certificate.
 *
 * A null field is omitted rather than printed blank — a labelled empty row reads as
 * data that failed to load rather than as something nobody wrote.
 */
export function ClaimPanel({ request }: { request: SkillRequestDto }) {
  const t = useTranslations("skillRequests.claim");
  const locale = useLocale();

  const noteLabel = adminNoteLabelKey(request);
  const granted = isAdminGrant(request.origin);

  return (
    <div className="flex flex-col gap-3.5">
      <span className="text-[11px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">
        {granted ? t("grantHeading") : t("heading")}
      </span>

      <dl className="flex flex-col gap-2.5">
        <Fact label={t("skill")}>
          <span className="font-medium">
            {locale === "de" ? request.professionNameDe : request.professionNameEn}
          </span>
        </Fact>

        {granted ? (
          <Fact label={t("origin")}>{t("originAdmin")}</Fact>
        ) : (
          <Fact label={t("claimedYears")}>
            {/* ⚠ `0` is a real answer — "no years yet" — and must print as 0, so the
                null check is explicit rather than a falsy one. */}
            {request.claimedYears === null ? t("yearsUnknown") : request.claimedYears}
          </Fact>
        )}

        <Fact label={granted ? t("given") : t("requested")}>
          {formatDay(request.createdAt, locale)}
        </Fact>

        {request.workerNote && (
          <Fact label={t("workerNote")} prose>
            {request.workerNote}
          </Fact>
        )}

        {noteLabel && request.adminNote && (
          <Fact label={t(noteLabel)} prose>
            {request.adminNote}
          </Fact>
        )}

        {request.workerResponse && (
          <Fact label={t("workerResponse")} prose>
            {request.workerResponse}
          </Fact>
        )}

        {request.status === "Revoked" && request.revokeReason && (
          <Fact label={t("revokeReason")} prose>
            {request.revokeReason}
          </Fact>
        )}
      </dl>
    </div>
  );
}

function Fact({
  label,
  children,
  prose,
}: {
  label: string;
  children: ReactNode;
  /** Free text the worker or admin typed — keeps its line breaks and gets room. */
  prose?: boolean;
}) {
  return (
    <div className="flex flex-col gap-0.5">
      <dt className="text-[11px] leading-none text-muted-foreground">{label}</dt>
      <dd
        className={
          prose
            ? "whitespace-pre-wrap text-[13px] leading-relaxed text-pretty"
            : "text-[13px] leading-snug"
        }
      >
        {children}
      </dd>
    </div>
  );
}
