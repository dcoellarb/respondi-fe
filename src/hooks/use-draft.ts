"use client";

import { useCallback, useEffect, useRef } from "react";

const DRAFT_PREFIX = "respondi:draft:";
const DEBOUNCE_MS = 1000;

/**
 * Persists form values to localStorage while the user edits.
 * Clears the draft on successful submit.
 *
 * Usage:
 *   const { loadDraft, clearDraft } = useDraft<MyFormValues>("negocio");
 *
 *   // In Formik initialValues:
 *   const initialValues = loadDraft() ?? defaultValues;
 *
 *   // Inside Formik render, auto-save dirty values:
 *   <DraftSync values={values} dirty={dirty} draftKey="negocio" />
 *
 *   // On successful submit:
 *   clearDraft();
 */
export function useDraft<T>(key: string) {
  const storageKey = `${DRAFT_PREFIX}${key}`;

  const loadDraft = useCallback((): T | null => {
    if (typeof window === "undefined") return null;
    try {
      const raw = localStorage.getItem(storageKey);
      if (!raw) return null;
      return JSON.parse(raw) as T;
    } catch {
      return null;
    }
  }, [storageKey]);

  const saveDraft = useCallback(
    (values: T) => {
      try {
        localStorage.setItem(storageKey, JSON.stringify(values));
      } catch {
        // Storage full or unavailable — silently ignore.
      }
    },
    [storageKey],
  );

  const clearDraft = useCallback(() => {
    try {
      localStorage.removeItem(storageKey);
    } catch {
      // Ignore.
    }
  }, [storageKey]);

  return { loadDraft, saveDraft, clearDraft };
}

/**
 * Render-prop-free component to auto-save dirty form values.
 * Place inside Formik's render callback:
 *
 *   <DraftSync values={values} dirty={dirty} draftKey="negocio" />
 */
export function DraftSync<T>({
  values,
  dirty,
  draftKey,
}: {
  values: T;
  dirty: boolean;
  draftKey: string;
}) {
  const { saveDraft } = useDraft<T>(draftKey);
  const timerRef = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => {
    if (!dirty) return;
    clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => saveDraft(values), DEBOUNCE_MS);
    return () => clearTimeout(timerRef.current);
  }, [values, dirty, saveDraft]);

  return null;
}
