import { analyticsErrorCode, captureAnalyticsEvent } from "@/lib/analytics";
import {
  ANALYTICS_EVENTS,
  ANALYTICS_PROPS,
  type AnalyticsChannel,
  type AnalyticsConnectStep,
} from "@/lib/analytics-events";

type WhatsAppMode = "coexistence" | "cloud_api";

function channelProps(channel: AnalyticsChannel) {
  return {
    [ANALYTICS_PROPS.CHANNEL]: channel,
    [ANALYTICS_PROPS.PAGE_PATH]: `/cuenta/${channel}`,
  };
}

export function trackChannelConnectStarted(channel: AnalyticsChannel) {
  captureAnalyticsEvent(
    ANALYTICS_EVENTS.CHANNEL_CONNECT_STARTED,
    channelProps(channel),
  );
}

export function trackChannelConnectSucceeded(
  channel: AnalyticsChannel,
  extras?: { whatsappMode?: WhatsAppMode },
) {
  captureAnalyticsEvent(ANALYTICS_EVENTS.CHANNEL_CONNECT_SUCCEEDED, {
    ...channelProps(channel),
    ...(extras?.whatsappMode
      ? { [ANALYTICS_PROPS.WHATSAPP_MODE]: extras.whatsappMode }
      : {}),
  });
}

/**
 * `error` may be an API error, an EmbeddedSignupError / FacebookLoginError
 * (code "cancelled" means the user closed the Meta popup), or a string code.
 */
export function trackChannelConnectFailed(
  channel: AnalyticsChannel,
  step: AnalyticsConnectStep,
  error: unknown,
  extras?: { whatsappMode?: WhatsAppMode },
) {
  captureAnalyticsEvent(ANALYTICS_EVENTS.CHANNEL_CONNECT_FAILED, {
    ...channelProps(channel),
    [ANALYTICS_PROPS.STEP]: step,
    [ANALYTICS_PROPS.ERROR_CODE]:
      typeof error === "string" ? error : analyticsErrorCode(error),
    ...(extras?.whatsappMode
      ? { [ANALYTICS_PROPS.WHATSAPP_MODE]: extras.whatsappMode }
      : {}),
  });
}

export function trackChannelDisconnected(channel: AnalyticsChannel) {
  captureAnalyticsEvent(
    ANALYTICS_EVENTS.CHANNEL_DISCONNECTED,
    channelProps(channel),
  );
}

export function trackChannelDisconnectFailed(
  channel: AnalyticsChannel,
  error: unknown,
) {
  captureAnalyticsEvent(ANALYTICS_EVENTS.CHANNEL_DISCONNECT_FAILED, {
    ...channelProps(channel),
    [ANALYTICS_PROPS.ERROR_CODE]: analyticsErrorCode(error),
  });
}
