"use client"

import type { ReactNode } from "react"
import { useCan } from "@/features/auth/hooks"
import { ForbiddenState } from "@/components/domain/states"

/** Esconde a tela para quem não tem a permissão (a API também bloqueia com 403). */
export function RequirePermission({
  permission,
  children,
}: {
  permission: string
  children: ReactNode
}) {
  const can = useCan()
  if (!can(permission)) return <ForbiddenState />
  return <>{children}</>
}
