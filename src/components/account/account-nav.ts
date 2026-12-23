export const accountHomeNav = {
  href: "/cuenta",
  label: "Inicio",
  description: "Resumen de tu cuenta y avance de configuración.",
} as const;

export const accountMessagesNav = {
  href: "/cuenta/mensajes",
  label: "Mensajes",
  description: "Chats que necesitan tu atención.",
} as const;

export const accountNav = [
  {
    href: "/cuenta/negocio",
    label: "Datos del negocio",
    description: "Nombre, contacto y datos básicos de tu cuenta.",
  },
  {
    href: "/cuenta/productos",
    label: "Productos y servicios",
    description: "Catálogo de lo que ofreces a tus clientes.",
  },
  {
    href: "/cuenta/direcciones",
    label: "Direcciones y horarios",
    description: "Sucursales, ubicaciones y horarios de atención.",
  },
  {
    href: "/cuenta/preguntas",
    label: "Preguntas frecuentes",
    description: "Respuestas automáticas a consultas repetidas.",
  },
  {
    href: "/cuenta/suscripcion",
    label: "Suscripción",
    description: "Tu plan de suscripción a Respondi.",
  },
  {
    href: "/cuenta/conexiones",
    label: "Conexiones",
    description: "Conecta los canales de mensajería de tu negocio.",
  },
] as const;

export type AccountNavItem = (typeof accountNav)[number];
