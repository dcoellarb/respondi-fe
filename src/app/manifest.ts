import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Respondi",
    short_name: "Respondi",
    description:
      "Automatiza las preguntas frecuentes de tus clientes por WhatsApp y recupera tiempo para tu negocio.",
    start_url: "/",
    display: "standalone",
    background_color: "#F8F6EF",
    theme_color: "#F8F6EF",
    lang: "es-EC",
    icons: [
      {
        src: "/icon.png",
        sizes: "512x512",
        type: "image/png",
      },
    ],
  };
}
