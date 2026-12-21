"use client";

import Link from "next/link";
import { useEffect, useState, useSyncExternalStore } from "react";
import {
  useAccount,
  useConnectInstagram,
  useDisconnectInstagram,
  useInstagramConnection,
} from "@/api/hooks";
import { isApiError } from "@/api/errors";
import { AccountSectionAnalytics } from "@/components/account/account-section-analytics";
import { Button, buttonClassName } from "@/components/ui/button";
import { Callout } from "@/components/ui/callout";
import { SkeletonStatus } from "@/components/ui/skeleton";
import { accountErrorMessage } from "@/lib/account-messages";
import {
  ANALYTICS_CHANNELS,
  ANALYTICS_CONNECT_STEPS,
  ANALYTICS_SECTIONS,
  type AnalyticsConnectStep,
} from "@/lib/analytics-events";
import {
  trackChannelConnectFailed,
  trackChannelConnectStarted,
  trackChannelConnectSucceeded,
  trackChannelDisconnected,
  trackChannelDisconnectFailed,
} from "@/lib/channel-analytics";
import {
  type FacebookPage,
  FacebookLoginError,
  fetchFacebookPages,
  isFacebookLoginConfigured,
  instagramFacebookLogin,
  preloadFacebookSdk,
} from "@/lib/facebook-login";
import type { InstagramConnection } from "@/api/types";

/**
 * Hide the connect flow from the public while the instagram_manage_messages
 * permission is pending approval from Meta. Flip to `false` to re-enable.
 * Opening this page with `?preview=instagram` shows the flow anyway, for
 * testers and the App Review screencast.
 */
const INSTAGRAM_COMING_SOON = true;
const PREVIEW_PARAM = "instagram";

function isInstagramPreview() {
  return new URLSearchParams(window.location.search).get("preview") === PREVIEW_PARAM;
}

const noSubscribe = () => () => {};

const IG = ANALYTICS_CHANNELS.INSTAGRAM;

const instagramNav = {
  label: "Instagram DMs",
  description:
    "Conecta tu cuenta de Instagram Business para atender mensajes directos automáticamente.",
} as const;

