import { http, HttpResponse } from "msw"
import { db, persist, uid, nowISO } from "@/mocks/db"
import { API, apiError, matchesQuery, paginate } from "@/mocks/http"
import { authed } from "@/mocks/auth"
import type { MockState } from "@/mocks/seed"
import type {
  CustomerHistory,
  OrderHistoryItem,
  SearchResult,
  VehicleHistory,
} from "@/features/customers/types"
import { formatCpfCnpj, formatPhone, formatPlate } from "@/lib/format"
import { normalizePlate } from "@/lib/validators"

type MockCustomer = MockState["customers"][number]
type MockVehicle = MockState["vehicles"][number]
const json = async <T>(r: Request) => (await r.json()) as T

export function customerDto(c: MockCustomer) {
  return {
    ...c,
    vehicleCount: db().vehicles.filter((v) => v.customerId === c.id && v.active).length,
  }
}

export function vehicleDto(v: MockVehicle) {
  return { ...v, customerName: db().customers.find((c) => c.id === v.customerId)?.name ?? "" }
}

/** Histórico de OS: preenchido pelo módulo de OS (M3) através deste gancho. */
export const historyHooks: { orders: () => OrderHistoryItem[] } = { orders: () => [] }

function plateTaken(plate: string, exceptId?: string) {
  return db().vehicles.some((v) => v.active && v.plate === plate && v.id !== exceptId)
}

