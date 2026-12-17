"use client";

import { cn } from "@/lib/cn";
import {
  ONBOARDING_SECTIONS,
  type OnboardingSectionId,
} from "@/lib/onboarding";

/**
 * Compact step indicator for the onboarding wizard.
 * Shows only when `isCreating` is true; renders nothing in edit mode.
 *
 * Visual: circles connected by lines, current step highlighted.
 *   ● ─── ● ─── ○ ─── ○ ─── ○ ─── ○
 *   Negocio  Productos  Direcciones ...
 */
export function OnboardingProgress({
  currentSection,
  isCreating,
}: {
  currentSection: OnboardingSectionId;
  isCreating: boolean;
}) {
  if (!isCreating) return null;

  const currentIndex = ONBOARDING_SECTIONS.findIndex(
    (s) => s.id === currentSection,
  );

  return (
    <nav aria-label="Progreso del onboarding" className="flex flex-col gap-2">
      {/* Step dots + connectors */}
      <div className="flex items-center gap-0">
        {ONBOARDING_SECTIONS.map((section, index) => {
          const isCurrent = index === currentIndex;
          const isPast = index < currentIndex;

          return (
            <div key={section.id} className="flex items-center">
              {index > 0 ? (
                <div
                  className={cn(
                    "h-0.5 w-4 sm:w-6",
                    isPast ? "bg-brand" : "bg-border",
                  )}
                />
              ) : null}
              <div
                className={cn(
                  "flex size-3 shrink-0 items-center justify-center rounded-full transition-colors",
                  isCurrent
                    ? "bg-brand ring-2 ring-brand/30"
                    : isPast
                      ? "bg-brand"
                      : "bg-border",
                )}
                aria-current={isCurrent ? "step" : undefined}
              />
            </div>
          );
        })}
      </div>

      {/* Current step label */}
      <p className="text-meta text-muted">
        Paso {currentIndex + 1} de {ONBOARDING_SECTIONS.length}
        <span className="hidden sm:inline">
          {" — "}
          {ONBOARDING_SECTIONS[currentIndex]?.label}
        </span>
      </p>
    </nav>
  );
}
