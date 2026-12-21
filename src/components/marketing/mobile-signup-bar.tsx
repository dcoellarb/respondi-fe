"use client";

import { useEffect, useState } from "react";
import { DEMO_USED_EVENT } from "@/components/marketing/hero-demo";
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
  const [atEnd, setAtEnd] = useState(false);
  // Waits until the visitor tries the demo or starts scrolling.
  const [engaged, setEngaged] = useState(false);
  const hidden = atEnd || !engaged;

  // Lets the mobile hero make room for the bar once it has appeared. It stays
  // set when the bar steps aside at the end of the page, so nothing jumps.
  useEffect(() => {
    document.documentElement.toggleAttribute("data-signup-bar", engaged);
    return () => document.documentElement.removeAttribute("data-signup-bar");
  }, [engaged]);

  useEffect(() => {
    if (engaged) return;
    const engage = () => setEngaged(true);
    const onScroll = () => {
      if (window.scrollY > 24) engage();
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener(DEMO_USED_EVENT, engage);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener(DEMO_USED_EVENT, engage);
    };
  }, [engaged]);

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
      setAtEnd(visible.size > 0);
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
          Crea tu cuenta gratis <span aria-hidden="true">↗</span>
        </ButtonLink>
      </div>
    </div>
  );
}
