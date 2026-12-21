import { cn } from "@/lib/cn";

/** Small brand-colored WhatsApp / Instagram / Messenger circles. */
export function ChannelBadges({ className }: { className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-1", className)} aria-hidden>
      <span className="flex size-6 items-center justify-center rounded-full bg-[#25d366]">
        <svg viewBox="0 0 24 24" className="size-3.5" fill="white">
          <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.019-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51l-.57-.01c-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347z" />
          <path d="M12 2C6.477 2 2 6.477 2 12c0 1.89.525 3.66 1.438 5.168L2 22l4.832-1.438A9.955 9.955 0 0 0 12 22c5.523 0 10-4.477 10-10S17.523 2 12 2zm0 18a7.96 7.96 0 0 1-4.29-1.248l-.308-.184-2.87.853.853-2.87-.184-.308A7.96 7.96 0 0 1 4 12c0-4.411 3.589-8 8-8s8 3.589 8 8-3.589 8-8 8z" />
        </svg>
      </span>
      <span className="flex size-6 items-center justify-center rounded-full bg-[radial-gradient(circle_at_30%_110%,#fdf497_0,#fd5949_45%,#d6249f_60%,#285aeb_90%)]">
        <svg viewBox="0 0 24 24" className="size-3.5" fill="none" stroke="white" strokeWidth="2">
          <rect x="3.5" y="3.5" width="17" height="17" rx="5" />
          <circle cx="12" cy="12" r="4" />
          <circle cx="17.3" cy="6.7" r="0.6" fill="white" />
        </svg>
      </span>
      <span className="flex size-6 items-center justify-center rounded-full bg-[#0866ff]">
        <svg viewBox="0 0 24 24" className="size-3.5" fill="white">
          <path d="M12 2C6.36 2 2 6.13 2 11.7c0 2.91 1.2 5.42 3.15 7.18.16.15.26.36.27.58l.05 1.82c.02.64.68 1.06 1.26.8l2.03-.9c.17-.08.37-.1.55-.06.9.25 1.86.38 2.69.38 5.64 0 10-4.13 10-9.7S17.64 2 12 2zm-5.47 12.42 2.68-4.26c.43-.68 1.32-.85 1.95-.38l2.13 1.6c.2.15.47.15.66 0l2.88-2.19c.38-.29.88.15.63.56l-2.68 4.26c-.43.68-1.32.85-1.95.38l-2.13-1.6a.517.517 0 0 0-.66 0l-2.88 2.19c-.38.29-.88-.15-.63-.56z" />
        </svg>
      </span>
    </span>
  );
}
