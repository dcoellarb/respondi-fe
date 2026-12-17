"use client";

import { useId, type TextareaHTMLAttributes } from "react";
import { cn } from "@/lib/cn";

type TextAreaProps = Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, "id"> & {
  label: string;
  hint?: string;
  error?: string;
  id?: string;
  /** Example text shown in a tooltip next to the label (triggered by a ? icon). */
  example?: string;
};

export function TextArea({
  label,
  hint,
  error,
  id,
  className,
  example,
  ...props
}: TextAreaProps) {
  const generatedId = useId();
  const fieldId = id ?? generatedId;
  const hintId = hint ? `${fieldId}-hint` : undefined;
  const errorId = error ? `${fieldId}-error` : undefined;
  const describedBy = [hintId, errorId].filter(Boolean).join(" ") || undefined;

  const isEditable = !props.readOnly && !props.disabled;
  const requiredIndicator = isEditable && props.required;
  const optionalIndicator = isEditable && !props.required;

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center gap-1.5">
        <label htmlFor={fieldId} className="text-label text-ink">
          {label}
          {requiredIndicator ? (
            <span className="text-red-500" aria-hidden="true">
              {" "}
              *
            </span>
          ) : null}
          {optionalIndicator ? (
            <span className="text-muted"> (opcional)</span>
          ) : null}
        </label>
        {example ? <ExampleTooltip text={example} /> : null}
      </div>
      <textarea
        id={fieldId}
        aria-describedby={describedBy}
        aria-invalid={error ? true : undefined}
        className={cn(
          "min-h-28 w-full resize-y rounded-control border bg-surface px-3 py-3 text-body text-ink",
          "placeholder:text-muted",
          "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-offset-surface",
          "disabled:cursor-not-allowed disabled:opacity-50",
          error
            ? "border-form-error focus-visible:border-form-error focus-visible:ring-form-error"
            : "border-border focus-visible:border-brand focus-visible:ring-brand",
          className,
        )}
        {...props}
      />
      {hint || props.maxLength ? (
        <div className="flex items-baseline justify-between gap-2">
          {hint ? (
            <p id={hintId} className="text-meta text-muted">
              {hint}
            </p>
          ) : <span />}
          {props.maxLength ? (
            <p
              className={cn(
                "shrink-0 text-meta tabular-nums",
                typeof props.value === "string" &&
                  props.value.length > props.maxLength * 0.9
                  ? "form-error font-semibold"
                  : "text-muted",
              )}
              aria-live="polite"
            >
              {typeof props.value === "string" ? props.value.length : 0}/
              {props.maxLength}
            </p>
          ) : null}
        </div>
      ) : null}
      {error ? (
        <p id={errorId} role="alert" className="form-error text-label font-semibold">
          {error}
        </p>
      ) : null}
    </div>
  );
}

function ExampleTooltip({ text }: { text: string }) {
  return (
    <span className="group relative inline-flex">
      <button
        type="button"
        className="inline-flex size-5 items-center justify-center rounded-full border border-border bg-surface text-[11px] font-bold leading-none text-muted transition-colors hover:border-brand hover:text-brand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
        aria-label={`Ejemplo: ${text}`}
      >
        ?
      </button>
      <span
        role="tooltip"
        className="pointer-events-none absolute bottom-full left-1/2 z-50 mb-2 -translate-x-1/2 whitespace-nowrap rounded-control border border-border bg-ink px-3 py-1.5 text-meta text-white opacity-0 shadow-md transition-opacity group-hover:opacity-100 group-focus-within:opacity-100"
      >
        Ejemplo: {text}
      </span>
    </span>
  );
}
