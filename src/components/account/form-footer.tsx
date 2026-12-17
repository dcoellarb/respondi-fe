"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Button, buttonClassName } from "@/components/ui/button";
import { useToastSafe } from "@/components/ui/toast";
import { cn } from "@/lib/cn";
import type { OnboardingSectionId } from "@/lib/onboarding";
import { nextOnboardingSection } from "@/lib/onboarding";

/** Milliseconds before the "✓ Guardado" indicator auto-hides. */
const SAVED_INDICATOR_MS = 4000;

type FormFooterProps = {
  /** The onboarding section this form belongs to. */
  sectionId: OnboardingSectionId;
  /** True when this section had no server data on mount (first-time setup). */
  isCreating: boolean;
  /** Formik `isSubmitting` flag. */
  isSubmitting: boolean;
  /** Server error message from a failed save attempt. */
  formError: string | null;
  /** Validation error shown when Formik has field-level errors after submit. */
  validationError?: string | null;
  /** Persistent saved message (rarely used — prefer `showSaved`). */
  savedMessage?: string | null;
  /** Whether the form was saved successfully (triggers "✓ Guardado" indicator). */
  showSaved?: boolean;
  /** Label for the submit button in submitting state. */
  submittingLabel?: string;
  /** Label for the submit button in creation mode. Defaults to "Guardar y continuar". */
  createLabel?: string;
  /** Label for the submit button in editing mode. Defaults to "Guardar". */
  editLabel?: string;
};

export function FormFooter({
  sectionId,
  isCreating,
  isSubmitting,
  formError,
  validationError,
  savedMessage,
  showSaved,
  submittingLabel = "Guardando…",
  createLabel = "Guardar y continuar",
  editLabel = "Guardar",
}: FormFooterProps) {
  const next = nextOnboardingSection(sectionId);
  const isWizard = isCreating && next != null;
  const { toast } = useToastSafe();

  // Auto-dismiss the saved indicator after a few seconds + fire toast.
  const [savedVisible, setSavedVisible] = useState(false);
  const timerRef = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => {
    if (showSaved) {
      setSavedVisible(true);
      toast("Cambios guardados");
      clearTimeout(timerRef.current);
      timerRef.current = setTimeout(
        () => setSavedVisible(false),
        SAVED_INDICATOR_MS,
      );
    }
    return () => clearTimeout(timerRef.current);
  }, [showSaved]); // eslint-disable-line react-hooks/exhaustive-deps

  const buttonLabel = isSubmitting
    ? submittingLabel
    : isWizard
      ? createLabel
      : editLabel;

  return (
    <div className="flex flex-col gap-3">
      {validationError ? (
        <p role="alert" className="form-error text-label font-semibold">
          {validationError}
        </p>
      ) : null}

      {formError ? (
        <p role="alert" className="form-error text-label font-semibold">
          {formError}
        </p>
      ) : null}

      {savedMessage ? (
        <p role="status" className="text-label text-ink">
          {savedMessage}
        </p>
      ) : null}

      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" disabled={isSubmitting}>
          {buttonLabel}
          {isWizard && !isSubmitting ? " →" : ""}
        </Button>

        {savedVisible && !formError ? (
          <p
            role="status"
            className="text-label font-semibold text-brand animate-fade-in"
          >
            ✓ Guardado
          </p>
        ) : null}
      </div>

      <Link
        href="/cuenta"
        className={cn(
          "inline-flex w-fit items-center gap-1 text-label text-muted transition-colors hover:text-ink",
          isSubmitting && "pointer-events-none opacity-50",
        )}
      >
        ← Volver al inicio
      </Link>
    </div>
  );
}
