import { apiFetch, type Page } from "@/lib/api/client"
import type {
  CreateOrderInput,
  DeliverPayment,
  OrderChecklistItem,
  OrderEvent,
  OrderItemInput,
  PrintData,
  ServiceOrder,
  ServiceOrderSummary,
  UpdateOrderInput,
} from "@/features/service-orders/types"
import type { TransitionAction } from "@/features/service-orders/status"

export interface OrderFilters {
  status?: string[]
  q?: string
  from?: string
  to?: string
  mechanicId?: string
  customerId?: string
  page?: number
  pageSize?: number
}

export const ordersApi = {
  list: (f: OrderFilters = {}) =>
    apiFetch<Page<ServiceOrderSummary>>("/v1/service-orders", {
      query: {
        status: f.status,
        q: f.q,
        from: f.from,
        to: f.to,
        mechanicId: f.mechanicId,
        customerId: f.customerId,
        page: f.page ?? 1,
        pageSize: f.pageSize ?? 20,
        sort: "-number",
      },
    }),
  get: (id: string) => apiFetch<ServiceOrder>(`/v1/service-orders/${id}`),
  create: (input: CreateOrderInput) =>
    apiFetch<ServiceOrder>("/v1/service-orders", { method: "POST", body: input }),
  update: (id: string, version: number, input: UpdateOrderInput) =>
    apiFetch<ServiceOrder>(`/v1/service-orders/${id}`, {
      method: "PATCH",
      body: { ...input, version },
    }),
  saveItems: (id: string, version: number, items: OrderItemInput[], discountCents: number) =>
    apiFetch<ServiceOrder>(`/v1/service-orders/${id}/items`, {
      method: "PUT",
      body: { version, items, discountCents },
      idempotencyKey: true,
    }),
  saveChecklist: (
    id: string,
    version: number,
    items: Pick<OrderChecklistItem, "id" | "label" | "status" | "note">[],
  ) =>
    apiFetch<ServiceOrder>(`/v1/service-orders/${id}/checklist`, {
      method: "PUT",
      body: { version, items },
    }),
  addPhoto: (id: string, fileKey: string, caption: string | null) =>
    apiFetch<ServiceOrder>(`/v1/service-orders/${id}/photos`, {
      method: "POST",
      body: { fileKey, caption },
    }),
  removePhoto: (id: string, photoId: string) =>
    apiFetch<ServiceOrder>(`/v1/service-orders/${id}/photos/${photoId}`, { method: "DELETE" }),
  transition: (
    id: string,
    action: TransitionAction,
    body: { version: number; reason?: string; payment?: DeliverPayment },
    idempotencyKey: string,
  ) =>
    apiFetch<ServiceOrder>(`/v1/service-orders/${id}/${action}`, {
      method: "POST",
      body,
      idempotencyKey,
    }),
  events: (id: string) => apiFetch<OrderEvent[]>(`/v1/service-orders/${id}/events`),
  print: (id: string) => apiFetch<PrintData>(`/v1/service-orders/${id}/print`),
}
