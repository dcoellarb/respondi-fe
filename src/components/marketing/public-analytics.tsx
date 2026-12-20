"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { useAnalytics } from "@/hooks/use-analytics";
import { attributionProperties } from "@/lib/analytics";
import {
  ANALYTICS_EVENTS,
  ANALYTICS_PROPS,
} from "@/lib/analytics-events";

const SCROLL_MILESTONES = [25, 50, 75, 100] as const;

/**
 * Public-page analytics, all delegated so pages can stay server components:
 * - Clicks on any element with
 *     data-analytics-event="signup_cta_click"
 *     data-analytics-source="home_hero"
 * - Section views for elements with data-analytics-section="pricing"
 * - FAQ opens for <details data-analytics-faq-position="1">
 * - Scroll depth milestones (25/50/75/100%)
 */
export function PublicAnalytics() {
  const pathname = usePathname();
  const analytics = useAnalytics();
  const howItWorksSeen = useRef(false);

  useEffect(() => {
    analytics.capture(ANALYTICS_EVENTS.PAGE_VIEW, {
      [ANALYTICS_PROPS.PAGE_PATH]: pathname,
      ...attributionProperties(),
    });
  }, [analytics, pathname]);

  useEffect(() => {
    function onClick(event: MouseEvent) {
      const target = event.target;
      if (!(target instanceof Element)) return;

      const cta = target.closest<HTMLElement>("[data-analytics-event]");
      if (!cta) return;

      const eventName = cta.dataset.analyticsEvent;
      if (!eventName) return;

      const source = cta.dataset.analyticsSource;
      const href = cta.getAttribute("href");
      analytics.capture(eventName, {
        [ANALYTICS_PROPS.PAGE_PATH]: pathname,
        ...(source ? { [ANALYTICS_PROPS.SOURCE]: source } : {}),
        ...(eventName === ANALYTICS_EVENTS.CONTACT_CLICK
          ? {
              [ANALYTICS_PROPS.CONTACT_METHOD]: href?.startsWith("mailto:")
                ? "mailto"
                : "page",
            }
          : {}),
        ...attributionProperties(),
      });
    }

    document.addEventListener("click", onClick);
    return () => document.removeEventListener("click", onClick);
  }, [analytics, pathname]);

  useEffect(() => {
    if (pathname !== "/") {
      howItWorksSeen.current = false;
      return;
    }

    const section = document.getElementById("como-funciona");
    if (!section || typeof IntersectionObserver === "undefined") return;

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries.some(
          (entry) => entry.isIntersecting && entry.intersectionRatio >= 0.35,
        );
        if (!visible || howItWorksSeen.current) return;
        howItWorksSeen.current = true;
        analytics.capture(ANALYTICS_EVENTS.HOW_IT_WORKS_SECTION_VIEW, {
          [ANALYTICS_PROPS.PAGE_PATH]: pathname,
        });
      },
      { threshold: [0.35] },
    );

    observer.observe(section);
    return () => observer.disconnect();
  }, [analytics, pathname]);

  // Tagged sections: once per section per page load.
  useEffect(() => {
    if (typeof IntersectionObserver === "undefined") return;
    const sections = Array.from(
      document.querySelectorAll<HTMLElement>("[data-analytics-section]"),
    );
    if (sections.length === 0) return;

    const seen = new Set<string>();
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          // Tall sections (e.g. on mobile) can never reach 35% visible, so
          // also count them once they fill half the viewport.
          const visible =
            entry.intersectionRatio >= 0.35 ||
            entry.intersectionRect.height >= window.innerHeight * 0.5;
          if (!visible) continue;

          const el = entry.target as HTMLElement;
          const name = el.dataset.analyticsSection;
          if (!name || seen.has(name)) continue;
          seen.add(name);
          observer.unobserve(el);
          analytics.capture(ANALYTICS_EVENTS.MARKETING_SECTION_VIEW, {
            [ANALYTICS_PROPS.PAGE_PATH]: pathname,
            [ANALYTICS_PROPS.SECTION]: name,
          });
        }
      },
      { threshold: [0.1, 0.2, 0.35, 0.5] },
    );

    for (const el of sections) observer.observe(el);
    return () => observer.disconnect();
  }, [analytics, pathname]);

  // FAQ opens. `toggle` does not bubble, so listen in the capture phase.
  useEffect(() => {
    function onToggle(event: Event) {
      const target = event.target;
      if (!(target instanceof HTMLDetailsElement) || !target.open) return;
      const position = target.dataset.analyticsFaqPosition;
      if (!position) return;

      const question =
        target.querySelector("summary")?.textContent?.trim() ?? undefined;
      analytics.capture(ANALYTICS_EVENTS.FAQ_OPEN, {
        [ANALYTICS_PROPS.PAGE_PATH]: pathname,
        [ANALYTICS_PROPS.FAQ_POSITION]: Number(position),
        [ANALYTICS_PROPS.FAQ_QUESTION]: question,
      });
    }

    document.addEventListener("toggle", onToggle, true);
    return () => document.removeEventListener("toggle", onToggle, true);
  }, [analytics, pathname]);

  // Scroll depth milestones, once each per page load.
  useEffect(() => {
    const reached = new Set<number>();
    let frame = 0;

    function measure() {
      frame = 0;
      const doc = document.documentElement;
      // Pages that fit on screen have no meaningful depth.
      if (doc.scrollHeight <= window.innerHeight + 1) return;
      const percent =
        ((window.scrollY + window.innerHeight) / doc.scrollHeight) * 100;

      for (const milestone of SCROLL_MILESTONES) {
        // Small tolerance so 100% fires at the very bottom.
        if (percent + 1 < milestone || reached.has(milestone)) continue;
        reached.add(milestone);
        analytics.capture(ANALYTICS_EVENTS.SCROLL_DEPTH, {
          [ANALYTICS_PROPS.PAGE_PATH]: pathname,
          [ANALYTICS_PROPS.DEPTH_PERCENT]: milestone,
        });
      }
    }

    function onScroll() {
      if (frame) return;
      frame = window.requestAnimationFrame(measure);
    }

    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      if (frame) window.cancelAnimationFrame(frame);
    };
  }, [analytics, pathname]);

  return null;
}
