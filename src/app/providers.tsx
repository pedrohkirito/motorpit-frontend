"use client"

import { useCallback, useState, type ReactNode } from "react"
import dynamic from "next/dynamic"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { Toaster } from "@/components/ui/sonner"
import { TooltipProvider } from "@/components/ui/tooltip"
import { env } from "@/lib/env"
import { ApiError } from "@/lib/api/client"

export function makeQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 30_000,
        refetchOnWindowFocus: false,
        retry: (count, err) => {
          if (err instanceof ApiError && err.status > 0 && err.status < 500) return false
          return count < 2
        },
      },
    },
  })
}

const MockStarter =
  process.env.NEXT_PUBLIC_API_MOCKING === "enabled"
    ? dynamic(() => import("@/mocks/mock-starter"), { ssr: false })
    : null

/** Liga a API simulada (MSW) antes de renderizar, só quando NEXT_PUBLIC_API_MOCKING=enabled. */
function MockGate({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(!env.apiMocking)
  const onReady = useCallback(() => setReady(true), [])
  if (MockStarter && !ready) return <MockStarter onReady={onReady} />
  return <>{children}</>
}

export function Providers({ children }: { children: ReactNode }) {
  const [queryClient] = useState(makeQueryClient)
  return (
    <MockGate>
      <QueryClientProvider client={queryClient}>
        <TooltipProvider>
          {children}
          <Toaster richColors position="top-right" />
        </TooltipProvider>
      </QueryClientProvider>
    </MockGate>
  )
}
