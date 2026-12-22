"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import {
  useAccount,
  useInstagramConnection,
  useMessengerConnection,
  useWhatsAppConnection,
} from "@/api/hooks";
import { AccountSectionAnalytics } from "@/components/account/account-section-analytics";
import { accountNav } from "@/components/account/account-nav";
import { Button, buttonClassName } from "@/components/ui/button";
import { Callout } from "@/components/ui/callout";
import { SectionHeader } from "@/components/account/section-header";
import { SkeletonStatus } from "@/components/ui/skeleton";
import { accountErrorMessage } from "@/lib/account-messages";
import { ANALYTICS_SECTIONS } from "@/lib/analytics-events";
import { cn } from "@/lib/cn";
import {
  useInstagramAvailable,
  useMessengerAvailable,
} from "@/lib/instagram-availability";

const connectionsNav = accountNav.find(
  (item) => item.href === "/cuenta/conexiones",
)!;

/* ── Platform icons ─────────────────────────────────────────────── */

const iconClassName = "size-8 shrink-0";

function WhatsAppIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      className={iconClassName}
      aria-hidden="true"
    >
      <path
        d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.019-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51l-.57-.01c-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347z"
        fill="#25D366"
      />
      <path
        d="M12 2C6.477 2 2 6.477 2 12c0 1.89.525 3.66 1.438 5.168L2 22l4.832-1.438A9.955 9.955 0 0 0 12 22c5.523 0 10-4.477 10-10S17.523 2 12 2zm0 18a7.96 7.96 0 0 1-4.29-1.248l-.308-.184-2.87.853.853-2.87-.184-.308A7.96 7.96 0 0 1 4 12c0-4.411 3.589-8 8-8s8 3.589 8 8-3.589 8-8 8z"
        fill="#25D366"
      />
    </svg>
  );
}

function MessengerIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      className={iconClassName}
      aria-hidden="true"
    >
      <path
        d="M12 2C6.36 2 2 6.13 2 11.7c0 2.91 1.2 5.42 3.15 7.18.16.15.26.36.27.58l.05 1.82c.02.64.68 1.06 1.26.8l2.03-.9c.17-.08.37-.1.55-.06.9.25 1.86.38 2.69.38 5.64 0 10-4.13 10-9.7S17.64 2 12 2z"
        fill="url(#messenger-gradient)"
      />
      <path
        d="M6.53 14.42l2.68-4.26c.43-.68 1.32-.85 1.95-.38l2.13 1.6c.2.15.47.15.66 0l2.88-2.19c.38-.29.88.15.63.56l-2.68 4.26c-.43.68-1.32.85-1.95.38l-2.13-1.6a.517.517 0 0 0-.66 0l-2.88 2.19c-.38.29-.88-.15-.63-.56z"
        fill="white"
      />
      <defs>
        <linearGradient
          id="messenger-gradient"
          x1="12"
          y1="22.08"
          x2="12"
          y2="2"
          gradientUnits="userSpaceOnUse"
        >
          <stop stopColor="#0078FF" />
          <stop offset="1" stopColor="#00C6FF" />
        </linearGradient>
      </defs>
    </svg>
  );
}

function InstagramIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      className={iconClassName}
      aria-hidden="true"
    >
      <rect
        x="2"
        y="2"
        width="20"
        height="20"
        rx="5"
        fill="url(#instagram-gradient)"
      />
      <circle cx="12" cy="12" r="4" stroke="white" strokeWidth="1.5" fill="none" />
      <circle cx="17.5" cy="6.5" r="1.2" fill="white" />
      <rect
        x="4"
        y="4"
        width="16"
        height="16"
        rx="4"
        stroke="white"
        strokeWidth="1.5"
        fill="none"
      />
      <defs>
        <radialGradient
          id="instagram-gradient"
          cx="30%"
          cy="107%"
          r="150%"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#FFDD55" />
          <stop offset="10%" stopColor="#FFDD55" />
          <stop offset="50%" stopColor="#FF543E" />
          <stop offset="100%" stopColor="#C837AB" />
        </radialGradient>
      </defs>
    </svg>
  );
}

const platformIcons: Record<string, ReactNode> = {
  whatsapp: <WhatsAppIcon />,
  messenger: <MessengerIcon />,
  instagram: <InstagramIcon />,
};

/* ── Types ──────────────────────────────────────────────────────── */

type Platform = {
  id: string;
  label: string;
  description: string;
  href: string;
  status: "connected" | "disconnected" | "coming_soon";
  detail?: string;
};

function StatusBadge({ status }: { status: Platform["status"] }) {
  return (
    <span
      className={cn(
        "inline-flex rounded-full px-2.5 py-0.5 text-meta font-semibold",
        status === "connected" && "bg-brand text-white",
        status === "disconnected" && "bg-canvas text-ink ring-1 ring-border",
        status === "coming_soon" &&
          "bg-canvas text-muted ring-1 ring-border ring-dashed",
      )}
    >
      {status === "connected"
        ? "Conectado"
        : status === "disconnected"
          ? "Sin conectar"
          : "Próximamente"}
    </span>
  );
}

