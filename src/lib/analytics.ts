import posthog from "posthog-js";
import {
  ANALYTICS_EVENTS,
  ANALYTICS_PROPS,
  type AnalyticsEventName,
} from "@/lib/analytics-events";

/**
 * Analytics (PostHog) runs only on the production deployment.
 * Local, preview, and staging must never init or send events.
 *
 * Uses NEXT_PUBLIC_VERCEL_ENV so the check is available in the browser bundle
 * (inlined at build time; set only in .env.production / `pnpm deploy`).
 * - production → enabled
 * - preview / development / staging / unset → disabled
 */
export function isProductionAnalytics(): boolean {
  return process.env.NEXT_PUBLIC_VERCEL_ENV === "production";
}

export function isPostHogConfigured(): boolean {
  return Boolean(
    process.env.NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN &&
      process.env.NEXT_PUBLIC_POSTHOG_HOST,
  );
}

/** True only when we should talk to PostHog at all. */
export function canUsePostHog(): boolean {
  return isProductionAnalytics() && isPostHogConfigured();
}

export type AnalyticsProperties = Record<
  string,
  string | number | boolean | null | undefined
>;

/** Attribution fields from the current URL + document.referrer (no full referrer URL). */
export function attributionProperties(): AnalyticsProperties {
  if (typeof window === "undefined") return {};

  const params = new URLSearchParams(window.location.search);
  const props: AnalyticsProperties = {};

  for (const key of [
    ANALYTICS_PROPS.UTM_SOURCE,
    ANALYTICS_PROPS.UTM_MEDIUM,
    ANALYTICS_PROPS.UTM_CAMPAIGN,
    ANALYTICS_PROPS.UTM_CONTENT,
    ANALYTICS_PROPS.UTM_TERM,
  ] as const) {
    const value = params.get(key);
    if (value) props[key] = value;
  }

  try {
    if (document.referrer) {
      props[ANALYTICS_PROPS.REFERRER_HOST] = new URL(document.referrer).hostname;
    }
  } catch {
    // ignore invalid referrer
  }

  return props;
}

/**
 * Capture a PostHog event. No-ops outside production or when PostHog is unset.
 * Prefer `useAnalytics().capture` from React components.
 */
export function captureAnalyticsEvent(
  event: AnalyticsEventName | string,
  properties?: AnalyticsProperties,
) {
  if (!canUsePostHog()) return;
  if (typeof window === "undefined") return;
  posthog.capture(event, properties);
}

export function captureAnalyticsException(error: unknown) {
  if (!canUsePostHog()) return;
  if (typeof window === "undefined") return;
  posthog.captureException(error);
}

/**
 * Tie this browser's events (including earlier anonymous marketing visits)
 * to the account. Uses the Cognito id as distinct id; no email/name is sent
 * (keep person properties free of PII). Safe to call repeatedly.
 */
export function identifyAnalyticsUser(
  user: { cognitoId: string; authProvider?: string } | null | undefined,
) {
  if (!canUsePostHog()) return;
  if (typeof window === "undefined") return;
  if (!user?.cognitoId) return;
  if (posthog.get_distinct_id() === user.cognitoId) return;
  posthog.identify(
    user.cognitoId,
    user.authProvider ? { auth_provider: user.authProvider } : undefined,
  );
}

/** Set properties on the identified person (e.g. current plan). */
export function setAnalyticsPersonProperties(properties: AnalyticsProperties) {
  if (!canUsePostHog()) return;
  if (typeof window === "undefined") return;
  posthog.setPersonProperties(properties);
}

/** PostHog group type for a Respondi business (one per owner account). */
export const ANALYTICS_GROUP_BUSINESS = "business";

/**
 * Attach subsequent events to the business so insights can be broken down
 * and retention measured per business. Group properties are merged in PostHog.
 * Requires the Group Analytics add-on in PostHog to show up in the UI.
 */
export function setAnalyticsBusinessGroup(
  businessId: string | null | undefined,
  properties?: AnalyticsProperties,
) {
  if (!canUsePostHog()) return;
  if (typeof window === "undefined") return;
  if (!businessId) return;
  posthog.group(ANALYTICS_GROUP_BUSINESS, businessId, properties);
}

/** Forget the identified user (call on sign-out). */
export function resetAnalyticsUser() {
  if (!canUsePostHog()) return;
  if (typeof window === "undefined") return;
  posthog.reset();
}

/** Short error code for event properties (API code, HTTP status, or SDK code). */
export function analyticsErrorCode(error: unknown): string {
  if (error && typeof error === "object") {
    const e = error as { code?: unknown; status?: unknown };
    if (typeof e.code === "string" && e.code) return e.code;
    if (typeof e.status === "number") return String(e.status);
  }
  return "unknown";
}

/** @deprecated Prefer captureAnalyticsEvent(ANALYTICS_EVENTS.*, …) */
export function track(event: string, path: string) {
  captureAnalyticsEvent(event, { [ANALYTICS_PROPS.PAGE_PATH]: path });
}

export { ANALYTICS_EVENTS, ANALYTICS_PROPS };
