"use client"

import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"
import { ordersApi, type OrderFilters } from "@/features/service-orders/api"
import type { ServiceOrder } from "@/features/service-orders/types"
import { ApiError, errorMessage } from "@/lib/api/client"

export const orderKeys = {
  all: ["service-orders"] as const,
  list: (f: OrderFilters) => ["service-orders", "list", f] as const,
  detail: (id: string) => ["service-orders", "detail", id] as const,
  events: (id: string) => ["service-orders", "events", id] as const,
  print: (id: string) => ["service-orders", "print", id] as const,
}

export const useOrders = (f: OrderFilters) =>
  useQuery({
    queryKey: orderKeys.list(f),
    queryFn: () => ordersApi.list(f),
    placeholderData: keepPreviousData,
  })
export const useOrder = (id: string) =>
  useQuery({ queryKey: orderKeys.detail(id), queryFn: () => ordersApi.get(id), enabled: !!id })
export const useOrderEvents = (id: string) =>
  useQuery({ queryKey: orderKeys.events(id), queryFn: () => ordersApi.events(id), enabled: !!id })
export const usePrintData = (id: string) =>
  useQuery({ queryKey: orderKeys.print(id), queryFn: () => ordersApi.print(id), enabled: !!id })

/**
 * Mutação sobre uma OS: atualiza o cache com a resposta e, em 409 CONFLITO_VERSAO,
 * avisa e recarrega (outra aba alterou a OS).
 */
export function useOrderMutation<TInput>(id: string, fn: (input: TInput) => Promise<ServiceOrder>) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: fn,
    onSuccess: (order) => {
      qc.setQueryData(orderKeys.detail(id), order)
      void qc.invalidateQueries({ queryKey: orderKeys.events(id) })
      void qc.invalidateQueries({ queryKey: ["service-orders", "list"] })
      void qc.invalidateQueries({ queryKey: ["customers"] })
      void qc.invalidateQueries({ queryKey: ["vehicles"] })
      void qc.invalidateQueries({ queryKey: ["parts"] })
      void qc.invalidateQueries({ queryKey: ["receivables"] })
    },
    onError: (err) => {
      if (err instanceof ApiError && err.code === "CONFLITO_VERSAO") {
        toast.error(
          "Esta OS foi alterada em outra aba ou por outra pessoa. Os dados foram recarregados.",
        )
        void qc.invalidateQueries({ queryKey: orderKeys.detail(id) })
      } else {
        toast.error(errorMessage(err))
      }
    },
  })
}
