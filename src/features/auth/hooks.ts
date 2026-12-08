"use client"

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { authApi } from "@/features/auth/api"
import type { LoginInput, Session } from "@/features/auth/types"
import { ApiError } from "@/lib/api/client"
import { hasPermission } from "@/lib/permissions"

export const SESSION_KEY = ["session"] as const

/** Sessão atual (`GET /v1/auth/session`). `null` quando não há login. */
export function useSession() {
  return useQuery<Session | null>({
    queryKey: SESSION_KEY,
    queryFn: async () => {
      try {
        return await authApi.session()
      } catch (err) {
        if (err instanceof ApiError && err.status === 401) return null
        throw err
      }
    },
    staleTime: 5 * 60_000,
  })
}

export function useCan() {
  const { data } = useSession()
  return (permission: string) => hasPermission(data, permission)
}

export function useLogin() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (input: LoginInput) => authApi.login(input),
    onSuccess: (session) => {
      qc.clear()
      qc.setQueryData(SESSION_KEY, session)
    },
  })
}

export function useLogout() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: () => authApi.logout(),
    onSettled: () => {
      qc.clear()
      qc.setQueryData(SESSION_KEY, null)
    },
  })
}

/** Só aceita caminhos internos em `?next=` (evita redirecionamento aberto). */
export function safeNext(next: string | null | undefined, fallback = "/inicio/"): string {
  if (!next || !next.startsWith("/") || next.startsWith("//") || next.startsWith("/\\"))
    return fallback
  if (next.startsWith("/login")) return fallback
  return next
}

export function loginUrl(currentPath: string): string {
  return `/login/?next=${encodeURIComponent(currentPath)}`
}
