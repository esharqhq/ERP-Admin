"use client";

import { useCallback, useMemo, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { EyeOff, Flag, Pencil, Plus, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DataTable } from "@/components/ui/data-table/data-table";
import type { FilterField } from "@/components/ui/filter-bar";
import { Can } from "@/components/auth/can";
import { ConfirmDialog } from "@/components/tasks/confirm-dialog";
import {
  NationalityRowCard,
  useNationalityColumns,
} from "@/components/nationalities/nationality-columns";
import {
  NationalityFormDialog,
  type NationalitySubmit,
} from "@/components/nationalities/nationality-form-dialog";
import {
  useCreateNationality,
  useNationalities,
  useUpdateNationality,
} from "@/hooks/use-nationalities";
import { useTableUrlState } from "@/hooks/use-table-url-state";
import { getApiErrorCode, getValidationMessage } from "@/lib/http/api-error";
import { isPermissionDenied } from "@/lib/onboarding/errors";
import {
  nationalityErrorKey,
  nationalityName,
  orderNationalities,
} from "@/lib/nationalities/nationality";
import { looseIncludes } from "@/lib/ui/table-rows";
import type { NationalityDto } from "@/lib/types/nationality.types";

const FILTER_KEYS = ["status"] as const;

type FormState = { mode: "create" } | { mode: "edit"; row: NationalityDto } | null;

/**
 * The nationality list (`worker-personal-details.md` §3): the words a worker picks
 * their nationality from. **It starts empty**, and until SUPER_ADMIN adds entries
 * the worker's picker has nothing to show.
 *
 * On the shared `DataTable` in client mode, as the skills screen: the route takes no
 * paging, search or sort and answers one bare array. There is no delete — an entry
 * is retired with `isActive: false`, leaves the worker's picker, and stays on every
 * worker who already chose it.
 */
export default function NationalitiesPage() {
  const t = useTranslations("nationalities");
  const tCommon = useTranslations("common");
  const locale = useLocale();

  const state = useTableUrlState({
    filterKeys: [...FILTER_KEYS],
    defaultSort: { key: "name", dir: "asc" },
  });

  // Inactive rows included: this is the only screen that can bring one back. The
  // server honours the flag only for `nationality:update`, this page's own gate.
  const { data, isLoading, isError, error } = useNationalities(true);
  const nationalities = useMemo(() => orderNationalities(data ?? [], locale), [data, locale]);
  const create = useCreateNationality();
  const update = useUpdateNationality();

  const [form, setForm] = useState<FormState>(null);
  const [toToggle, setToToggle] = useState<NationalityDto | null>(null);

  /** In the repo's order: a code, problem-details, the bare 403, generic. */
  const describe = useCallback(
    (err: unknown, generic: string) => {
      const key = nationalityErrorKey(getApiErrorCode(err));
      if (key) return t(`errors.${key}`);
      const validation = getValidationMessage(err);
      if (validation) return validation;
      if (isPermissionDenied(err)) return t("errors.forbidden");
      return generic;
    },
    [t],
  );

  const formMut = form?.mode === "edit" ? update : create;
  const formError =
    form && formMut.isError ? describe(formMut.error, t("errors.generic")) : null;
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

  function handleSubmit(submit: NationalitySubmit) {
    if (submit.mode === "edit" && form?.mode === "edit") {
      update.mutate({ id: form.row.id, body: submit.body }, { onSuccess: closeForm });
    } else if (submit.mode === "create") {
      create.mutate(submit.body, { onSuccess: closeForm });
    }
  }

  const renderActions = useCallback(
    (n: NationalityDto) => (
      <div className="flex items-center justify-end gap-0.5">
        <Can permission="nationality:update">
          <Button
            variant="ghost"
            size="icon-sm"
            title={tCommon("edit")}
            aria-label={tCommon("edit")}
            className="text-muted-foreground"
            onClick={() => setForm({ mode: "edit", row: n })}
          >
            <Pencil className="size-4" />
          </Button>
          <Button
            variant="ghost"
            size="icon-sm"
            title={n.isActive ? t("deactivate.action") : t("activate.action")}
            aria-label={n.isActive ? t("deactivate.action") : t("activate.action")}
            className={n.isActive ? "text-destructive" : "text-muted-foreground"}
            onClick={() => setToToggle(n)}
          >
            {n.isActive ? <EyeOff className="size-4" /> : <RotateCcw className="size-4" />}
          </Button>
        </Can>
      </div>
    ),
    [t, tCommon],
  );
  const columns = useNationalityColumns(renderActions);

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
    <Can permission="nationality:create">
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
        scope="nationalities"
        columns={columns}
        source={{
          mode: "client",
          rows: nationalities,
          isLoading,
          isError,
          isForbidden: isPermissionDenied(error),
          // Both words and the code, whatever the reading locale.
          matches: (n, needle) =>
            looseIncludes(n.nameEn ?? "", needle) ||
            looseIncludes(n.nameDe ?? "", needle) ||
            looseIncludes(n.code, needle),
          filter: (n, values) => !values.status || (values.status === "active") === n.isActive,
        }}
        rowKey={(n) => n.id}
        rowLabel={(n) => nationalityName(n, locale) || n.code}
        rowClassName={(n) => (n.isActive ? undefined : "opacity-60")}
        mobileCard={(n) => <NationalityRowCard nationality={n} actions={renderActions(n)} />}
        title={t("list")}
        fields={fields}
        searchPlaceholder={t("searchPlaceholder")}
        empty={{
          title: t("emptyTitle"),
          body: t("emptyBody"),
          action: createButton,
          icon: <Flag className="size-4" />,
        }}
      />

      {form && (
        <NationalityFormDialog
          open
          nationality={form.mode === "edit" ? form.row : null}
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
              ? t("deactivate.confirm", { name: nationalityName(toToggle, locale) || toToggle.code })
              : t("activate.confirm", { name: nationalityName(toToggle, locale) || toToggle.code })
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
