import { cn } from "@/lib/cn";

/**
 * Actionable empty-state card with an emoji icon, message and optional CTA.
 *
 * Usage:
 *   <EmptyState
 *     icon="📦"
 *     title="No tienes productos"
 *     description="Agrega tu primer producto para que tus clientes lo encuentren."
 *     action={<Button onClick={add}>+ Agregar producto</Button>}
 *   />
 */
export function EmptyState({
  icon,
  title,
  description,
  action,
  className,
}: {
  icon: string;
  title: string;
  description: string;
  action?: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex flex-col items-center gap-3 rounded-control border border-dashed border-border bg-surface px-6 py-8 text-center",
        className,
      )}
    >
      <span className="text-3xl" aria-hidden>
        {icon}
      </span>
      <div className="flex flex-col gap-1">
        <p className="text-label font-semibold text-ink">{title}</p>
        <p className="text-body text-muted">{description}</p>
      </div>
      {action ? <div className="mt-1">{action}</div> : null}
    </div>
  );
}
