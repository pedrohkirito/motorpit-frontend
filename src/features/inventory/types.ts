export type PartUnit = "UN" | "PC" | "L" | "KG" | "M" | "KIT" | "PAR" | "JG"

export const UNIT_LABELS: Record<PartUnit, string> = {
  UN: "Unidade",
  PC: "Peça",
  L: "Litro",
  KG: "Quilo",
  M: "Metro",
  KIT: "Kit",
  PAR: "Par",
  JG: "Jogo",
}

/** Origem da mercadoria (tabela do ICMS). */
export const ORIGIN_LABELS: Record<string, string> = {
  "0": "0 - Nacional",
  "1": "1 - Estrangeira (importação direta)",
  "2": "2 - Estrangeira (mercado interno)",
  "3": "3 - Nacional, conteúdo importado > 40%",
  "4": "4 - Nacional, processos básicos",
  "5": "5 - Nacional, conteúdo importado ≤ 40%",
  "6": "6 - Estrangeira sem similar (importação direta)",
  "7": "7 - Estrangeira sem similar (mercado interno)",
  "8": "8 - Nacional, conteúdo importado > 70%",
}

export interface Part {
  id: string
  code: string
  description: string
  brand: string | null
  manufacturerCode: string | null
  unit: PartUnit
  category: string | null
  /** Último custo de compra; a API só envia para quem tem `financeiro.ver_custos`. */
  costCents?: number | null
  priceCents: number
  balance: number
  minStock: number | null
  location: string | null
  ncm: string | null
  cfop: string | null
  origin: string | null
  cest: string | null
  ean: string | null
  active: boolean
}

export type PartInput = Omit<Part, "id" | "balance" | "active" | "costCents"> & {
  costCents?: number | null
}

export type MovementType = "ENTRADA_COMPRA" | "SAIDA_OS" | "ESTORNO_OS" | "AJUSTE"

export const MOVEMENT_LABELS: Record<MovementType, string> = {
  ENTRADA_COMPRA: "Entrada por compra",
  SAIDA_OS: "Saída para OS",
  ESTORNO_OS: "Estorno de OS",
  AJUSTE: "Ajuste manual",
}

export interface StockMovement {
  id: string
  partId: string
  type: MovementType
  /** Positivo entra, negativo sai. */
  quantity: number
  balanceAfter: number
  unitCostCents?: number | null
  origin: { type: "OS" | "COMPRA" | "AJUSTE"; id: string | null; label: string }
  reason: string | null
  userName: string
  at: string
}

export interface AdjustmentInput {
  quantity: number
  reason: string
}

export type StockAlert = "negative" | "low"

export function stockState(p: Pick<Part, "balance" | "minStock">): "negative" | "low" | "ok" {
  if (p.balance < 0) return "negative"
  if (p.minStock != null && p.balance <= p.minStock) return "low"
  return "ok"
}
