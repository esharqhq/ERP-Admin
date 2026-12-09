import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/**
 * One labelled fact in a `<dl>`: a small muted label over its value. `mono` for
 * numbers, ids, dates and money (DS §09). Shared by the agency application's facts
 * and the worker's personal details.
 */
export function Fact({
  label,
  children,
  mono,
  className,
}: {
  label: string;
  children: ReactNode;
  mono?: boolean;
  className?: string;
}) {
  return (
    <div className={cn("flex min-w-0 flex-col gap-0.5", className)}>
      <dt className="text-[11px] leading-none text-muted-foreground">{label}</dt>
      <dd
        className={
          mono
            ? "font-mono text-[12.5px] leading-snug tabular-nums"
            : "text-[13px] leading-snug"
        }
      >
        {children}
      </dd>
    </div>
  );
}
