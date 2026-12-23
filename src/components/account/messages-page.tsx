"use client";

import Link from "next/link";
import { useState } from "react";
import {
  useAlertConversation,
  useAlerts,
  useResolveAlert,
} from "@/api/hooks";
import type { Alert, AlertReason, AlertTopic } from "@/api/types";
import { AccountSectionAnalytics } from "@/components/account/account-section-analytics";
import { accountMessagesNav } from "@/components/account/account-nav";
import { SectionHeader } from "@/components/account/section-header";
import { Button, buttonClassName } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { SkeletonList } from "@/components/ui/skeleton";
import { useToastSafe } from "@/components/ui/toast";
import { useAnalytics } from "@/hooks/use-analytics";
import {
  ANALYTICS_EVENTS,
  ANALYTICS_PROPS,
  ANALYTICS_SECTIONS,
} from "@/lib/analytics-events";
import { cn } from "@/lib/cn";

const REASONS: Record<AlertReason, { label: string; className: string }> = {
  purchase_intent: {
    label: "Quiere comprar",
    className: "bg-green-100 text-green-900",
  },
  special_request: {
    label: "Pide algo especial",
    className: "bg-blue-100 text-blue-900",
  },
  complaint: { label: "Reclamo", className: "bg-red-100 text-red-900" },
  wants_human: {
    label: "Pidió una persona",
    className: "bg-orange-100 text-orange-900",
  },
  no_answer: {
    label: "No supo responder",
    className: "bg-gray-100 text-gray-800",
  },
  cap_reached: {
    label: "Límite de mensajes",
    className: "bg-amber-100 text-amber-900",
  },
  no_plan: { label: "Sin plan", className: "bg-amber-100 text-amber-900" },
};

const TOPICS: Record<AlertTopic, string> = {
  prices: "precios",
  hours: "horarios",
  location: "ubicación",
  products: "productos",
  payments: "pagos",
  shipping: "envíos",
  booking: "reservas",
  policies: "políticas",
  other: "otros",
};

const CHANNELS = {
  whatsapp: { label: "WhatsApp", open: "Abrir en WhatsApp", dot: "bg-[#25D366]" },
  messenger: {
    label: "Messenger",
    open: "Abrir bandeja de Messenger",
    dot: "bg-[#0084FF]",
  },
  instagram: { label: "Instagram", open: "", dot: "bg-[#E1306C]" },
} as const;

const ACCOUNT_ALERTS: Partial<
  Record<AlertReason, { title: string; body: string; cta: string }>
> = {
  cap_reached: {
    title: "Llegaste al límite de mensajes de tu plan",
    body: "Respondí dejó de contestar hasta que empiece tu próximo período o cambies de plan. Tus clientes no están recibiendo respuesta.",
    cta: "Ver planes",
  },
  no_plan: {
    title: "Tu cuenta no tiene un plan activo",
    body: "Respondí no está contestando a tus clientes. Elige un plan para que vuelva a responder.",
    cta: "Elegir plan",
  },
};

const relativeTime = new Intl.RelativeTimeFormat("es", { numeric: "auto" });

function timeAgo(iso: string, now: number): string {
  const seconds = Math.round((new Date(iso).getTime() - now) / 1000);
  const abs = Math.abs(seconds);
  if (abs < 60) return "hace un momento";
  if (abs < 3600) return relativeTime.format(Math.round(seconds / 60), "minute");
  if (abs < 86_400) return relativeTime.format(Math.round(seconds / 3600), "hour");
  return relativeTime.format(Math.round(seconds / 86_400), "day");
}

function minutesOpen(alert: Alert): number {
  return Math.max(
    0,
    Math.round((Date.now() - new Date(alert.firstAt).getTime()) / 60_000),
  );
}

function customerTitle(alert: Alert): string {
  if (alert.customerName) return alert.customerName;
  if (alert.customerPhone) return alert.customerPhone;
  return alert.channel
    ? `Cliente de ${CHANNELS[alert.channel].label}`
    : "Cliente";
}

