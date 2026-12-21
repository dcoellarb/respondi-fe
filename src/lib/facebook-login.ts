/**
 * Facebook Login helpers for Messenger and Instagram connections.
 * Reuses the Facebook JS SDK (same Meta app as WhatsApp Embedded Signup).
 */

import { getMetaAppId } from "@/lib/meta-embedded-signup";

/* ------------------------------------------------------------------ */
/*  Facebook SDK types (minimal surface for FB.login)                 */
/* ------------------------------------------------------------------ */

type FbAuthResponse = {
  accessToken?: string;
};

type FbLoginResponse = {
  authResponse?: FbAuthResponse | null;
  status?: string;
};

type FbSdk = {
  init: (params: {
    appId: string;
    cookie?: boolean;
    xfbml?: boolean;
    version: string;
  }) => void;
  login: (
    callback: (response: FbLoginResponse) => void,
    options: Record<string, unknown>,
  ) => void;
};

// Window.FB and Window.fbAsyncInit are declared globally in
// meta-embedded-signup.ts — we cast to our extended FbSdk locally.

const FB_SDK_SRC = "https://connect.facebook.net/en_US/sdk.js";
const GRAPH_VERSION = "v21.0";

/* ------------------------------------------------------------------ */
/*  SDK loader (shared singleton)                                     */
/* ------------------------------------------------------------------ */

let sdkPromise: Promise<FbSdk> | null = null;

/**
 * Eagerly load the Facebook SDK so it is available synchronously on user click.
 * Call once on component mount; the SDK will be on `window.FB` when done.
 */
export function preloadFacebookSdk(): Promise<void> {
  const appId = getMetaAppId();
  if (!appId) return Promise.resolve();
  return loadFacebookSdk(appId).then(() => undefined);
}

function loadFacebookSdk(appId: string): Promise<FbSdk> {
  if (typeof window === "undefined") {
    return Promise.reject(new Error("Facebook SDK requires a browser."));
  }
  if (window.FB) return Promise.resolve(window.FB as FbSdk);
  if (sdkPromise) return sdkPromise;

  sdkPromise = new Promise((resolve, reject) => {
    const previous = window.fbAsyncInit;
    window.fbAsyncInit = () => {
      try {
        previous?.();
        const fb = window.FB as FbSdk | undefined;
        fb?.init({
          appId,
          cookie: true,
          xfbml: false,
          version: GRAPH_VERSION,
        });
        if (!fb) {
          reject(new Error("Facebook SDK failed to initialize."));
          return;
        }
        resolve(fb);
      } catch (error) {
        reject(error);
      }
    };

    if (document.getElementById("facebook-jssdk")) return;

    const script = document.createElement("script");
    script.id = "facebook-jssdk";
    script.async = true;
    script.defer = true;
    script.crossOrigin = "anonymous";
    script.src = FB_SDK_SRC;
    script.onerror = () => {
      sdkPromise = null;
      reject(new Error("No se pudo cargar el SDK de Facebook."));
    };
    document.body.appendChild(script);
  });

  return sdkPromise;
}

/* ------------------------------------------------------------------ */
/*  Shared helpers                                                    */
/* ------------------------------------------------------------------ */

export function isFacebookLoginConfigured() {
  return Boolean(getMetaAppId());
}

/** @deprecated Use `isFacebookLoginConfigured` instead. */
export const isMessengerLoginConfigured = isFacebookLoginConfigured;

export type FacebookPage = {
  id: string;
  name: string;
  pictureUrl: string | null;
};

export class FacebookLoginError extends Error {
  readonly code:
    | "cancelled"
    | "no_pages"
    | "sdk"
    | "misconfigured"
    | "graph_error";

  constructor(code: FacebookLoginError["code"], message: string) {
    super(message);
    this.name = "FacebookLoginError";
    this.code = code;
  }
}

/** @deprecated Use `FacebookLoginError` instead. */
export const MessengerLoginError = FacebookLoginError;

/* ------------------------------------------------------------------ */
/*  Internal: FB.login with a given scope                             */
/* ------------------------------------------------------------------ */

async function facebookLogin(scope: string): Promise<string> {
  const appId = getMetaAppId();
  if (!appId) {
    throw new FacebookLoginError(
      "misconfigured",
      "Falta configurar el Facebook App ID.",
    );
  }

  // Use the pre-loaded SDK synchronously so FB.login() opens the popup
  // within the user-gesture context (required by mobile Safari).
  // Falls back to loading on demand for desktop or if preload hasn't finished.
  const FB =
    (typeof window !== "undefined" ? (window.FB as FbSdk | undefined) : undefined) ??
    (await loadFacebookSdk(appId));

  const response = await new Promise<FbLoginResponse>((resolve) => {
    FB.login((res) => resolve(res), { scope });
  });

  const accessToken = response.authResponse?.accessToken?.trim();
  if (!accessToken) {
    throw new FacebookLoginError(
      "cancelled",
      "Cancelaste el inicio de sesión de Facebook.",
    );
  }

  return accessToken;
}

/* ------------------------------------------------------------------ */
/*  Messenger login                                                   */
/* ------------------------------------------------------------------ */

/**
 * Facebook Login for Messenger. pages_messaging reads and answers the page's
 * conversations; pages_manage_metadata lets the backend subscribe the page to
 * the app's `messages` webhook during connect (without it Meta never delivers
 * the page's messages). Returns the user access token on success.
 */
export function messengerFacebookLogin(): Promise<string> {
  return facebookLogin(
    "pages_show_list,pages_messaging,pages_manage_metadata,business_management",
  );
}

/* ------------------------------------------------------------------ */
/*  Instagram login                                                   */
/* ------------------------------------------------------------------ */

/**
 * Facebook Login for Instagram DMs. instagram_basic and pages_read_engagement
 * read the Instagram account linked to the page; instagram_manage_messages
 * answers DMs; pages_manage_metadata subscribes the page to webhooks.
 * Returns the user access token on success.
 */
export function instagramFacebookLogin(): Promise<string> {
  return facebookLogin(
    "pages_show_list,pages_read_engagement,pages_manage_metadata,instagram_basic,instagram_manage_messages,business_management",
  );
}

/* ------------------------------------------------------------------ */
/*  Shared: fetch Facebook Pages via backend                          */
/* ------------------------------------------------------------------ */

/**
 * Fetch pages the user manages (direct + Business Portfolio) via
 * POST /api/account/pages. Used by both Messenger and Instagram flows.
 */
export async function fetchFacebookPages(
  userAccessToken: string,
): Promise<FacebookPage[]> {
  const { listFacebookPages } = await import("@/api/account");

  let pages: { id: string; name: string }[];
  try {
    pages = await listFacebookPages({ userAccessToken });
  } catch {
    throw new FacebookLoginError(
      "graph_error",
      "Error al obtener tus páginas de Facebook.",
    );
  }

  if (pages.length === 0) {
    throw new FacebookLoginError(
      "no_pages",
      "No encontramos páginas de Facebook administradas por tu cuenta. Crea una página primero.",
    );
  }

  return pages.map((page) => ({
    id: page.id,
    name: page.name,
    pictureUrl: null,
  }));
}
