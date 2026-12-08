"use client"

import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"
import { fiscalApi, type FiscalDocFilters } from "@/features/fiscal/api"
import type { FiscalDocType, FiscalDocument } from "@/features/fiscal/types"
import { errorMessage } from "@/lib/api/client"

export const fiscalKeys = {
  settings: ["fiscal", "settings"] as const,
  documents: (f: FiscalDocFilters) => ["fiscal", "documents", f] as const,
  document: (id: string) => ["fiscal", "document", id] as const,
  preview: (orderId: string, type: FiscalDocType) => ["fiscal", "preview", orderId, type] as const,
}

/** Enquanto houver nota processando, consulta de novo a cada 2 s. */
export const POLL_MS = 2000
const polling = (docs: FiscalDocument[] | undefined) =>
  docs?.some((d) => d.status === "PROCESSANDO") ? POLL_MS : false

export const useFiscalSettings = (enabled = true) =>
  useQuery({ queryKey: fiscalKeys.settings, queryFn: fiscalApi.settings, enabled })

export const useFiscalDocuments = (f: FiscalDocFilters, enabled = true) =>
  useQuery({
    queryKey: fiscalKeys.documents(f),
    queryFn: () => fiscalApi.documents(f),
    placeholderData: keepPreviousData,
    enabled,
    refetchInterval: (q) => polling(q.state.data?.data),
  })

export const useFiscalDocument = (id: string) =>
  useQuery({
    queryKey: fiscalKeys.document(id),
    queryFn: () => fiscalApi.document(id),
    enabled: !!id,
    refetchInterval: (q) => polling(q.state.data ? [q.state.data] : undefined),
  })

export const useFiscalPreview = (orderId: string, type: FiscalDocType, enabled: boolean) =>
  useQuery({
    queryKey: fiscalKeys.preview(orderId, type),
    queryFn: () => fiscalApi.preview(orderId, type),
    enabled,
  })

export function useFiscalMutation<TInput, TResult>(fn: (input: TInput) => Promise<TResult>) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: fn,
    onSuccess: async () => {
      await Promise.all(
        [["fiscal"], ["service-orders"]].map((k) => qc.invalidateQueries({ queryKey: k })),
      )
    },
    onError: (e) => toast.error(errorMessage(e)),
  })
}
