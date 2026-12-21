"use client";

import { useEffect, useRef, useState } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import {
  useAccount,
  useCancelSubscription,
  useConfirmPayment,
  usePreparePayment,
} from "@/api/hooks";
import { usePlans } from "@/api/hooks/use-plans";
import type { Plan, PaymentPrepareResponse } from "@/api/types";
import { AccountSectionAnalytics } from "@/components/account/account-section-analytics";
import { accountNav } from "@/components/account/account-nav";
import { buildSalesMailto } from "@/components/account/upgrade-plan-callout";
import { Button } from "@/components/ui/button";
import { ButtonLink } from "@/components/ui/button-link";
import { Callout } from "@/components/ui/callout";
import { SectionHeader } from "@/components/account/section-header";
import { Skeleton, SkeletonStatus } from "@/components/ui/skeleton";
import {
  ConfirmDialog,
  useConfirmDialog,
} from "@/components/ui/confirm-dialog";
import { ANALYTICS_SECTIONS } from "@/lib/analytics-events";
import { accountErrorMessage } from "@/lib/account-messages";
import { cn } from "@/lib/cn";
import { isApiError } from "@/api/errors";
import { FISCAL_MESSAGES, hasValidFiscalData } from "@/lib/fiscal";
import {
  trackCheckoutAbandoned,
  trackCheckoutFailed,
  trackCheckoutStarted,
  trackPaymentFailed,
  trackPaymentResult,
  trackSubscriptionCancelFailed,
  trackSubscriptionCancelled,
} from "@/lib/payment-analytics";
import { renderPayphoneButton } from "@/lib/payphone";

const suscripcionNav = accountNav.find(
  (item) => item.href === "/cuenta/suscripcion",
)!;

type CapValue = number | "unlimited";

/** Label mapping for plan condition items. */
const CAP_LABELS: {
  key: keyof Pick<
    Plan,
    "messagesCap" | "addressesCap" | "servicesCap" | "productsCap" | "faqsCap"
  >;
  singular: string;
  plural: string;
  unlimitedLabel: string;
  suffix?: string;
}[] = [
  {
    key: "messagesCap",
    singular: "mensaje",
    plural: "mensajes",
    unlimitedLabel: "Mensajes ilimitados",
    suffix: " al mes",
  },
  {
    key: "addressesCap",
    singular: "dirección",
    plural: "direcciones",
    unlimitedLabel: "Direcciones ilimitadas",
  },
  {
    key: "servicesCap",
    singular: "servicio",
    plural: "servicios",
    unlimitedLabel: "Servicios ilimitados",
  },
  {
    key: "productsCap",
    singular: "producto",
    plural: "productos",
    unlimitedLabel: "Productos ilimitados",
  },
  {
    key: "faqsCap",
    singular: "pregunta frecuente",
    plural: "preguntas frecuentes",
    unlimitedLabel: "Preguntas frecuentes ilimitadas",
  },
];

function buildConditions(plan: Plan) {
  const items: string[] = [];
  for (const cap of CAP_LABELS) {
    const value = plan[cap.key] as CapValue;
    if (value === 0) continue;
    if (value === "unlimited") {
      items.push(cap.unlimitedLabel);
    } else {
      const label = value === 1 ? cap.singular : cap.plural;
      items.push(`${value} ${label}${cap.suffix ?? ""}`);
    }
  }
  return items;
}

function frequencyLabel(frequency: string) {
  return frequency === "monthly" ? "mes" : "año";
}

function isFiscalDataRequired(error: unknown) {
  return isApiError(error) && error.code === "FISCAL_DATA_REQUIRED";
}

/** Blocks payment until the account has a valid RUC/cédula for invoicing. */
function FiscalDataRequired() {
  return (
    <Callout className="flex flex-col items-start gap-3 bg-amber-50 text-amber-900">
      <p>{FISCAL_MESSAGES.dataRequired}</p>
      <ButtonLink href="/cuenta/negocio" variant="secondary">
        Completar datos de la empresa
      </ButtonLink>
    </Callout>
  );
}

