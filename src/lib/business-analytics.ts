import type { Profile } from "@/api/types";
import {
  setAnalyticsBusinessGroup,
  type AnalyticsProperties,
} from "@/lib/analytics";

/** Messages handled this calendar month, from the profile's monthly counters. */
function messagesThisMonth(profile: Profile): number | undefined {
  const counts = profile.messagesCount;
  if (!counts) return undefined;
  const now = new Date();
  const entry = counts.find(
    (c) => c.year === now.getFullYear() && c.month === now.getMonth() + 1,
  );
  return entry?.count ?? 0;
}

/**
 * Group properties for the business. `name` is the business name (PostHog
 * uses it as the group's label); no contact names, phones or fiscal ids.
 */
export function businessGroupProperties(profile: Profile): AnalyticsProperties {
  const props: AnalyticsProperties = {
    name: profile.businessName,
    plan_name: profile.plan?.name ?? null,
    plan_frequency: profile.plan?.frequency ?? null,
    subscription_status: profile.plan ? "active" : "none",
    schedule_mode: profile.scheduleMode,
    business_created_at: profile.createdAt,
  };
  const messages = messagesThisMonth(profile);
  if (typeof messages === "number") props.messages_this_month = messages;
  return props;
}

/** Group the current user's events under their business. */
export function syncBusinessGroup(
  ownerId: string | null | undefined,
  profile: Profile | null | undefined,
) {
  if (!ownerId || !profile) return;
  setAnalyticsBusinessGroup(ownerId, businessGroupProperties(profile));
}
