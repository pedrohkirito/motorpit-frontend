"use client"

import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { partsApi, type PartFilters } from "@/features/inventory/api"

export const partKeys = {
  all: ["parts"] as const,
  list: (f: PartFilters) => ["parts", "list", f] as const,
  detail: (id: string) => ["parts", "detail", id] as const,
  movements: (id: string, page: number) => ["parts", "movements", id, page] as const,
}

export const useParts = (f: PartFilters, enabled = true) =>
  useQuery({
    queryKey: partKeys.list(f),
    queryFn: () => partsApi.list(f),
    placeholderData: keepPreviousData,
    enabled,
  })
export const usePart = (id: string) =>
  useQuery({ queryKey: partKeys.detail(id), queryFn: () => partsApi.get(id), enabled: !!id })
export const usePartMovements = (id: string, page: number) =>
  useQuery({
    queryKey: partKeys.movements(id, page),
    queryFn: () => partsApi.movements(id, page),
    enabled: !!id,
    placeholderData: keepPreviousData,
  })

/** Qualquer mudança em peça/estoque invalida peças e OS (custos e saldos). */
export function usePartMutation<TInput, TResult>(fn: (input: TInput) => Promise<TResult>) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: fn,
    onSuccess: async () => {
      await Promise.all(
        [["parts"], ["service-orders"]].map((k) => qc.invalidateQueries({ queryKey: k })),
      )
    },
  })
}
