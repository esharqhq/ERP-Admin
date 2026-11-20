"use client";

import { useMemo, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { Search, Users } from "lucide-react";

import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import { useHasPermission } from "@/hooks/use-current-permissions";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import {
  useApplyProfessionAssignment,
  useProfessionGrantRows,
  useProfessionHolders,
} from "@/hooks/use-profession-holders";
import { useWorkers } from "@/hooks/use-workers";
import { newIdempotencyKey } from "@/lib/http/idempotency";
import {
  EMPTY_DELTA,
  assignAll,
  chunkIds,
  deltaSize,
  isAssigned,
  setAssigned,
  unassignBlock,
  type AssignmentDelta,
  type AssignmentReport,
} from "@/lib/professions/assignment";
import { skillRequestCodeKey, skillRequestErrorKey } from "@/lib/skill-requests/errors";
import { looseIncludes } from "@/lib/ui/table-rows";
import {
  PROTECTED_PROFESSION_CODE,
  type ProfessionDto,
} from "@/lib/types/profession.types";
import type { WorkerRowDto } from "@/lib/types/worker.types";

/** The "All workers" tab reads one server page; beyond it the admin searches. */
const ALL_PAGE_SIZE = 100;

type SaveOutcome = "clean" | "problems" | "failed";

function workerLabel(row: Pick<WorkerRowDto, "fullName" | "email">): string {
  return row.fullName?.trim() || row.email?.trim() || "–";
}

/**
 * The state and the Save behind the profession dialog's worker list. A hook rather
 * than state inside the panel because Save is the dialog's footer button, which
 * also saves the form.
 *
 * `profession` is `null` in create mode: a skill that does not exist yet has no
 * holders, so everything here is off until it is saved.
 */
export function useProfessionAssignment(profession: ProfessionDto | null) {
  const canList = useHasPermission("worker:list");
  const canReadRequests = useHasPermission("worker_profession_request:read");
  const canManage = useHasPermission("worker_profession_request:manage");

  const id = profession?.id ?? "";
  const isGeneral = profession?.code === PROTECTED_PROFESSION_CODE;
  /** Shown at all: both reads it needs must be allowed (fail closed on unknown). */
  const visible = Boolean(profession) && canList && canReadRequests;
  const live = visible && !isGeneral;

  const holders = useProfessionHolders(id, live);
  const grantRows = useProfessionGrantRows(id, live);
  const apply = useApplyProfessionAssignment();

  const held = useMemo(
    () => new Set((holders.data?.items ?? []).map((r) => r.id)),
    [holders.data],
  );

  const [delta, setDelta] = useState<AssignmentDelta>(EMPTY_DELTA);
  const [giveReason, setGiveReason] = useState("");
  const [takeAwayReason, setTakeAwayReason] = useState("");
  const [report, setReport] = useState<AssignmentReport | null>(null);
  /**
   * The name of every worker whose box was touched, recorded in the click handler,
   * so the report can name who a problem is about after the list has moved on.
   */
  const [labels, setLabels] = useState<ReadonlyMap<string, string>>(new Map());

  /**
   * One key per bulk call, minted on the first Save of an intent and **held for its
   * retries** (`lib/http/idempotency.ts`). A changed tick or either reason is a new
   * intent, so each clears it; so does a Save that came back.
   */
  const keys = useRef<string[] | null>(null);

  const changeDelta = (next: AssignmentDelta, touched: readonly WorkerRowDto[]) => {
    setDelta(next);
    keys.current = null;
    setLabels((prev) => {
      const map = new Map(prev);
      for (const row of touched) map.set(row.id, workerLabel(row));
      return map;
    });
  };
  const changeGiveReason = (next: string) => {
    setGiveReason(next);
    keys.current = null;
  };
  const changeTakeAwayReason = (next: string) => {
    setTakeAwayReason(next);
    keys.current = null;
  };

  const dirty = deltaSize(delta) > 0;
  /** Each direction with a pending change needs its own reason; the worker reads it. */
  const reasonOk =
    (delta.add.size === 0 || giveReason.trim().length > 0) &&
    (delta.remove.size === 0 || takeAwayReason.trim().length > 0);

  async function save(): Promise<SaveOutcome> {
    if (!profession) return "clean";
    const add = [...delta.add];
    // `unassignBlock` already locked the box of any holder without a row, so this
    // filter only drops a row that vanished between render and Save.
    const remove = [...delta.remove].flatMap((workerId) => {
      const requestId = grantRows.data?.byWorker.get(workerId);
      return requestId ? [{ workerId, requestId }] : [];
    });
    keys.current ??= chunkIds(add).map(() => newIdempotencyKey());
    setReport(null);
    try {
      const result = await apply.mutateAsync({
        professionId: profession.id,
        add,
        remove,
        giveReason: giveReason.trim(),
        takeAwayReason: takeAwayReason.trim(),
        keys: keys.current,
      });
      keys.current = null;
      setDelta(EMPTY_DELTA);
      setReport(result.report);
      if (result.report.clean) {
        setGiveReason("");
        setTakeAwayReason("");
      }
      return result.report.clean ? "clean" : "problems";
    } catch {
      // Delta and key are kept: Save again is a retry of the same intent.
      return "failed";
    }
  }

  return {
    profession,
    visible,
    isGeneral,
    canManage,
    holders,
    grantRows,
    held,
    delta,
    changeDelta,
    giveReason,
    changeGiveReason,
    takeAwayReason,
    changeTakeAwayReason,
    dirty,
    reasonOk,
    report,
    labels,
    saving: apply.isPending,
    applyError: apply.error,
    save,
  };
}

export type ProfessionAssignment = ReturnType<typeof useProfessionAssignment>;

/**
 * Who holds this skill, as ticks — Aplano's "Employees" column, on our doors
 * (f-06-a §9.5 bulk grant to tick, §10 revoke to untick).
 *
 * ⚠ **Unlike a plain tag, every tick and untick reaches the worker**: a bell and a
 * push, and the reason on their profile. So a change asks for a reason before Save,
 * and Save reports per worker what did not land, instead of closing silently.
 *
 * - `GENERAL` has no list: every worker holds it and it can be neither given nor
 *   taken away (`cannot_revoke_general`).
 * - A deactivated skill can only be taken away (`profession_inactive` refuses a grant).
 * - Without `worker_profession_request:manage` the list is read-only: a MODERATOR's
 *   write is a bodiless `403` with nothing to render.
 * - A blocked or uncontracted worker **can** be given a skill (§9.4) — not filtered.
 * - Ticks and unticks each ask for their own reason: one text read both by a worker
 *   who gained the skill and by one who lost it would be wrong for one of them.
 */
export function ProfessionWorkersPanel({
  assignment,
  disabled,
}: {
  assignment: ProfessionAssignment;
  /** The dialog is saving. */
  disabled: boolean;
}) {
  const t = useTranslations("professions.workers");
  const tErrors = useTranslations("skillRequests.errors");
  const {
    profession,
    isGeneral,
    canManage,
    holders,
    grantRows,
    held,
    delta,
    changeDelta,
    giveReason,
    changeGiveReason,
    takeAwayReason,
    changeTakeAwayReason,
    dirty,
    report,
    labels,
    applyError,
  } = assignment;

  const [tab, setTab] = useState<"assigned" | "all">("assigned");
  const [search, setSearch] = useState("");
  const debounced = useDebouncedValue(search.trim(), 300);

  const all = useWorkers(
    {
      search: debounced || undefined,
      page: 1,
      pageSize: ALL_PAGE_SIZE,
      sortBy: "fullName",
      dir: "Asc",
    },
    Boolean(profession) && !isGeneral && tab === "all",
  );

  const rows: WorkerRowDto[] = useMemo(() => {
    if (tab === "all") return all.data?.items ?? [];
    return (holders.data?.items ?? [])
      .filter(
        (r) =>
          !debounced ||
          looseIncludes(r.fullName, debounced) ||
          looseIncludes(r.email, debounced),
      )
      .sort((a, b) => workerLabel(a).localeCompare(workerLabel(b)));
  }, [tab, all.data, holders.data, debounced]);

  if (!profession) return null;

  const header = (
    <div className="flex items-center gap-2">
      <Users className="size-4 text-muted-foreground" aria-hidden />
      <span className="text-sm font-medium">{t("title")}</span>
    </div>
  );

  if (isGeneral) {
    return (
      <div className="flex flex-col gap-3">
        {header}
        <p className="text-sm text-muted-foreground text-pretty">{t("general")}</p>
      </div>
    );
  }

  const canAdd = canManage && profession.isActive && !disabled;
  const listLoading = tab === "all" ? all.isLoading : holders.isLoading;
  const listError = tab === "all" ? all.isError : holders.isError;
  const allTotal = all.data?.total ?? 0;

  return (
    <div className="flex min-w-0 flex-col gap-3">
      {header}

      <Tabs value={tab} onValueChange={(v) => setTab(v as "assigned" | "all")}>
        <TabsList className="w-full">
          <TabsTrigger value="assigned">
            {t("tabs.assigned", { count: held.size })}
          </TabsTrigger>
          <TabsTrigger value="all">{t("tabs.all")}</TabsTrigger>
        </TabsList>
      </Tabs>

      <div className="relative">
        <Search
          className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground"
          aria-hidden
        />
        <Input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={t("searchPlaceholder")}
          aria-label={t("searchPlaceholder")}
          className="pl-8"
        />
      </div>

      <div className="h-72 overflow-y-auto rounded-lg ring-1 ring-foreground/10">
        {listLoading ? (
          <div className="flex flex-col gap-2 p-2">
            {Array.from({ length: 6 }, (_, i) => (
              <Skeleton key={i} className="h-9 rounded-md" />
            ))}
          </div>
        ) : listError ? (
          <p className="p-3 text-sm text-muted-foreground">{t("error")}</p>
        ) : rows.length === 0 ? (
          <p className="p-3 text-sm text-muted-foreground">
            {debounced ? t("noMatches") : tab === "assigned" ? t("emptyAssigned") : t("noMatches")}
          </p>
        ) : (
          <ul className="divide-y divide-border">
            {rows.map((row) => {
              const checked = isAssigned(row.id, held, delta);
              const isHeld = held.has(row.id);
              /*
                A holder's box locks on a refusal knowable now. Only for unticking a
                holder: re-ticking one already unticked is always allowed.
              */
              const block =
                isHeld && !delta.remove.has(row.id)
                  ? grantRows.data
                    ? unassignBlock({
                        professionCode: profession.code,
                        skillCount: row.skills?.length ?? null,
                        requestId: grantRows.data.byWorker.get(row.id) ?? null,
                      })
                    : "noRequest"
                  : null;
              const locked =
                !canManage || disabled || block !== null || (!isHeld && !canAdd);
              const pending = delta.add.has(row.id) || delta.remove.has(row.id);
              return (
                <li key={row.id}>
                  <label
                    className={
                      "flex items-center gap-3 px-3 py-2 " +
                      (locked ? "cursor-default" : "cursor-pointer hover:bg-muted/50")
                    }
                  >
                    <Checkbox
                      checked={checked}
                      disabled={locked}
                      onCheckedChange={(next) =>
                        changeDelta(setAssigned(delta, row.id, held, next), [row])
                      }
                    />
                    <span className="flex min-w-0 flex-col gap-px">
                      <span className="truncate text-sm font-medium">
                        {workerLabel(row)}
                        {pending ? (
                          <span className="ml-1.5 text-xs font-normal text-muted-foreground">
                            {delta.add.has(row.id) ? t("willGive") : t("willTakeAway")}
                          </span>
                        ) : null}
                      </span>
                      <span className="truncate text-xs text-muted-foreground">
                        {block && block !== "noRequest" && canManage
                          ? t(`blocked.${block}`)
                          : row.email ?? "–"}
                      </span>
                    </span>
                  </label>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      <div className="flex min-h-5 flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
        <span>
          {tab === "all" && allTotal > ALL_PAGE_SIZE
            ? t("showingFirst", { shown: ALL_PAGE_SIZE, total: allTotal })
            : tab === "assigned" && holders.data && !holders.data.complete
              ? t("incomplete")
              : null}
        </span>
        {tab === "all" && canAdd && rows.length > 0 ? (
          <Button
            variant="link"
            size="sm"
            className="h-auto p-0"
            onClick={() =>
              changeDelta(
                assignAll(delta, rows.map((r) => r.id), held),
                rows,
              )
            }
          >
            {t("selectAll")}
          </Button>
        ) : null}
      </div>

      {!canManage ? (
        <p className="text-xs text-muted-foreground">{t("readOnly")}</p>
      ) : !profession.isActive ? (
        <p className="text-xs text-muted-foreground">{t("inactive")}</p>
      ) : null}

      {dirty ? (
        <div className="flex flex-col gap-3">
          <p className="text-xs text-muted-foreground">
            {t("pending", { give: delta.add.size, takeAway: delta.remove.size })}
          </p>
          {delta.add.size > 0 ? (
            <ReasonField
              id="profession-workers-give-reason"
              label={t("giveReason")}
              placeholder={t("giveReasonPlaceholder")}
              hint={t("reasonHint")}
              value={giveReason}
              onChange={changeGiveReason}
              disabled={disabled}
            />
          ) : null}
          {delta.remove.size > 0 ? (
            <ReasonField
              id="profession-workers-take-away-reason"
              label={t("takeAwayReason")}
              placeholder={t("takeAwayReasonPlaceholder")}
              hint={t("reasonHint")}
              value={takeAwayReason}
              onChange={changeTakeAwayReason}
              disabled={disabled}
            />
          ) : null}
        </div>
      ) : null}

      {applyError ? (
        <p className="text-sm text-destructive">
          {tErrors(skillRequestErrorKey(applyError))}
        </p>
      ) : null}

      {report && !report.clean ? (
        <div className="flex flex-col gap-2 rounded-lg bg-status-pending-tint p-3">
          <p className="text-sm font-medium text-status-pending-deep">
            {t("report.summary", {
              given: report.granted,
              taken: report.removed,
              problems: report.problems.length,
            })}
          </p>
          <ul className="flex flex-col gap-1.5">
            {report.problems.map((p) => {
              const key = skillRequestCodeKey(p.code);
              return (
                <li key={`${p.action}-${p.workerId}`} className="text-xs leading-snug">
                  <span className="font-medium">
                    {labels.get(p.workerId) ?? "–"}
                  </span>
                  {" — "}
                  {p.action === "give" ? t("report.notGiven") : t("report.notTaken")}{" "}
                  {tErrors(key)}
                  {key === "alreadyOpen" ? (
                    <>
                      {" "}
                      <Link
                        href={`/dashboard/skill-requests?workerId=${encodeURIComponent(p.workerId)}`}
                        className="underline underline-offset-2"
                      >
                        {t("report.openQueue")}
                      </Link>
                    </>
                  ) : null}
                </li>
              );
            })}
          </ul>
        </div>
      ) : null}
    </div>
  );
}

/** One required reason, for one direction of change; the worker reads it. */
function ReasonField({
  id,
  label,
  placeholder,
  hint,
  value,
  onChange,
  disabled,
}: {
  id: string;
  label: string;
  placeholder: string;
  hint: string;
  value: string;
  onChange: (next: string) => void;
  disabled: boolean;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={id}>
        {label}
        <span aria-hidden className="text-destructive">
          *
        </span>
      </Label>
      <Textarea
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        rows={2}
        disabled={disabled}
        placeholder={placeholder}
      />
      <p className="text-[11px] text-muted-foreground">{hint}</p>
    </div>
  );
}
