import { apiDownload, apiFetch, type Query } from "@/lib/api/client"
import type {
  Dashboard,
  DueAccountsReport,
  ProfitReport,
  ReportGroup,
  RevenueReport,
  TopItem,
} from "@/features/reports/types"

export interface PeriodFilter {
  from: string
  to: string
}

export const REPORT_PATHS = {
  revenue: "/v1/reports/revenue",
  profit: "/v1/reports/profit-by-order",
  topItems: "/v1/reports/top-items",
  dueAccounts: "/v1/reports/due-accounts",
} as const

export type ReportName = keyof typeof REPORT_PATHS

export const reportsApi = {
  dashboard: () => apiFetch<Dashboard>("/v1/reports/dashboard"),
  revenue: (p: PeriodFilter & { groupBy: ReportGroup }) =>
    apiFetch<RevenueReport>(REPORT_PATHS.revenue, { query: { ...p } }),
  profit: (p: PeriodFilter & { page?: number; pageSize?: number }) =>
    apiFetch<ProfitReport>(REPORT_PATHS.profit, {
      query: { ...p, page: p.page ?? 1, pageSize: p.pageSize ?? 20 },
    }),
  topItems: (p: PeriodFilter & { type: "PECA" | "SERVICO"; limit?: number }) =>
    apiFetch<{ rows: TopItem[] }>(REPORT_PATHS.topItems, { query: { ...p, limit: p.limit ?? 10 } }),
  dueAccounts: (p: { kind: "receivables" | "payables"; days: number }) =>
    apiFetch<DueAccountsReport>(REPORT_PATHS.dueAccounts, { query: { ...p } }),
  /** Mesmo endpoint com `?format=csv` (CSV com `;` e BOM, para abrir no Excel). */
  csv: (name: ReportName, query: Query, filename: string) =>
    apiDownload(REPORT_PATHS[name], { ...query, format: "csv" }, filename),
}