function formatConnectedAt(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat("es-EC", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

function connectFlowErrorMessage(error: unknown) {
  if (error instanceof FacebookLoginError) {
    return error.message;
  }
  if (isApiError(error)) {
    switch (error.code) {
      case "IG_NOT_FOUND":
        return "Esta página no tiene una cuenta de Instagram Business vinculada. Vincúlala desde la configuración de la página de Facebook → Instagram.";
      case "SUBSCRIBE_FAILED":
        return "No pudimos activar la recepción de mensajes para esta página. Vuelve a conectar y acepta todos los permisos que pide Facebook.";
      case "INSTAGRAM_IN_USE":
        return "Esta cuenta de Instagram ya está conectada a otra cuenta de Respondi.";
      case "INSTAGRAM_GRAPH_ERROR":
      case "GRAPH_ERROR":
      case "META_GRAPH_ERROR":
      case "META_ERROR":
        return "No se pudo conectar con Instagram. Inténtalo de nuevo.";
      default:
        break;
    }
  }
  return accountErrorMessage(error);
}

export function InstagramConnectPage() {
  const account = useAccount();
  const hasProfile = Boolean(account.data);
  const instagram = useInstagramConnection({ enabled: hasProfile });
  const connect = useConnectInstagram();
  const disconnect = useDisconnectInstagram();

  const [userAccessToken, setUserAccessToken] = useState<string | null>(null);
  const [pages, setPages] = useState<FacebookPage[] | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const metaReady = isFacebookLoginConfigured();
  const [sdkReady, setSdkReady] = useState(false);
  const preview = useSyncExternalStore(noSubscribe, isInstagramPreview, () => false);
  const comingSoon = INSTAGRAM_COMING_SOON && !preview;

  useEffect(() => {
    if (comingSoon) return;
    preloadFacebookSdk()
      .then(() => setSdkReady(true))
      .catch(() => {});
  }, [comingSoon]);

  const connected =
    instagram.data?.connected === true ? instagram.data : null;

  async function onStartConnect() {
    setFormError(null);
    setPages(null);
    setUserAccessToken(null);

    if (!hasProfile) {
      trackChannelConnectFailed(
        IG,
        ANALYTICS_CONNECT_STEPS.PRECONDITION,
        "missing_profile",
      );
      setFormError("Primero completa y guarda los datos del negocio.");
      return;
    }
    if (!metaReady) {
      trackChannelConnectFailed(
        IG,
        ANALYTICS_CONNECT_STEPS.PRECONDITION,
        "misconfigured",
      );
      setFormError("Falta configurar el Facebook App ID en este entorno.");
      return;
    }

    trackChannelConnectStarted(IG);
    setBusy(true);
    let step: AnalyticsConnectStep = ANALYTICS_CONNECT_STEPS.META_LOGIN;
    try {
      const token = await instagramFacebookLogin();
      setUserAccessToken(token);

      step = ANALYTICS_CONNECT_STEPS.PAGE_LIST;
      const userPages = await fetchFacebookPages(token);
      setPages(userPages);
    } catch (error) {
      trackChannelConnectFailed(IG, step, error);
      setFormError(connectFlowErrorMessage(error));
    } finally {
      setBusy(false);
    }
  }

  async function onSelectPage(page: FacebookPage) {
    if (!userAccessToken) return;
    setFormError(null);
    setBusy(true);
    try {
      await connect.mutateAsync({
        userAccessToken,
        pageId: page.id,
      });
      trackChannelConnectSucceeded(IG);
      setPages(null);
      setUserAccessToken(null);
    } catch (error) {
      trackChannelConnectFailed(IG, ANALYTICS_CONNECT_STEPS.PAGE_SELECT, error);
      setFormError(connectFlowErrorMessage(error));
    } finally {
      setBusy(false);
    }
  }

  async function onDisconnect() {
    setFormError(null);
    setBusy(true);
    try {
      await disconnect.mutateAsync();
      trackChannelDisconnected(IG);
    } catch (error) {
      trackChannelDisconnectFailed(IG, error);
      setFormError(accountErrorMessage(error));
    } finally {
      setBusy(false);
    }
  }

  if (account.isLoading || (hasProfile && instagram.isLoading)) {
    return (
      <div className="flex flex-col gap-4">
        <AccountSectionAnalytics section={ANALYTICS_SECTIONS.INSTAGRAM} />
        <SkeletonStatus />
      </div>
    );
  }

  if (account.isError) {
    return (
      <div className="flex flex-col gap-4">
        <AccountSectionAnalytics section={ANALYTICS_SECTIONS.INSTAGRAM} />
        <h1 className="text-page-title">{instagramNav.label}</h1>
        <p role="alert" className="form-error text-body font-semibold">
          {accountErrorMessage(account.error)}
        </p>
      </div>
    );
  }

  if (!hasProfile) {
    return (
      <div className="flex flex-col gap-4">
        <AccountSectionAnalytics section={ANALYTICS_SECTIONS.INSTAGRAM} />
        <h1 className="text-page-title">{instagramNav.label}</h1>
        <Callout>
          Primero completa y guarda los datos del negocio. Después podrás
          conectar Instagram.
        </Callout>
        <Link
          href="/cuenta/negocio"
          className={buttonClassName("primary", "w-full sm:w-auto")}
        >
          Ir a datos del negocio
        </Link>
      </div>
    );
  }

  if (instagram.isError) {
    return (
      <div className="flex flex-col gap-4">
        <AccountSectionAnalytics section={ANALYTICS_SECTIONS.INSTAGRAM} />
        <h1 className="text-page-title">{instagramNav.label}</h1>
        <p role="alert" className="form-error text-body font-semibold">
          {accountErrorMessage(instagram.error)}
        </p>
        <Button type="button" onClick={() => void instagram.refetch()}>
          Reintentar
        </Button>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <AccountSectionAnalytics section={ANALYTICS_SECTIONS.INSTAGRAM} />
      <header className="flex flex-col gap-2">
        <Link
          href="/cuenta/conexiones"
          className="text-meta font-semibold text-brand underline-offset-2 hover:underline"
        >
          ← Conexiones
        </Link>
        <h1 className="text-page-title">{instagramNav.label}</h1>
        <p className="max-w-xl text-body text-muted">
          {instagramNav.description}
        </p>
      </header>

      {formError ? (
        <p
          role="alert"
          className="form-error rounded-control border border-[#f5c2c0] bg-[#fef3f2] px-3 py-2 text-label font-semibold"
        >
          {formError}
        </p>
      ) : null}

      {connected ? (
        <ConnectedPanel
          connection={connected}
          busy={busy || disconnect.isPending}
          onDisconnect={() => void onDisconnect()}
        />
      ) : pages ? (
        <PagePickerPanel
          pages={pages}
          busy={busy || connect.isPending}
          onSelect={(page) => void onSelectPage(page)}
          onCancel={() => {
            setPages(null);
            setUserAccessToken(null);
            setFormError(null);
          }}
        />
      ) : comingSoon ? (
        <ComingSoonPanel />
      ) : (
        <DisconnectedPanel
          busy={busy}
          metaReady={metaReady}
          sdkReady={sdkReady}
          onConnect={() => void onStartConnect()}
        />
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Sub-panels                                                        */
/* ------------------------------------------------------------------ */

function ComingSoonPanel() {
  return (
    <div className="flex max-w-xl flex-col gap-5">
      <Callout>
        La conexión de Instagram DMs estará disponible próximamente.
        Estamos completando el proceso de aprobación de permisos con Meta.
      </Callout>

      <Button type="button" className="w-full sm:w-auto" disabled>
        Próximamente
      </Button>
    </div>
  );
}

function DisconnectedPanel({
  busy,
  metaReady,
  sdkReady,
  onConnect,
}: {
  busy: boolean;
  metaReady: boolean;
  sdkReady: boolean;
  onConnect: () => void;
}) {
  return (
    <div className="flex max-w-xl flex-col gap-5">
      <details open className="group/req rounded-control border border-border bg-surface">
        <summary className="flex cursor-pointer list-none items-center gap-2 px-4 py-3 select-none [&::-webkit-details-marker]:hidden">
          <span className="text-meta text-muted transition-transform group-open/req:rotate-90" aria-hidden>▸</span>
          <h2 className="text-section font-semibold text-ink">Antes de empezar</h2>
        </summary>
        <div className="flex flex-col gap-3 border-t border-border px-4 py-4">
          <ul className="flex list-disc flex-col gap-1.5 pl-5 text-body text-muted">
            <li>
              Una cuenta de{" "}
              <strong className="text-ink">Instagram Business o de creador</strong>{" "}
              (no una cuenta personal). Puedes convertirla desde la app de
              Instagram: Configuración → Cuenta → Cambiar a cuenta profesional.
            </li>
            <li>
              Una{" "}
              <strong className="text-ink">página de Facebook</strong> vinculada
              a esa cuenta de Instagram.{" "}
              <a
                href="https://www.facebook.com/settings/?tab=linked_instagram"
                target="_blank"
                rel="noopener noreferrer"
                className="font-semibold text-brand underline-offset-2 hover:underline"
              >
                Vincular página e Instagram
              </a>
            </li>
            <li>
              Ser <strong className="text-ink">administrador</strong> de la
              página de Facebook.
            </li>
          </ul>
        </div>
      </details>

      <details className="group/steps rounded-control border border-border bg-surface">
        <summary className="flex cursor-pointer list-none items-center gap-2 px-4 py-3 select-none [&::-webkit-details-marker]:hidden">
          <span className="text-meta text-muted transition-transform group-open/steps:rotate-90" aria-hidden>▸</span>
          <h2 className="text-section font-semibold text-ink">Pasos del proceso</h2>
        </summary>
        <div className="flex flex-col gap-3 border-t border-border px-4 py-4">
          <ol className="flex list-decimal flex-col gap-1.5 pl-5 text-body text-muted">
            <li>
              Haz clic en{" "}
              <strong className="text-ink">Conectar Instagram</strong>. Se
              abrirá Facebook Login.
            </li>
            <li>
              Inicia sesión con la cuenta que administra la página y autoriza los
              permisos de mensajes.
            </li>
            <li>
              Elige la página de Facebook cuya cuenta de Instagram quieres
              conectar.
            </li>
          </ol>
        </div>
      </details>

      <Callout>
        Los clientes que te escriban por mensajes directos de Instagram
        recibirán respuestas automáticas de Respondi. El cliente debe enviar el
        primer mensaje; después tienes 24 horas para responder.
      </Callout>

      {!metaReady ? (
        <p role="alert" className="form-error text-label font-semibold">
          Este entorno no tiene configurado el Facebook App ID
          (`NEXT_PUBLIC_META_APP_ID`).
        </p>
      ) : null}

      <Button
        type="button"
        className="w-full sm:w-auto"
        disabled={busy || !metaReady || !sdkReady}
        onClick={onConnect}
      >
        {busy ? "Conectando…" : !sdkReady ? "Cargando Facebook…" : "Conectar Instagram"}
      </Button>
    </div>
  );
}

function PagePickerPanel({
  pages,
  busy,
  onSelect,
  onCancel,
}: {
  pages: FacebookPage[];
  busy: boolean;
  onSelect: (page: FacebookPage) => void;
  onCancel: () => void;
}) {
  return (
    <div className="flex max-w-xl flex-col gap-5">
      <p className="text-body text-muted">
        Elige la página de Facebook cuya cuenta de Instagram quieres conectar:
      </p>

      <Callout>
        La página que elijas debe tener una cuenta de Instagram Business o de
        creador vinculada. Si no la tiene, el servidor responderá con un error.
      </Callout>

      <ul className="flex flex-col gap-3">
        {pages.map((page) => (
          <li
            key={page.id}
            className="rounded-control border border-border bg-surface px-4 py-3"
          >
            <div className="flex items-center justify-between gap-3">
              <div className="flex min-w-0 items-center gap-3">
                {page.pictureUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={page.pictureUrl}
                    alt=""
                    className="size-10 shrink-0 rounded-full"
                  />
                ) : (
                  <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-canvas text-meta font-semibold text-muted">
                    {page.name.charAt(0).toUpperCase()}
                  </span>
                )}
                <div className="min-w-0">
                  <p className="truncate text-label font-semibold text-ink">
                    {page.name}
                  </p>
                  <p className="text-meta text-muted">ID: {page.id}</p>
                </div>
              </div>
              <Button
                type="button"
                className="shrink-0"
                disabled={busy}
                onClick={() => onSelect(page)}
              >
                {busy ? "Conectando…" : "Conectar"}
              </Button>
            </div>
          </li>
        ))}
      </ul>

      <Button
        type="button"
        variant="secondary"
        className="w-full sm:w-auto"
        disabled={busy}
        onClick={onCancel}
      >
        Cancelar
      </Button>
    </div>
  );
}

function ConnectedPanel({
  connection,
  busy,
  onDisconnect,
}: {
  connection: InstagramConnection;
  busy: boolean;
  onDisconnect: () => void;
}) {
  return (
    <div className="flex max-w-xl flex-col gap-5">
      <div className="rounded-control border border-brand/30 bg-mint/40 px-4 py-4">
        <p className="text-label font-semibold text-brand">Conectado</p>
        <p className="mt-2 text-section text-ink">@{connection.igUsername}</p>
        <dl className="mt-4 grid gap-2 text-meta text-muted">
          <div className="flex flex-wrap gap-x-2">
            <dt className="font-semibold text-ink">Conectado el</dt>
            <dd>{formatConnectedAt(connection.connectedAt)}</dd>
          </div>
          <div className="flex flex-wrap gap-x-2">
            <dt className="font-semibold text-ink">Actualizado</dt>
            <dd>{formatConnectedAt(connection.updatedAt)}</dd>
          </div>
          <div className="flex flex-wrap gap-x-2">
            <dt className="font-semibold text-ink">IG User ID</dt>
            <dd className="font-mono text-[12px]">{connection.igUserId}</dd>
          </div>
          <div className="flex flex-wrap gap-x-2">
            <dt className="font-semibold text-ink">Page ID</dt>
            <dd className="font-mono text-[12px]">{connection.pageId}</dd>
          </div>
        </dl>
      </div>

      <Callout>
        Respondi usa esta conexión para recibir y responder mensajes directos de
        Instagram. Desconectar no afecta tu cuenta de Instagram; solo deja de
        responder mensajes automáticamente.
      </Callout>

      <Button
        type="button"
        variant="secondary"
        className="w-full sm:w-auto"
        disabled={busy}
        onClick={onDisconnect}
      >
        {busy ? "Desconectando…" : "Desconectar Instagram"}
      </Button>
    </div>
  );
}
