"use client";

import { useEffect, useState } from "react";
import { ButtonLink } from "@/components/ui/button-link";
import {
  ANALYTICS_EVENTS,
  ANALYTICS_MARKETING_SECTIONS,
  ANALYTICS_SOURCES,
} from "@/lib/analytics-events";
import { cn } from "@/lib/cn";

/**
 * Mobile-only signup bar pinned to the bottom of the home page. It steps
 * aside when the final CTA section or the footer is on screen, so it never
 * covers them. Hidden from md up (desktop keeps the original hero).
 */
export function MobileSignupBar({ price }: { price: string }) {
  const [hidden, setHidden] = useState(false);

  useEffect(() => {
    const targets = [
      document.querySelector(
        `[data-analytics-section="${ANALYTICS_MARKETING_SECTIONS.FINAL_CTA}"]`,
      ),
      document.querySelector("footer"),
    ].filter((el): el is Element => el !== null);
    if (targets.length === 0) return;

    const visible = new Set<Element>();
    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) visible.add(entry.target);
        else visible.delete(entry.target);
      }
      setHidden(visible.size > 0);
    });
    targets.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, []);

  return (
    <div
      className={cn(
        "fixed inset-x-0 bottom-0 z-40 border-t border-border bg-canvas/95 px-4 pt-2.5 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur transition-transform duration-200 md:hidden",
        hidden && "pointer-events-none translate-y-full",
      )}
      aria-hidden={hidden}
    >
      <div className="flex items-center gap-3">
        <p className="shrink-0 text-meta text-muted">
          <span className="block text-[15px] font-bold leading-5 text-ink">
            Desde USD {price}
          </span>
          + IVA al mes
        </p>
        <ButtonLink
          href="/registro"
          tabIndex={hidden ? -1 : undefined}
          data-analytics-event={ANALYTICS_EVENTS.SIGNUP_CTA_CLICK}
          data-analytics-source={ANALYTICS_SOURCES.HOME_STICKY}
          className="min-h-12 flex-1 gap-2 font-bold whitespace-nowrap"
        >
          Crear mi cuenta <span aria-hidden="true">↗</span>
        </ButtonLink>
      </div>
    </div>
  );
}