export const customerHandlers = [
  http.get(
    `${API}/customers`,
    authed((_u, { request }) => {
      const url = new URL(request.url)
      const q = url.searchParams.get("q")
      const active = url.searchParams.get("active")
      const s = db()
      const rows = s.customers
        .filter((c) => (active === null ? true : String(c.active) === active))
        .filter(
          (c) =>
            matchesQuery(q, c.name, c.phone, c.document, c.email) ||
            s.vehicles.some((v) => v.customerId === c.id && matchesQuery(q, v.plate)),
        )
        .sort((a, b) => a.name.localeCompare(b.name, "pt-BR"))
        .map(customerDto)
      return HttpResponse.json(paginate(rows, url))
    }),
  ),
  http.post(
    `${API}/customers`,
    authed(async (_u, { request }) => {
      const input = await json<Omit<MockCustomer, "id" | "active" | "createdAt">>(request)
      if (!input.name?.trim())
        return apiError(400, "VALIDACAO", "Dados inválidos", [
          { path: "name", message: "Obrigatório" },
        ])
      const c: MockCustomer = { ...input, id: uid(), active: true, createdAt: nowISO() }
      db().customers.push(c)
      persist()
      return HttpResponse.json(customerDto(c), { status: 201 })
    }),
  ),
  http.get(
    `${API}/customers/:id`,
    authed((_u, { params }) => {
      const c = db().customers.find((x) => x.id === params.id)
      return c
        ? HttpResponse.json(customerDto(c))
        : apiError(404, "NAO_ENCONTRADO", "Cliente não encontrado.")
    }),
  ),
  http.patch(
    `${API}/customers/:id`,
    authed(async (_u, { request, params }) => {
      const c = db().customers.find((x) => x.id === params.id)
      if (!c) return apiError(404, "NAO_ENCONTRADO", "Cliente não encontrado.")
      Object.assign(c, await json<object>(request))
      persist()
      return HttpResponse.json(customerDto(c))
    }),
  ),
  ...(["deactivate", "activate"] as const).map((action) =>
    http.post(
      `${API}/customers/:id/${action}`,
      authed((_u, { params }) => {
        const c = db().customers.find((x) => x.id === params.id)
        if (!c) return apiError(404, "NAO_ENCONTRADO", "Cliente não encontrado.")
        c.active = action === "activate"
        persist()
        return HttpResponse.json(customerDto(c))
      }),
    ),
  ),
  http.get(
    `${API}/customers/:id/history`,
    authed((_u, { params }) => {
      const vehicleIds = new Set(db().vehicles.map((v) => v.id))
      const orders = historyHooks
        .orders()
        .filter(
          (o) =>
            (o as OrderHistoryItem & { customerId?: string }).customerId === params.id &&
            vehicleIds.has(o.vehicleId),
        )
      const body: CustomerHistory = {
        orders,
        totalSpentCents: orders
          .filter((o) => o.status === "ENTREGUE")
          .reduce((a, o) => a + o.totalCents, 0),
      }
      return HttpResponse.json(body)
    }),
  ),

  // Veículos
  http.get(
    `${API}/vehicles`,
    authed((_u, { request }) => {
      const url = new URL(request.url)
      const customerId = url.searchParams.get("customerId")
      const q = url.searchParams.get("q")
      const rows = db()
        .vehicles.filter(
          (v) =>
            v.active &&
            (!customerId || v.customerId === customerId) &&
            matchesQuery(q, v.plate, v.model, v.brand),
        )
        .map(vehicleDto)
      return HttpResponse.json(paginate(rows, url))
    }),
  ),
  http.post(
    `${API}/vehicles`,
    authed(async (_u, { request }) => {
      const input = await json<Omit<MockVehicle, "id" | "active">>(request)
      const plate = normalizePlate(input.plate)
      if (plateTaken(plate))
        return apiError(409, "PLACA_DUPLICADA", "Já existe um veículo ativo com esta placa.")
      const v: MockVehicle = { ...input, plate, id: uid(), active: true }
      db().vehicles.push(v)
      db().ownerships.push({ vehicleId: v.id, customerId: v.customerId, from: nowISO(), to: null })
      persist()
      return HttpResponse.json(vehicleDto(v), { status: 201 })
    }),
  ),
  http.get(
    `${API}/vehicles/:id`,
    authed((_u, { params }) => {
      const v = db().vehicles.find((x) => x.id === params.id)
      return v
        ? HttpResponse.json(vehicleDto(v))
        : apiError(404, "NAO_ENCONTRADO", "Veículo não encontrado.")
    }),
  ),
  http.patch(
    `${API}/vehicles/:id`,
    authed(async (_u, { request, params }) => {
      const v = db().vehicles.find((x) => x.id === params.id)
      if (!v) return apiError(404, "NAO_ENCONTRADO", "Veículo não encontrado.")
      const input = await json<Partial<MockVehicle>>(request)
      if (input.plate) {
        input.plate = normalizePlate(input.plate)
        if (plateTaken(input.plate, v.id))
          return apiError(409, "PLACA_DUPLICADA", "Já existe um veículo ativo com esta placa.")
      }
      const { customerId: _ignored, ...rest } = input
      Object.assign(v, rest)
      persist()
      return HttpResponse.json(vehicleDto(v))
    }),
  ),
  http.post(
    `${API}/vehicles/:id/transfer`,
    authed(async (_u, { request, params }) => {
      const s = db()
      const v = s.vehicles.find((x) => x.id === params.id)
      if (!v) return apiError(404, "NAO_ENCONTRADO", "Veículo não encontrado.")
      const { customerId } = await json<{ customerId: string }>(request)
      if (!s.customers.some((c) => c.id === customerId && c.active))
        return apiError(422, "REGRA", "Cliente de destino inválido.")
      const now = nowISO()
      s.ownerships.filter((o) => o.vehicleId === v.id && !o.to).forEach((o) => (o.to = now))
      s.ownerships.push({ vehicleId: v.id, customerId, from: now, to: null })
      v.customerId = customerId
      persist()
      return HttpResponse.json(vehicleDto(v))
    }),
  ),
  http.get(
    `${API}/vehicles/:id/history`,
    authed((_u, { params }) => {
      const s = db()
      const body: VehicleHistory = {
        orders: historyHooks.orders().filter((o) => o.vehicleId === params.id),
        ownerships: s.ownerships
          .filter((o) => o.vehicleId === params.id)
          .map((o) => ({
            ...o,
            customerName: s.customers.find((c) => c.id === o.customerId)?.name ?? "",
          }))
          .reverse(),
      }
      return HttpResponse.json(body)
    }),
  ),

  // Busca global
  http.get(
    `${API}/search`,
    authed((_u, { request }) => {
      const q = new URL(request.url).searchParams.get("q") ?? ""
      const s = db()
      const results: SearchResult[] = [
        ...s.vehicles
          .filter((v) => v.active && matchesQuery(q, v.plate))
          .map((v) => ({
            type: "vehicle" as const,
            id: v.id,
            title: formatPlate(v.plate),
            subtitle: `${v.brand} ${v.model} · ${s.customers.find((c) => c.id === v.customerId)?.name ?? ""}`,
            customerId: v.customerId,
          })),
        ...s.customers
          .filter((c) => c.active && matchesQuery(q, c.name, c.phone, c.document))
          .map((c) => ({
            type: "customer" as const,
            id: c.id,
            title: c.name,
            subtitle: [formatPhone(c.phone), formatCpfCnpj(c.document)].filter(Boolean).join(" · "),
            customerId: c.id,
          })),
      ].slice(0, 10)
      return HttpResponse.json({ results })
    }),
  ),
]
