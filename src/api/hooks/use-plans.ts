"use client";

import { useQuery } from "@tanstack/react-query";
import { listPlans } from "@/api/plans";
import { queryKeys } from "@/api/query-keys";

export function usePlans() {
  return useQuery({
    queryKey: queryKeys.plans,
    queryFn: listPlans,
  });
}
