"use client"

import { useSearchParams } from "next/navigation"

/** Telas de detalhe usam `?id=` (export estático não tem rotas dinâmicas). */
export function useIdParam(name = "id"): string {
  return useSearchParams().get(name) ?? ""
}