function InvoiceNote({ email }: { email: string | undefined }) {
  return (
    <p className="text-meta text-muted">
      Tu factura electrónica llegará a{" "}
      {email ? <strong className="text-ink">{email}</strong> : "el correo de tu cuenta"}{" "}
      cuando el SRI la autorice.
    </p>
  );
}

/* ================================================================
   Root component — detects Payphone redirect params and routes
   to the right view.
   ================================================================ */

export function SubscriptionPage() {
  const account = useAccount();
  const searchParams = useSearchParams();
  const router = useRouter();
  const currentPlan = account.data?.plan ?? null;
  const fiscalReady = hasValidFiscalData(account.data);

  // Payphone redirects back with ?id=…&clientTransactionId=…
  // We keep the params in the URL while confirming / showing the result.
  // Only clean the URL when the user clicks through to continue.
  const payphoneId = searchParams.get("id");
  const clientTxId = searchParams.get("clientTransactionId");
  const isPayphoneRedirect = payphoneId !== null && clientTxId !== null;

  if (account.isLoading) {
    return (
      <div className="flex flex-col gap-4">
        <AccountSectionAnalytics section={ANALYTICS_SECTIONS.SUSCRIPCION} />
        <SkeletonStatus />
      </div>
    );
  }

  if (account.isError) {
    return (
      <div className="flex flex-col gap-4">
        <h1 className="text-page-title">{suscripcionNav.label}</h1>
        <p role="alert" className="form-error text-body font-semibold">
          {accountErrorMessage(account.error)}
        </p>
      </div>
    );
  }

  if (!account.data) {
    return (
      <div className="flex flex-col gap-4">
        <AccountSectionAnalytics section={ANALYTICS_SECTIONS.SUSCRIPCION} />
        <h1 className="text-page-title">{suscripcionNav.label}</h1>
        <Callout>
          Primero completa los datos del negocio para elegir un plan.
        </Callout>
      </div>
    );
  }

  // ── Payphone redirected back after payment ──
  if (isPayphoneRedirect) {
    return (
      <div className="flex flex-col gap-6">
        <AccountSectionAnalytics section={ANALYTICS_SECTIONS.SUSCRIPCION} />
        <header className="flex flex-col gap-2">
          <h1 className="text-page-title">{suscripcionNav.label}</h1>
        </header>
        <PaymentConfirm
          payphoneId={payphoneId}
          clientTransactionId={clientTxId}
          email={account.data.email}
          onDone={() =>
            router.replace("/cuenta/suscripcion", { scroll: false })
          }
        />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <AccountSectionAnalytics section={ANALYTICS_SECTIONS.SUSCRIPCION} />
      <SectionHeader title={suscripcionNav.label}>
        <p className="max-w-xl text-body text-muted">
          {suscripcionNav.description}
        </p>
      </SectionHeader>

      {currentPlan ? (
        <CurrentPlanView
          plan={currentPlan}
          fiscalReady={fiscalReady}
          endsAt={account.data?.planEndsAt ?? null}
        />
      ) : (
        <PlanPicker fiscalReady={fiscalReady} />
      )}
    </div>
  );
}

/* ================================================================
   Payment confirmation — shown after Payphone redirects back
   ================================================================ */

function PaymentConfirm({
  payphoneId,
  clientTransactionId,
  email,
  onDone,
}: {
  payphoneId: string;
  clientTransactionId: string;
  email: string | undefined;
  onDone: () => void;
}) {
  const confirmPayment = useConfirmPayment();
  const calledRef = useRef(false);

  useEffect(() => {
    // Prevent double-call in strict mode
    if (calledRef.current) return;
    calledRef.current = true;

    confirmPayment.mutate(
      { id: Number(payphoneId), clientTransactionId },
      {
        onError: (err) => {
          trackPaymentFailed(err);
          console.error("[Payphone confirm] Error:", err);
        },
        onSuccess: (data) => {
          trackPaymentResult(data);
          if (data.status === "cancelled") {
            console.warn("[Payphone confirm] Payment cancelled:", data);
          } else {
            console.info("[Payphone confirm] Payment approved:", data);
          }
        },
      },
    );
  }, [payphoneId, clientTransactionId, confirmPayment]);

  if (confirmPayment.isPending || confirmPayment.isIdle) {
    return (
      <div className="flex flex-col items-center gap-4 py-12">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-brand border-t-transparent" />
        <p className="text-body text-muted">Procesando tu pago…</p>
      </div>
    );
  }

  if (confirmPayment.isError) {
    return (
      <div className="flex flex-col gap-4">
        <Callout className="bg-red-50 text-red-800">
          {accountErrorMessage(confirmPayment.error)}
        </Callout>
        <p className="text-body text-muted">
          Si tu tarjeta fue cobrada y ves este error, por favor contacta
          nuestro equipo de soporte.
        </p>
        <div>
          <Button onClick={onDone}>Volver a suscripción</Button>
        </div>
      </div>
    );
  }

  const result = confirmPayment.data;

  if (result?.status === "cancelled") {
    return (
      <div className="flex flex-col gap-4">
        <Callout className="bg-red-50 text-red-800">
          El pago no pudo ser procesado. Intenta de nuevo.
        </Callout>
        <div>
          <Button onClick={onDone}>Elegir otro plan</Button>
        </div>
      </div>
    );
  }

  // Approved. `plan` is null for payments not tied to a plan.
  const approvedPlan = result?.plan ?? null;
  return (
    <div className="flex flex-col gap-4">
      <Callout>
        {approvedPlan
          ? `🎉 ¡Pago aprobado! Tu suscripción al plan ${approvedPlan.name} ya está activa.`
          : "🎉 ¡Pago aprobado!"}
      </Callout>
      <InvoiceNote email={email} />
      <div>
        <Button onClick={onDone}>
          {approvedPlan ? "Ver mi suscripción" : "Continuar"}
        </Button>
      </div>
    </div>
  );
}

/* ================================================================
   Active subscription view
   ================================================================ */

/** "17 de enero de 2027" */
function formatPlanEnd(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat("es-EC", { dateStyle: "long" }).format(date);
}

function CurrentPlanView({
  plan,
  fiscalReady,
  endsAt,
}: {
  plan: Plan;
  fiscalReady: boolean;
  /** Set when the plan was cancelled: it keeps working until this date. */
  endsAt: string | null;
}) {
  const plansQuery = usePlans();
  const cancelSub = useCancelSubscription();
  const confirmCancel = useConfirmDialog();
  const preparePayment = usePreparePayment();
  const [error, setError] = useState<string | null>(null);
  const [upgradeError, setUpgradeError] = useState<string | null>(null);
  const [fiscalMissing, setFiscalMissing] = useState(false);
  /** End date from the cancel response, shown before the profile refetches. */
  const [cancelledEndsAt, setCancelledEndsAt] = useState<string | null>(null);
  const planEndsAt = endsAt ?? cancelledEndsAt;
  const [upgradeConfig, setUpgradeConfig] = useState<{
    plan: Plan;
    config: PaymentPrepareResponse;
  } | null>(null);
  const conditions = buildConditions(plan);

  const allPlans = plansQuery.data ?? [];
  // Next upgrade: cheapest plan in the same frequency that costs more
  const sameFreqHigher = allPlans.filter(
    (p) => p.frequency === plan.frequency && p.price > plan.price,
  );
  const nextUpgrade =
    sameFreqHigher.length > 0
      ? sameFreqHigher.reduce((min, p) => (p.price < min.price ? p : min))
      : null;
  const isTopPlan = nextUpgrade === null && allPlans.length > 0;

  async function handleUpgrade(upgradePlan: Plan) {
    setUpgradeError(null);
    setFiscalMissing(false);
    try {
      const config = await preparePayment.mutateAsync({
        planName: upgradePlan.name,
        frequency: upgradePlan.frequency,
      });
      trackCheckoutStarted(upgradePlan, "upgrade", {
        previousPlan: plan,
        currency: config.currency,
      });
      setUpgradeConfig({ plan: upgradePlan, config });
    } catch (err) {
      trackCheckoutFailed(upgradePlan, "upgrade", err, {
        fiscalDataMissing: isFiscalDataRequired(err),
        previousPlan: plan,
      });
      if (isFiscalDataRequired(err)) {
        setFiscalMissing(true);
      } else {
        setUpgradeError(accountErrorMessage(err));
      }
    }
  }

  async function handleCancel() {
    setError(null);
    try {
      const result = await cancelSub.mutateAsync();
      trackSubscriptionCancelled(plan);
      setCancelledEndsAt(result.endsAt);
    } catch (err) {
      trackSubscriptionCancelFailed(plan, err);
      setError(accountErrorMessage(err));
    }
  }

  // Show Payphone widget for upgrade
  if (upgradeConfig) {
    return (
      <PayphonePayment
        plan={upgradeConfig.plan}
        config={upgradeConfig.config}
        onCancel={() => {
          trackCheckoutAbandoned(upgradeConfig.plan, "upgrade");
          setUpgradeConfig(null);
        }}
      />
    );
  }

  const upgradeConditions = nextUpgrade ? buildConditions(nextUpgrade) : [];

  return (
    <div className="flex flex-col gap-5">
      {planEndsAt ? (
        <Callout>
          Cancelaste tu suscripción. Respondi seguirá respondiendo a tus
          clientes hasta el{" "}
          <strong className="font-semibold">{formatPlanEnd(planEndsAt)}</strong>
          . Después dejará de responder y no se harán nuevos cobros.
        </Callout>
      ) : null}

      {/* Current plan */}
      <div className="rounded-control border border-brand/30 bg-mint/40 p-5">
        <p className="text-meta font-semibold text-brand">
          {planEndsAt
            ? `Plan actual · activo hasta el ${formatPlanEnd(planEndsAt)}`
            : "Plan actual"}
        </p>
        <p className="mt-1 text-section font-bold text-ink">{plan.name}</p>
        <p className="text-body text-muted">{plan.subtitle}</p>
        <p className="mt-3">
          <span className="text-[32px] font-extrabold leading-none text-brand">
            USD {plan.price.toFixed(2)}
          </span>
          <span className="text-body text-muted">
            {" "}
            + IVA / {frequencyLabel(plan.frequency)}
          </span>
        </p>

        {conditions.length > 0 ? (
          <ul className="mt-4 flex flex-col gap-1">
            {conditions.map((text) => (
              <li key={text} className="flex items-start gap-2 text-body text-ink">
                <span aria-hidden="true" className="mt-0.5 text-brand">
                  ✓
                </span>
                {text}
              </li>
            ))}
          </ul>
        ) : null}
      </div>

      {/* Upgrade suggestion or contact sales */}
      {nextUpgrade ? (
        <div className="flex flex-col gap-3 rounded-control border-2 border-amber-400/60 bg-amber-50 p-5">
          <p className="text-meta font-semibold text-amber-700">
            🚀 Siguiente plan
          </p>
          <p className="mt-1 text-section font-bold text-ink">
            {nextUpgrade.name}
          </p>
          <p className="text-body text-muted">{nextUpgrade.subtitle}</p>
          <p className="mt-1">
            <span className="text-[28px] font-extrabold leading-none text-brand">
              USD {nextUpgrade.price.toFixed(2)}
            </span>
            <span className="text-body text-muted">
              {" "}
              + IVA / {frequencyLabel(nextUpgrade.frequency)}
            </span>
          </p>

          {upgradeConditions.length > 0 ? (
            <ul className="flex flex-col gap-1">
              {upgradeConditions.map((text) => (
                <li
                  key={text}
                  className="flex items-start gap-2 text-body text-ink"
                >
                  <span aria-hidden="true" className="mt-0.5 text-brand">
                    ✓
                  </span>
                  {text}
                </li>
              ))}
            </ul>
          ) : null}

          {upgradeError ? (
            <p role="alert" className="form-error text-label font-semibold">
              {upgradeError}
            </p>
          ) : null}

          {!fiscalReady || fiscalMissing ? (
            <FiscalDataRequired />
          ) : (
            <div>
              <Button
                type="button"
                disabled={preparePayment.isPending}
                onClick={() => void handleUpgrade(nextUpgrade)}
              >
                {preparePayment.isPending ? "Preparando pago…" : "Mejorar Plan"}
              </Button>
            </div>
          )}
        </div>
      ) : isTopPlan ? (
        <div className="flex flex-col gap-3 rounded-control border-2 border-amber-400/60 bg-amber-50 p-5">
          <p className="text-meta font-semibold text-amber-700">
            ⭐ Ya tienes el mejor plan
          </p>
          <p className="text-body text-muted">
            Estás en el plan más completo. Si necesitas aún más capacidad,
            contáctanos y te armamos algo a tu medida.
          </p>
          <div>
            <Button
              type="button"
              onClick={() => {
                window.location.href = buildSalesMailto();
              }}
            >
              Contactar Ventas
            </Button>
          </div>
        </div>
      ) : null}

      {/* Cancel subscription (hidden once it is cancelled) */}
      {planEndsAt ? null : (
      <details className="group/adv rounded-control border border-border bg-surface">
        <summary className="flex cursor-pointer list-none items-center gap-2 px-4 py-3 select-none [&::-webkit-details-marker]:hidden">
          <span
            className="text-meta text-muted transition-transform group-open/adv:rotate-90"
            aria-hidden
          >
            ▸
          </span>
          <h2 className="text-section font-semibold text-muted">
            Opciones avanzadas
          </h2>
        </summary>
        <div className="flex flex-col gap-3 border-t border-border px-4 py-4">
          <p className="text-body text-muted">
            Si cancelas, Respondi seguirá respondiendo a tus clientes hasta el
            final del período que ya pagaste. Después dejará de responder y no
            se harán nuevos cobros. Los pagos realizados no son reembolsables.
          </p>
          <p className="text-label text-muted">
            Los cobros los procesa Payphone. Si ya cancelaste desde el enlace
            de un correo de Payphone, cancela también aquí para que tu cuenta
            quede al día.
          </p>
          {error ? (
            <p role="alert" className="form-error text-label font-semibold">
              {error}
            </p>
          ) : null}
          <div>
            <Button
              type="button"
              variant="secondary"
              disabled={cancelSub.isPending}
              onClick={confirmCancel.open}
            >
              Cancelar suscripción
            </Button>
          </div>
          <ConfirmDialog
            open={confirmCancel.isOpen}
            title="¿Cancelar suscripción?"
            description="Tu plan seguirá activo hasta el final del período que ya pagaste. Después, Respondi dejará de responder a tus clientes. Los pagos realizados no son reembolsables."
            confirmLabel="Sí, cancelar suscripción"
            busy={cancelSub.isPending}
            onConfirm={async () => {
              await handleCancel();
              confirmCancel.close();
            }}
            onCancel={confirmCancel.close}
          />
        </div>
      </details>
      )}
    </div>
  );
}

/* ================================================================
   Plan picker (no active subscription)
   ================================================================ */

type FrequencyTab = "monthly" | "annual";

type PaymentState =
  | { step: "idle" }
  | { step: "preparing"; planName: string }
  | { step: "paying"; plan: Plan; config: PaymentPrepareResponse };

function PlanPicker({ fiscalReady }: { fiscalReady: boolean }) {
  const plans = usePlans();
  const preparePayment = usePreparePayment();
  const [activeFrequency, setActiveFrequency] =
    useState<FrequencyTab>("monthly");
  const [paymentState, setPaymentState] = useState<PaymentState>({
    step: "idle",
  });
  const [error, setError] = useState<string | null>(null);
  const [fiscalMissing, setFiscalMissing] = useState(false);
  const paymentBlocked = !fiscalReady || fiscalMissing;

  async function handleSubscribe(plan: Plan) {
    setError(null);
    setFiscalMissing(false);
    setPaymentState({ step: "preparing", planName: plan.name });
    try {
      const config = await preparePayment.mutateAsync({
        planName: plan.name,
        frequency: plan.frequency,
      });
      trackCheckoutStarted(plan, "new", { currency: config.currency });
      setPaymentState({ step: "paying", plan, config });
    } catch (err) {
      trackCheckoutFailed(plan, "new", err, {
        fiscalDataMissing: isFiscalDataRequired(err),
      });
      if (isFiscalDataRequired(err)) {
        setFiscalMissing(true);
      } else {
        setError(accountErrorMessage(err));
      }
      setPaymentState({ step: "idle" });
    }
  }

  if (plans.isLoading) {
    return (
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 3 }, (_, i) => (
          <Skeleton key={i} className="h-56 w-full" />
        ))}
      </div>
    );
  }

  if (plans.isError) {
    return (
      <div className="flex flex-col gap-3">
        <p role="alert" className="form-error text-body font-semibold">
          No pudimos cargar los planes disponibles.
        </p>
        <Button type="button" onClick={() => void plans.refetch()}>
          Reintentar
        </Button>
      </div>
    );
  }

  // ── Payphone widget is showing ──
  if (paymentState.step === "paying") {
    return (
      <PayphonePayment
        plan={paymentState.plan}
        config={paymentState.config}
        onCancel={() => {
          trackCheckoutAbandoned(paymentState.plan, "new");
          setPaymentState({ step: "idle" });
        }}
      />
    );
  }

  const allPlans = plans.data ?? [];
  const hasMonthly = allPlans.some((p) => p.frequency === "monthly");
  const hasAnnual = allPlans.some((p) => p.frequency === "annual");
  const showTabs = hasMonthly && hasAnnual;
  const filteredPlans = showTabs
    ? allPlans.filter((p) => p.frequency === activeFrequency)
    : allPlans;

  return (
    <div className="flex flex-col gap-4">
      {paymentBlocked ? <FiscalDataRequired /> : null}

      {error ? (
        <p role="alert" className="form-error text-label font-semibold">
          {error}
        </p>
      ) : null}

      {showTabs ? (
        <div className="flex gap-1 rounded-control border border-border bg-canvas p-1">
          <button
            type="button"
            className={cn(
              "rounded-control px-4 py-2 text-label font-semibold transition-colors",
              activeFrequency === "monthly"
                ? "bg-surface text-ink shadow-sm"
                : "text-muted hover:text-ink",
            )}
            onClick={() => setActiveFrequency("monthly")}
          >
            Mensual
          </button>
          <button
            type="button"
            className={cn(
              "rounded-control px-4 py-2 text-label font-semibold transition-colors",
              activeFrequency === "annual"
                ? "bg-surface text-ink shadow-sm"
                : "text-muted hover:text-ink",
            )}
            onClick={() => setActiveFrequency("annual")}
          >
            Anual
          </button>
        </div>
      ) : null}

      <div
        className={cn(
          "grid grid-cols-1 gap-4",
          filteredPlans.length === 2 && "md:grid-cols-2",
          filteredPlans.length >= 3 && "md:grid-cols-2 lg:grid-cols-3",
        )}
      >
        {filteredPlans.map((plan) => (
          <PlanCard
            key={plan.name}
            plan={plan}
            subscribing={
              paymentState.step === "preparing" &&
              paymentState.planName === plan.name
            }
            disabled={paymentState.step === "preparing" || paymentBlocked}
            onSubscribe={() => void handleSubscribe(plan)}
          />
        ))}
      </div>
    </div>
  );
}

