import { apiFetch, type Page } from "@/lib/api/client"
import type {
  Purchase,
  PurchaseInput,
  PurchaseSummary,
  Supplier,
  SupplierInput,
} from "@/features/purchasing/types"

export interface SupplierFilters {
  q?: string
  active?: boolean
  page?: number
  pageSize?: number
}

export interface PurchaseFilters {
  q?: string
  supplierId?: string
  from?: string
  to?: string
  page?: number
  pageSize?: number
}

export const suppliersApi = {
  list: (f: SupplierFilters = {}) =>
    apiFetch<Page<Supplier>>("/v1/suppliers", {
      query: {
        q: f.q,
        active: f.active,
        page: f.page ?? 1,
        pageSize: f.pageSize ?? 20,
        sort: "name",
      },
    }),
  get: (id: string) => apiFetch<Supplier>(`/v1/suppliers/${id}`),
  create: (input: SupplierInput) =>
    apiFetch<Supplier>("/v1/suppliers", { method: "POST", body: input }),
  update: (id: string, input: Partial<SupplierInput> & { active?: boolean }) =>
    apiFetch<Supplier>(`/v1/suppliers/${id}`, { method: "PATCH", body: input }),
}

export const purchasesApi = {
  list: (f: PurchaseFilters = {}) =>
    apiFetch<Page<PurchaseSummary>>("/v1/purchases", {
      query: {
        q: f.q,
        supplierId: f.supplierId,
        from: f.from,
        to: f.to,
        page: f.page ?? 1,
        pageSize: f.pageSize ?? 20,
        sort: "-date",
      },
    }),
  get: (id: string) => apiFetch<Purchase>(`/v1/purchases/${id}`),
  create: (input: PurchaseInput, idempotencyKey: string) =>
    apiFetch<Purchase>("/v1/purchases", { method: "POST", body: input, idempotencyKey }),
}
