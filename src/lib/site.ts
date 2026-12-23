const configuredUrl =
  process.env.NEXT_PUBLIC_SITE_URL?.trim() || "http://localhost:3000";

export const siteUrl = configuredUrl.endsWith("/")
  ? configuredUrl.slice(0, -1)
  : configuredUrl;

export const site = {
  name: "Respondi",
  title: "Respondi | Respuestas automáticas por WhatsApp, Messenger e Instagram para tu negocio",
  description:
    "Automatiza las preguntas frecuentes de tus clientes por WhatsApp, Messenger e Instagram y recupera tiempo para tu negocio con Respondi",
  locale: "es-EC",
  url: siteUrl,
  priceLabel: "Desde USD 9.99 + IVA al mes",
  priceAmount: "9.99",
  priceCurrency: "USD",
  contactEmail:
    process.env.NEXT_PUBLIC_CONTACT_EMAIL?.trim() || "info@respondi.live",
  privacyEmail:
    process.env.NEXT_PUBLIC_PRIVACY_EMAIL?.trim() || "info@respondi.live",
  legalName: "Daniel Coellar",
  legalIdLabel: "cédula de identidad",
  legalId: "0102981603",
  legalDomicile: "Ecuador",
  termsVersion: "1.1",
  termsEffectiveDate: "21 de diciembre de 2026",
  privacyVersion: "1.1",
  privacyEffectiveDate: "23 de diciembre de 2026",
} as const;

/** Public price line, e.g. "Desde USD 9.99 + IVA al mes". */
export function monthlyPriceLabel(amount: string | number) {
  return `Desde USD ${amount} + IVA al mes`;
}

export function absoluteUrl(path: string) {
  return new URL(path, site.url).toString();
}
