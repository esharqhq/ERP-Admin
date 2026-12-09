"use client";

import { useState } from "react";
import { CircleAlert } from "lucide-react";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";

/**
 * A small `!` beside a title that holds a sentence of context, so the sentence
 * costs no vertical space. Opens on hover and focus like any tooltip, and also on
 * a click — a touch screen has no hover.
 */
export function InfoHint({ text }: { text: string }) {
  const [open, setOpen] = useState(false);
  return (
    <TooltipProvider>
      <Tooltip open={open} onOpenChange={setOpen}>
        <TooltipTrigger
          render={
            <button
              type="button"
              aria-label={text}
              onClick={() => setOpen((o) => !o)}
              className="inline-flex text-muted-foreground/70 transition-colors hover:text-foreground"
            />
          }
        >
          <CircleAlert className="size-3.5" />
        </TooltipTrigger>
        <TooltipContent className="max-w-64">{text}</TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}