export function MessagesPage() {
  const alerts = useAlerts({ refetchOnMount: "always" });
  const [showResolved, setShowResolved] = useState(false);
  const [now, setNow] = useState(() => Date.now());

  const items = alerts.data?.items ?? [];
  const open = items.filter((item) => item.status === "open");
  const resolved = items.filter((item) => item.status === "resolved");

  async function refresh() {
    await alerts.refetch();
    setNow(Date.now());
  }

  return (
    <div className="flex flex-col gap-6">
      <AccountSectionAnalytics section={ANALYTICS_SECTIONS.MENSAJES} />
      <SectionHeader title={accountMessagesNav.label}>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <p className="text-body text-muted">
            Chats donde un cliente necesita que respondas tú. Responde desde tu
            app de siempre y marca el aviso como atendido. Los avisos se borran
            a los 7 días.
          </p>
          <Button
            variant="secondary"
            className="shrink-0"
            onClick={() => void refresh()}
            disabled={alerts.isFetching}
          >
            {alerts.isFetching ? "Actualizando…" : "Actualizar"}
          </Button>
        </div>
      </SectionHeader>

      {alerts.isPending ? (
        <SkeletonList items={3} />
      ) : alerts.isError ? (
        <EmptyState
          icon="⚠️"
          title="No pudimos cargar tus avisos"
          description="Revisa tu conexión e inténtalo de nuevo."
          action={
            <Button variant="secondary" onClick={() => void refresh()}>
              Reintentar
            </Button>
          }
        />
      ) : (
        <>
          {open.length === 0 ? (
            <EmptyState
              icon="✅"
              title="No tienes mensajes pendientes"
              description="Cuando un cliente quiera comprar, pida algo especial, tenga un reclamo o Respondí no sepa qué contestar, aparecerá aquí."
            />
          ) : (
            <ul className="flex flex-col gap-4" aria-label="Avisos pendientes">
              {open.map((alert) => (
                <li key={alert.alertId}>
                  <AlertCard alert={alert} now={now} />
                </li>
              ))}
            </ul>
          )}

          {resolved.length > 0 ? (
            <section className="flex flex-col gap-3">
              <button
                type="button"
                className="flex min-h-11 items-center gap-2 self-start rounded-control px-1 text-label font-semibold text-muted hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
                aria-expanded={showResolved}
                onClick={() => setShowResolved((value) => !value)}
              >
                <span aria-hidden>{showResolved ? "▾" : "▸"}</span>
                Atendidos ({resolved.length})
              </button>
              {showResolved ? (
                <ul className="flex flex-col gap-3" aria-label="Avisos atendidos">
                  {resolved.map((alert) => (
                    <li key={alert.alertId}>
                      <AlertCard alert={alert} now={now} />
                    </li>
                  ))}
                </ul>
              ) : null}
            </section>
          ) : null}
        </>
      )}
    </div>
  );
}

function ReasonChips({ reasons }: { reasons: AlertReason[] }) {
  return (
    <ul className="flex flex-wrap gap-2" aria-label="Motivos">
      {reasons.map((reason) => (
        <li
          key={reason}
          className={cn(
            "rounded-full px-2.5 py-0.5 text-meta font-semibold",
            REASONS[reason].className,
          )}
        >
          {REASONS[reason].label}
        </li>
      ))}
    </ul>
  );
}

function AlertCard({ alert, now }: { alert: Alert; now: number }) {
  if (alert.kind === "account") {
    return <AccountAlertCard alert={alert} now={now} />;
  }
  return <ChatAlertCard alert={alert} now={now} />;
}

function ResolveButton({ alert }: { alert: Alert }) {
  const resolve = useResolveAlert();
  const analytics = useAnalytics();
  const { toast } = useToastSafe();

  async function onResolve() {
    try {
      await resolve.mutateAsync(alert.alertId);
      analytics.capture(ANALYTICS_EVENTS.ALERT_RESOLVED, {
        [ANALYTICS_PROPS.ALERT_KIND]: alert.kind,
        [ANALYTICS_PROPS.CHANNEL]: alert.channel,
        [ANALYTICS_PROPS.ALERT_REASONS]: alert.reasons.join(","),
        [ANALYTICS_PROPS.RESOLVED_BY]: "manual",
        [ANALYTICS_PROPS.MINUTES_OPEN]: minutesOpen(alert),
      });
    } catch {
      toast("No pudimos marcar el aviso. Inténtalo de nuevo.", "error");
    }
  }

  return (
    <Button
      variant="secondary"
      onClick={() => void onResolve()}
      disabled={resolve.isPending}
    >
      {resolve.isPending ? "Marcando…" : "Marcar como atendido"}
    </Button>
  );
}

function ResolvedNote({ alert, now }: { alert: Alert; now: number }) {
  if (alert.status !== "resolved") return null;
  const how =
    alert.resolvedBy === "owner_reply" ? "Respondiste en el chat" : "Atendido";
  return (
    <p className="text-meta text-muted">
      ✓ {how}
      {alert.resolvedAt ? ` · ${timeAgo(alert.resolvedAt, now)}` : null}
    </p>
  );
}

