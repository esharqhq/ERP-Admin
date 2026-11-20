"use client";

import { useCallback, useMemo, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { EyeOff, Pencil, Plus, RotateCcw, Wrench } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DataTable } from "@/components/ui/data-table/data-table";
import type { FilterField } from "@/components/ui/filter-bar";
import { Can } from "@/components/auth/can";
import { ConfirmDialog } from "@/components/tasks/confirm-dialog";
import {
  ProfessionFormDialog,
  type ProfessionFormValues,
} from "@/components/professions/profession-form-dialog";
import {
  ProfessionRowCard,
  useProfessionColumns,
} from "@/components/professions/profession-columns";
import {
  useProfessions,
  useCreateProfession,
  useUpdateProfession,
  useDeactivateProfession,
  useReactivateProfession,
} from "@/hooks/use-professions";
import { useTableUrlState } from "@/hooks/use-table-url-state";
import { getApiErrorCode } from "@/lib/http/api-error";
import { isPermissionDenied } from "@/lib/onboarding/errors";
import { orderProfessions } from "@/lib/professions/order";
import { looseIncludes } from "@/lib/ui/table-rows";
import {
  PROTECTED_PROFESSION_CODE,
  professionLabel,
  type ProfessionDto,
} from "@/lib/types/profession.types";

/*
  `color_required` / `invalid_color` (2026-11-19) should not be reachable — the form
  only submits a colour that passed `toProfessionColor` — but they are mapped so a
  drift between our check and the server's reads as a colour problem, not "try again".
*/
const FORM_ERRORS = new Set(["code_exists", "color_required", "invalid_color"]);

/**
 * ⚠ **There is no delete.** `DELETE /api/professions/{id}` returns `405` and the
 * old `profession_in_use` refusal is gone with it — FND-1 replaced erasure with
 * `PUT { isActive: false }`, and reactivation is lossless. The one refusal left is
 * `profession_protected`: `GENERAL` is the skill every worker is registered with
 * and it cannot be deactivated.
 */
const DEACTIVATE_ERRORS = new Set(["profession_protected"]);

const FILTER_KEYS = ["status"] as const;

type FormState = { mode: "create" } | { mode: "edit"; row: ProfessionDto } | null;

/**
 * The skills list, on the shared `DataTable` shell in **client mode**:
 * `GET /api/professions` takes no paging, search or sort parameters and answers
 * one bare array, so the shell searches, filters, sorts and pages it locally.
 */
