import Image from "next/image";
import { HeroDemo } from "@/components/marketing/hero-demo";
import { ANALYTICS_MARKETING_SECTIONS } from "@/lib/analytics-events";
import { cn } from "@/lib/cn";

/**
 * Landing hero demo. Mobile: title + compact chat. Desktop: the chat card
 * overlays the gym photo. A single HeroDemo instance renders on every size.
 */
export function HeroShowcase({ className }: { className?: string }) {
  return (
    <div
      className={cn("relative w-full min-w-0 max-md:flex max-md:flex-col", className)}
      data-analytics-section={ANALYTICS_MARKETING_SECTIONS.DEMO}
    >
      {/* Mobile introduces the demo from the hero text instead. */}
      <div className="mb-6 hidden text-center md:block">
        <p className="text-[clamp(1.5rem,6vw,2.375rem)] font-extrabold leading-[1.05] tracking-[-0.05em] text-ink md:text-[clamp(1.625rem,2.8vw,2.375rem)]">
          Pruébalo ahora
        </p>
        <p className="mt-1.5 text-body text-muted">
          Eres cliente de un gimnasio. Toca una pregunta y mira la respuesta.
        </p>
      </div>
      {/* On mobile the demo stretches to the bottom of the first screen. */}
      <div className="relative max-md:flex max-md:min-h-0 max-md:flex-1 max-md:flex-col md:py-10">
        <Image
          src="/images/respondi/hero-gimnasio.webp"
          alt="Entrenadora conversando con una clienta en un gimnasio"
          width={1122}
          height={1402}
          priority
          sizes="(max-width: 1240px) 40vw, 480px"
          className="absolute inset-y-0 left-0 hidden h-full w-[78%] rounded-media object-cover object-[center_38%] md:block"
        />
        <div className="relative max-md:flex max-md:min-h-0 max-md:flex-1 max-md:flex-col md:ml-auto md:w-[min(420px,82%)]">
          <HeroDemo className="max-md:min-h-0 max-md:flex-1" />
        </div>
      </div>
    </div>
  );
}
