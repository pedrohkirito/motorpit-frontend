"use client"

import type { ReactNode } from "react"
import { AppShell } from "@/components/domain/app-shell"
import { AuthGuard } from "@/features/auth/auth-guard"
import { useCan, useSession } from "@/features/auth/hooks"
import { UserMenu } from "@/features/auth/user-menu"
import { GlobalSearch } from "@/features/customers/global-search"

function Shell({ children }: { children: ReactNode }) {
  const can = useCan()
  const { data: session } = useSession()
  return (
    <AppShell
      canSee={can}
      companyName={session?.company.name}
      header={
        <>
          <div className="flex-1">
            <GlobalSearch />
          </div>
          <UserMenu />
        </>
      }
    >
      {children}
    </AppShell>
  )
}

export default function AuthenticatedLayout({ children }: { children: ReactNode }) {
  return (
    <AuthGuard>
      <Shell>{children}</Shell>
    </AuthGuard>
  )
}
