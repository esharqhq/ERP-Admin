"use client";

import { useCallback, useMemo, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { EyeOff, FileStack, Pencil, Plus, RotateCcw } from "lucide-react";

import { Button } from "@/components/ui/button";
import { DataTable } from "@/components/ui/data-table/data-table";
import type { FilterField } from "@/components/ui/filter-bar";
import { Can } from "@/components/auth/can";
import { ConfirmDialog } from "@/components/tasks/confirm-dialog";
import {
  DocTypeRowCard,
  useDocTypeColumns,
} from "@/components/worker-doc-types/doc-type-columns";
import {
  DocTypeFormDialog,
  type DocTypeSubmit,
} from "@/components/worker-doc-types/doc-type-form-dialog";
import {
  useCreateWorkerDocType,
  useUpdateWorkerDocType,
  useWorkerDocTypes,
} from "@/hooks/use-worker-doc-types";
import { useTableUrlState } from "@/hooks/use-table-url-state";
import { getApiErrorCode, getValidationMessage } from "@/lib/http/api-error";
import { isPermissionDenied } from "@/lib/onboarding/errors";
import { breaksOldApps, docTypeErrorKey, docTypeName } from "@/lib/worker-doc-types/doc-type";
import { looseIncludes } from "@/lib/ui/table-rows";
import type { WorkerDocTypeDto } from "@/lib/types/worker-doc-type.types";

const FILTER_KEYS = ["status", "group"] as const;

type FormState = { mode: "create" } | { mode: "edit"; row: WorkerDocTypeDto } | null;

/**
 * The worker document types (CHANGELOG 2026-12-08): what a worker uploads, how many
 * files each takes, and which ones submit demands. SUPER_ADMIN only.
 *
 * On the shared `DataTable` in client mode, as the nationalities screen. The server
 * seeds the identity types (locked: a rename only); no route deletes a type — one is
 * switched off with `isActive: false`. The server's order is kept as the default,
 * because it is the order the worker's app shows.
 */
export default function DocumentTypesPage() {
  const t = useTranslations("docTypes");
  const tCommon = useTranslations("common");
  const locale = useLocale();

  const state = useTableUrlState({ filterKeys: [...FILTER_KEYS] });

  // Switched-off types included: this is the only screen that can bring one back.
  const { data, isLoading, isError, error } = useWorkerDocTypes(true);
  const rows = useMemo(() => data ?? [], [data]);
  const create = useCreateWorkerDocType();
  const update = useUpdateWorkerDocType();

  const [form, setForm] = useState<FormState>(null);
  const [toToggle, setToToggle] = useState<WorkerDocTypeDto | null>(null);

  /** In the repo's order: a code, problem-details, the bare 403, generic. */
  const describe = useCallback(
    (err: unknown, generic: string) => {
      const key = docTypeErrorKey(getApiErrorCode(err));
      if (key) return t(`errors.${key}`);
      const validation = getValidationMessage(err);
      if (validation) return validation;
      if (isPermissionDenied(err)) return t("errors.forbidden");
      return generic;
    },
    [t],
  );

  const formMut = form?.mode === "edit" ? update : create;
  const formError = form && formMut.isError ? describe(formMut.error, t("errors.generic")) : null;
  const toggleError =
    toToggle && update.isError ? describe(update.error, t("errors.toggleGeneric")) : null;

  const closeForm = () => {
    setForm(null);
    create.reset();
    update.reset();
  };
  const closeToggle = () => {
    setToToggle(null);
    update.reset();
  };

  function handleSubmit(submit: DocTypeSubmit) {
    if (submit.mode === "edit" && form?.mode === "edit") {
      update.mutate({ id: form.row.id, body: submit.body }, { onSuccess: closeForm });
    } else if (submit.mode === "create") {
      create.mutate(submit.body, { onSuccess: closeForm });
    }
  }

  const renderActions = useCallback(
    (row: WorkerDocTypeDto) => (
      <div className="flex items-center justify-end gap-0.5">
        <Can permission="worker_doc_type:update">
          <Button
            variant="ghost"
            size="icon-sm"
            title={tCommon("edit")}
            aria-label={tCommon("edit")}
            className="text-muted-foreground"
            onClick={() => setForm({ mode: "edit", row })}
          >
            <Pencil className="size-4" />
          </Button>
          {/* A locked type cannot be switched off (`document_type_locked`); the
              spacer keeps its pencil in line with the other rows'. */}
          {row.isLocked ? <span aria-hidden className="inline-block size-9" /> : (
            <Button
              variant="ghost"
              size="icon-sm"
              title={row.isActive ? t("deactivate.action") : t("activate.action")}
              aria-label={row.isActive ? t("deactivate.action") : t("activate.action")}
              className={row.isActive ? "text-destructive" : "text-muted-foreground"}
              onClick={() => setToToggle(row)}
            >
              {row.isActive ? <EyeOff className="size-4" /> : <RotateCcw className="size-4" />}
            </Button>
          )}
        </Can>
      </div>
    ),
    [t, tCommon],
  );
  const columns = useDocTypeColumns(renderActions);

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
      {
        key: "group",
        label: t("filters.group"),
        options: [
          { value: "Identity", label: t("group.Identity") },
          { value: "Other", label: t("group.Other") },
        ],
      },
    ],
    [t],
  );

  const createButton = (
    <Can permission="worker_doc_type:create">
      <Button size="sm" className="gap-1.5" onClick={() => setForm({ mode: "create" })}>
        <Plus className="size-4" />
        {t("new")}
      </Button>
    </Can>
  );

  const toggleName = toToggle ? docTypeName(toToggle, locale) || toToggle.code : "";

  return (
    <div className="flex grow flex-col gap-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex max-w-3xl flex-col gap-1">
          <h1 className="font-heading text-3xl font-bold leading-tight tracking-tight">
            {t("title")}
          </h1>
          <p className="text-sm text-muted-foreground">{t("subtitle")}</p>
        </div>
        {createButton}
      </div>

      <DataTable
        state={state}
        scope="worker-doc-types"
        columns={columns}
        source={{
          mode: "client",
          rows,
          isLoading,
          isError,
          isForbidden: isPermissionDenied(error),
          matches: (row, needle) =>
            looseIncludes(row.nameEn ?? "", needle) || looseIncludes(row.nameDe ?? "", needle),
          filter: (row, values) =>
            (!values.status || (values.status === "active") === row.isActive) &&
            (!values.group || values.group === row.group),
        }}
        rowKey={(row) => row.id}
        rowLabel={(row) => docTypeName(row, locale) || row.code}
        rowClassName={(row) => (row.isActive ? undefined : "opacity-60")}
        mobileCard={(row) => <DocTypeRowCard type={row} actions={renderActions(row)} />}
        title={t("list")}
        fields={fields}
        searchPlaceholder={t("searchPlaceholder")}
        empty={{
          title: t("emptyTitle"),
          body: t("emptyBody"),
          action: createButton,
          icon: <FileStack className="size-4" />,
        }}
      />

      {form && (
        <DocTypeFormDialog
          docType={form.mode === "edit" ? form.row : null}
          pending={formMut.isPending}
          error={formError}
          onClose={closeForm}
          onSubmit={handleSubmit}
        />
      )}

      {toToggle && (
        <ConfirmDialog
          open
          title={toToggle.isActive ? t("deactivate.title") : t("activate.title")}
          description={
            toToggle.isActive
              ? [
                  t("deactivate.confirm", { name: toggleName }),
                  breaksOldApps(toToggle, { isActive: false }) ? t("deactivate.oldAppWarning") : null,
                ]
                  .filter(Boolean)
                  .join(" ")
              : t("activate.confirm", { name: toggleName })
          }
          confirmLabel={toToggle.isActive ? t("deactivate.action") : t("activate.action")}
          destructive={toToggle.isActive}
          isPending={update.isPending}
          error={toggleError}
          onClose={closeToggle}
          onConfirm={() =>
            update.mutate(
              { id: toToggle.id, body: { isActive: !toToggle.isActive } },
              { onSuccess: closeToggle },
            )
          }
        />
      )}
    </div>
  );
}
