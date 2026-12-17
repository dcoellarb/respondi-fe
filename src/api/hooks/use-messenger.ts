"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  connectMessenger,
  disconnectMessenger,
  getMessengerConnection,
} from "@/api/account";
import { queryKeys } from "@/api/query-keys";
import type { MessengerConnectRequest } from "@/api/types";

export function useMessengerConnection(options?: { enabled?: boolean }) {
  return useQuery({
    queryKey: queryKeys.messenger.root,
    queryFn: getMessengerConnection,
    enabled: options?.enabled ?? true,
  });
}

export function useConnectMessenger() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (body: MessengerConnectRequest) => connectMessenger(body),
    onSuccess: (connection) => {
      queryClient.setQueryData(queryKeys.messenger.root, connection);
      void queryClient.invalidateQueries({ queryKey: queryKeys.account.root });
    },
  });
}

export function useDisconnectMessenger() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: () => disconnectMessenger(),
    onSuccess: (status) => {
      queryClient.setQueryData(queryKeys.messenger.root, status);
    },
  });
}
