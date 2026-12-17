"use client";

import { useEffect } from "react";

/**
 * Shows a native browser "unsaved changes" prompt when the user tries to
 * close the tab, refresh, or navigate away while `dirty` is true.
 *
 * Pass Formik's `dirty` and `isSubmitting` values:
 * ```ts
 * useUnsavedChangesWarning(dirty && !isSubmitting);
 * ```
 */
export function useUnsavedChangesWarning(shouldWarn: boolean) {
  useEffect(() => {
    if (!shouldWarn) return;

    function handler(event: BeforeUnloadEvent) {
      event.preventDefault();
      // Setting returnValue is required for the browser prompt in some engines.
      event.returnValue = "";
    }

    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [shouldWarn]);
}
