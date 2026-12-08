import type { OrderStatus } from "@/features/service-orders/types"

export type ReportGroup = "day" | "month"

export interface DueSummary {
  count: number
  totalCents: number
  overdueCount: number
  overdueCents: number
}

export interface DashboardUpcoming {
  id: string
  kind: "receivables" | "payables"
  description: string
  partyName: string | null
  dueDate: string
  openCents: number
}

export interface Dashboard {
  today: string
  /** Só com `relatorios.ver`; null para quem não pode ver faturamento. */
  month: { revenueCents: number; deliveredCount: number; averageTicketCents: number } | null
  ordersByStatus: { status: OrderStatus; count: number }[]
  receivables: DueSummary
  /** Só com `financeiro.ver_custos`. */
  payables: DueSummary | null
  /** Contas abertas vencidas ou com vencimento nos próximos 7 dias. */
  upcoming: DashboardUpcoming[]
  lowStockCount: number
  readyForPickup: { id: string; number: number; customerName: string; plate: string | null }[]
}

export interface RevenueRow {
  period: string
  orderCount: number
  servicesCents: number
  partsCents: number
  discountCents: number
  totalCents: number
}

export interface RevenueReport {
  from: string
  to: string
  groupBy: ReportGroup
  totals: Omit<RevenueRow, "period"> & { averageTicketCents: number }
  rows: RevenueRow[]
}

export interface ProfitRow {
  serviceOrderId: string
  number: number
  deliveredAt: string
  customerName: string
  revenueCents: number
  partsCostCents: number
  profitCents: number
  /** Margem em pontos-base sobre a receita (2500 = 25%). Null quando receita = 0. */
  marginBp: number | null
}

export interface ProfitReport {
  data: ProfitRow[]
  page: number
  pageSize: number
  total: number
  totals: {
    revenueCents: number
    partsCostCents: number
    profitCents: number
    marginBp: number | null
  }
}

export interface TopItem {
  key: string
  type: "PECA" | "SERVICO"
  description: string
  code: string | null
  quantity: number
  revenueCents: number
  orderCount: number
}

export interface DueAccount {
  id: string
  kind: "receivables" | "payables"
  description: string
  partyName: string | null
  serviceOrderNumber: number | null
  dueDate: string
  openCents: number
  overdue: boolean
}

export interface DueAccountsReport {
  rows: DueAccount[]
  totals: { overdueCents: number; dueCents: number; totalCents: number }
}

export function marginLabel(bp: number | null): string {
  if (bp === null) return "—"
  return `${(bp / 100).toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 })}%`
}
