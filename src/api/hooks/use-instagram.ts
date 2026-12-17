"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  connectInstagram,
  disconnectInstagram,
  getInstagramConnection,
} from "@/api/account";
import { queryKeys } from "@/api/query-keys";
import type {
  InstagramConnectRequest,
  InstagramDisconnected,
} from "@/api/types";

export function useInstagramConnection(options?: { enabled?: boolean }) {
  return useQuery({
    queryKey: queryKeys.instagram.root,
    queryFn: getInstagramConnection,
    enabled: options?.enabled ?? true,
  });
}

export function useConnectInstagram() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (body: InstagramConnectRequest) => connectInstagram(body),
    onSuccess: (connection) => {
      queryClient.setQueryData(queryKeys.instagram.root, connection);
      void queryClient.invalidateQueries({ queryKey: queryKeys.account.root });
    },
  });
}

export function useDisconnectInstagram() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: () => disconnectInstagram(),
    onSuccess: () => {
      const disconnected: InstagramDisconnected = { connected: false };
      queryClient.setQueryData(queryKeys.instagram.root, disconnected);
    },
  });
}
