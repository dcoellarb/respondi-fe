import { site } from "@/lib/site";

export type FaqItem = { question: string; answer: string };

export function buildFaq(priceLabel?: string): FaqItem[] {
  const label = priceLabel ?? site.priceLabel;
  return [
    {
      question: "¿Respondi guarda mis conversaciones?",
      answer:
        "No. Respondi no guarda en su base de datos los mensajes que llegan ni las respuestas que salen. Procesa el contenido para responder. WhatsApp, Meta (Messenger, Instagram) y los proveedores que intervienen tienen sus propias condiciones de tratamiento, descritas en la Política de privacidad.",
    },
    {
      question: "¿Qué puede responder Respondi?",
      answer:
        "Preguntas frecuentes sobre la información que configures, como horarios, precios o ubicación. Mantén esos datos actualizados para que las respuestas reflejen lo que ofreces.",
    },
    {
      question: "¿En qué idioma funciona?",
      answer:
        "La plataforma está en español. Por defecto, Respondi responde en el idioma en que escribe tu cliente, y desde Datos del negocio puedes elegir que responda siempre en español o en inglés.",
    },
    {
      question: "¿Cuánto cuesta?",
      answer: `${label}. El precio total, los impuestos aplicables y las condiciones de cobro se confirman antes de pagar.`,
    },
  ];
}

/** @deprecated Use buildFaq(priceLabel) for dynamic pricing. */
export const faq = buildFaq();