function AccountAlertCard({ alert, now }: { alert: Alert; now: number }) {
  const reason = alert.reasons[0];
  const copy = reason ? ACCOUNT_ALERTS[reason] : undefined;
  const isOpen = alert.status === "open";

  return (
    <Card
      className={cn(
        "flex flex-col gap-3",
        isOpen ? "border-amber-300 bg-amber-50" : "opacity-75",
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <h2 className="text-label font-semibold text-ink">
          {copy?.title ?? "Aviso de tu cuenta"}
        </h2>
        <time dateTime={alert.lastAt} className="shrink-0 text-meta text-muted">
          {timeAgo(alert.lastAt, now)}
        </time>
      </div>
      {copy ? <p className="text-body text-ink">{copy.body}</p> : null}
      <ResolvedNote alert={alert} now={now} />
      {isOpen ? (
        <div className="flex flex-wrap gap-2">
          {copy ? (
            <Link href="/cuenta/suscripcion" className={buttonClassName("primary")}>
              {copy.cta}
            </Link>
          ) : null}
          <ResolveButton alert={alert} />
        </div>
      ) : null}
    </Card>
  );
}

function ChatAlertCard({ alert, now }: { alert: Alert; now: number }) {
  const analytics = useAnalytics();
  const [showConversation, setShowConversation] = useState(false);
  const channel = alert.channel ? CHANNELS[alert.channel] : null;
  const isOpen = alert.status === "open";
  const topics = alert.topics.filter((topic) => topic !== "other");
  const about = [...alert.items, ...topics.map((topic) => TOPICS[topic])];
  const subtitle =
    alert.customerName && alert.customerPhone ? alert.customerPhone : null;

  function onOpenChat() {
    analytics.capture(ANALYTICS_EVENTS.ALERT_LINK_OPENED, {
      [ANALYTICS_PROPS.CHANNEL]: alert.channel,
      [ANALYTICS_PROPS.ALERT_REASONS]: alert.reasons.join(","),
    });
  }

  function onToggleConversation() {
    if (!showConversation) {
      analytics.capture(ANALYTICS_EVENTS.ALERT_CONVERSATION_OPENED, {
        [ANALYTICS_PROPS.CHANNEL]: alert.channel,
      });
    }
    setShowConversation((value) => !value);
  }

  return (
    <Card className={cn("flex flex-col gap-3", !isOpen && "opacity-75")}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="truncate text-label font-semibold text-ink">
            {customerTitle(alert)}
          </h2>
          <p className="flex flex-wrap items-center gap-x-2 text-meta text-muted">
            {channel ? (
              <span className="inline-flex items-center gap-1.5">
                <span
                  aria-hidden
                  className={cn("size-2 rounded-full", channel.dot)}
                />
                {channel.label}
              </span>
            ) : null}
            {subtitle ? <span>{subtitle}</span> : null}
            {alert.count > 1 ? <span>{alert.count} mensajes</span> : null}
          </p>
        </div>
        <time dateTime={alert.lastAt} className="shrink-0 text-meta text-muted">
          {timeAgo(alert.lastAt, now)}
        </time>
      </div>

      <ReasonChips reasons={alert.reasons} />

      {about.length > 0 ? (
        <p className="text-body text-ink">
          <span className="font-semibold">Sobre: </span>
          {about.join(", ")}
        </p>
      ) : null}

      <ResolvedNote alert={alert} now={now} />

      <div className="flex flex-wrap gap-2">
        {isOpen && alert.chatUrl && channel ? (
          <a
            href={alert.chatUrl}
            target="_blank"
            rel="noopener noreferrer"
            className={buttonClassName("primary")}
            onClick={onOpenChat}
          >
            {channel.open}
          </a>
        ) : null}
        {isOpen ? <ResolveButton alert={alert} /> : null}
        <Button
          variant="secondary"
          aria-expanded={showConversation}
          onClick={onToggleConversation}
        >
          {showConversation ? "Ocultar conversación" : "Ver conversación"}
        </Button>
      </div>

      {isOpen && alert.channel === "instagram" ? (
        <p className="text-meta text-muted">
          Abre la app de Instagram y busca este chat en tus mensajes directos.
        </p>
      ) : null}

      {showConversation ? <Conversation alertId={alert.alertId} /> : null}
    </Card>
  );
}

function Conversation({ alertId }: { alertId: string }) {
  const conversation = useAlertConversation(alertId, true);

  if (conversation.isPending) {
    return <p className="text-meta text-muted">Cargando conversación…</p>;
  }
  if (conversation.isError) {
    return (
      <p className="text-meta text-muted">
        No pudimos cargar la conversación. Inténtalo de nuevo.
      </p>
    );
  }

  const items = conversation.data.items;
  if (items.length === 0) {
    return (
      <p className="rounded-control bg-canvas px-3 py-2 text-meta text-muted">
        La conversación ya no está disponible. Respondí solo recuerda los
        mensajes hasta una hora después del último; no guardamos tus
        conversaciones.
      </p>
    );
  }

  return (
    <ol
      className="flex flex-col gap-2 rounded-control bg-canvas p-3"
      aria-label="Conversación reciente"
    >
      {items.map((item, index) => (
        <li
          key={`${item.at}-${index}`}
          className={cn(
            "max-w-[85%] rounded-control px-3 py-2 text-body whitespace-pre-line",
            item.direction === "inbound"
              ? "self-start bg-surface text-ink"
              : "self-end bg-mint text-ink",
          )}
        >
          <span className="sr-only">
            {item.direction === "inbound" ? "Cliente: " : "Tu negocio: "}
          </span>
          {item.text}
        </li>
      ))}
    </ol>
  );
}
