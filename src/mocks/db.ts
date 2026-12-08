/**
 * Banco em memória da API simulada (MSW). Usado nos testes (Vitest e Playwright)
 * e no `npm run dev:mock`. No navegador, persiste em localStorage para sobreviver
 * a recarregamentos de página; cada contexto novo do Playwright começa do seed.
 */
import { createSeed, type MockState } from "@/mocks/seed"

const STORAGE_KEY = "motorpit-mock-db-v1"

let state: MockState | null = null

function hasStorage(): boolean {
  return typeof window !== "undefined" && typeof window.localStorage !== "undefined"
}

export function db(): MockState {
  if (state) return state
  if (hasStorage()) {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (raw) {
      try {
        state = JSON.parse(raw) as MockState
        if (state.schemaVersion === createSeed().schemaVersion) return state
      } catch {
        // ignora estado corrompido
      }
    }
  }
  state = createSeed()
  persist()
  return state
}

export function persist(): void {
  if (state && hasStorage()) window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
}

export function resetDb(): MockState {
  state = createSeed()
  persist()
  return state
}

let counter = 0
export function uid(): string {
  counter += 1
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) return crypto.randomUUID()
  return `id-${Date.now()}-${counter}`
}

export function nowISO(): string {
  return new Date().toISOString()
}
