"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { cn } from "@/lib/cn";

/* ── Types ── */

type ToastVariant = "success" | "error" | "info";

type Toast = {
  id: number;
  message: string;
  variant: ToastVariant;
};

type ToastContextValue = {
  toast: (message: string, variant?: ToastVariant) => void;
};

/* ── Context ── */

const ToastContext = createContext<ToastContextValue | null>(null);

export function useToast(): ToastContextValue {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    throw new Error("useToast must be used within a ToastProvider");
  }
  return ctx;
}

/** Safe variant that returns a no-op toast when no ToastProvider is mounted. */
const NOOP_TOAST: ToastContextValue = { toast: () => {} };
export function useToastSafe(): ToastContextValue {
  const ctx = useContext(ToastContext);
  return ctx ?? NOOP_TOAST;
}

/* ── Auto-dismiss duration (ms) ── */
const TOAST_DURATION = 4000;

let nextId = 1;

/* ── Provider ── */

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);

  const toast = useCallback((message: string, variant: ToastVariant = "success") => {
    const id = nextId++;
    setToasts((prev) => [...prev, { id, message, variant }]);
  }, []);

  const dismiss = useCallback((id: number) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  return (
    <ToastContext value={{ toast }}>
      {children}
      {/* Toast container — fixed to bottom-center */}
      {toasts.length > 0 ? (
        <div
          aria-live="polite"
          aria-relevant="additions"
          className="fixed bottom-4 left-1/2 z-[9999] flex -translate-x-1/2 flex-col items-center gap-2"
        >
          {toasts.map((t) => (
            <ToastItem key={t.id} toast={t} onDismiss={dismiss} />
          ))}
        </div>
      ) : null}
    </ToastContext>
  );
}

/* ── Individual toast ── */

function ToastItem({
  toast,
  onDismiss,
}: {
  toast: Toast;
  onDismiss: (id: number) => void;
}) {
  const timerRef = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => {
    timerRef.current = setTimeout(() => onDismiss(toast.id), TOAST_DURATION);
    return () => clearTimeout(timerRef.current);
  }, [toast.id, onDismiss]);

  const variantClasses: Record<ToastVariant, string> = {
    success: "bg-brand text-white",
    error: "bg-red-600 text-white",
    info: "bg-ink text-white",
  };

  const icon: Record<ToastVariant, string> = {
    success: "✓",
    error: "✕",
    info: "ℹ",
  };

  return (
    <div
      role="status"
      className={cn(
        "flex items-center gap-2 rounded-control px-4 py-2.5 text-label font-semibold shadow-lg animate-fade-in",
        variantClasses[toast.variant],
      )}
    >
      <span aria-hidden>{icon[toast.variant]}</span>
      <span>{toast.message}</span>
      <button
        type="button"
        className="ml-2 opacity-70 transition-opacity hover:opacity-100"
        aria-label="Cerrar"
        onClick={() => onDismiss(toast.id)}
      >
        ✕
      </button>
    </div>
  );
}