function PlatformCard({ platform }: { platform: Platform }) {
  const isActionable = platform.status !== "coming_soon";

  return (
    <li
      className={cn(
        "rounded-control border border-border bg-surface px-4 py-4",
        platform.status === "connected" && "border-brand/30 bg-mint/40",
        platform.status === "coming_soon" && "border-dashed opacity-70",
      )}
    >
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex min-w-0 gap-3">
          {platformIcons[platform.id] ? (
            <div className="mt-0.5">{platformIcons[platform.id]}</div>
          ) : null}
          <div className="flex min-w-0 flex-col gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-section text-ink">{platform.label}</h2>
              <StatusBadge status={platform.status} />
            </div>
            <p className="text-body text-muted">{platform.description}</p>
            {platform.detail ? (
              <p className="text-meta text-muted">{platform.detail}</p>
            ) : null}
          </div>
        </div>

        <div className="flex shrink-0 flex-col gap-2 sm:items-end">
          {isActionable ? (
            <Link
              href={platform.href}
              className={buttonClassName(
                platform.status === "connected" ? "secondary" : "primary",
                "w-full sm:w-auto",
              )}
            >
              {platform.status === "connected" ? "Administrar" : "Conectar"}
            </Link>
          ) : (
            <span
              className={buttonClassName(
                "secondary",
                "pointer-events-none w-full opacity-50 sm:w-auto",
              )}
              aria-disabled
            >
              Próximamente
            </span>
          )}
        </div>
      </div>
    </li>
  );
}

export function ConnectionsPage() {
  const account = useAccount();
  const hasProfile = Boolean(account.data);
  const whatsapp = useWhatsAppConnection({ enabled: hasProfile });
  const messenger = useMessengerConnection({ enabled: hasProfile });
  const instagram = useInstagramConnection({ enabled: hasProfile });
  const instagramAvailable = useInstagramAvailable();
  const messengerAvailable = useMessengerAvailable();

  const loading =
    account.isLoading ||
    (hasProfile &&
      (whatsapp.isLoading || messenger.isLoading || instagram.isLoading));

  if (loading) {
    return (
      <div className="flex flex-col gap-4">
        <AccountSectionAnalytics section={ANALYTICS_SECTIONS.CONEXIONES} />
        <SkeletonStatus />
      </div>
    );
  }

  if (account.isError) {
    return (
      <div className="flex flex-col gap-4">
        <AccountSectionAnalytics section={ANALYTICS_SECTIONS.CONEXIONES} />
        <h1 className="text-page-title">{connectionsNav.label}</h1>
        <p role="alert" className="form-error text-body font-semibold">
          {accountErrorMessage(account.error)}
        </p>
        <Button type="button" onClick={() => void account.refetch()}>
          Reintentar
        </Button>
      </div>
    );
  }

  if (!hasProfile) {
    return (
      <div className="flex flex-col gap-4">
        <AccountSectionAnalytics section={ANALYTICS_SECTIONS.CONEXIONES} />
        <h1 className="text-page-title">{connectionsNav.label}</h1>
        <Callout>
          Primero completa y guarda los datos del negocio. Después podrás
          conectar tus canales de mensajería.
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

  const whatsappData = whatsapp.data;
  const whatsappConnected = whatsappData?.connected === true;
  const messengerData = messenger.data;
  const messengerConnected = messengerData?.connected === true;
  const instagramData = instagram.data;
  const instagramConnected = instagramData?.connected === true;

  const platforms: Platform[] = [
    {
      id: "whatsapp",
      label: "WhatsApp",
      description:
        "Conecta el WhatsApp Business de tu negocio para atender mensajes automáticamente.",
      href: "/cuenta/whatsapp",
      status: whatsappConnected ? "connected" : "disconnected",
      detail:
        whatsappConnected && whatsappData.connected
          ? whatsappData.phoneE164
          : undefined,
    },
    {
      id: "messenger",
      label: "Messenger",
      description:
        "Conecta una página de Facebook para atender conversaciones de Messenger automáticamente.",
      href: "/cuenta/messenger",
      status: messengerConnected
        ? "connected"
        : messengerAvailable
          ? "disconnected"
          : "coming_soon",
      detail:
        messengerConnected && messengerData.connected
          ? messengerData.pageName
          : messengerAvailable
            ? undefined
            : "Estamos completando la aprobación de permisos con Meta.",
    },
    {
      id: "instagram",
      label: "Instagram DMs",
      description:
        "Conecta tu cuenta de Instagram Business para responder mensajes directos automáticamente.",
      href: "/cuenta/instagram",
      status: instagramConnected
        ? "connected"
        : instagramAvailable
          ? "disconnected"
          : "coming_soon",
      detail: instagramConnected
        ? `@${instagramData.igUsername}`
        : instagramAvailable
          ? undefined
          : "Estamos completando la aprobación de permisos con Meta.",
    },
  ];

  return (
    <div className="flex flex-col gap-6">
      <AccountSectionAnalytics section={ANALYTICS_SECTIONS.CONEXIONES} />
      <SectionHeader title={connectionsNav.label}>
        <p className="max-w-xl text-body text-muted">
          {connectionsNav.description}
        </p>
      </SectionHeader>

      <ul className="flex flex-col gap-3">
        {platforms.map((platform) => (
          <PlatformCard key={platform.id} platform={platform} />
        ))}
      </ul>
    </div>
  );
}
