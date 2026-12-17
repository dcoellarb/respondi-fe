"use client";

import { useId, useMemo } from "react";
import { cn } from "@/lib/cn";

/** Country codes relevant to Latin American SaaS users, Ecuador first. */
const COUNTRY_CODES = [
  { code: "+593", label: "🇪🇨 +593", country: "Ecuador" },
  { code: "+57", label: "🇨🇴 +57", country: "Colombia" },
  { code: "+51", label: "🇵🇪 +51", country: "Perú" },
  { code: "+56", label: "🇨🇱 +56", country: "Chile" },
  { code: "+52", label: "🇲🇽 +52", country: "México" },
  { code: "+54", label: "🇦🇷 +54", country: "Argentina" },
  { code: "+591", label: "🇧🇴 +591", country: "Bolivia" },
  { code: "+55", label: "🇧🇷 +55", country: "Brasil" },
  { code: "+506", label: "🇨🇷 +506", country: "Costa Rica" },
  { code: "+507", label: "🇵🇦 +507", country: "Panamá" },
  { code: "+598", label: "🇺🇾 +598", country: "Uruguay" },
  { code: "+595", label: "🇵🇾 +595", country: "Paraguay" },
  { code: "+58", label: "🇻🇪 +58", country: "Venezuela" },
  { code: "+1", label: "🇺🇸 +1", country: "EE.UU." },
  { code: "+34", label: "🇪🇸 +34", country: "España" },
] as const;

const DEFAULT_CODE = "+593";

/**
 * Parse an E.164 string into { countryCode, localNumber }.
 * Tries longest-match among known codes; falls back to DEFAULT_CODE.
 */
function parseE164(value: string): {
  countryCode: string;
  localNumber: string;
} {
  const trimmed = value.trim().replace(/[\s().-]/g, "");
  if (!trimmed.startsWith("+")) {
    return { countryCode: DEFAULT_CODE, localNumber: trimmed };
  }

  // Try longest codes first so +593 matches before +5
  const sorted = [...COUNTRY_CODES].sort(
    (a, b) => b.code.length - a.code.length,
  );
  for (const entry of sorted) {
    if (trimmed.startsWith(entry.code)) {
      return {
        countryCode: entry.code,
        localNumber: trimmed.slice(entry.code.length),
      };
    }
  }

  // Unknown country code — keep the + prefix as part of local
  return { countryCode: DEFAULT_CODE, localNumber: trimmed.replace(/^\+/, "") };
}

type PhoneFieldProps = {
  label: string;
  /** Formik field name — the hidden input carries this name. */
  name: string;
  /** Full E.164 value, e.g. "+593991234567". */
  value: string;
  hint?: string;
  error?: string;
  disabled?: boolean;
  required?: boolean;
  /** Example shown in a tooltip next to the label. */
  example?: string;
  /** Called with a synthetic-like object so Formik handleChange works. */
  onChange: (event: { target: { name: string; value: string } }) => void;
  /** Formik handleBlur — called on both select and input blur. */
  onBlur?: (event: React.FocusEvent) => void;
};

export function PhoneField({
  label,
  name,
  value,
  hint,
  error,
  disabled,
  required,
  example,
  onChange,
  onBlur,
}: PhoneFieldProps) {
  const autoId = useId();

  const { countryCode, localNumber } = useMemo(
    () => parseE164(value),
    [value],
  );

  function emitChange(nextCode: string, nextLocal: string) {
    const digits = nextLocal.replace(/\D/g, "");
    const combined = `${nextCode}${digits}`;
    onChange({ target: { name, value: combined } });
  }

  const isEditable = !disabled;

  return (
    <div className="flex flex-col gap-2">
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

      <div className="flex gap-2">
        <select
          value={countryCode}
          disabled={disabled}
          onChange={(event) => emitChange(event.target.value, localNumber)}
          onBlur={onBlur}
          aria-label="Código de país"
          className={cn(
            "min-h-11 w-28 shrink-0 rounded-control border border-border bg-surface px-2 text-body text-ink",
            "focus-visible:border-brand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 focus-visible:ring-offset-surface",
            "disabled:cursor-not-allowed disabled:opacity-50",
            error && "border-red-400",
          )}
        >
          {COUNTRY_CODES.map((entry) => (
            <option key={entry.code} value={entry.code}>
              {entry.label}
            </option>
          ))}
        </select>

        <input
          id={autoId}
          type="tel"
          inputMode="tel"
          autoComplete="tel-national"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          name={`${name}__local`}
          value={localNumber}
          disabled={disabled}
          placeholder="991234567"
          onChange={(event) => emitChange(countryCode, event.target.value)}
          onBlur={onBlur}
          className={cn(
            "min-h-11 w-full rounded-control border border-border bg-surface px-3 text-body text-ink",
            "focus-visible:border-brand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 focus-visible:ring-offset-surface",
            "disabled:cursor-not-allowed disabled:opacity-50",
            error && "border-red-400",
          )}
        />
      </div>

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
