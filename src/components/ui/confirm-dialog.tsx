"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";

type ConfirmDialogProps = {
  /** Whether the dialog is visible. */
  open: boolean;
  /** Title shown in the dialog header. */
  title: string;
  /** Descriptive body text. */
  description: string;
  /** Label for the confirm (destructive) button. */
  confirmLabel: string;
  /** Label for the cancel button. @default "Cancelar" */
  cancelLabel?: string;
  /** Whether the confirm action is in progress. */
  busy?: boolean;
  /** Called when the user confirms. */
  onConfirm: () => void;
  /** Called when the user cancels or presses Escape. */
  onCancel: () => void;
};

/**
 * A modal confirmation dialog for destructive actions.
 *
 * Uses the native `<dialog>` element for accessibility:
 * - Focus is trapped inside automatically
 * - Escape key closes via `onCancel`
 * - Backdrop click closes
 */
export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel,
  cancelLabel = "Cancelar",
  busy,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  function handleCancel(event: React.SyntheticEvent) {
    event.preventDefault();
    onCancel();
  }

  function handleBackdropClick(event: React.MouseEvent<HTMLDialogElement>) {
    // Close when clicking the backdrop (the dialog element itself, not its children).
    if (event.target === dialogRef.current) {
      onCancel();
    }
  }

  if (!open) return null;

  return (
    <dialog
      ref={dialogRef}
      onCancel={handleCancel}
      onClick={handleBackdropClick}
      className="fixed inset-0 z-50 m-auto max-w-md rounded-control border border-border bg-surface p-0 shadow-float backdrop:bg-ink/40"
    >
      <div className="flex flex-col gap-4 p-6">
        <h2 className="text-section text-ink">{title}</h2>
        <p className="text-body text-muted">{description}</p>

        <div className="flex flex-wrap justify-end gap-3 pt-2">
          <Button
            type="button"
            variant="secondary"
            disabled={busy}
            onClick={onCancel}
          >
            {cancelLabel}
          </Button>
          <Button
            type="button"
            disabled={busy}
            className="!bg-danger !text-white hover:!bg-red-800"
            onClick={onConfirm}
          >
            {busy ? "Procesando…" : confirmLabel}
          </Button>
        </div>
      </div>
    </dialog>
  );
}

/**
 * Hook that manages ConfirmDialog open/close state.
 *
 * ```tsx
 * const confirm = useConfirmDialog();
 * <button onClick={confirm.open}>Desconectar</button>
 * <ConfirmDialog open={confirm.isOpen} onCancel={confirm.close} ... />
 * ```
 */
export function useConfirmDialog() {
  const [isOpen, setIsOpen] = useState(false);
  const open = useCallback(() => setIsOpen(true), []);
  const close = useCallback(() => setIsOpen(false), []);
  return { isOpen, open, close } as const;
}
