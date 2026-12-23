/**
 * Central list of PostHog event names and property values.
 * Add new public/private events here so call sites stay consistent.
 */

export const ANALYTICS_EVENTS = {
  /** Public marketing page view (pathname). */
  PAGE_VIEW: "page_view",

  /** Click on any "Crear mi cuenta" CTA that links to /registro. */
  SIGNUP_CTA_CLICK: "signup_cta_click",

  /** User landed on /registro. */
  SIGNUP_PAGE_VIEW: "signup_page_view",

  /** User clicked the submit button on the signup form (before API result). */
  SIGNUP_SUBMIT_CLICK: "signup_submit_click",

  /** Signup API succeeded. */
  SIGNUP_COMPLETED: "signup_completed",

  /** Signup API failed (funnel drop after submit). */
  SIGNUP_FAILED: "signup_failed",

  /** User landed on /iniciar-sesion. */
  LOGIN_PAGE_VIEW: "login_page_view",

  /** User clicked submit on the login form (before API result). */
  LOGIN_SUBMIT_CLICK: "login_submit_click",

  /** Login API succeeded. */
  LOGIN_COMPLETED: "login_completed",

  /** Login API failed. */
  LOGIN_FAILED: "login_failed",

  /** User landed on /recuperar-contrasena. */
  FORGOT_PASSWORD_PAGE_VIEW: "forgot_password_page_view",

  /** User submitted the email to request a reset code. */
  FORGOT_PASSWORD_SUBMIT: "forgot_password_submit",

  /** Reset code request succeeded (200). */
  FORGOT_PASSWORD_CODE_SENT: "forgot_password_code_sent",

  /** Reset code request failed (4xx). */
  FORGOT_PASSWORD_FAILED: "forgot_password_failed",

  /** User submitted the new password + code form. */
  FORGOT_PASSWORD_CONFIRM_SUBMIT: "forgot_password_confirm_submit",

  /** Password was successfully reset. */
  FORGOT_PASSWORD_COMPLETED: "forgot_password_completed",

  /** Confirm reset failed (bad code, expired, etc.). */
  FORGOT_PASSWORD_CONFIRM_FAILED: "forgot_password_confirm_failed",

  /** Click on "Ver cómo funciona" / nav to #como-funciona. */
  HOW_IT_WORKS_CLICK: "how_it_works_click",

  /** #como-funciona section scrolled into view (once per page load). */
  HOW_IT_WORKS_SECTION_VIEW: "how_it_works_section_view",

  /**
   * A tagged marketing section (data-analytics-section) scrolled into view,
   * once per section per page load. `section` says which one.
   */
  MARKETING_SECTION_VIEW: "marketing_section_view",

  /** User expanded a FAQ question on a public page. */
  FAQ_OPEN: "faq_open",

  /** Scroll depth milestone (25/50/75/100) on a public page, once each per page load. */
  SCROLL_DEPTH: "scroll_depth",

  /** Click on a "Contacto" / contact email link. */
  CONTACT_CLICK: "contact_click",

  /** Private /cuenta home while onboarding checklist is visible. */
  ACCOUNT_ONBOARDING_VIEW: "account_onboarding_view",

  /** Private /cuenta home after onboarding is done (summary + simulator). */
  ACCOUNT_DASHBOARD_VIEW: "account_dashboard_view",

  /** User opened a data section page (negocio / productos / …). */
  ACCOUNT_SECTION_VIEW: "account_section_view",

  /** User clicked Completar / Completar ahora from onboarding. */
  ACCOUNT_SECTION_START: "account_section_start",

  /** User skipped a section from onboarding (stored in localStorage). */
  ACCOUNT_SECTION_SKIP: "account_section_skip",

  /** User successfully saved a data section. */
  ACCOUNT_SECTION_SAVE_SUCCESS: "account_section_save_success",

  /** User tried to save a data section and the API failed. */
  ACCOUNT_SECTION_SAVE_FAILED: "account_section_save_failed",

  /** All onboarding steps are done or skipped. */
  ACCOUNT_ONBOARDING_COMPLETE: "account_onboarding_complete",

  /** Simulator UI became visible (home desktop or /cuenta/simulador). */
  SIMULATOR_VIEW: "simulator_view",

  /** Mobile CTA to open /cuenta/simulador. */
  SIMULATOR_OPEN_CLICK: "simulator_open_click",

  /** User sent a message in the WhatsApp simulator. */
  SIMULATOR_MESSAGE_SENT: "simulator_message_sent",

  /** Simulator returned a draft reply (HTTP 200). */
  SIMULATOR_REPLY_OK: "simulator_reply_ok",

  /** Simulator request failed or skipped (4xx/5xx). */
  SIMULATOR_REPLY_ERROR: "simulator_reply_error",

  /** User clicked "Cerrar sesión". */
  LOGOUT: "logout",

  /** Payment was prepared and the Payphone widget is about to show. */
  CHECKOUT_STARTED: "checkout_started",

  /** Preparing the payment failed (API error or missing fiscal data). */
  CHECKOUT_FAILED: "checkout_failed",

  /** User backed out of the Payphone widget before paying. */
  CHECKOUT_ABANDONED: "checkout_abandoned",

  /** Payphone redirect confirmed an approved payment. */
  PAYMENT_CONFIRMED: "payment_confirmed",

  /** Payphone redirect came back cancelled / declined. */
  PAYMENT_CANCELLED: "payment_cancelled",

  /** Confirming the Payphone redirect failed (API error). */
  PAYMENT_FAILED: "payment_failed",

  /** User cancelled their active subscription. */
  SUBSCRIPTION_CANCELLED: "subscription_cancelled",

  /** Cancelling the subscription failed. */
  SUBSCRIPTION_CANCEL_FAILED: "subscription_cancel_failed",

  /** User started connecting a messaging channel (Meta popup opened). */
  CHANNEL_CONNECT_STARTED: "channel_connect_started",

  /** A messaging channel was connected (API accepted it). */
  CHANNEL_CONNECT_SUCCEEDED: "channel_connect_succeeded",

  /** Connecting a channel failed or was cancelled at some step. */
  CHANNEL_CONNECT_FAILED: "channel_connect_failed",

  /** User disconnected a messaging channel. */
  CHANNEL_DISCONNECTED: "channel_disconnected",

  /** Disconnecting a channel failed. */
  CHANNEL_DISCONNECT_FAILED: "channel_disconnect_failed",

  /** Owner marked an alert as handled from the Mensajes screen. */
  ALERT_RESOLVED: "alert_resolved",

  /** Owner opened a customer's chat from an alert. */
  ALERT_LINK_OPENED: "alert_link_opened",

  /** Owner opened the recent conversation of an alert. */
  ALERT_CONVERSATION_OPENED: "alert_conversation_opened",
} as const;

