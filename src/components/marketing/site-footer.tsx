import Link from "next/link";
import type { ReactNode } from "react";
import { Logo } from "@/components/brand/logo";
import {
  ANALYTICS_EVENTS,
  ANALYTICS_SOURCES,
} from "@/lib/analytics-events";
import { site } from "@/lib/site";

const links: { href: string; label: string; analyticsEvent?: string }[] = [
  { href: "/acerca", label: "Acerca de Respondi" },
  {
    href: site.contactEmail ? `mailto:${site.contactEmail}` : "/acerca#contacto",
    label: "Contacto",
    analyticsEvent: ANALYTICS_EVENTS.CONTACT_CLICK,
  },
  { href: "/terminos", label: "Términos y condiciones" },
  { href: "/privacidad", label: "Política de privacidad" },
];

function FooterLink({
  href,
  analyticsEvent,
  children,
}: {
  href: string;
  analyticsEvent?: string;
  children: ReactNode;
}) {
  const analyticsProps = analyticsEvent
    ? {
        "data-analytics-event": analyticsEvent,
        "data-analytics-source": ANALYTICS_SOURCES.FOOTER,
      }
    : {};
  const className =
    "inline-flex min-h-11 items-center rounded-control text-label font-bold text-brand underline underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand";

  if (href.startsWith("mailto:")) {
    return (
      <a href={href} className={className} {...analyticsProps}>
        {children}
      </a>
    );
  }

  return (
    <Link href={href} className={className} {...analyticsProps}>
      {children}
    </Link>
  );
}

export function SiteFooter() {
  return (
    <footer className="border-t border-border bg-canvas">
      <div className="mx-auto flex w-full max-w-site flex-col gap-6 px-4 py-8 md:px-12">
        <Link
          href="/"
          aria-label="Respondi, inicio"
          className="w-fit rounded-control focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
        >
          <Logo alt="" height={28} />
        </Link>
        <nav aria-label="Pie de página">
          <ul className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:gap-x-6 sm:gap-y-3">
            {links.map((link) => (
              <li key={link.label}>
                <FooterLink href={link.href} analyticsEvent={link.analyticsEvent}>{link.label}</FooterLink>
              </li>
            ))}
          </ul>
        </nav>
      </div>
    </footer>
  );
}
