"use client";

import { useEffect, useState } from "react";

/**
 * `value`, once it has stopped changing for `delayMs`. For a search box or a
 * selection that would otherwise fire one request per keystroke.
 */
export function useDebouncedValue<T>(value: T, delayMs: number): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const id = setTimeout(() => setDebounced(value), delayMs);
    return () => clearTimeout(id);
  }, [value, delayMs]);
  return debounced;
}