/* ================================================================
   Payphone payment view — renders the Cajita widget
   ================================================================ */

function PayphonePayment({
  plan,
  config,
  onCancel,
}: {
  plan: Plan;
  config: PaymentPrepareResponse;
  onCancel: () => void;
}) {
  const [sdkError, setSdkError] = useState<string | null>(null);
  const renderedRef = useRef(false);
  const account = useAccount();

  useEffect(() => {
    if (renderedRef.current) return;
    renderedRef.current = true;

    renderPayphoneButton("pp-button", {
      token: config.payphoneToken,
      planId: config.payphonePlanId,
      clientTransactionId: config.clientTransactionId,
      currency: config.currency,
      storeId: config.storeId,
      reference: `Suscripción Respondi – ${plan.name}`,
    }).catch(() => {
      setSdkError(
        "No se pudo cargar el formulario de pago. Revisa tu conexión e inténtalo de nuevo.",
      );
    });
  }, [config, plan]);

  const conditions = buildConditions(plan);

  return (
    <div className="flex flex-col gap-6">
      {/* Plan summary */}
      <div className="rounded-control border border-brand/30 bg-mint/40 p-5">
        <p className="text-meta font-semibold text-brand">Plan seleccionado</p>
        <p className="mt-1 text-section font-bold text-ink">{plan.name}</p>
        <p className="text-body text-muted">{plan.subtitle}</p>
        <p className="mt-3">
          <span className="text-[32px] font-extrabold leading-none text-brand">
            USD {plan.price.toFixed(2)}
          </span>
          <span className="text-body text-muted">
            {" "}
            + IVA / {frequencyLabel(plan.frequency)}
          </span>
        </p>

        {conditions.length > 0 ? (
          <ul className="mt-4 flex flex-col gap-1">
            {conditions.map((text) => (
              <li
                key={text}
                className="flex items-start gap-2 text-body text-ink"
              >
                <span aria-hidden="true" className="mt-0.5 text-brand">
                  ✓
                </span>
                {text}
              </li>
            ))}
          </ul>
        ) : null}
      </div>

      {/* Payphone widget */}
      <div className="flex flex-col gap-4">
        <p className="text-body text-muted">
          Completa el pago con tu tarjeta de crédito o débito:
        </p>

        {sdkError ? (
          <Callout className="bg-red-50 text-red-800">{sdkError}</Callout>
        ) : (
          <div
            id="pp-button"
            className="min-h-[120px] rounded-control border border-border bg-surface p-4"
          />
        )}
        <InvoiceNote email={account.data?.email} />
      </div>

      {/* Cancel / go back */}
      <div>
        <Button type="button" variant="secondary" onClick={onCancel}>
          Volver a los planes
        </Button>
      </div>
    </div>
  );
}

