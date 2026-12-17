"use client";

import { useCallback, useEffect, useRef, useState } from "react";

/** How long the undo banner stays visible (ms). */
const UNDO_TIMEOUT_MS = 5000;

type UndoState<T> = {
  item: T;
  index: number;
  label: string;
};

/**
 * Tracks the last deleted item so the user can undo the action.
 *
 * Usage:
 * ```ts
 * const undo = useUndoDelete<FaqEntry>();
 * function removeFaq(clientId: string) {
 *   const idx = items.findIndex(e => e.clientId === clientId);
 *   undo.capture(items[idx], idx, items[idx].question || "Pregunta");
 *   setFieldValue("items", items.filter(e => e.clientId !== clientId));
 * }
 * // In JSX:
 * <UndoBanner undo={undo} onRestore={(item, idx) => { ... }} />
 * ```
 */
export function useUndoDelete<T>() {
  const [pending, setPending] = useState<UndoState<T> | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout>>(undefined);

  /** Store a deleted item so it can be restored. */
  const capture = useCallback((item: T, index: number, label: string) => {
    clearTimeout(timerRef.current);
    setPending({ item, index, label });
    timerRef.current = setTimeout(() => setPending(null), UNDO_TIMEOUT_MS);
  }, []);

  /** Clear the pending undo (called after restore or on save). */
  const dismiss = useCallback(() => {
    clearTimeout(timerRef.current);
    setPending(null);
  }, []);

  useEffect(() => () => clearTimeout(timerRef.current), []);

  return { pending, capture, dismiss } as const;
}

export type UndoDeleteState<T> = ReturnType<typeof useUndoDelete<T>>;
