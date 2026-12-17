"use client";

import { useEffect, useRef } from "react";

/**
 * Scrolls to the first field with a validation error after a failed submit.
 *
 * Works by watching `submitCount` and looking for the first element with
 * `aria-invalid="true"` or a `.form-error` message inside the given container.
 *
 * Usage inside a Formik render callback:
 *   <ScrollToError submitCount={submitCount} errors={errors} />
 */
export function ScrollToError({
  submitCount,
  errors,
}: {
  submitCount: number;
  errors: unknown;
}) {
  const prevRef = useRef(0);

  useEffect(() => {
    if (submitCount <= prevRef.current) return;
    prevRef.current = submitCount;

    // Only scroll if there are errors.
    if (!errors || (typeof errors === "object" && Object.keys(errors).length === 0)) return;

    // Wait for the DOM to update with error messages.
    requestAnimationFrame(() => {
      const target =
        document.querySelector<HTMLElement>("[aria-invalid='true']") ??
        document.querySelector<HTMLElement>(".form-error");

      if (target) {
        target.scrollIntoView({ behavior: "smooth", block: "center" });
        // Try to focus the invalid field for keyboard users.
        if ("focus" in target && typeof target.focus === "function") {
          target.focus({ preventScroll: true });
        }
      }
    });
  }, [submitCount, errors]);

  return null;
}
