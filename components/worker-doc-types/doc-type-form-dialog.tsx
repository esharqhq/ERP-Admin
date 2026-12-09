"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Loader2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { ChoiceGroup } from "@/components/ui/choice-group";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { FormField } from "@/components/ui/form-field";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import {
  breaksOldApps,
  buildDocTypeCreate,
  buildDocTypeUpdate,
  docTypeDraftFrom,
  isOtherDocType,
  type DocTypeField,
  type DocTypeProblem,
} from "@/lib/worker-doc-types/doc-type";
import type {
  CreateWorkerDocTypeRequest,
  UpdateWorkerDocTypeRequest,
  WorkerDocTypeDto,
} from "@/lib/types/worker-doc-type.types";

export type DocTypeSubmit =
  | { mode: "create"; body: CreateWorkerDocTypeRequest }
  | { mode: "edit"; body: UpdateWorkerDocTypeRequest };

interface Props {
  /** Edit mode when a type is passed; create mode when null. */
  docType: WorkerDocTypeDto | null;
  pending: boolean;
  /** Localized parent-mutation error. */
  error?: string | null;
  onClose: () => void;
  onSubmit: (submit: DocTypeSubmit) => void;
}

/**
 * Add or edit one worker document type.
 *
 * The server's two flags decide which controls are live, so nothing is offered that
 * it would refuse: `isLocked` (an identity type) leaves the names alone editable;
 * `canBeRequired` is `false` there and on "Other document". Making "Other document"
 * two-sided warns first — old apps upload it as one file.
 *
 * Mount only while open: the fields are seeded once.
 */
export function DocTypeFormDialog({ docType, pending, error, onClose, onSubmit }: Props) {
  const t = useTranslations("docTypes");
  const tCommon = useTranslations("common");
  const isEdit = !!docType;
  const locked = docType?.isLocked ?? false;
  const canRequire = docType ? docType.canBeRequired : true;

  const [draft, setDraft] = useState(() => docTypeDraftFrom(docType));
  const [problems, setProblems] = useState<Partial<Record<DocTypeField, DocTypeProblem>>>({});

  const problemText = (f: DocTypeField) => {
    const p = problems[f];
    return p ? t(`form.problems.${p}`) : null;
  };

  function clear(f: DocTypeField) {
    setProblems((prev) => {
      const next = { ...prev };
      delete next[f];
      return next;
    });
  }

  const warnOldApps =
    docType !== null && breaksOldApps(docType, { sides: draft.sides !== docType.sides ? draft.sides : undefined });

  function handleSave() {
    if (docType) {
      const built = buildDocTypeUpdate(docType, draft);
      if (built.kind === "invalid") return setProblems(built.problems);
      if (built.body === null) return onClose();
      onSubmit({ mode: "edit", body: built.body });
    } else {
      const built = buildDocTypeCreate(draft);
      if (built.kind === "invalid") return setProblems(built.problems);
      onSubmit({ mode: "create", body: built.body });
    }
  }

  return (
    <Dialog open onOpenChange={(v) => !v && !pending && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{isEdit ? t("form.editTitle") : t("form.createTitle")}</DialogTitle>
          <DialogDescription>
            {locked ? t("form.lockedNote") : isEdit ? null : t("form.newInOther")}
          </DialogDescription>
        </DialogHeader>

        <form
          id="doc-type-form"
          className="flex flex-col gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            handleSave();
          }}
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField label={t("form.nameDe")} htmlFor="doc-type-de" note={problemText("nameDe")}>
              <Input
                id="doc-type-de"
                value={draft.nameDe}
                onChange={(e) => {
                  setDraft((d) => ({ ...d, nameDe: e.target.value }));
                  clear("nameDe");
                }}
                placeholder={t("form.nameDePlaceholder")}
                maxLength={100}
                disabled={pending}
                aria-invalid={problems.nameDe ? true : undefined}
                autoFocus
              />
            </FormField>
            <FormField label={t("form.nameEn")} htmlFor="doc-type-en" note={problemText("nameEn")}>
              <Input
                id="doc-type-en"
                value={draft.nameEn}
                onChange={(e) => {
                  setDraft((d) => ({ ...d, nameEn: e.target.value }));
                  clear("nameEn");
                }}
                placeholder={t("form.nameEnPlaceholder")}
                maxLength={100}
                disabled={pending}
                aria-invalid={problems.nameEn ? true : undefined}
              />
            </FormField>
          </div>

          {locked ? null : (
            <>
              <FormField label={t("form.sides")}>
                <ChoiceGroup
                  value={String(draft.sides) as "1" | "2"}
                  onValueChange={(v) => setDraft((d) => ({ ...d, sides: v === "2" ? 2 : 1 }))}
                  options={[
                    { value: "1", label: t("form.sidesOne") },
                    { value: "2", label: t("form.sidesTwo") },
                  ]}
                  disabled={pending}
                />
              </FormField>
              {warnOldApps ? (
                <p className="rounded-lg bg-status-pending-tint px-3 py-2 text-xs text-status-pending-deep">
                  {t("form.oldAppWarning")}
                </p>
              ) : null}

              <FormField
                hint={
                  canRequire
                    ? t("form.requiredHint")
                    : docType && isOtherDocType(docType)
                      ? t("form.cannotBeRequired")
                      : null
                }
              >
                <label className="flex items-center gap-2.5 text-sm">
                  <Switch
                    checked={draft.isRequired && canRequire}
                    onCheckedChange={(v: boolean) => setDraft((d) => ({ ...d, isRequired: v }))}
                    disabled={pending || !canRequire}
                  />
                  {t("form.required")}
                </label>
              </FormField>
            </>
          )}

          {error ? <p className="text-sm text-destructive">{error}</p> : null}
        </form>

        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={pending}>
            {tCommon("cancel")}
          </Button>
          <Button type="submit" form="doc-type-form" disabled={pending}>
            {pending && <Loader2 className="mr-2 size-4 animate-spin" />}
            {isEdit ? tCommon("save") : t("form.create")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