export type AnalyticsEventName =
  (typeof ANALYTICS_EVENTS)[keyof typeof ANALYTICS_EVENTS];

/** Where a signup CTA / how-it-works link was clicked (data-analytics-source). */
export const ANALYTICS_SOURCES = {
  HOME_HERO: "home_hero",
  /** CTA shown inside the landing demo chat after the first reply. */
  HOME_DEMO: "home_demo",
  /** Mobile signup bar pinned to the bottom of the home page. */
  HOME_STICKY: "home_sticky",
  HOME_PRICING: "home_pricing",
  HOME_FOOTER: "home_footer",
  HEADER_DESKTOP: "header_desktop",
  HEADER_MOBILE: "header_mobile",
  LOGIN_PAGE: "login_page",
  ABOUT_PAGE: "about_page",
  ONBOARDING: "onboarding",
  ACCOUNT_NAV: "account_nav",
  FOOTER: "footer",
  ABOUT_CONTACT: "about_contact",
} as const;

/** Values for data-analytics-section on public pages. */
export const ANALYTICS_MARKETING_SECTIONS = {
  /** Landing hero demo chat. */
  DEMO: "demo",
  PRIVACY: "privacy",
  PRICING: "pricing",
  FAQ: "faq",
  FINAL_CTA: "final_cta",
} as const;

export type AnalyticsMarketingSection =
  (typeof ANALYTICS_MARKETING_SECTIONS)[keyof typeof ANALYTICS_MARKETING_SECTIONS];

export type AnalyticsSource =
  (typeof ANALYTICS_SOURCES)[keyof typeof ANALYTICS_SOURCES];

/** Account data sections (align with onboarding ids). */
export const ANALYTICS_SECTIONS = {
  NEGOCIO: "negocio",
  WHATSAPP: "whatsapp",
  CONEXIONES: "conexiones",
  INSTAGRAM: "instagram",
  MESSENGER: "messenger",
  PRODUCTOS: "productos",
  DIRECCIONES: "direcciones",
  PREGUNTAS: "preguntas",
  SUSCRIPCION: "suscripcion",
  MENSAJES: "mensajes",
} as const;

export type AnalyticsSection =
  (typeof ANALYTICS_SECTIONS)[keyof typeof ANALYTICS_SECTIONS];

