import { cn } from "@/lib/cn";

/**
 * Animated placeholder that mimics content shape while data loads.
 *
 * Usage:
 *   <Skeleton className="h-4 w-48" />           // text line
 *   <Skeleton className="h-10 w-full" />         // input field
 *   <Skeleton className="h-6 w-6 rounded-full" /> // avatar / icon
 */
export function Skeleton({
  className,
  ...props
}: React.ComponentProps<"div">) {
  return (
    <div
      aria-hidden
      className={cn(
        "animate-pulse rounded-control bg-muted/20",
        className,
      )}
      {...props}
    />
  );
}

/* ── Composites ── */

/** Page title + subtitle placeholder. */
export function SkeletonPageHeader() {
  return (
    <div className="flex flex-col gap-2">
      <Skeleton className="h-7 w-48" />
      <Skeleton className="h-4 w-72" />
    </div>
  );
}

/** Single form field: label + input. */
export function SkeletonField() {
  return (
    <div className="flex flex-col gap-1.5">
      <Skeleton className="h-4 w-24" />
      <Skeleton className="h-10 w-full" />
    </div>
  );
}

/** Accordion-style collapsed item. */
export function SkeletonAccordionItem() {
  return <Skeleton className="h-12 w-full" />;
}

/** A card with a few lines of text. */
export function SkeletonCard() {
  return (
    <div className="flex flex-col gap-3 rounded-control border border-border bg-surface px-4 py-4">
      <Skeleton className="h-5 w-40" />
      <Skeleton className="h-4 w-full" />
      <Skeleton className="h-4 w-3/4" />
    </div>
  );
}

/** Placeholder for a form page: title + N fields + button. */
export function SkeletonForm({ fields = 4 }: { fields?: number }) {
  return (
    <div className="flex flex-col gap-6">
      <SkeletonPageHeader />
      <div className="flex flex-col gap-5">
        {Array.from({ length: fields }, (_, i) => (
          <SkeletonField key={i} />
        ))}
      </div>
      <Skeleton className="h-11 w-40" />
    </div>
  );
}

/** Placeholder for a list page: title + N accordion items + button. */
export function SkeletonList({ items = 3 }: { items?: number }) {
  return (
    <div className="flex flex-col gap-6">
      <SkeletonPageHeader />
      <div className="flex flex-col gap-2">
        {Array.from({ length: items }, (_, i) => (
          <SkeletonAccordionItem key={i} />
        ))}
      </div>
      <Skeleton className="h-11 w-44" />
    </div>
  );
}

/** Placeholder for a status/connection page: title + card. */
export function SkeletonStatus() {
  return (
    <div className="flex flex-col gap-6">
      <SkeletonPageHeader />
      <SkeletonCard />
    </div>
  );
}

/** Dashboard home: title + grid of cards. */
export function SkeletonDashboard({ cards = 6 }: { cards?: number }) {
  return (
    <div className="flex flex-col gap-6">
      <SkeletonPageHeader />
      <div className="grid gap-4 sm:grid-cols-2">
        {Array.from({ length: cards }, (_, i) => (
          <SkeletonCard key={i} />
        ))}
      </div>
    </div>
  );
}
