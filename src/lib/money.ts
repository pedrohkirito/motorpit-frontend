/**
 * Dinheiro é sempre inteiro em centavos (plano técnico 1 e 5.1).
 * Este é o único lugar que converte entre centavos e texto.
 */
const brl = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" })
const decimal = new Intl.NumberFormat("pt-BR", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
})

/** 123456 → "R$ 1.234,56" */
export function formatCents(cents: number | null | undefined): string {
  if (cents === null || cents === undefined || Number.isNaN(cents)) return "—"
  return brl.format(cents / 100).replace(/\u00a0/g, " ")
}

/** 123456 → "1.234,56" (para campos de edição) */
export function centsToInput(cents: number | null | undefined): string {
  if (cents === null || cents === undefined) return ""
  return decimal.format(cents / 100)
}

/**
 * Converte texto digitado em centavos. Aceita "1.234,56", "1234,5", "1234.56",
 * "R$ 10". Retorna null se não for um valor válido.
 */
export function parseToCents(input: string | number | null | undefined): number | null {
  if (input === null || input === undefined) return null
  if (typeof input === "number") return Number.isFinite(input) ? Math.round(input * 100) : null
  let s = input.replace(/R\$|\s/g, "").trim()
  if (!s) return null
  const negative = s.startsWith("-")
  if (negative) s = s.slice(1)
  if (s.includes(",")) {
    s = s.replace(/\./g, "").replace(",", ".")
  } else if ((s.match(/\./g) ?? []).length > 1) {
    s = s.replace(/\./g, "")
  } else if (/^\d{1,3}\.\d{3}$/.test(s)) {
    // "1.234" no padrão brasileiro = mil duzentos e trinta e quatro
    s = s.replace(".", "")
  }
  if (!/^\d+(\.\d{0,2})?$/.test(s)) return null
  const [intPart = "0", fracPart = ""] = s.split(".")
  const cents = Number(intPart) * 100 + Number(fracPart.padEnd(2, "0"))
  return negative ? -cents : cents
}

/** Valor × quantidade (quantidade pode ser decimal, ex.: 1,5 litro), arredondado ao centavo. */
export function multiplyCents(unitCents: number, quantity: number): number {
  return Math.round(unitCents * quantity)
}

/**
 * Divide um total em N parcelas inteiras; a diferença de centavos fica na última
 * (regra do M5: soma das parcelas = total).
 */
export function splitInstallments(totalCents: number, count: number): number[] {
  if (!Number.isInteger(count) || count < 1) throw new Error("Número de parcelas inválido")
  const base = Math.floor(totalCents / count)
  const parts = Array.from({ length: count }, () => base)
  parts[count - 1] = totalCents - base * (count - 1)
  return parts
}

export function sumCents(values: number[]): number {
  return values.reduce((acc, v) => acc + v, 0)
}