/* ================================================================
   Single plan card
   ================================================================ */

function PlanCard({
  plan,
  subscribing,
  disabled,
  onSubscribe,
}: {
  plan: Plan;
  subscribing: boolean;
  disabled: boolean;
  onSubscribe: () => void;
}) {
  const conditions = buildConditions(plan);

  return (
    <div className="flex flex-col overflow-hidden rounded-control border border-border bg-surface">
      {/* Header — always visible */}
      <div className="px-5 pt-5 pb-4">
        <p className="text-section font-bold text-ink">{plan.name}</p>
        <p className="text-body text-muted">{plan.subtitle}</p>
        <div className="mt-3">
          <span className="whitespace-nowrap text-[32px] font-extrabold leading-none text-brand">
            USD {plan.price.toFixed(2)}
          </span>
          <span className="block text-body text-muted md:mt-1">
            + IVA / {frequencyLabel(plan.frequency)}
          </span>
        </div>
      </div>

      {/* Desktop: always visible, button pushed to bottom */}
      <div className="hidden flex-1 flex-col border-t border-border px-5 py-4 md:flex">
        {conditions.length > 0 ? (
          <ul className="flex flex-col gap-1">
            {conditions.map((text) => (
              <li
                key={text}
                className="flex items-start gap-2 text-body text-ink"
              >
                <span aria-hidden="true" className="mt-0.5 text-brand">
                  ✓
                </span>
                {text}
              </li>
            ))}
          </ul>
        ) : null}
        <div className="mt-auto pt-4">
          <Button
            type="button"
            className="w-full"
            disabled={disabled}
            onClick={onSubscribe}
          >
            {subscribing ? "Preparando pago…" : "Suscribirme"}
          </Button>
        </div>
      </div>

      {/* Mobile: collapsible */}
      <details className="group/mob border-t border-border md:hidden">
        <summary className="flex cursor-pointer list-none items-center gap-2 px-5 py-3 select-none [&::-webkit-details-marker]:hidden">
          <span
            className="text-meta text-brand transition-transform group-open/mob:rotate-90"
            aria-hidden
          >
            ▸
          </span>
          <span className="text-label font-bold text-brand">Ver detalles</span>
        </summary>
        <div className="flex flex-col gap-4 px-5 pb-4">
          {conditions.length > 0 ? (
            <ul className="flex flex-col gap-1">
              {conditions.map((text) => (
                <li
                  key={text}
                  className="flex items-start gap-2 text-body text-ink"
                >
                  <span aria-hidden="true" className="mt-0.5 text-brand">
                    ✓
                  </span>
                  {text}
                </li>
              ))}
            </ul>
          ) : null}
          <Button
            type="button"
            className="w-full"
            disabled={disabled}
            onClick={onSubscribe}
          >
            {subscribing ? "Preparando pago…" : "Suscribirme"}
          </Button>
        </div>
      </details>
    </div>
  );
}
