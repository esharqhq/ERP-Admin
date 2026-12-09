"use client";

import { useState, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { Loader2 } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  buildNationalityCreate,
  buildNationalityUpdate,
  normalizeNationalityCode,
  type NationalityField,
  type NationalityProblem,
} from "@/lib/nationalities/nationality";
import type {
  CreateNationalityRequest,
  NationalityDto,
  UpdateNationalityRequest,
} from "@/lib/types/nationality.types";

export type NationalitySubmit =
  | { mode: "create"; body: CreateNationalityRequest }
  | { mode: "edit"; body: UpdateNationalityRequest };

interface Props {
  open: boolean;
  onClose: () => void;
  /** Edit mode when an entry is passed; create mode when null. */
  nationality: NationalityDto | null;
  pending: boolean;
  /** Localized parent-mutation error. */
  error?: string | null;
  onSubmit: (submit: NationalitySubmit) => void;
}

/** Mirrors the `Field` in `components/professions/profession-form-dialog.tsx`, plus a problem line. */
function Field({
  label,
  required,
  hint,
  problem,
  children,
}: {
  label: string;
  required?: boolean;
  hint?: string;
  problem?: string | null;
  children: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <Label>
        {label}
        {required ? (
          <span aria-hidden className="text-destructive">
            *
          </span>
        ) : null}
      </Label>
      {children}
      {problem ? (
        <p className="text-[11px] text-destructive">{problem}</p>
      ) : hint ? (
        <p className="text-[11px] text-muted-foreground">{hint}</p>
      ) : null}
    </div>
  );
}

/**
 * Add or rename one nationality.
 *
 * ⚠ **The code is a one-way door** — `UpdateNationalityDto` has no `code`, so the
 * create form says so before the choice, and normalises as typed to what the server
 * stores (upper case, two or three letters).
 *
 * ⚠ **A blank name is refused here**, on edit too: the server stores `""` today
 * (`G_LookupUpdateAcceptsBlankName`). An edit that changes nothing just closes.
 *
 * Mount only while open: the fields are seeded once.
 */
export function NationalityFormDialog({ open, onClose, nationality, pending, error, onSubmit }: Props) {
  const t = useTranslations("nationalities");
  const tCommon = useTranslations("common");
  const isEdit = !!nationality;

  const [code, setCode] = useState(nationality?.code ?? "");
  const [nameDe, setNameDe] = useState(nationality?.nameDe ?? "");
  const [nameEn, setNameEn] = useState(nationality?.nameEn ?? "");
  const [problems, setProblems] = useState<Partial<Record<NationalityField, NationalityProblem>>>({});

  const problemText = (f: NationalityField) => {
    const p = problems[f];
    return p ? t(`form.problems.${p}`) : null;
  };

  function clear(f: NationalityField) {
    setProblems((prev) => {
      const next = { ...prev };
      delete next[f];
      return next;
    });
  }

  function handleSave() {
    if (nationality) {
      const built = buildNationalityUpdate(nationality, { nameDe, nameEn });
      if (built.kind === "invalid") return setProblems(built.problems);
      if (built.body === null) return onClose();
      onSubmit({ mode: "edit", body: built.body });
    } else {
      const built = buildNationalityCreate({ code, nameDe, nameEn });
      if (built.kind === "invalid") return setProblems(built.problems);
      onSubmit({ mode: "create", body: built.body });
    }
  }

  return (
    <Dialog open={open} onOpenChange={(v) => !v && !pending && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{isEdit ? t("form.editTitle") : t("form.createTitle")}</DialogTitle>
        </DialogHeader>

        <div className="flex flex-col gap-4">
          <Field
            label={t("form.code")}
            required={!isEdit}
            hint={isEdit ? t("form.codeImmutable") : t("form.codeHint")}
            problem={problemText("code")}
          >
            {isEdit ? (
              <p className="rounded-md border border-border bg-muted/40 px-3 py-2 font-mono text-sm">
                {nationality.code}
              </p>
            ) : (
              <Input
                value={code}
                onChange={(e) => {
                  setCode(normalizeNationalityCode(e.target.value));
                  clear("code");
                }}
                placeholder={t("form.codePlaceholder")}
                maxLength={3}
                className="font-mono"
                aria-invalid={problems.code ? true : undefined}
                autoFocus
              />
            )}
          </Field>

          <div className="grid gap-4 sm:grid-cols-2">
            <Field label={t("form.nameDe")} required problem={problemText("nameDe")}>
              <Input
                value={nameDe}
                onChange={(e) => {
                  setNameDe(e.target.value);
                  clear("nameDe");
                }}
                placeholder={t("form.nameDePlaceholder")}
                maxLength={100}
                aria-invalid={problems.nameDe ? true : undefined}
              />
            </Field>
            <Field label={t("form.nameEn")} required problem={problemText("nameEn")}>
              <Input
                value={nameEn}
                onChange={(e) => {
                  setNameEn(e.target.value);
                  clear("nameEn");
                }}
                placeholder={t("form.nameEnPlaceholder")}
                maxLength={100}
                aria-invalid={problems.nameEn ? true : undefined}
              />
            </Field>
          </div>

          {error ? <p className="text-sm text-destructive">{error}</p> : null}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={pending}>
            {tCommon("cancel")}
          </Button>
          <Button onClick={handleSave} disabled={pending}>
            {pending && <Loader2 className="mr-2 size-4 animate-spin" />}
            {isEdit ? tCommon("save") : t("form.create")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