export default function ProfessionsPage() {
  const t = useTranslations("professions");
  const tCommon = useTranslations("common");
  const locale = useLocale();

  const state = useTableUrlState({
    filterKeys: [...FILTER_KEYS],
    defaultSort: { key: "name", dir: "asc" },
  });

  /*
    `includeInactive` — this is the management screen, and it is the only place a
    deactivated profession may be seen (and reactivated). The parameter is honoured
    only for a caller holding `profession:update`; for anyone else the server
    silently returns the active list, which is the safe direction.
  */
  const { data, isLoading, isError, error } = useProfessions(true);
  /*
    ⚠ **Re-sorted for the reading locale.** The route orders by `nameEn` only
    (`ProfessionService.cs:42`) and takes no locale, so the German screen would
    otherwise show German labels in English alphabetical order —
    `profession-fnd1-retrofit.md` §3.1 asks the client to do this. The name
    column's `compare` is the same comparator, so the default sort agrees.
  */
  const professions = useMemo(
    () => orderProfessions(data ?? [], locale),
    [data, locale],
  );
  const create = useCreateProfession();
  const update = useUpdateProfession();
  const deactivate = useDeactivateProfession();
  const reactivate = useReactivateProfession();

  const [form, setForm] = useState<FormState>(null);
  const [toDeactivate, setToDeactivate] = useState<ProfessionDto | null>(null);

  const formMut = form?.mode === "edit" ? update : create;
  const formError =
    form && formMut.isError
      ? (() => {
          const code = getApiErrorCode(formMut.error);
          return code && FORM_ERRORS.has(code)
            ? t(`errors.${code}`)
            : t("errors.generic");
        })()
      : null;

  const deactivateError = deactivate.isError
    ? (() => {
        const code = getApiErrorCode(deactivate.error);
        return code && DEACTIVATE_ERRORS.has(code)
          ? t(`errors.${code}`)
          : t("errors.deactivateGeneric");
      })()
    : null;

  const closeForm = () => {
    setForm(null);
    create.reset();
    update.reset();
  };

  const closeDeactivate = () => {
    setToDeactivate(null);
    deactivate.reset();
  };

  function handleSubmit(values: ProfessionFormValues) {
    if (form?.mode === "edit") {
      update.mutate(
        {
          id: form.row.id,
          body: {
            nameDe: values.nameDe,
            nameEn: values.nameEn,
            /*
              ⚠ The empty string, deliberately — **not** `null`. The server's update
              guard is `if (dto.Description is not null)`
              (`ProfessionService.cs:93`), so a `null` is read as "leave unchanged"
              and clearing the field would silently do nothing. `""` clears it.
            */
            description: values.description,
            color: values.color,
          },
        },
        { onSuccess: closeForm },
      );
    } else {
      create.mutate(
        {
          code: values.code,
          nameDe: values.nameDe,
          nameEn: values.nameEn,
          description: values.description || null,
          color: values.color,
        },
        { onSuccess: closeForm },
      );
    }
  }

  const { mutate: reactivateMutate, isPending: reactivatePending } = reactivate;

  const renderActions = useCallback(
    (p: ProfessionDto) => (
      <div className="flex items-center justify-end gap-0.5">
        <Can permission="profession:update">
          <Button
            variant="ghost"
            size="icon-sm"
            title={tCommon("edit")}
            aria-label={tCommon("edit")}
            className="text-muted-foreground"
            onClick={() => setForm({ mode: "edit", row: p })}
          >
            <Pencil className="size-4" />
          </Button>
        </Can>
        {/*
          ⚠ Gated on `profession:update`, not the retired `profession:delete`
          (140003) — deactivation is a `PUT`. `GENERAL` has no control at all: the
          server refuses it, so offering the button would be an affordance that 400s.
        */}
        <Can permission="profession:update">
          {p.code === PROTECTED_PROFESSION_CODE ? null : p.isActive ? (
            <Button
              variant="ghost"
              size="icon-sm"
              title={t("deactivate.action")}
              aria-label={t("deactivate.action")}
              className="text-destructive"
              onClick={() => setToDeactivate(p)}
            >
              <EyeOff className="size-4" />
            </Button>
          ) : (
            <Button
              variant="ghost"
              size="icon-sm"
              title={t("reactivate.action")}
              aria-label={t("reactivate.action")}
              className="text-muted-foreground"
              disabled={reactivatePending}
              onClick={() => reactivateMutate(p.id)}
            >
              <RotateCcw className="size-4" />
            </Button>
          )}
        </Can>
      </div>
    ),
    [t, tCommon, reactivateMutate, reactivatePending],
  );
  const columns = useProfessionColumns(renderActions);

  const fields = useMemo<FilterField[]>(
    () => [
      {
        key: "status",
        label: t("filters.status"),
        options: [
          { value: "active", label: t("status.active") },
          { value: "inactive", label: t("status.inactive") },
        ],
      },
    ],
    [t],
  );

  const createButton = (
    <Can permission="profession:create">
      <Button size="sm" className="gap-1.5" onClick={() => setForm({ mode: "create" })}>
        <Plus className="size-4" />
        {t("new")}
      </Button>
    </Can>
  );

  return (
    <div className="flex grow flex-col gap-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex flex-col gap-1">
          <h1 className="font-heading text-3xl font-bold leading-tight tracking-tight">
            {t("title")}
          </h1>
          <p className="text-sm text-muted-foreground">{t("subtitle")}</p>
        </div>
        {createButton}
      </div>

      <DataTable
        state={state}
        scope="professions"
        columns={columns}
        source={{
          mode: "client",
          rows: professions,
          isLoading,
          isError,
          isForbidden: isPermissionDenied(error),
          // Both names, whatever the reading locale: an admin types the label
          // they know, and the code. `looseIncludes` folds umlauts and `ß`.
          matches: (p, needle) =>
            looseIncludes(p.nameEn, needle) ||
            looseIncludes(p.nameDe, needle) ||
            looseIncludes(p.code, needle),
          filter: (p, values) =>
            !values.status || (values.status === "active") === p.isActive,
        }}
        rowKey={(p) => p.id}
        rowLabel={(p) => professionLabel(p, locale)}
        // Deactivated rows stay legible but recede — history an admin can undo.
        rowClassName={(p) => (p.isActive ? undefined : "opacity-60")}
        mobileCard={(p) => <ProfessionRowCard profession={p} actions={renderActions(p)} />}
        title={t("list")}
        fields={fields}
        searchPlaceholder={t("searchPlaceholder")}
        empty={{
          title: t("emptyTitle"),
          body: t("emptyBody"),
          action: createButton,
          icon: <Wrench className="size-4" />,
        }}
      />

      {form && (
        <ProfessionFormDialog
          open
          profession={form.mode === "edit" ? form.row : null}
          pending={formMut.isPending}
          error={formError}
          onClose={closeForm}
          onSubmit={handleSubmit}
        />
      )}

      {toDeactivate && (
        <ConfirmDialog
          open
          title={t("deactivate.title")}
          // Says what actually happens: hidden from pickers, kept on the workers
          // who already hold it, and reversible.
          description={t("deactivate.confirm", {
            name: professionLabel(toDeactivate, locale),
          })}
          confirmLabel={t("deactivate.action")}
          destructive
          isPending={deactivate.isPending}
          error={deactivateError}
          onClose={closeDeactivate}
          onConfirm={() =>
            deactivate.mutate(toDeactivate.id, { onSuccess: closeDeactivate })
          }
        />
      )}
    </div>
  );
}
