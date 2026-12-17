"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  cancelSubscription,
  confirmPayment,
  preparePayment,
} from "@/api/account";
import { queryKeys } from "@/api/query-keys";
import type {
  PaymentConfirmRequest,
  PaymentPrepareRequest,
} from "@/api/types";

export function usePreparePayment() {
  return useMutation({
    mutationFn: (body: PaymentPrepareRequest) => preparePayment(body),
  });
}

export function useConfirmPayment() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (body: PaymentConfirmRequest) => confirmPayment(body),
    onSuccess: () => {
      // Refetch account so the new plan appears everywhere
      void queryClient.invalidateQueries({
        queryKey: queryKeys.account.root,
      });
    },
  });
}

export function useCancelSubscription() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: () => cancelSubscription(),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: queryKeys.account.root,
      });
    },
  });
}