/** Which simulator surface sent a message. */
export const ANALYTICS_SURFACES = {
  PUBLIC_HERO: "public_hero",
  PRIVATE_HOME: "private_home",
  PRIVATE_SIMULATOR_PAGE: "private_simulator_page",
} as const;

export type AnalyticsSurface =
  (typeof ANALYTICS_SURFACES)[keyof typeof ANALYTICS_SURFACES];

/** How a simulator message was sent (public demo). */
export const ANALYTICS_INPUT_METHODS = {
  /** Tapped one of the predefined questions. */
  CHIP: "chip",
  /** Typed their own question. */
  TYPED: "typed",
} as const;

export type AnalyticsInputMethod =
  (typeof ANALYTICS_INPUT_METHODS)[keyof typeof ANALYTICS_INPUT_METHODS];

/** Messaging channels a business can connect. */
export const ANALYTICS_CHANNELS = {
  WHATSAPP: "whatsapp",
  INSTAGRAM: "instagram",
  MESSENGER: "messenger",
} as const;

export type AnalyticsChannel =
  (typeof ANALYTICS_CHANNELS)[keyof typeof ANALYTICS_CHANNELS];

/** Step of a channel connect flow where something happened. */
export const ANALYTICS_CONNECT_STEPS = {
  /** Meta popup (Embedded Signup / Facebook Login). */
  META_LOGIN: "meta_login",
  /** Fetching the user's Facebook pages. */
  PAGE_LIST: "page_list",
  /** User picked a page; our API links it. */
  PAGE_SELECT: "page_select",
  /** WhatsApp Cloud API number needs the two-step PIN. */
  PIN: "pin",
  /** Our API call that stores the connection. */
  API: "api",
  /** Blocked before the popup (no business profile / misconfigured). */
  PRECONDITION: "precondition",
} as const;

export type AnalyticsConnectStep =
  (typeof ANALYTICS_CONNECT_STEPS)[keyof typeof ANALYTICS_CONNECT_STEPS];

/** Common property keys — keep payloads lean (no PII / message bodies). */
export const ANALYTICS_PROPS = {
  PAGE_PATH: "page_path",
  SOURCE: "source",
  SURFACE: "surface",
  SECTION: "section",
  ITEM_COUNT: "item_count",
  START_CLEAN: "start_clean",
  /** Simulator: "chip" (predefined question) or "typed". */
  INPUT_METHOD: "input_method",
  /** Simulator: which predefined question (horarios / precios / ubicacion). Never message text. */
  QUESTION_KEY: "question_key",
  /** Simulator: 1-based customer message number in this chat. */
  TURN: "turn",
  SUCCESS: "success",
  ERROR_CODE: "error_code",
  STATUS: "status",
  UTM_SOURCE: "utm_source",
  UTM_MEDIUM: "utm_medium",
  UTM_CAMPAIGN: "utm_campaign",
  UTM_CONTENT: "utm_content",
  UTM_TERM: "utm_term",
  REFERRER_HOST: "referrer_host",
  CHANNEL: "channel",
  STEP: "step",
  /** WhatsApp only: "coexistence" (existing app number) or "cloud_api". */
  WHATSAPP_MODE: "whatsapp_mode",
  PLAN_NAME: "plan_name",
  PLAN_FREQUENCY: "plan_frequency",
  PLAN_PRICE: "plan_price",
  /** "new" (no plan yet) or "upgrade" (from an active plan). */
  CHECKOUT_TYPE: "checkout_type",
  PREVIOUS_PLAN_NAME: "previous_plan_name",
  CURRENCY: "currency",
  TRANSACTION_ID: "transaction_id",
  /** Scroll depth milestone in percent (25, 50, 75, 100). */
  DEPTH_PERCENT: "depth_percent",
  /** FAQ question text (our own content, not user input). */
  FAQ_QUESTION: "faq_question",
  /** 1-based position of the FAQ question. */
  FAQ_POSITION: "faq_position",
  /** "mailto" or "page" for contact links. */
  CONTACT_METHOD: "contact_method",
  /** True when the failure was the missing-fiscal-data gate. */
  FISCAL_DATA_MISSING: "fiscal_data_missing",
  /** Alerts: "chat" or "account". */
  ALERT_KIND: "alert_kind",
  /** Alerts: reason codes (e.g. purchase_intent). Never customer data. */
  ALERT_REASONS: "alert_reasons",
  /** Alerts: "manual" or "owner_reply". */
  RESOLVED_BY: "resolved_by",
  /** Alerts: whole minutes from the first message to resolution. */
  MINUTES_OPEN: "minutes_open",
} as const;
