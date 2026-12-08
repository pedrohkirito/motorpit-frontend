import { env } from "@/lib/env"

/** Formato de erro da API: `{ error: { code, message, details? } }` (plano técnico 5.1). */
export interface ApiErrorDetail {
  path: string
  message: string
}

export class ApiError extends Error {
  readonly status: number
  readonly code: string
  readonly details: ApiErrorDetail[]

  constructor(status: number, code: string, message: string, details: ApiErrorDetail[] = []) {
    super(message)
    this.name = "ApiError"
    this.status = status
    this.code = code
    this.details = details
  }
}

/** Resposta paginada padrão: `{ data, page, pageSize, total }`. */
export interface Page<T> {
  data: T[]
  page: number
  pageSize: number
  total: number
}

export type QueryValue = string | number | boolean | null | undefined
export type Query = Record<string, QueryValue | QueryValue[]>

export interface RequestOptions {
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE"
  body?: unknown
  query?: Query
  /** Obrigatório em ações com efeito financeiro, de estoque ou fiscal. */
  idempotencyKey?: string | boolean
  signal?: AbortSignal
  /** Não dispara o redirecionamento global em 401 (ex.: checagem de sessão, login). */
  skipAuthRedirect?: boolean
}

type UnauthorizedHandler = () => void
let onUnauthorized: UnauthorizedHandler | null = null

/** Registrado pelo AuthProvider: 401 em qualquer chamada leva para /login?next=... */
export function setUnauthorizedHandler(handler: UnauthorizedHandler | null) {
  onUnauthorized = handler
}

export function newIdempotencyKey(): string {
  return crypto.randomUUID()
}

export function buildUrl(path: string, query?: Query): string {
  const url = new URL(`${env.apiUrl}${path.startsWith("/") ? path : `/${path}`}`)
  if (query) {
    for (const [key, value] of Object.entries(query)) {
      const values = Array.isArray(value) ? value : [value]
      for (const v of values) {
        if (v === undefined || v === null || v === "") continue
        url.searchParams.append(key, String(v))
      }
    }
  }
  return url.toString()
}

async function parseError(res: Response): Promise<ApiError> {
  try {
    const body = (await res.json()) as {
      error?: { code?: string; message?: string; details?: ApiErrorDetail[] }
    }
    if (body?.error) {
      return new ApiError(
        res.status,
        body.error.code ?? "ERRO",
        body.error.message ?? "Erro inesperado.",
        body.error.details ?? [],
      )
    }
  } catch {
    // corpo não é JSON
  }
  return new ApiError(
    res.status,
    res.status >= 500 ? "ERRO_INTERNO" : "ERRO",
    defaultMessage(res.status),
  )
}

function defaultMessage(status: number): string {
  if (status === 401) return "Sua sessão expirou. Entre novamente."
  if (status === 403) return "Você não tem permissão para esta ação."
  if (status === 404) return "Registro não encontrado."
  if (status === 429) return "Muitas tentativas. Aguarde alguns minutos."
  if (status >= 500) return "Erro no servidor. Tente novamente em instantes."
  return "Não foi possível concluir a operação."
}

/**
 * Chamada à API do MotorPit. Sempre com cookie de sessão (`credentials: 'include'`)
 * e o header `X-MotorPit-Client: web` exigido pela proteção CSRF da API.
 */
export async function apiFetch<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { method = "GET", body, query, idempotencyKey, signal, skipAuthRedirect } = options
  const headers: Record<string, string> = {
    Accept: "application/json",
    "X-MotorPit-Client": "web",
  }
  if (body !== undefined) headers["Content-Type"] = "application/json"
  if (idempotencyKey) {
    headers["Idempotency-Key"] =
      typeof idempotencyKey === "string" ? idempotencyKey : newIdempotencyKey()
  }

  let res: Response
  try {
    res = await fetch(buildUrl(path, query), {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      credentials: "include",
      signal,
    })
  } catch (err) {
    if (err instanceof DOMException && err.name === "AbortError") throw err
    throw new ApiError(0, "SEM_CONEXAO", "Sem conexão com o servidor. Verifique a internet.")
  }

  if (!res.ok) {
    const error = await parseError(res)
    if (res.status === 401 && !skipAuthRedirect) onUnauthorized?.()
    throw error
  }
  if (res.status === 204) return undefined as T
  const text = await res.text()
  return (text ? JSON.parse(text) : undefined) as T
}

/** Baixa um arquivo (ex.: `?format=csv`) respeitando cookie e headers da API. */
export async function apiDownload(path: string, query: Query, filename: string): Promise<void> {
  const res = await fetch(buildUrl(path, query), {
    credentials: "include",
    headers: { "X-MotorPit-Client": "web" },
  })
  if (!res.ok) throw await parseError(res)
  const blob = await res.blob()
  const url = URL.createObjectURL(blob)
  const a = document.createElement("a")
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  URL.revokeObjectURL(url)
}

/** Mensagem amigável para exibir ao usuário. */
export function errorMessage(err: unknown): string {
  if (err instanceof ApiError) return err.message
  if (err instanceof Error) return err.message
  return "Erro inesperado."
}
