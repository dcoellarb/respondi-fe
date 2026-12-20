import posthog from "posthog-js";
import { canUsePostHog, isProductionAnalytics } from "@/lib/analytics";

/**
 * PostHog boots only in production. Dev / staging / preview never init,
 * so autocapture and exception capture stay off outside prod.
 */
if (canUsePostHog()) {
  const token = process.env.NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN!;
  const host = process.env.NEXT_PUBLIC_POSTHOG_HOST!;

  posthog.init(token, {
    api_host: host,
    defaults: "2026-08-30",
    // Standard $pageview on every route change (public + private), which
    // also feeds PostHog Web Analytics and $initial_utm_* person props.
    // The custom `page_view` event (public pages) is kept for existing insights.
    capture_pageview: "history_change",
    capture_pageleave: true,
    capture_exceptions: true,
    debug: false,
  });
} else if (
  process.env.NODE_ENV === "development" &&
  isProductionAnalytics() === false
) {
  // Quiet in non-prod: missing tokens are expected locally and on staging.
}
