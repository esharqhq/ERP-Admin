"use client";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

interface Props {
  /** The text as typed — may be empty or not yet a colour. */
  value: string;
  onChange: (value: string) => void;
  /**
   * What the native picker shows. It must be a lowercase `#rrggbb`, or the
   * picker silently resets to black — the caller resolves it from `value`.
   */
  pickerValue: string;
  /** Accessible name of the picker swatch (the visible label is the caller's). */
  ariaLabel: string;
  placeholder?: string;
  /** Marks the text input invalid; the message itself is the caller's. */
  invalid?: boolean;
  /** When given, a clear button appears while the field holds text. */
  clearLabel?: string;
  maxLength?: number;
}

/**
 * A colour: the native swatch picker plus the hex as text, side by side, so the
 * value can be picked or pasted. Used by the property-category and the skill
 * forms — the two differ only in whether the field may be empty.
 */
export function ColorField({
  value,
  onChange,
  pickerValue,
  ariaLabel,
  placeholder,
  invalid,
  clearLabel,
  maxLength = 32,
}: Props) {
  return (
    <div className="flex items-center gap-2">
      <input
        type="color"
        aria-label={ariaLabel}
        value={pickerValue}
        onChange={(e) => onChange(e.target.value)}
        className="size-9 shrink-0 cursor-pointer rounded-md border border-input bg-transparent p-1"
      />
      <Input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        maxLength={maxLength}
        aria-invalid={invalid || undefined}
        className="font-mono"
      />
      {clearLabel && value.trim() !== "" && (
        <Button variant="ghost" size="sm" onClick={() => onChange("")}>
          {clearLabel}
        </Button>
      )}
    </div>
  );
}
