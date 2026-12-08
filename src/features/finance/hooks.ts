"use client"

import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"
import { accountsApi, financeApi, type AccountFilters } from "@/features/finance/api"
import type { AccountKind, CashFlowGroup } from "@/features/finance/types"
import { ApiError, errorMessage } from "@/lib/api/client"

export const financeKeys = {
  list: (kind: AccountKind, f: AccountFilters) => [kind, "list", f] as const,
  detail: (kind: AccountKind, id: string) => [kind, "detail", id] as const,
  cashFlow: (from: string, to: string, g: CashFlowGroup) => ["cash-flow", from, to, g] as const,
}

export const useAccounts = (kind: AccountKind, f: AccountFilters, enabled = true) =>
  useQuery({
    queryKey: financeKeys.list(kind, f),
    queryFn: () => accountsApi(kind).list(f),
    placeholderData: keepPreviousData,
    enabled,
  })

export const useAccount = (kind: AccountKind, id: string) =>
  useQuery({
    queryKey: financeKeys.detail(kind, id),
    queryFn: () => accountsApi(kind).get(id),
    enabled: !!id,
  })

export const useCashFlow = (from: string, to: string, g: CashFlowGroup) =>
  useQuery({
    queryKey: financeKeys.cashFlow(from, to, g),
    queryFn: () => financeApi.cashFlow(from, to, g),
    enabled: !!from && !!to && from <= to,
    placeholderData: keepPreviousData,
  })

/** Invalida contas, fluxo de caixa, painel e relatórios; 409 de versão recarrega. */
export function useFinanceMutation<TInput, TResult>(fn: (input: TInput) => Promise<TResult>) {
  const qc = useQueryClient()
  const refresh = () =>
    Promise.all(
      [["receivables"], ["payables"], ["cash-flow"], ["reports"]].map((k) =>
        qc.invalidateQueries({ queryKey: k }),
      ),
    )
  return useMutation({
    mutationFn: fn,
    onSuccess: refresh,
    onError: (e) => {
      if (e instanceof ApiError && e.code === "CONFLITO_VERSAO") void refresh()
      toast.error(errorMessage(e))
    },
  })
}
