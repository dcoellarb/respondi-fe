"use client";

import { Button } from "@/components/ui/button";
import type { UndoDeleteState } from "@/hooks/use-undo-delete";

type UndoBannerProps<T> = {
  undo: UndoDeleteState<T>;
  /** Called when the user clicks "Deshacer". Receives the item and its original index. */
  onRestore: (item: T, index: number) => void;
};

/**
 * A timed banner that lets the user undo the last delete action.
 * Renders nothing when no deletion is pending.
 */
export function UndoBanner<T>({ undo, onRestore }: UndoBannerProps<T>) {
  if (!undo.pending) return null;

  const { item, index, label } = undo.pending;
  const displayLabel =
    label.length > 40 ? `${label.slice(0, 37)}…` : label;

  return (
    <div
      role="status"
      className="flex items-center gap-3 rounded-control border border-border bg-canvas px-4 py-2 animate-fade-in-down"
    >
      <p className="min-w-0 flex-1 truncate text-label text-muted">
        <span className="font-semibold text-ink">{displayLabel}</span>{" "}
        eliminado.
      </p>
      <Button
        type="button"
        variant="secondary"
        className="shrink-0 !min-h-8 !px-3 !text-meta"
        onClick={() => {
          onRestore(item, index);
          undo.dismiss();
        }}
      >
        Deshacer
      </Button>
    </div>
  );
}
