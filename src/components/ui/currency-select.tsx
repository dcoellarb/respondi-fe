"use client";

import { useId } from "react";
import { cn } from "@/lib/cn";

/** Currencies relevant to Latin American SaaS users. */
const CURRENCIES = [
  { code: "USD", label: "USD — Dólar estadounidense" },
  { code: "EUR", label: "EUR — Euro" },
  { code: "COP", label: "COP — Peso colombiano" },
  { code: "PEN", label: "PEN — Sol peruano" },
  { code: "CLP", label: "CLP — Peso chileno" },
  { code: "MXN", label: "MXN — Peso mexicano" },
  { code: "ARS", label: "ARS — Peso argentino" },
  { code: "BOB", label: "BOB — Boliviano" },
  { code: "BRL", label: "BRL — Real brasileño" },
  { code: "CRC", label: "CRC — Colón costarricense" },
  { code: "PAB", label: "PAB — Balboa panameño" },
  { code: "UYU", label: "UYU — Peso uruguayo" },
  { code: "PYG", label: "PYG — Guaraní paraguayo" },
  { code: "VES", label: "VES — Bolívar venezolano" },
] as const;

type CurrencySelectProps = {
  label: string;
  name: string;
  value: string;
  hint?: string;
  error?: string;
  disabled?: boolean;
  required?: boolean;
  example?: string;
  className?: string;
  onChange: (event: { target: { name: string; value: string } }) => void;
  onBlur?: React.FocusEventHandler<HTMLSelectElement>;
};

export function CurrencySelect({
  label,
  name,
  value,
  hint,
  error,
  disabled,
  required,
  example,
  className,
  onChange,
  onBlur,
}: CurrencySelectProps) {
  const autoId = useId();
  const isEditable = !disabled;

  return (
    <div className={cn("flex flex-col gap-2", className)}>
      <div className="flex items-center gap-1.5">
        <label htmlFor={autoId} className="text-label text-ink">
          {label}
          {isEditable && required ? (
            <span className="ml-0.5 text-red-500" aria-hidden>
              *
            </span>
          ) : null}
          {isEditable && !required ? (
            <span className="ml-1 text-meta font-normal text-muted">
              (opcional)
            </span>
          ) : null}
        </label>
        {example ? <ExampleTooltip text={example} /> : null}
      </div>

      <select
        id={autoId}
        name={name}
        value={value.toUpperCase()}
        disabled={disabled}
        onChange={(event) =>
          onChange({ target: { name, value: event.target.value } })
        }
        onBlur={onBlur}
        className={cn(
          "min-h-11 w-full rounded-control border border-border bg-surface px-3 text-body text-ink",
          "focus-visible:border-brand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 focus-visible:ring-offset-surface",
          "disabled:cursor-not-allowed disabled:opacity-50",
          error && "border-red-400",
        )}
      >
        {CURRENCIES.map((currency) => (
          <option key={currency.code} value={currency.code}>
            {currency.label}
          </option>
        ))}
      </select>

      {hint && !error ? (
        <p className="text-meta text-muted">{hint}</p>
      ) : null}
      {error ? (
        <p role="alert" className="form-error text-meta font-semibold">
          {error}
        </p>
      ) : null}
    </div>
  );
}

function ExampleTooltip({ text }: { text: string }) {
  return (
    <span className="group/tip relative inline-flex">
      <button
        type="button"
        tabIndex={-1}
        aria-label={`Ejemplo: ${text}`}
        className="flex size-5 items-center justify-center rounded-full border border-border bg-canvas text-[11px] font-semibold text-muted transition-colors hover:border-brand hover:text-brand"
      >
        ?
      </button>
      <span
        role="tooltip"
        className="pointer-events-none absolute bottom-full left-1/2 z-20 mb-2 w-max max-w-56 -translate-x-1/2 rounded-control border border-border bg-ink px-3 py-1.5 text-meta text-white opacity-0 shadow-float transition-opacity group-hover/tip:opacity-100"
      >
        Ejemplo: {text}
      </span>
    </span>
  );
}
