import { apiFetch, type Page } from "@/lib/api/client"
import type {
  AdjustmentInput,
  Part,
  PartInput,
  StockAlert,
  StockMovement,
} from "@/features/inventory/types"

export interface PartFilters {
  q?: string
  alert?: StockAlert
  active?: boolean
  page?: number
  pageSize?: number
}

export const partsApi = {
  list: (f: PartFilters = {}) =>
    apiFetch<Page<Part>>("/v1/parts", {
      query: {
        q: f.q,
        alert: f.alert,
        active: f.active,
        page: f.page ?? 1,
        pageSize: f.pageSize ?? 20,
        sort: "description",
      },
    }),
  get: (id: string) => apiFetch<Part>(`/v1/parts/${id}`),
  create: (input: PartInput) => apiFetch<Part>("/v1/parts", { method: "POST", body: input }),
  update: (id: string, input: Partial<PartInput> & { active?: boolean }) =>
    apiFetch<Part>(`/v1/parts/${id}`, { method: "PATCH", body: input }),
  movements: (id: string, page = 1) =>
    apiFetch<Page<StockMovement>>(`/v1/parts/${id}/movements`, {
      query: { page, pageSize: 20, sort: "-createdAt" },
    }),
  adjust: (id: string, input: AdjustmentInput, idempotencyKey: string) =>
    apiFetch<Part>(`/v1/parts/${id}/adjustments`, { method: "POST", body: input, idempotencyKey }),
}
