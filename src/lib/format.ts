/** Formatação pt-BR, sempre no fuso America/Sao_Paulo (plano técnico 6.1). */
export const TIME_ZONE = "America/Sao_Paulo"

const dateFmt = new Intl.DateTimeFormat("pt-BR", {
  timeZone: TIME_ZONE,
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
})
const dateTimeFmt = new Intl.DateTimeFormat("pt-BR", {
  timeZone: TIME_ZONE,
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
})
const numberFmt = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 3 })

/** ISO (UTC) ou `YYYY-MM-DD` → "08/12/2026". Datas puras não sofrem ajuste de fuso. */
export function formatDate(value: string | Date | null | undefined): string {
  if (!value) return "—"
  if (typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value)) {
    const [y, m, d] = value.split("-")
    return `${d}/${m}/${y}`
  }
  const date = typeof value === "string" ? new Date(value) : value
  return Number.isNaN(date.getTime()) ? "—" : dateFmt.format(date)
}

export function formatDateTime(value: string | Date | null | undefined): string {
  if (!value) return "—"
  const date = typeof value === "string" ? new Date(value) : value
  return Number.isNaN(date.getTime()) ? "—" : dateTimeFmt.format(date).replace(",", "")
}

export function formatNumber(value: number | null | undefined): string {
  if (value === null || value === undefined) return "—"
  return numberFmt.format(value)
}

/** Data de hoje em São Paulo, `YYYY-MM-DD`. */
export function todayISO(now: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now)
  return parts
}

/** Soma dias a uma data `YYYY-MM-DD`. */
export function addDaysISO(iso: string, days: number): string {
  const [y, m, d] = iso.split("-").map(Number) as [number, number, number]
  const date = new Date(Date.UTC(y, m - 1, d + days))
  return date.toISOString().slice(0, 10)
}

/** Soma meses mantendo o dia (limitado ao último dia do mês). */
export function addMonthsISO(iso: string, months: number): string {
  const [y, m, d] = iso.split("-").map(Number) as [number, number, number]
  const target = new Date(Date.UTC(y, m - 1 + months, 1))
  const lastDay = new Date(
    Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0),
  ).getUTCDate()
  target.setUTCDate(Math.min(d, lastDay))
  return target.toISOString().slice(0, 10)
}

export function onlyDigits(value: string | null | undefined): string {
  return (value ?? "").replace(/\D/g, "")
}

export function formatCpfCnpj(value: string | null | undefined): string {
  const d = onlyDigits(value)
  if (d.length <= 11) {
    return d
      .replace(/(\d{3})(\d)/, "$1.$2")
      .replace(/(\d{3})(\d)/, "$1.$2")
      .replace(/(\d{3})(\d{1,2})$/, "$1-$2")
  }
  return d
    .slice(0, 14)
    .replace(/^(\d{2})(\d)/, "$1.$2")
    .replace(/^(\d{2})\.(\d{3})(\d)/, "$1.$2.$3")
    .replace(/\.(\d{3})(\d)/, ".$1/$2")
    .replace(/(\d{4})(\d)/, "$1-$2")
}

export function formatPhone(value: string | null | undefined): string {
  const d = onlyDigits(value).slice(0, 11)
  if (d.length <= 2) return d
  if (d.length <= 6) return `(${d.slice(0, 2)}) ${d.slice(2)}`
  if (d.length <= 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`
  return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`
}

export function formatCep(value: string | null | undefined): string {
  const d = onlyDigits(value).slice(0, 8)
  return d.length > 5 ? `${d.slice(0, 5)}-${d.slice(5)}` : d
}

/** Placa normalizada (ABC1D23 / ABC1234) → "ABC-1D23" para exibição. */
export function formatPlate(value: string | null | undefined): string {
  const p = (value ?? "").toUpperCase().replace(/[^A-Z0-9]/g, "")
  return p.length === 7 ? `${p.slice(0, 3)}-${p.slice(3)}` : p
}
