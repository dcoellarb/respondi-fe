"use client";

import Link from "next/link";

/**
 * Page header with a breadcrumb-style back link for dashboard sections.
 *
 * Shows:  ← Inicio  /  Section Title
 *
 * On mobile, the back arrow is the primary way to navigate up.
 */
export function SectionHeader({
  title,
  backHref = "/cuenta",
  backLabel = "Inicio",
  children,
}: {
  title: string;
  /** Where the back link points. Defaults to "/cuenta". */
  backHref?: string;
  /** Label for the back link. Defaults to "Inicio". */
  backLabel?: string;
  /** Extra content below the title (e.g. description paragraph). */
  children?: React.ReactNode;
}) {
  return (
    <header className="flex flex-col gap-2">
      <nav aria-label="Navegación" className="flex items-center gap-1.5 text-meta">
        <Link
          href={backHref}
          className="text-muted transition-colors hover:text-ink"
        >
          ← {backLabel}
        </Link>
        <span className="text-muted" aria-hidden>/</span>
        <span className="text-ink font-semibold">{title}</span>
      </nav>
      <h1 className="text-page-title">{title}</h1>
      {children}
    </header>
  );
}
