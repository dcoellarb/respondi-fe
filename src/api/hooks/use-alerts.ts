"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { getAlertConversation, listAlerts, resolveAlert } from "@/api/account";
import { queryKeys } from "@/api/query-keys";
import type { AlertList } from "@/api/types";

/**
 * Alerts for the owner. No background polling: the list refreshes when a
 * screen that uses it mounts, when the tab regains focus, or on demand.
 */
export function useAlerts(options?: {
  enabled?: boolean;
  refetchOnMount?: boolean | "always";
}) {
  return useQuery({
    queryKey: queryKeys.alerts.all,
    queryFn: listAlerts,
    enabled: options?.enabled ?? true,
    staleTime: 0,
    refetchOnWindowFocus: true,
    refetchOnMount: options?.refetchOnMount ?? true,
  });
}

export function useResolveAlert() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (alertId: string) => resolveAlert(alertId),
    onSuccess: (_data, alertId) => {
      const resolvedAt = new Date().toISOString();
      queryClient.setQueryData<AlertList>(queryKeys.alerts.all, (current) => {
        if (!current) return current;
        const wasOpen = current.items.some(
          (item) => item.alertId === alertId && item.status === "open",
        );
        return {
          openCount: Math.max(0, current.openCount - (wasOpen ? 1 : 0)),
          items: current.items.map((item) =>
            item.alertId === alertId
              ? {
                  ...item,
                  status: "resolved" as const,
                  resolvedAt,
                  resolvedBy: "manual" as const,
                }
              : item,
          ),
        };
      });
    },
  });
}

export function useAlertConversation(alertId: string, enabled: boolean) {
  return useQuery({
    queryKey: queryKeys.alerts.conversation(alertId),
    queryFn: () => getAlertConversation(alertId),
    enabled: enabled && Boolean(alertId),
    staleTime: 0,
  });
}
