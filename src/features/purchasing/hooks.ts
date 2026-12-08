"use client"

import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import {
  purchasesApi,
  suppliersApi,
  type PurchaseFilters,
  type SupplierFilters,
} from "@/features/purchasing/api"

export const purchasingKeys = {
  suppliers: (f: SupplierFilters) => ["suppliers", "list", f] as const,
  supplier: (id: string) => ["suppliers", "detail", id] as const,
  purchases: (f: PurchaseFilters) => ["purchases", "list", f] as const,
  purchase: (id: string) => ["purchases", "detail", id] as const,
}

export const useSuppliers = (f: SupplierFilters) =>
  useQuery({
    queryKey: purchasingKeys.suppliers(f),
    queryFn: () => suppliersApi.list(f),
    placeholderData: keepPreviousData,
  })
export const useSupplier = (id: string) =>
  useQuery({
    queryKey: purchasingKeys.supplier(id),
    queryFn: () => suppliersApi.get(id),
    enabled: !!id,
  })
export const usePurchases = (f: PurchaseFilters, enabled = true) =>
  useQuery({
    queryKey: purchasingKeys.purchases(f),
    queryFn: () => purchasesApi.list(f),
    placeholderData: keepPreviousData,
    enabled,
  })
export const usePurchase = (id: string) =>
  useQuery({
    queryKey: purchasingKeys.purchase(id),
    queryFn: () => purchasesApi.get(id),
    enabled: !!id,
  })

/** Compras mexem em fornecedores, peças (saldo/custo), OS (custo) e contas a pagar. */
export function usePurchasingMutation<TInput, TResult>(fn: (input: TInput) => Promise<TResult>) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: fn,
    onSuccess: async () => {
      await Promise.all(
        [["suppliers"], ["purchases"], ["parts"], ["service-orders"], ["payables"]].map((k) =>
          qc.invalidateQueries({ queryKey: k }),
        ),
      )
    },
  })
}
