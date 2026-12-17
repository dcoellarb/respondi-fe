/**
 * Payphone "Cajita de Pagos" SDK loader and renderer.
 *
 * Loads the external CSS + JS from Payphone's CDN, then creates
 * a `PPaymentButtonBox` instance targeting the container element.
 *
 * @see https://docs.payphone.app/cajita-de-pagos
 * @see https://docs.payphone.app/cajita-de-pagos#sec-subscription
 */

const PAYPHONE_CSS =
  "https://cdn.payphonetodoesposible.com/box/v2.0/payphone-payment-box.css";
const PAYPHONE_JS =
  "https://cdn.payphonetodoesposible.com/box/v2.0/payphone-payment-box.js";

/** Singleton promise so we only load the SDK once per session. */
let sdkPromise: Promise<void> | null = null;

/** Config accepted by PPaymentButtonBox for subscription payments. */
export type PayphoneWidgetConfig = {
  token: string;
  planId: string;
  clientTransactionId: string;
  currency: string;
  storeId: string;
  reference?: string;
};

/**
 * Loads the Payphone CSS stylesheet and JS SDK.
 * Safe to call multiple times — subsequent calls return the same promise.
 */
export function loadPayphoneSdk(): Promise<void> {
  if (sdkPromise) return sdkPromise;

  sdkPromise = new Promise<void>((resolve, reject) => {
    // ── CSS ──────────────────────────────────────────────────────
    if (!document.querySelector(`link[href="${PAYPHONE_CSS}"]`)) {
      const link = document.createElement("link");
      link.rel = "stylesheet";
      link.href = PAYPHONE_CSS;
      document.head.appendChild(link);
    }

    // ── JS ───────────────────────────────────────────────────────
    if (
      typeof (window as unknown as Record<string, unknown>)
        .PPaymentButtonBox === "function"
    ) {
      resolve();
      return;
    }

    const script = document.createElement("script");
    script.src = PAYPHONE_JS;
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => {
      sdkPromise = null;
      reject(new Error("No se pudo cargar el SDK de Payphone."));
    };
    document.head.appendChild(script);
  });

  return sdkPromise;
}

/**
 * Loads the SDK (if not already loaded) and renders the Payphone
 * payment button into the given container element.
 *
 * The container's inner HTML is cleared before rendering to handle
 * React strict-mode double-mount.
 */
export async function renderPayphoneButton(
  containerId: string,
  config: PayphoneWidgetConfig,
): Promise<void> {
  await loadPayphoneSdk();

  // Clear container in case of re-render
  const container = document.getElementById(containerId);
  if (container) container.innerHTML = "";

  // The global constructor added by the SDK script
  const W = window as unknown as {
    PPaymentButtonBox: new (cfg: PayphoneWidgetConfig) => {
      render: (id: string) => void;
    };
  };

  new W.PPaymentButtonBox({
    token: config.token,
    planId: config.planId,
    clientTransactionId: config.clientTransactionId,
    currency: config.currency,
    storeId: config.storeId,
    reference: config.reference ?? "Suscripción Respondi",
  }).render(containerId);
}
