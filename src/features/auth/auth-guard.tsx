"use client"

import { useEffect, type ReactNode } from "react"
import { usePathname, useRouter } from "next/navigation"
import { useQueryClient } from "@tanstack/react-query"
import { setUnauthorizedHandler } from "@/lib/api/client"
import { LoadingState, ErrorState } from "@/components/domain/states"
import { loginUrl, SESSION_KEY, useSession } from "@/features/auth/hooks"

function currentPath(): string {
  if (typeof window === "undefined") return "/inicio/"
  return `${window.location.pathname}${window.location.search}`
}

/** Exige sessão: sem login (ou 401 em qualquer chamada) vai para /login?next=... */
export function AuthGuard({ children }: { children: ReactNode }) {
  const router = useRouter()
  const pathname = usePathname()
  const qc = useQueryClient()
  const { data: session, isPending, error } = useSession()

  useEffect(() => {
    setUnauthorizedHandler(() => {
      qc.setQueryData(SESSION_KEY, null)
    })
    return () => setUnauthorizedHandler(null)
  }, [qc])

  useEffect(() => {
    if (!isPending && session === null) router.replace(loginUrl(currentPath()))
  }, [isPending, session, router, pathname])

  if (isPending) return <LoadingState label="Abrindo o MotorPit..." />
  if (error) {
    return (
      <div className="p-8">
        <ErrorState error={error} />
      </div>
    )
  }
  if (!session) return null
  return <>{children}</>
}
