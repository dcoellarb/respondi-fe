"use client";

import { Button } from "@/components/ui/button";

const SALES_EMAIL = "sales@respondi.live";
const SALES_SUBJECT = "Mejorar mi plan";

export function buildSalesMailto(): string {
  return `mailto:${SALES_EMAIL}?subject=${encodeURIComponent(SALES_SUBJECT)}`;
}

/**
 * Callout shown when the user has reached a plan cap or could unlock a feature.
 *
 * - If the user is NOT on the most expensive plan → "Guardar e Ir a Planes"
 * - If the user IS on the most expensive plan → "Guardar y Contactar Ventas"
 *
 * Pass `description` to customise the body text for the specific feature.
 * Pass `buttonLabel` to override the default save+navigate button text.
 */
export function UpgradePlanCallout({
  isTopPlan,
  isSubmitting,
  onUpgradeClick,
  description,
  buttonLabel,
}: {
  isTopPlan: boolean;
  isSubmitting: boolean;
  onUpgradeClick: () => void;
  /** Custom body text. Falls back to a generic message. */
  description?: string;
  /** Custom button label. Falls back to "Guardar e Ir a Planes" / "Guardar y Contactar Ventas". */
  buttonLabel?: string;
}) {
  const defaultButton = isTopPlan
    ? "Guardar y Contactar Ventas"
    : "Guardar e Ir a Planes";

  return (
    <div className="flex flex-col gap-3 rounded-control border-2 border-amber-400/60 bg-amber-50 px-4 py-4">
      <div className="flex flex-col gap-1">
        <p className="text-label font-bold text-ink">🚀 Mejora tu Plan</p>
        <p className="text-body text-muted">
          {description ??
            "Desbloquea más capacidad para tu negocio. Con un plan superior puedes agregar más ítems y acceder a funcionalidades avanzadas."}
        </p>
      </div>
      <div>
        <Button
          type="button"
          disabled={isSubmitting}
          onClick={onUpgradeClick}
        >
          {isSubmitting ? "Guardando…" : buttonLabel ?? defaultButton}
        </Button>
      </div>
    </div>
  );
}
