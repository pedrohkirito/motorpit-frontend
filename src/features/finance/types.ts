export type AccountKind = "receivables" | "payables"
export type AccountStatus = "ABERTA" | "PARCIAL" | "PAGA" | "CANCELADA"

export const ACCOUNT_STATUS_LABELS: Record<AccountKind, Record<AccountStatus, string>> = {
  receivables: {
    ABERTA: "Em aberto",
    PARCIAL: "Parcial",
    PAGA: "Recebida",
    CANCELADA: "Cancelada",
  },
  payables: { ABERTA: "Em aberto", PARCIAL: "Parcial", PAGA: "Paga", CANCELADA: "Cancelada" },
}

/** Na API: RECEBIDA (receber) / PAGA (pagar). Aqui normalizamos para um único tipo. */
export type ApiAccountStatus = "ABERTA" | "PARCIAL" | "RECEBIDA" | "PAGA" | "CANCELADA"

export interface Settlement {
  id: string
  amountCents: number
  date: string
  paymentMethodId: string
  paymentMethodName: string
  userName: string
  createdAt: string
  reversed: boolean
  reversedAt: string | null
  reversedByName: string | null
  reverseReason: string | null
}

export interface Account {
  id: string
  /** Cliente (receber) ou fornecedor (pagar). */
  partyId: string | null
  /** Nome do cliente/fornecedor ou favorecido livre. */
  partyName: string | null
  serviceOrderId: string | null
  serviceOrderNumber: number | null
  purchaseId: string | null
  description: string
  categoryId: string | null
  categoryName: string | null
  installmentNumber: number
  installmentCount: number
  amountCents: number
  paidCents: number
  openCents: number
  dueDate: string
  paymentMethodId: string | null
  paymentMethodName: string | null
  status: ApiAccountStatus
  overdue: boolean
  cancelReason: string | null
  version: number
  settlements: Settlement[]
  createdAt: string
}

export interface AccountSummary {
  openCents: number
  overdueCents: number
  paidCents: number
}

export interface AccountInput {
  partyId: string | null
  partyName: string | null
  description: string
  categoryId: string
  paymentMethodId: string | null
  installments: { number: number; dueDate: string; amountCents: number }[]
}

export interface AccountUpdate {
  version: number
  description?: string
  dueDate?: string
  categoryId?: string
  paymentMethodId?: string | null
}

export interface SettlementInput {
  version: number
  amountCents: number
  date: string
  paymentMethodId: string
}

export type CashFlowGroup = "day" | "week" | "month"

export interface CashFlowRow {
  /** Início do período (YYYY-MM-DD). */
  period: string
  realizedInCents: number
  realizedOutCents: number
  expectedInCents: number
  expectedOutCents: number
  /** Saldo realizado acumulado no fim do período. */
  realizedBalanceCents: number
  /** Saldo projetado (realizado + previsto) acumulado. */
  projectedBalanceCents: number
}

export interface CashFlow {
  from: string
  to: string
  groupBy: CashFlowGroup
  /** Saldo realizado antes de `from`. */
  openingBalanceCents: number
  rows: CashFlowRow[]
  totals: Omit<CashFlowRow, "period" | "realizedBalanceCents" | "projectedBalanceCents">
}

export function normalizeStatus(s: ApiAccountStatus): AccountStatus {
  return s === "RECEBIDA" ? "PAGA" : s
}

export function isSettleable(a: Pick<Account, "status" | "openCents">): boolean {
  return (a.status === "ABERTA" || a.status === "PARCIAL") && a.openCents > 0
}
