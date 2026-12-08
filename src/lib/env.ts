/** Configuração pública do front (variáveis NEXT_PUBLIC_*, embutidas no build). */
export const env = {
  apiUrl: (process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3333").replace(/\/+$/, ""),
  apiMocking: process.env.NEXT_PUBLIC_API_MOCKING === "enabled",
} as const
