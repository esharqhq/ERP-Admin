import type { ReactNode } from "react";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

/**
 * A dialog field: label, control, then one line under it — the refusal when there
 * is one (`note`), the hint otherwise. The refusal replaces the hint rather than
 * stacking under it, so the field's height does not jump twice.
 */
export function FormField({
  label,
  htmlFor,
  note,
  hint,
  className,
  children,
}: {
  label?: ReactNode;
  htmlFor?: string;
  note?: string | null;
  hint?: ReactNode;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      {label ? <Label htmlFor={htmlFor}>{label}</Label> : null}
      {children}
      {note ? (
        <p className="text-[11px] text-destructive">{note}</p>
      ) : hint ? (
        <p className="text-[11px] text-muted-foreground">{hint}</p>
      ) : null}
    </div>
  );
}
