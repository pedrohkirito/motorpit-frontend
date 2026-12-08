import type { ReactElement, ReactNode } from "react"
import { render } from "@testing-library/react"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { db, persist } from "@/mocks/db"
import { MOCK_USERS } from "@/mocks/seed"

export function renderWithClient(ui: ReactElement) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  })
  const Wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  )
  return { client, ...render(ui, { wrapper: Wrapper }) }
}

/** Loga direto no banco simulado. */
export function loginAs(who: keyof typeof MOCK_USERS = "admin") {
  const s = db()
  s.sessionUserId = s.users.find((u) => u.email === MOCK_USERS[who].email)!.id
  persist()
}
