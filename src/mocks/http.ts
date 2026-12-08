import { HttpResponse } from "msw"
import { env } from "@/lib/env"

/** Prefixo das rotas simuladas (mesma URL que o cliente HTTP usa). */
export const API = `${env.apiUrl}/v1`

export function apiError(
  status: number,
  code: string,
  message: string,
  details?: { path: string; message: string }[],
) {
  return HttpResponse.json(
    { error: { code, message, ...(details ? { details } : {}) } },
    { status },
  )
}

export function paginate<T>(items: T[], url: URL) {
  const page = Math.max(1, Number(url.searchParams.get("page") ?? 1))
  const pageSize = Math.min(100, Math.max(1, Number(url.searchParams.get("pageSize") ?? 20)))
  const start = (page - 1) * pageSize
  return { data: items.slice(start, start + pageSize), page, pageSize, total: items.length }
}

export function matchesQuery(q: string | null, ...fields: (string | null | undefined)[]): boolean {
  if (!q) return true
  const norm = (s: string) =>
    s
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
  const needle = norm(q.trim())
  const needleDigits = q.replace(/\D/g, "")
  const needleAlnum = needle.replace(/[^a-z0-9]/g, "")
  return fields.some((f) => {
    if (!f) return false
    const hay = norm(f)
    if (hay.includes(needle)) return true
    if (needleAlnum.length >= 3 && hay.replace(/[^a-z0-9]/g, "").includes(needleAlnum)) return true
    return needleDigits.length >= 3 && f.replace(/\D/g, "").includes(needleDigits)
  })
}
