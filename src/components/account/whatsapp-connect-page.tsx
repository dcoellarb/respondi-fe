"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  useAccount,
  useConnectWhatsApp,
  useDisconnectWhatsApp,
  useWhatsAppConnection,
} from "@/api/hooks";
import { AccountSectionAnalytics } from "@/components/account/account-section-analytics";
import { Button, buttonClassName } from "@/components/ui/button";
import { Callout } from "@/components/ui/callout";
import { SkeletonStatus } from "@/components/ui/skeleton";
import {
  ConfirmDialog,
  useConfirmDialog,
} from "@/components/ui/confirm-dialog";
import { TextField } from "@/components/ui/text-field";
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
  EmbeddedSignupError,
  isMetaEmbeddedSignupConfigured,
  launchWhatsAppEmbeddedSignup,
  preloadMetaEmbeddedSignupSdk,
} from "@/lib/meta-embedded-signup";
import type { WhatsAppConnection } from "@/api/types";

const WA = ANALYTICS_CHANNELS.WHATSAPP;

const whatsappNav = {
  label: "WhatsApp",
  description:
    "Conecta el WhatsApp Business de tu negocio para atender mensajes automáticamente.",
} as const;

type PendingCloudApiConnect = {
  code: string;
  wabaId: string;
  phoneNumberId: string;
};

