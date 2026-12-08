"use client"

import type { ReactNode } from "react"
import { AuthGuard } from "@/features/auth/auth-guard"

/** Impressão fora do shell (sem menu), mas exige login. */
export default function PrintLayout({ children }: { children: ReactNode }) {
  return <AuthGuard>{children}</AuthGuard>
}
