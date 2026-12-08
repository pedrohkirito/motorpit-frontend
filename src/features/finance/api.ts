import { apiFetch, type Page } from "@/lib/api/client"
import type {
  Account,
  AccountInput,
  AccountKind,
  AccountSummary,
  AccountUpdate,
  CashFlow,
  CashFlowGroup,
  SettlementInput,
} from "@/features/finance/types"

export interface AccountFilters {
  status?: string[]
  overdue?: boolean
  q?: string
  partyId?: string
  serviceOrderId?: string
  dueFrom?: string
  dueTo?: string
  page?: number
  pageSize?: number
}

/** Mesmo formato para /v1/receivables e /v1/payables (cliente vira customerId, fornecedor supplierId). */
export function accountsApi(kind: AccountKind) {
  const base = `/v1/${kind}`
  const partyKey = kind === "receivables" ? "customerId" : "supplierId"
  return {
    list: (f: AccountFilters = {}) =>
      apiFetch<Page<Account> & { summary: AccountSummary }>(base, {
        query: {
          status: f.status,
          overdue: f.overdue,
          q: f.q,
          [partyKey]: f.partyId,
          serviceOrderId: f.serviceOrderId,
          dueFrom: f.dueFrom,
          dueTo: f.dueTo,
          page: f.page ?? 1,
          pageSize: f.pageSize ?? 20,
          sort: "dueDate",
        },
      }),
    get: (id: string) => apiFetch<Account>(`${base}/${id}`),
    create: (input: AccountInput, idempotencyKey: string) =>
      apiFetch<Account[]>(base, { method: "POST", body: input, idempotencyKey }),
    update: (id: string, input: AccountUpdate) =>
      apiFetch<Account>(`${base}/${id}`, { method: "PATCH", body: input }),
    settle: (id: string, input: SettlementInput, idempotencyKey: string) =>
      apiFetch<Account>(`${base}/${id}/settlements`, {
        method: "POST",
        body: input,
        idempotencyKey,
      }),
    reverse: (
      id: string,
      settlementId: string,
      body: { version: number; reason: string },
      idempotencyKey: string,
    ) =>
      apiFetch<Account>(`${base}/${id}/settlements/${settlementId}/reverse`, {
        method: "POST",
        body,
        idempotencyKey,
      }),
    cancel: (id: string, body: { version: number; reason: string }) =>
      apiFetch<Account>(`${base}/${id}/cancel`, { method: "POST", body }),
  }
}

export const financeApi = {
  cashFlow: (from: string, to: string, groupBy: CashFlowGroup) =>
    apiFetch<CashFlow>("/v1/cash-flow", { query: { from, to, groupBy } }),
}
