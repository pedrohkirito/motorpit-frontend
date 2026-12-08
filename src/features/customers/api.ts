import { apiFetch, type Page } from "@/lib/api/client"
import type {
  Customer,
  CustomerHistory,
  CustomerInput,
  SearchResult,
  Vehicle,
  VehicleHistory,
  VehicleInput,
} from "@/features/customers/types"

export interface CustomerFilters {
  q?: string
  active?: boolean
  page?: number
  pageSize?: number
}

export const customersApi = {
  list: (f: CustomerFilters = {}) =>
    apiFetch<Page<Customer>>("/v1/customers", {
      query: {
        q: f.q,
        active: f.active,
        page: f.page ?? 1,
        pageSize: f.pageSize ?? 20,
        sort: "name",
      },
    }),
  get: (id: string) => apiFetch<Customer>(`/v1/customers/${id}`),
  create: (input: CustomerInput) =>
    apiFetch<Customer>("/v1/customers", { method: "POST", body: input }),
  update: (id: string, input: Partial<CustomerInput>) =>
    apiFetch<Customer>(`/v1/customers/${id}`, { method: "PATCH", body: input }),
  deactivate: (id: string) =>
    apiFetch<Customer>(`/v1/customers/${id}/deactivate`, { method: "POST", body: {} }),
  activate: (id: string) =>
    apiFetch<Customer>(`/v1/customers/${id}/activate`, { method: "POST", body: {} }),
  history: (id: string) => apiFetch<CustomerHistory>(`/v1/customers/${id}/history`),

  vehicles: (f: { customerId?: string; q?: string; page?: number; pageSize?: number } = {}) =>
    apiFetch<Page<Vehicle>>("/v1/vehicles", {
      query: { customerId: f.customerId, q: f.q, page: f.page ?? 1, pageSize: f.pageSize ?? 50 },
    }),
  vehicle: (id: string) => apiFetch<Vehicle>(`/v1/vehicles/${id}`),
  createVehicle: (input: VehicleInput) =>
    apiFetch<Vehicle>("/v1/vehicles", { method: "POST", body: input }),
  updateVehicle: (id: string, input: Partial<VehicleInput & { active: boolean }>) =>
    apiFetch<Vehicle>(`/v1/vehicles/${id}`, { method: "PATCH", body: input }),
  transferVehicle: (id: string, customerId: string) =>
    apiFetch<Vehicle>(`/v1/vehicles/${id}/transfer`, {
      method: "POST",
      body: { customerId },
      idempotencyKey: true,
    }),
  vehicleHistory: (id: string) => apiFetch<VehicleHistory>(`/v1/vehicles/${id}/history`),

  search: (q: string) => apiFetch<{ results: SearchResult[] }>("/v1/search", { query: { q } }),
}
