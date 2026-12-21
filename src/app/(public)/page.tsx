import Image from "next/image";
import Link from "next/link";
import { getCheapestMonthlyPrice } from "@/api/plans";
import { ChannelBadges } from "@/components/marketing/channel-badges";
import { HeroShowcase } from "@/components/marketing/hero-showcase";
import { MobileSignupBar } from "@/components/marketing/mobile-signup-bar";
import { TextLink } from "@/components/marketing/text-link";
import { JsonLd } from "@/components/seo/json-ld";
import { ButtonLink } from "@/components/ui/button-link";
import { buildFaq } from "@/content/faq";
import { cn } from "@/lib/cn";
import {
  ANALYTICS_EVENTS,
  ANALYTICS_MARKETING_SECTIONS,
  ANALYTICS_SOURCES,
} from "@/lib/analytics-events";
import { publicMetadata } from "@/lib/metadata";
import { monthlyPriceLabel, site } from "@/lib/site";
import { faqJsonLd } from "@/lib/structured-data";

export const metadata = publicMetadata({
  title: site.title,
  description: site.description,
  path: "/",
  absoluteTitle: true,
});

const steps = [
  {
    title: "Cuéntanos lo básico",
    body: "Configura tus horarios, precios, ubicación y las respuestas que más repites.",
  },
  {
    title: "Prueba los mensajes",
    body: "Usa el simulador para ver cómo Respondi contesta las consultas de tus clientes.",
  },
  {
    title: "Suscríbete",
    body: "Elige el plan que mejor se adapte a tu negocio y actívalo.",
  },
  {
    title: "Activa tus canales",
    body: "Conecta WhatsApp, Messenger o Instagram y empieza a atender automáticamente.",
  },
];

/** Hero paragraph, CTA and price: beside the demo on desktop, after it on mobile. */
function HeroIntro({
  priceLabel,
  className,
}: {
  priceLabel: string;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-col items-start gap-4 md:gap-5", className)}>
      <p className="max-w-[50ch] text-lg leading-relaxed text-muted">
        ¿Te cansa contestar lo mismo todo el día? Tú defines una sola vez tus
        horarios, precios y ubicación. Respondi atiende al instante las
        preguntas frecuentes de tus clientes, a cualquier hora, y tú te dedicas
        a lo importante.
      </p>
      <div className="flex w-full flex-wrap items-center gap-3 sm:gap-6">
        <ButtonLink
          href="/registro"
          data-analytics-event={ANALYTICS_EVENTS.SIGNUP_CTA_CLICK}
          data-analytics-source={ANALYTICS_SOURCES.HOME_HERO}
          className="min-h-12 gap-3 px-[18px] font-bold"
        >
          Crea tu cuenta gratis <span aria-hidden="true">↗</span>
        </ButtonLink>
        <Link
          href="/#como-funciona"
          data-analytics-event={ANALYTICS_EVENTS.HOW_IT_WORKS_CLICK}
          data-analytics-source={ANALYTICS_SOURCES.HOME_HERO}
          className="inline-flex min-h-11 items-center text-label font-bold text-ink underline underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
        >
          Ver cómo funciona ↓
        </Link>
      </div>
      <p className="text-[15px] font-bold text-ink">{priceLabel}</p>
    </div>
  );
}