function formatConnectedAt(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat("es-EC", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

function connectFlowErrorMessage(error: unknown) {
  if (error instanceof EmbeddedSignupError) {
    return error.message;
  }
  return accountErrorMessage(error);
}

export function WhatsAppConnectPage() {
  const account = useAccount();
  const hasProfile = Boolean(account.data);
  const whatsapp = useWhatsAppConnection({
    enabled: hasProfile,
  });
  const connect = useConnectWhatsApp();
  const disconnect = useDisconnectWhatsApp();

  const [pin, setPin] = useState("");
  const [pendingCloudApi, setPendingCloudApi] =
    useState<PendingCloudApiConnect | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const confirmDisconnect = useConfirmDialog();
  const metaReady = isMetaEmbeddedSignupConfigured();
  const [sdkReady, setSdkReady] = useState(false);

  useEffect(() => {
    preloadMetaEmbeddedSignupSdk()
      .then(() => setSdkReady(true))
      .catch(() => {});
  }, []);

  const connected =
    whatsapp.data?.connected === true ? whatsapp.data : null;

  async function onConnect() {
    setFormError(null);
    setPendingCloudApi(null);
    setPin("");

    if (!hasProfile) {
      trackChannelConnectFailed(
        WA,
        ANALYTICS_CONNECT_STEPS.PRECONDITION,
        "missing_profile",
      );
      setFormError(
        "Primero completa y guarda los datos del negocio.",
      );
      return;
    }
    if (!metaReady) {
      trackChannelConnectFailed(
        WA,
        ANALYTICS_CONNECT_STEPS.PRECONDITION,
        "misconfigured",
      );
      setFormError(
        "Falta configurar Meta Embedded Signup en este entorno.",
      );
      return;
    }

    trackChannelConnectStarted(WA);
    setBusy(true);
    let step: AnalyticsConnectStep = ANALYTICS_CONNECT_STEPS.META_LOGIN;
    try {
      const { code, session } = await launchWhatsAppEmbeddedSignup();

      if (session.coexistence) {
        step = ANALYTICS_CONNECT_STEPS.API;
        await connect.mutateAsync({
          code,
          wabaId: session.wabaId,
          phoneNumberId: session.phoneNumberId,
          skipRegister: true,
        });
        trackChannelConnectSucceeded(WA, { whatsappMode: "coexistence" });
        return;
      }

      // API-only / new Cloud API number: need two-step PIN before register.
      setPendingCloudApi({
        code,
        wabaId: session.wabaId,
        phoneNumberId: session.phoneNumberId,
      });
    } catch (error) {
      trackChannelConnectFailed(WA, step, error);
      setFormError(connectFlowErrorMessage(error));
    } finally {
      setBusy(false);
    }
  }

  async function onCompleteWithPin() {
    setFormError(null);
    if (!pendingCloudApi) return;

    if (!/^\d{6}$/.test(pin)) {
      trackChannelConnectFailed(WA, ANALYTICS_CONNECT_STEPS.PIN, "invalid_pin", {
        whatsappMode: "cloud_api",
      });
      setFormError(
        "Escribe el PIN de 6 dígitos de verificación en dos pasos de WhatsApp.",
      );
      return;
    }

    setBusy(true);
    try {
      await connect.mutateAsync({
        code: pendingCloudApi.code,
        wabaId: pendingCloudApi.wabaId,
        phoneNumberId: pendingCloudApi.phoneNumberId,
        pin,
        skipRegister: false,
      });
      trackChannelConnectSucceeded(WA, { whatsappMode: "cloud_api" });
      setPendingCloudApi(null);
      setPin("");
    } catch (error) {
      trackChannelConnectFailed(WA, ANALYTICS_CONNECT_STEPS.PIN, error, {
        whatsappMode: "cloud_api",
      });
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
      trackChannelDisconnected(WA);
    } catch (error) {
      trackChannelDisconnectFailed(WA, error);
      setFormError(accountErrorMessage(error));
    } finally {
      setBusy(false);
    }
  }

  if (account.isLoading || (hasProfile && whatsapp.isLoading)) {
    return (
      <div className="flex flex-col gap-4">
        <AccountSectionAnalytics section={ANALYTICS_SECTIONS.WHATSAPP} />
        <SkeletonStatus />
      </div>
    );
  }

  if (account.isError) {
    return (
      <div className="flex flex-col gap-4">
        <AccountSectionAnalytics section={ANALYTICS_SECTIONS.WHATSAPP} />
        <h1 className="text-page-title">{whatsappNav.label}</h1>
        <p role="alert" className="form-error text-body font-semibold">
          {accountErrorMessage(account.error)}
        </p>
      </div>
    );
  }

  if (!hasProfile) {
    return (
      <div className="flex flex-col gap-4">
        <AccountSectionAnalytics section={ANALYTICS_SECTIONS.WHATSAPP} />
        <h1 className="text-page-title">{whatsappNav.label}</h1>
        <Callout>
          Primero completa y guarda los datos del negocio. Después podrás
          conectar WhatsApp con Meta.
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

  if (whatsapp.isError) {
    return (
      <div className="flex flex-col gap-4">
        <AccountSectionAnalytics section={ANALYTICS_SECTIONS.WHATSAPP} />
        <h1 className="text-page-title">{whatsappNav.label}</h1>
        <p role="alert" className="form-error text-body font-semibold">
          {accountErrorMessage(whatsapp.error)}
        </p>
        <Button type="button" onClick={() => void whatsapp.refetch()}>
          Reintentar
        </Button>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <AccountSectionAnalytics section={ANALYTICS_SECTIONS.WHATSAPP} />
      <header className="flex flex-col gap-2">
        <Link
          href="/cuenta/conexiones"
          className="text-meta font-semibold text-brand underline-offset-2 hover:underline"
        >
          ← Conexiones
        </Link>
        <h1 className="text-page-title">{whatsappNav.label}</h1>
        <p className="max-w-xl text-body text-muted">
          {whatsappNav.description}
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
        <>
          <ConnectedPanel
            connection={connected}
            busy={busy || disconnect.isPending}
            onDisconnect={confirmDisconnect.open}
          />
          <ConfirmDialog
            open={confirmDisconnect.isOpen}
            title="¿Desconectar WhatsApp?"
            description="Respondi dejará de recibir y responder mensajes de WhatsApp. Puedes volver a conectar en cualquier momento."
            confirmLabel="Sí, desconectar"
            busy={disconnect.isPending}
            onConfirm={async () => {
              await onDisconnect();
              confirmDisconnect.close();
            }}
            onCancel={confirmDisconnect.close}
          />
        </>
      ) : (
        <DisconnectedPanel
          pin={pin}
          pendingCloudApi={pendingCloudApi}
          busy={busy || connect.isPending}
          metaReady={metaReady}
          sdkReady={sdkReady}
          onPinChange={setPin}
          onConnect={() => void onConnect()}
          onCompleteWithPin={() => void onCompleteWithPin()}
          onCancelPending={() => {
            setPendingCloudApi(null);
            setPin("");
            setFormError(null);
          }}
        />
      )}
    </div>
  );
}

function DisconnectedPanel({
  pin,
  pendingCloudApi,
  busy,
  metaReady,
  sdkReady,
  onPinChange,
  onConnect,
  onCompleteWithPin,
  onCancelPending,
}: {
  pin: string;
  pendingCloudApi: PendingCloudApiConnect | null;
  busy: boolean;
  metaReady: boolean;
  sdkReady: boolean;
  onPinChange: (value: string) => void;
  onConnect: () => void;
  onCompleteWithPin: () => void;
  onCancelPending: () => void;
}) {
  if (pendingCloudApi) {
    return (
      <div className="flex max-w-xl flex-col gap-5">
        <Callout>
          Meta autorizó un número nuevo (solo Cloud API). Para completar el
          registro escribe el PIN de verificación en dos pasos de WhatsApp
          Manager. El código de Meta caduca en ~30 segundos: no esperes.
        </Callout>

        <TextField
          label="PIN de verificación en dos pasos (6 dígitos)"
          name="whatsapp-pin"
          inputMode="numeric"
          autoComplete="one-time-code"
          maxLength={6}
          value={pin}
          disabled={busy}
          onChange={(event) =>
            onPinChange(event.target.value.replace(/\D/g, "").slice(0, 6))
          }
          hint="Es el PIN que configuraste en WhatsApp Manager para este número."
          required
          example="123456"
        />

        <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
          <Button
            type="button"
            className="w-full sm:w-auto"
            disabled={busy}
            onClick={onCompleteWithPin}
          >
            {busy ? "Completando…" : "Completar conexión"}
          </Button>
          <Button
            type="button"
            variant="secondary"
            className="w-full sm:w-auto"
            disabled={busy}
            onClick={onCancelPending}
          >
            Cancelar
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex max-w-xl flex-col gap-5">
      <details
        open
        className="group/req rounded-control border border-border bg-surface"
      >
        <summary className="flex cursor-pointer list-none items-center gap-2 px-4 py-3 select-none [&::-webkit-details-marker]:hidden">
          <span
            className="text-meta text-muted transition-transform group-open/req:rotate-90"
            aria-hidden
          >
            ▸
          </span>
          <h2 className="text-section font-semibold text-ink">
            Antes de empezar
          </h2>
        </summary>
        <div className="flex flex-col gap-3 border-t border-border px-4 py-4">
          <ul className="flex list-disc flex-col gap-1.5 pl-5 text-body text-muted">
            <li>
              La app{" "}
              <strong className="text-ink">WhatsApp Business</strong> instalada
              en tu teléfono (versión 2.24.17 o superior) con tu número de
              negocio activo.
            </li>
            <li>
              Una cuenta de{" "}
              <strong className="text-ink">Facebook / Meta</strong> para
              autenticarte durante el proceso.
            </li>
          </ul>
          <p className="text-meta text-muted">
            Si aún no tienes un Portafolio comercial de Meta (Meta Business
            Account), el proceso lo creará por ti.
          </p>
        </div>
      </details>

      <details className="group/steps rounded-control border border-border bg-surface">
        <summary className="flex cursor-pointer list-none items-center gap-2 px-4 py-3 select-none [&::-webkit-details-marker]:hidden">
          <span
            className="text-meta text-muted transition-transform group-open/steps:rotate-90"
            aria-hidden
          >
            ▸
          </span>
          <h2 className="text-section font-semibold text-ink">
            Pasos del proceso
          </h2>
        </summary>
        <div className="flex flex-col gap-3 border-t border-border px-4 py-4">
          <ol className="flex list-decimal flex-col gap-1.5 pl-5 text-body text-muted">
            <li>
              Haz clic en <strong className="text-ink">Conectar WhatsApp</strong>.
              Se abrirá una ventana de Meta.
            </li>
            <li>
              Inicia sesión en Facebook y acepta los términos de servicio.
            </li>
            <li>
              Selecciona o crea un Portafolio comercial y una cuenta de WhatsApp.
            </li>
            <li>
              Escribe el número que ya usas en WhatsApp Business. El sistema
              detectará que ya está activo y activará el modo coexistencia.
            </li>
            <li>
              <strong className="text-ink">Abre WhatsApp Business en tu teléfono.</strong>{" "}
              Recibirás un mensaje de la cuenta oficial de Facebook con un código
              de verificación. Toca <em>Conectar</em> → <em>Conectar a plataforma de
              negocios</em> → <em>Confirmar</em> y pega el código.
            </li>
            <li>
              Regresa a esta ventana. El proceso se completará automáticamente.
            </li>
          </ol>
        </div>
      </details>

      <Callout>
        <strong>Tu app WhatsApp Business sigue funcionando.</strong> Respondi
        enviará y recibirá mensajes automáticos en el mismo número. Los
        mensajes que envíes desde la app siguen siendo gratuitos; los
        automáticos de Respondi se cobran según la tarifa de Cloud API.
      </Callout>

      {!metaReady ? (
        <p role="alert" className="form-error text-label font-semibold">
          Este entorno no tiene configurado Meta Embedded Signup
          (`NEXT_PUBLIC_META_APP_ID` y
          `NEXT_PUBLIC_META_EMBEDDED_SIGNUP_CONFIG_ID`).
        </p>
      ) : null}

      <Button
        type="button"
        className="w-full sm:w-auto"
        disabled={busy || !metaReady || !sdkReady}
        onClick={onConnect}
      >
        {busy ? "Conectando…" : !sdkReady ? "Cargando Facebook…" : "Conectar WhatsApp"}
      </Button>
    </div>
  );
}

function ConnectedPanel({
  connection,
  busy,
  onDisconnect,
}: {
  connection: WhatsAppConnection;
  busy: boolean;
  onDisconnect: () => void;
}) {
  return (
    <div className="flex max-w-xl flex-col gap-5">
      <div className="rounded-control border border-brand/30 bg-mint/40 px-4 py-4">
        <p className="text-label font-semibold text-brand">Conectado</p>
        <p className="mt-2 text-section text-ink">{connection.phoneE164}</p>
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
            <dt className="font-semibold text-ink">WABA</dt>
            <dd className="font-mono text-[12px]">{connection.wabaId}</dd>
          </div>
          <div className="flex flex-wrap gap-x-2">
            <dt className="font-semibold text-ink">Phone number ID</dt>
            <dd className="font-mono text-[12px]">
              {connection.phoneNumberId}
            </dd>
          </div>
        </dl>
      </div>

      <Callout>
        Respondi usa esta conexión para recibir y responder mensajes. Desconectar
        no borra el número en Meta; solo deja de usar el token en Respondi.
      </Callout>

      <Button
        type="button"
        variant="secondary"
        className="w-full sm:w-auto"
        disabled={busy}
        onClick={onDisconnect}
      >
        {busy ? "Desconectando…" : "Desconectar WhatsApp"}
      </Button>
    </div>
  );
}
