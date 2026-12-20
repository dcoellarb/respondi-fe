import type { PaymentConfirmResponse, Plan } from "@/api/types";
import {
  analyticsErrorCode,
  captureAnalyticsEvent,
  setAnalyticsPersonProperties,
  type AnalyticsProperties,
} from "@/lib/analytics";
import { ANALYTICS_EVENTS, ANALYTICS_PROPS } from "@/lib/analytics-events";

const PAGE_PATH = "/cuenta/suscripcion";

type PlanLike = Pick<Plan, "name" | "frequency"> & Partial<Pick<Plan, "price">>;

type CheckoutType = "new" | "upgrade";

function planProps(plan: PlanLike | null | undefined): AnalyticsProperties {
  if (!plan) return {};
  return {
    [ANALYTICS_PROPS.PLAN_NAME]: plan.name,
    [ANALYTICS_PROPS.PLAN_FREQUENCY]: plan.frequency,
    ...(typeof plan.price === "number"
      ? { [ANALYTICS_PROPS.PLAN_PRICE]: plan.price }
      : {}),
  };
}

function checkoutProps(
  plan: PlanLike,
  checkoutType: CheckoutType,
  previousPlan?: PlanLike | null,
): AnalyticsProperties {
  return {
    [ANALYTICS_PROPS.PAGE_PATH]: PAGE_PATH,
    ...planProps(plan),
    [ANALYTICS_PROPS.CHECKOUT_TYPE]: checkoutType,
    ...(previousPlan
      ? { [ANALYTICS_PROPS.PREVIOUS_PLAN_NAME]: previousPlan.name }
      : {}),
  };
}

export function trackCheckoutStarted(
  plan: PlanLike,
  checkoutType: CheckoutType,
  extras?: { previousPlan?: PlanLike | null; currency?: string },
) {
  captureAnalyticsEvent(ANALYTICS_EVENTS.CHECKOUT_STARTED, {
    ...checkoutProps(plan, checkoutType, extras?.previousPlan),
    ...(extras?.currency ? { [ANALYTICS_PROPS.CURRENCY]: extras.currency } : {}),
  });
}

export function trackCheckoutFailed(
  plan: PlanLike,
  checkoutType: CheckoutType,
  error: unknown,
  extras: { fiscalDataMissing: boolean; previousPlan?: PlanLike | null },
) {
  captureAnalyticsEvent(ANALYTICS_EVENTS.CHECKOUT_FAILED, {
    ...checkoutProps(plan, checkoutType, extras.previousPlan),
    [ANALYTICS_PROPS.ERROR_CODE]: analyticsErrorCode(error),
    [ANALYTICS_PROPS.FISCAL_DATA_MISSING]: extras.fiscalDataMissing,
  });
}

export function trackCheckoutAbandoned(
  plan: PlanLike,
  checkoutType: CheckoutType,
) {
  captureAnalyticsEvent(
    ANALYTICS_EVENTS.CHECKOUT_ABANDONED,
    checkoutProps(plan, checkoutType),
  );
}

/** Payphone redirect result (approved or cancelled). */
export function trackPaymentResult(result: PaymentConfirmResponse) {
  const props: AnalyticsProperties = {
    [ANALYTICS_PROPS.PAGE_PATH]: PAGE_PATH,
    ...planProps(result.plan),
    ...(typeof result.transactionId === "number"
      ? { [ANALYTICS_PROPS.TRANSACTION_ID]: result.transactionId }
      : {}),
  };

  if (result.status === "approved") {
    captureAnalyticsEvent(ANALYTICS_EVENTS.PAYMENT_CONFIRMED, props);
    if (result.plan) {
      setAnalyticsPersonProperties({
        plan_name: result.plan.name,
        plan_frequency: result.plan.frequency,
        subscription_status: "active",
      });
    }
  } else {
    captureAnalyticsEvent(ANALYTICS_EVENTS.PAYMENT_CANCELLED, props);
  }
}

export function trackPaymentFailed(error: unknown) {
  captureAnalyticsEvent(ANALYTICS_EVENTS.PAYMENT_FAILED, {
    [ANALYTICS_PROPS.PAGE_PATH]: PAGE_PATH,
    [ANALYTICS_PROPS.ERROR_CODE]: analyticsErrorCode(error),
  });
}

export function trackSubscriptionCancelled(plan: PlanLike) {
  captureAnalyticsEvent(ANALYTICS_EVENTS.SUBSCRIPTION_CANCELLED, {
    [ANALYTICS_PROPS.PAGE_PATH]: PAGE_PATH,
    ...planProps(plan),
  });
  setAnalyticsPersonProperties({
    plan_name: null,
    plan_frequency: null,
    subscription_status: "cancelled",
  });
}

export function trackSubscriptionCancelFailed(plan: PlanLike, error: unknown) {
  captureAnalyticsEvent(ANALYTICS_EVENTS.SUBSCRIPTION_CANCEL_FAILED, {
    [ANALYTICS_PROPS.PAGE_PATH]: PAGE_PATH,
    ...planProps(plan),
    [ANALYTICS_PROPS.ERROR_CODE]: analyticsErrorCode(error),
  });
}
