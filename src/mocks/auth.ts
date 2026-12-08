import { db } from "@/mocks/db"
import { apiError } from "@/mocks/http"
import type { MockUser } from "@/mocks/seed"
import { hasPermission } from "@/lib/permissions"

/** Usuário logado na API simulada (o "cookie" é o sessionUserId persistido). */
export function currentUser(): MockUser | null {
  const s = db()
  const u = s.users.find((x) => x.id === s.sessionUserId)
  return u && u.active ? u : null
}

export interface MockCtx {
  request: Request
  params: Record<string, string>
}

type MockResolver = (user: MockUser, ctx: MockCtx) => Response | Promise<Response>

/** Envolve um handler exigindo sessão (401) e, opcionalmente, uma permissão (403). */
export function authed(fn: MockResolver, permission?: string) {
  return (info: {
    request: Request
    params: Record<string, string | readonly string[] | undefined>
  }) => {
    const user = currentUser()
    if (!user) return apiError(401, "NAO_AUTENTICADO", "Sua sessão expirou. Entre novamente.")
    if (permission && !hasPermission(user, permission))
      return apiError(403, "SEM_PERMISSAO", "Você não tem permissão para esta ação.")
    return fn(user, { request: info.request, params: info.params as Record<string, string> })
  }
}

export function sessionDto(user: MockUser) {
  const s = db()
  return {
    user: { id: user.id, name: user.name, email: user.email },
    company: { id: s.company.id, name: s.workshop.name },
    role: user.role,
  }
}

export function publicUser({ password: _password, ...u }: MockUser) {
  return u
}
