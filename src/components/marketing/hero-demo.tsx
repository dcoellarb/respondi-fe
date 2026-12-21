"use client";

import Link from "next/link";
import {
  useEffect,
  useId,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from "react";
import {
  simulateWhatsAppMessage,
  simulationErrorMessage,
} from "@/api/whatsapp-simulator";
import { isApiError } from "@/api/errors";
import { useAnalytics } from "@/hooks/use-analytics";
import {
  ANALYTICS_EVENTS,
  ANALYTICS_INPUT_METHODS,
  ANALYTICS_PROPS,
  ANALYTICS_SOURCES,
  ANALYTICS_SURFACES,
  type AnalyticsInputMethod,
} from "@/lib/analytics-events";
import { cn } from "@/lib/cn";

/** Demo gym account wired to the public chat simulation webhook. */
const DEMO_BUSINESS_NAME = "CircuitFit";
const DEMO_BUSINESS_PHONE_DIGITS = "593980000000";
/** Stable simulated customer for conversation memory across turns. */
const SIM_CUSTOMER_PHONE = "593999000001";

const SURFACE = ANALYTICS_SURFACES.PUBLIC_HERO;

/** Tap-to-send questions. `key` goes to analytics; the text is our own copy. */
const QUICK_QUESTIONS = [
  { key: "horarios", text: "¿Qué horarios tienen?" },
  { key: "precios", text: "¿Cuánto cuesta la mensualidad?" },
  { key: "ubicacion", text: "¿Dónde están ubicados?" },
] as const;

type QuickQuestionKey = (typeof QUICK_QUESTIONS)[number]["key"];

type ChatMessage = {
  id: string;
  role: "customer" | "agent";
  text: string;
};

function newMessageId() {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }
  return `msg-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

/**
 * Public landing demo: a compact chat with a real business (no phone frame),
 * three tap-to-send questions and a free-text input. Runs the real AI pipeline
 * through the simulation webhook; nothing is sent over WhatsApp.
 */
export function HeroDemo({ className }: { className?: string }) {
  const inputId = useId();
  const messagesRef = useRef<HTMLDivElement>(null);
  const analytics = useAnalytics();
  const [draft, setDraft] = useState("");
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [usedQuestions, setUsedQuestions] = useState<QuickQuestionKey[]>([]);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [replies, setReplies] = useState(0);

  useEffect(() => {
    analytics.capture(ANALYTICS_EVENTS.SIMULATOR_VIEW, {
      [ANALYTICS_PROPS.SURFACE]: SURFACE,
    });
  }, [analytics]);

  useEffect(() => {
    const el = messagesRef.current;
    if (!el) return;
    // Keep the visitor's last question at the top so a long reply is read
    // from its start, not its end.
    const questions = el.querySelectorAll<HTMLElement>("[data-customer]");
    const last = questions[questions.length - 1];
    const top = last ? last.offsetTop - 8 : el.scrollHeight;
    el.scrollTo({ top, behavior: "smooth" });
  }, [messages, pending]);

  async function send(
    text: string,
    inputMethod: AnalyticsInputMethod,
    questionKey?: QuickQuestionKey,
  ) {
    const body = text.trim();
    if (!body || pending) return;

    const startClean = messages.length === 0;
    const turn = messages.filter((m) => m.role === "customer").length + 1;
    const props = {
      [ANALYTICS_PROPS.SURFACE]: SURFACE,
      [ANALYTICS_PROPS.START_CLEAN]: startClean,
      [ANALYTICS_PROPS.INPUT_METHOD]: inputMethod,
      [ANALYTICS_PROPS.TURN]: turn,
      ...(questionKey ? { [ANALYTICS_PROPS.QUESTION_KEY]: questionKey } : {}),
    };

    setError(null);
    if (inputMethod === ANALYTICS_INPUT_METHODS.TYPED) setDraft("");
    if (questionKey) setUsedQuestions((used) => [...used, questionKey]);
    setMessages((current) => [
      ...current,
      { id: newMessageId(), role: "customer", text: body },
    ]);
    setPending(true);
    analytics.capture(ANALYTICS_EVENTS.SIMULATOR_MESSAGE_SENT, props);

    try {
      const result = await simulateWhatsAppMessage({
        businessPhoneDigits: DEMO_BUSINESS_PHONE_DIGITS,
        customerPhoneDigits: SIM_CUSTOMER_PHONE,
        text: body,
        startClean,
      });
      setMessages((current) => [
        ...current,
        {
          id: newMessageId(),
          role: "agent",
          text: result.channelMessage.text.body.trim(),
        },
      ]);
      setReplies((count) => count + 1);
      analytics.capture(ANALYTICS_EVENTS.SIMULATOR_REPLY_OK, props);
    } catch (err) {
      analytics.capture(ANALYTICS_EVENTS.SIMULATOR_REPLY_ERROR, {
        ...props,
        [ANALYTICS_PROPS.STATUS]: isApiError(err) ? err.status : undefined,
        [ANALYTICS_PROPS.ERROR_CODE]: isApiError(err)
          ? err.code || String(err.status)
          : "unknown",
      });
      setError(simulationErrorMessage(err));
    } finally {
      setPending(false);
    }
  }

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    void send(draft, ANALYTICS_INPUT_METHODS.TYPED);
  }

  const remainingQuestions = QUICK_QUESTIONS.filter(
    (q) => !usedQuestions.includes(q.key),
  );

  return (
    <div
      className={cn(
        "flex w-full flex-col overflow-hidden rounded-card border border-border bg-surface shadow-float",
        className,
      )}
    >
      <header className="flex shrink-0 items-center gap-3 border-b border-border px-4 py-3">
        <div
          className="flex size-10 shrink-0 items-center justify-center rounded-full bg-brand text-label font-bold text-white"
          aria-hidden
        >
          C
        </div>
        <div className="min-w-0 flex-1">
          <p className="truncate text-label font-bold text-ink">
            {DEMO_BUSINESS_NAME}
          </p>
          <p className="truncate text-meta text-muted">
            {/* Phones get no intro above the demo, so say it is an example. */}
            <span className="md:hidden">Negocio de ejemplo · Gimnasio</span>
            <span className="hidden md:inline">Gimnasio en Cuenca</span>
          </p>
        </div>
        <span className="shrink-0 rounded-full bg-mint px-2.5 py-1 text-meta font-bold text-brand">
          Demo en vivo
        </span>
      </header>

      <div
        ref={messagesRef}
        className="relative flex max-h-[16rem] flex-col gap-2 overflow-y-auto bg-canvas px-3 py-3 md:h-[17rem] md:max-h-none"
        role="log"
        aria-live="polite"
        aria-relevant="additions"
      >
        <AgentBubble>
          {/* Short on phones so the questions fit above the signup bar. */}
          <span className="md:hidden">
            ¡Hola! 👋 ¿En qué te ayudo?
          </span>
          <span className="hidden md:inline">
            ¡Hola! 👋 Soy el asistente de {DEMO_BUSINESS_NAME}. Pregúntame lo
            que quieras, como si fueras un cliente.
          </span>
        </AgentBubble>

        {messages.map((message) =>
          message.role === "customer" ? (
            <CustomerBubble key={message.id}>{message.text}</CustomerBubble>
          ) : (
            <AgentBubble key={message.id}>
              <FormattedText text={message.text} />
            </AgentBubble>
          ),
        )}

        {pending ? (
          <div
            className="flex w-fit items-center gap-1 self-start rounded-2xl rounded-tl-sm bg-surface px-3 py-3 shadow-sm"
            aria-label="Escribiendo"
          >
            <TypingDot delay="0ms" />
            <TypingDot delay="150ms" />
            <TypingDot delay="300ms" />
          </div>
        ) : null}

        {error ? (
          <p
            role="alert"
            className="self-stretch rounded-control border border-[#f5c2c0] bg-[#fef3f2] px-3 py-2 text-meta font-semibold text-danger"
          >
            {error}
          </p>
        ) : null}
      </div>

      <div className="shrink-0 border-t border-border px-3 pb-3 pt-2.5">
        {replies > 0 && !pending ? (
          <p className="mb-2.5 animate-fade-in rounded-control bg-mint px-3 py-2 text-meta text-ink">
            Así respondería a tus clientes, con los datos de tu negocio.{" "}
            <Link
              href="/registro"
              data-analytics-event={ANALYTICS_EVENTS.SIGNUP_CTA_CLICK}
              data-analytics-source={ANALYTICS_SOURCES.HOME_DEMO}
              className="font-bold text-brand underline underline-offset-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
            >
              Crear mi cuenta ↗
            </Link>
          </p>
        ) : null}

        {remainingQuestions.length > 0 ? (
          <div className="mb-2.5 flex flex-wrap gap-2">
            {remainingQuestions.map((question) => (
              <button
                key={question.key}
                type="button"
                disabled={pending}
                onClick={() =>
                  void send(
                    question.text,
                    ANALYTICS_INPUT_METHODS.CHIP,
                    question.key,
                  )
                }
                className="min-h-10 rounded-full border border-brand/30 bg-surface px-3.5 text-label font-semibold text-brand transition-colors hover:bg-mint focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand disabled:cursor-not-allowed disabled:opacity-50"
              >
                {question.text}
              </button>
            ))}
          </div>
        ) : null}

        <form onSubmit={onSubmit} className="flex items-center gap-2">
          <label className="sr-only" htmlFor={inputId}>
            Escribe tu pregunta como cliente
          </label>
          <input
            id={inputId}
            type="text"
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            placeholder="O escribe tu propia pregunta…"
            disabled={pending}
            maxLength={500}
            autoComplete="off"
            enterKeyHint="send"
            className="min-h-11 min-w-0 flex-1 rounded-full border border-border bg-canvas px-4 text-body text-ink placeholder:text-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand disabled:opacity-60"
          />
          <button
            type="submit"
            disabled={pending || !draft.trim()}
            aria-label="Enviar pregunta"
            className="flex size-11 shrink-0 items-center justify-center rounded-full bg-brand text-lg font-bold text-white transition-colors hover:bg-brand-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-40"
          >
            ↑
          </button>
        </form>
        <p className="mt-2 text-center text-meta text-muted">
          Respuestas generadas en vivo. Es una simulación: no se envía nada por
          WhatsApp.
        </p>
      </div>
    </div>
  );
}

function AgentBubble({ children }: { children: ReactNode }) {
  return (
    <div className="max-w-[88%] self-start whitespace-pre-line rounded-2xl rounded-tl-sm bg-surface px-3 py-2 text-body text-ink shadow-sm">
      {children}
    </div>
  );
}

function CustomerBubble({ children }: { children: ReactNode }) {
  return (
    <div
      data-customer
      className="max-w-[88%] self-end rounded-2xl rounded-tr-sm bg-brand px-3 py-2 text-body text-white shadow-sm">
      {children}
    </div>
  );
}

function TypingDot({ delay }: { delay: string }) {
  return (
    <span
      className="size-1.5 animate-bounce rounded-full bg-muted/60"
      style={{ animationDelay: delay }}
      aria-hidden
    />
  );
}

/** Renders *bold* / **bold** (WhatsApp-style) without showing the asterisks. */
function FormattedText({ text }: { text: string }) {
  const parts = text.split(/(\*\*[^*\n]+\*\*|\*[^*\n]+\*)/g);
  return parts.map((part, index) => {
    const bold = /^\*\*?([^*\n]+)\*?\*$/.exec(part);
    return bold ? (
      <strong key={index} className="font-bold">
        {bold[1]}
      </strong>
    ) : (
      part
    );
  });
}
