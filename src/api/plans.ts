import { unstable_cache } from "next/cache";
import { apiRequest } from "@/api/client";
import type { Plan } from "@/api/types";

type PlansResponse = {
  data: {
    plans: Plan[];
  };
};

export async function listPlans(): Promise<Plan[]> {
  const response = await apiRequest<PlansResponse>("/plans");
  return response.data.plans;
}

/**
 * Returns the cheapest monthly plan price as a formatted decimal string,
 * or `null` if no plans are available.
 *
 * Wrapped with `unstable_cache` so the result is cached at the data layer.
 * This allows the public layout and pages to be statically generated (ISR)
 * and revalidated every hour instead of fetching on every request.
 */
export const getCheapestMonthlyPrice = unstable_cache(
  async (): Promise<string | null> => {
    try {
      const plans = await listPlans();
      const monthlyPlans = plans.filter((p) => p.frequency === "monthly");
      if (monthlyPlans.length === 0) return null;
      const cheapest = monthlyPlans.reduce((min, p) =>
        p.price < min.price ? p : min,
      );
      return cheapest.price.toFixed(2);
    } catch {
      return null;
    }
  },
  ["cheapest-monthly-price"],
  { revalidate: 3600, tags: ["plans"] },
);