export default async function HomePage() {
  const cheapestPrice = await getCheapestMonthlyPrice() ?? site.priceAmount;
  const priceLabel = monthlyPriceLabel(cheapestPrice);
  const faq = buildFaq(priceLabel);
  return (
    <>
      <JsonLd data={faqJsonLd(faq)} />

      {/*
        Mobile: the headline, the channels line and the live demo fill exactly
        one screen under the sticky header (77px); the paragraph and CTA follow
        in their own block. While the pinned signup bar is shown, the hero
        makes room for it so it never covers the demo. From md up this is
        the original two-column hero, unchanged.
      */}
      <section className="mx-auto grid w-full max-w-site items-center gap-4 px-4 pt-4 pb-6 md:grid-cols-[1.1fr_1fr] md:gap-[clamp(24px,5vw,76px)] md:px-12 md:py-16 lg:py-[84px] max-md:flex max-md:h-[calc(100svh-77px)] max-md:min-h-[520px] max-md:flex-col max-md:items-stretch max-md:gap-3 max-md:pt-3 max-md:pb-3 max-md:transition-[padding] max-md:duration-200 max-md:[[data-signup-bar]_&]:pb-[calc(80px+env(safe-area-inset-bottom))]">
        <div className="contents md:flex md:flex-col md:items-start md:gap-5">
          <div className="flex shrink-0 flex-col items-start gap-3 md:gap-5">
            <h1 className="text-display text-ink max-md:text-[2.25rem]">
              Menos mensajes,
              <br />
              <span className="text-brand">más tiempo para ti.</span>
            </h1>
            <div className="my-2 flex w-full flex-col items-center gap-2 rounded-card border border-border bg-surface px-4 py-3 text-center md:hidden [[data-demo-used]_&]:hidden">
              <ChannelBadges />
              <p className="text-[17px] leading-6 font-medium text-ink">
                <strong className="block text-[21px] leading-7 font-bold text-brand">
                  Respuestas automáticas
                </strong>
                en WhatsApp, Instagram y Facebook
              </p>
            </div>
            <p className="-mt-2 hidden text-lg font-bold text-ink md:block">
              Respuestas automáticas para tu negocio en WhatsApp, Instagram y
              Facebook.
            </p>
          </div>
          <HeroIntro priceLabel={priceLabel} className="hidden md:flex" />
        </div>
        <HeroShowcase className="max-md:min-h-0 max-md:flex-1" />
      </section>
      <section className="px-4 pt-6 pb-10 md:hidden [[data-signup-bar]_&]:pt-0">
        <HeroIntro priceLabel={priceLabel} />
      </section>
      <MobileSignupBar price={String(cheapestPrice)} />

      <section
        id="como-funciona"
        className="scroll-mt-24 bg-mint py-10 md:py-20"
      >
        <div className="mx-auto flex w-full max-w-site flex-col gap-7 px-4 md:px-12">
          <h2 className="text-display-section text-ink">
            Responde lo de siempre,
            <br /> sin escribirlo cada vez.
          </h2>
          <ol className="grid list-none grid-cols-1 gap-4 p-0 sm:grid-cols-2 lg:grid-cols-4">
            {steps.map((step, index) => (
              <li
                key={step.title}
                className="rounded-card border border-border bg-surface p-6"
              >
                <span className="mb-3 grid size-8 place-items-center rounded-full bg-mint text-label font-extrabold text-brand-hover">
                  {index + 1}
                </span>
                <h3 className="text-section text-ink">{step.title}</h3>
                <p className="mt-2 text-body text-muted">{step.body}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section
        data-analytics-section={ANALYTICS_MARKETING_SECTIONS.PRIVACY}
        className="mx-auto grid w-full max-w-site items-center gap-6 px-4 py-10 md:grid-cols-2 md:gap-14 md:px-12 md:py-[84px]"
      >
        <div className="order-1 flex flex-col gap-4 md:order-2">
          <h2 className="text-display-section text-ink">
            Respondi no guarda tus mensajes en su base de datos
          </h2>
          <p className="max-w-[50ch] text-xl leading-relaxed text-ink">
            Respondi no guarda mensajes entrantes ni salientes en su base de
            datos.{" "}
            <span className="text-muted">
              El contenido se procesa para generar y enviar la respuesta. La
              información que configuras sobre tu negocio se guarda para que
              puedas editarla y seguir usándola.
            </span>
          </p>
          <TextLink href="/privacidad">Leer la política de privacidad</TextLink>
        </div>
        <Image
          src="/images/respondi/estudio-pilates.webp"
          alt="Dueña de un estudio de pilates tomando café en la recepción"
          width={1200}
          height={800}
          loading="lazy"
          sizes="(max-width: 700px) 100vw, (max-width: 1240px) 46vw, 560px"
          className="order-2 w-full rounded-media object-cover md:order-1"
        />
      </section>

      <section
        id="precio"
        data-analytics-section={ANALYTICS_MARKETING_SECTIONS.PRICING}
        className="scroll-mt-24 bg-brand-hover px-4 py-10 text-center text-white md:px-12 md:py-[68px]"
      >
        <div className="mx-auto flex w-full max-w-site flex-col items-center gap-2.5">
          <h2 className="text-display-section">Respondi para tu negocio</h2>
          <p className="mb-5 text-lg">
            Desde{" "}
            <strong className="text-[52px] font-extrabold leading-none tracking-tight">
              USD {cheapestPrice}
            </strong>{" "}
            + IVA al mes
          </p>
          <div className="mb-4 flex items-center justify-center gap-5">
            {/* WhatsApp */}
            <svg viewBox="0 0 24 24" fill="none" className="size-8" aria-label="WhatsApp">
              <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.019-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51l-.57-.01c-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347z" fill="white"/>
              <path d="M12 2C6.477 2 2 6.477 2 12c0 1.89.525 3.66 1.438 5.168L2 22l4.832-1.438A9.955 9.955 0 0 0 12 22c5.523 0 10-4.477 10-10S17.523 2 12 2zm0 18a7.96 7.96 0 0 1-4.29-1.248l-.308-.184-2.87.853.853-2.87-.184-.308A7.96 7.96 0 0 1 4 12c0-4.411 3.589-8 8-8s8 3.589 8 8-3.589 8-8 8z" fill="white"/>
            </svg>
            {/* Messenger */}
            <svg viewBox="0 0 24 24" fill="none" className="size-8" aria-label="Messenger">
              <path d="M12 2C6.36 2 2 6.13 2 11.7c0 2.91 1.2 5.42 3.15 7.18.16.15.26.36.27.58l.05 1.82c.02.64.68 1.06 1.26.8l2.03-.9c.17-.08.37-.1.55-.06.9.25 1.86.38 2.69.38 5.64 0 10-4.13 10-9.7S17.64 2 12 2z" fill="white"/>
              <path d="M6.53 14.42l2.68-4.26c.43-.68 1.32-.85 1.95-.38l2.13 1.6c.2.15.47.15.66 0l2.88-2.19c.38-.29.88.15.63.56l-2.68 4.26c-.43.68-1.32.85-1.95.38l-2.13-1.6a.517.517 0 0 0-.66 0l-2.88 2.19c-.38.29-.88-.15-.63-.56z" fill="currentColor" className="text-brand-hover"/>
            </svg>
            {/* Instagram */}
            <svg viewBox="0 0 24 24" fill="none" className="size-8" aria-label="Instagram">
              <rect x="2" y="2" width="20" height="20" rx="5" fill="white"/>
              <circle cx="12" cy="12" r="4" stroke="currentColor" strokeWidth="1.5" fill="none" className="text-brand-hover"/>
              <circle cx="17.5" cy="6.5" r="1.2" fill="currentColor" className="text-brand-hover"/>
              <rect x="4" y="4" width="16" height="16" rx="4" stroke="currentColor" strokeWidth="1.5" fill="none" className="text-brand-hover"/>
            </svg>
          </div>
          <ButtonLink
            href="/registro"
            data-analytics-event={ANALYTICS_EVENTS.SIGNUP_CTA_CLICK}
            data-analytics-source={ANALYTICS_SOURCES.HOME_PRICING}
            className="min-h-12 bg-mint px-[18px] font-bold !text-brand-hover hover:bg-surface hover:!text-brand-hover active:bg-surface"
          >
            Crea tu cuenta gratis <span aria-hidden="true">↗</span>
          </ButtonLink>
        </div>
      </section>

      <section
        aria-labelledby="preguntas"
        data-analytics-section={ANALYTICS_MARKETING_SECTIONS.FAQ}
        className="bg-canvas"
      >
        <div className="mx-auto flex w-full max-w-site flex-col gap-4 px-4 py-10 md:px-12 md:py-16">
          <h2 id="preguntas" className="text-display-section text-ink">
            Preguntas frecuentes
          </h2>
          <div className="overflow-hidden rounded-card border border-border bg-surface">
            {faq.map((item, index) => (
              <details
                key={item.question}
                data-analytics-faq-position={index + 1}
                className="border-b border-border last:border-b-0"
              >
                <summary className="flex min-h-11 cursor-pointer list-none items-center px-4 py-3 text-label font-bold text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand md:px-6 [&::-webkit-details-marker]:hidden">
                  {item.question}
                </summary>
                <p className="px-4 pb-4 text-body text-muted md:px-6">
                  {item.answer}
                </p>
              </details>
            ))}
          </div>
        </div>
      </section>

      <section
        data-analytics-section={ANALYTICS_MARKETING_SECTIONS.FINAL_CTA}
        className="bg-mint"
      >
        <div className="mx-auto flex w-full max-w-site flex-col items-start gap-4 px-4 py-10 md:px-12 md:py-16">
          <h2 className="text-display-section text-ink">
            Que tus canales sigan atendiendo mientras tú haces lo tuyo.
          </h2>
          <ButtonLink
            href="/registro"
            data-analytics-event={ANALYTICS_EVENTS.SIGNUP_CTA_CLICK}
            data-analytics-source={ANALYTICS_SOURCES.HOME_FOOTER}
            className="min-h-12 gap-3 px-[18px] font-bold"
          >
            Crea tu cuenta gratis <span aria-hidden="true">↗</span>
          </ButtonLink>
        </div>
      </section>
    </>
  );
}
