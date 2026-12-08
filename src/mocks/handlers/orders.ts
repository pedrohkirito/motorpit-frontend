import { http, HttpResponse } from "msw"
import { db, persist, uid, nowISO } from "@/mocks/db"
import { API, apiError, matchesQuery, paginate } from "@/mocks/http"
import { authed } from "@/mocks/auth"
import { historyHooks } from "@/mocks/handlers/customers"
import type { MockOrder, MockUser } from "@/mocks/seed"
import type {
  DeliverPayment,
  OrderItemInput,
  OrderStatus,
  ServiceOrder,
  ServiceOrderSummary,
  UpdateOrderInput,
} from "@/features/service-orders/types"
import { TRANSITIONS, itemsEditable, type TransitionAction } from "@/features/service-orders/status"
import { computeTotals, itemTotal } from "@/features/service-orders/totals"
import { hasPermission, PERMISSIONS } from "@/lib/permissions"
import { addDaysISO, todayISO } from "@/lib/format"

const json = async <T>(r: Request) => (await r.json()) as T

/**
 * Efeitos colaterais de outros módulos (estoque no M4, financeiro no M5).
 * Cada um pode recusar a operação devolvendo uma Response de erro.
 */
export const orderEffects: {
  onItemsChange: (o: MockOrder, next: MockOrder["items"], user: MockUser) => Response | void
  onTransition: (
    o: MockOrder,
    from: OrderStatus,
    to: OrderStatus,
    user: MockUser,
  ) => Response | void
  /** Regras de outros módulos que podem barrar uma transição (ex.: nota emitida). */
  guards: ((o: MockOrder, from: OrderStatus, to: OrderStatus) => Response | void)[]
  /** Depois de aplicar a transição (o status e o pagamento já estão na OS). */
  afterTransition: (o: MockOrder, from: OrderStatus, to: OrderStatus, user: MockUser) => void
  enrichItem: (item: MockOrder["items"][number]) => MockOrder["items"][number]
} = {
  onItemsChange: () => undefined,
  onTransition: () => undefined,
  afterTransition: () => undefined,
  guards: [],
  enrichItem: (i) => i,
}

const idempotency = new Map<string, ServiceOrder>()

function vehicleDescription(vehicleId: string) {
  const v = db().vehicles.find((x) => x.id === vehicleId)
  return {
    plate: v?.plate ?? "",
    description: v ? [v.brand, v.model, v.year].filter(Boolean).join(" ") : "",
  }
}

function userName(id: string | null) {
  return db().users.find((u) => u.id === id)?.name ?? null
}

function mechanicName(id: string | null) {
  return db().teamMembers.find((m) => m.id === id)?.name ?? null
}

export function orderTotals(o: MockOrder) {
  return computeTotals(o.items, o.discountCents)
}

export function orderDto(o: MockOrder, user: MockUser): ServiceOrder {
  const s = db()
  const c = s.customers.find((x) => x.id === o.customerId)
  const v = vehicleDescription(o.vehicleId)
  const showCosts = hasPermission(user, PERMISSIONS.FINANCEIRO_VER_CUSTOS)
  const totals = orderTotals(o)
  const pm = o.payment ? s.paymentMethods.find((p) => p.id === o.payment!.paymentMethodId) : null
  return {
    ...o,
    customerName: c?.name ?? "",
    customerDocument: c?.document ?? null,
    customerPhone: c?.phone ?? null,
    plate: v.plate,
    vehicleDescription: v.description,
    mechanicName: mechanicName(o.mechanicId),
    attendantName: userName(o.attendantId) ?? "",
    approvedByName: userName(o.approvedById),
    items: o.items.map((i) => {
      const { unitCostCents, ...rest } = i
      return showCosts ? { ...rest, unitCostCents } : rest
    }),
    totals: showCosts
      ? {
          ...totals,
          partsCostCents: o.items
            .filter((i) => i.type === "PECA")
            .reduce((sum, i) => sum + Math.round((i.unitCostCents ?? 0) * i.quantity), 0),
        }
      : totals,
    payment: o.payment ? { ...o.payment, paymentMethodName: pm?.name ?? "" } : null,
  }
}

function summaryDto(o: MockOrder): ServiceOrderSummary {
  const s = db()
  const v = vehicleDescription(o.vehicleId)
  return {
    id: o.id,
    number: o.number,
    status: o.status,
    openedAt: o.openedAt,
    customerName: s.customers.find((c) => c.id === o.customerId)?.name ?? "",
    plate: v.plate,
    vehicleDescription: v.description,
    mechanicName: mechanicName(o.mechanicId),
    totalCents: orderTotals(o).totalCents,
  }
}

const localDate = (iso: string) => todayISO(new Date(iso))

historyHooks.orders = () =>
  db()
    .orders.slice()
    .sort((a, b) => b.number - a.number)
    .map((o) => ({
      id: o.id,
      number: o.number,
      status: o.status,
      openedAt: o.openedAt,
      deliveredAt: o.deliveredAt,
      vehicleId: o.vehicleId,
      customerId: o.customerId,
      plate: vehicleDescription(o.vehicleId).plate,
      mileage: o.mileage,
      totalCents: orderTotals(o).totalCents,
      summary: o.items.map((i) => i.description).join(", ") || o.complaint || "",
    }))

function find(id: string) {
  return db().orders.find((o) => o.id === id)
}

const notFound = () => apiError(404, "NAO_ENCONTRADO", "OS não encontrada.")
const conflict = () =>
  apiError(
    409,
    "CONFLITO_VERSAO",
    "Esta OS foi alterada por outra pessoa. Recarregue para ver a versão atual.",
  )

function addEvent(
  o: MockOrder,
  from: OrderStatus | null,
  to: OrderStatus,
  user: MockUser,
  reason: string | null,
) {
  db().orderEvents.push({
    id: uid(),
    orderId: o.id,
    from,
    to,
    at: nowISO(),
    userId: user.id,
    reason,
  })
}

function bumpMileage(o: MockOrder) {
  const v = db().vehicles.find((x) => x.id === o.vehicleId)
  if (v && o.mileage != null && (v.mileage == null || o.mileage > v.mileage)) v.mileage = o.mileage
}

function validatePayment(o: MockOrder, payment: DeliverPayment | undefined): Response | null {
  const total = orderTotals(o).totalCents
  if (total === 0) return null
  if (!payment?.paymentMethodId || !payment.installments?.length)
    return apiError(400, "VALIDACAO", "Informe a forma de pagamento.", [
      { path: "payment", message: "Obrigatório" },
    ])
  const pm = db().paymentMethods.find((p) => p.id === payment.paymentMethodId && p.active)
  if (!pm) return apiError(400, "VALIDACAO", "Forma de pagamento inválida.")
  if (!pm.allowsInstallments && payment.installments.length > 1)
    return apiError(400, "VALIDACAO", "Esta forma de pagamento não aceita parcelamento.")
  const sum = payment.installments.reduce((s, i) => s + i.amountCents, 0)
  if (sum !== total)
    return apiError(400, "VALIDACAO", "A soma das parcelas precisa ser igual ao total da OS.")
  if (payment.installments.some((i) => i.amountCents <= 0))
    return apiError(400, "VALIDACAO", "Parcelas precisam ter valor positivo.")
  return null
}

const ACTIONS: TransitionAction[] = [
  "approve",
  "reject",
  "start",
  "ready",
  "reopen-execution",
  "deliver",
  "cancel",
  "back-to-quote",
]

export const orderHandlers = [
  http.get(
    `${API}/service-orders`,
    authed((_u, { request }) => {
      const url = new URL(request.url)
      const sp = url.searchParams
      const statuses = sp
        .getAll("status")
        .flatMap((s) => s.split(","))
        .filter(Boolean)
      const q = sp.get("q")
      const from = sp.get("from")
      const to = sp.get("to")
      const mechanicId = sp.get("mechanicId")
      const customerId = sp.get("customerId")
      const s = db()
      const rows = s.orders
        .filter((o) => !statuses.length || statuses.includes(o.status))
        .filter((o) => !mechanicId || o.mechanicId === mechanicId)
        .filter((o) => !customerId || o.customerId === customerId)
        .filter((o) => !from || localDate(o.openedAt) >= from)
        .filter((o) => !to || localDate(o.openedAt) <= to)
        .filter((o) => {
          if (!q) return true
          if (/^#?\d+$/.test(q.trim()) && String(o.number) === q.trim().replace("#", ""))
            return true
          const c = s.customers.find((x) => x.id === o.customerId)
          return matchesQuery(q, c?.name, vehicleDescription(o.vehicleId).plate)
        })
        .sort((a, b) => b.number - a.number)
        .map(summaryDto)
      return HttpResponse.json(paginate(rows, url))
    }),
  ),
  http.post(
    `${API}/service-orders`,
    authed(async (user, { request }) => {
      const input = await json<{
        customerId: string
        vehicleId: string
        mileage: number | null
        complaint: string | null
        expectedDeliveryAt: string | null
        mechanicId: string | null
      }>(request)
      const s = db()
      const vehicle = s.vehicles.find((v) => v.id === input.vehicleId && v.active)
      if (!s.customers.some((c) => c.id === input.customerId) || !vehicle)
        return apiError(400, "VALIDACAO", "Cliente e veículo são obrigatórios.")
      if (vehicle.customerId !== input.customerId)
        return apiError(400, "VALIDACAO", "O veículo não pertence a este cliente.")
      s.orderSeq += 1
      const o: MockOrder = {
        id: uid(),
        number: s.orderSeq,
        status: "ORCAMENTO",
        version: 1,
        customerId: input.customerId,
        vehicleId: input.vehicleId,
        mileage: input.mileage,
        mechanicId: input.mechanicId,
        attendantId: user.id,
        expectedDeliveryAt: input.expectedDeliveryAt,
        complaint: input.complaint,
        diagnosis: null,
        customerNotes: null,
        internalNotes: null,
        discountCents: 0,
        items: [],
        checklist: s.checklist.map((c) => ({
          id: c.id,
          label: c.label,
          status: "NAO_VERIFICADO",
          note: null,
        })),
        photos: [],
        quoteValidUntil: addDaysISO(todayISO(), s.workshop.quoteValidityDays),
        openedAt: nowISO(),
        approvedAt: null,
        approvedById: null,
        deliveredAt: null,
        rejectionReason: null,
        cancellationReason: null,
        payment: null,
      }
      s.orders.push(o)
      bumpMileage(o)
      addEvent(o, null, "ORCAMENTO", user, null)
      persist()
      return HttpResponse.json(orderDto(o, user), { status: 201 })
    }),
  ),
  http.get(
    `${API}/service-orders/:id`,
    authed((user, { params }) => {
      const o = find(params.id!)
      return o ? HttpResponse.json(orderDto(o, user)) : notFound()
    }),
  ),
  http.patch(
    `${API}/service-orders/:id`,
    authed(async (user, { request, params }) => {
      const o = find(params.id!)
      if (!o) return notFound()
      const input = await json<UpdateOrderInput & { version: number }>(request)
      if (input.version !== o.version) return conflict()
      if (o.status === "ENTREGUE" || o.status === "CANCELADO")
        return apiError(409, "OS_TRAVADA", "OS entregue ou cancelada não pode ser alterada.")
      const { version: _v, ...rest } = input
      Object.assign(o, rest)
      o.version += 1
      bumpMileage(o)
      persist()
      return HttpResponse.json(orderDto(o, user))
    }),
  ),
  http.put(
    `${API}/service-orders/:id/items`,
    authed(async (user, { request, params }) => {
      const o = find(params.id!)
      if (!o) return notFound()
      const key = request.headers.get("Idempotency-Key")
      if (key && idempotency.has(key)) return HttpResponse.json(idempotency.get(key))
      const input = await json<{ version: number; items: OrderItemInput[]; discountCents: number }>(
        request,
      )
      if (input.version !== o.version) return conflict()
      if (!itemsEditable(o.status))
        return apiError(409, "OS_TRAVADA", "Os itens desta OS não podem mais ser alterados.")
      const details = input.items.flatMap((it, i) => [
        ...(!it.description?.trim()
          ? [{ path: `items.${i}.description`, message: "Obrigatório" }]
          : []),
        ...(!(it.quantity > 0)
          ? [{ path: `items.${i}.quantity`, message: "Deve ser maior que zero" }]
          : []),
        ...(it.unitPriceCents < 0
          ? [{ path: `items.${i}.unitPriceCents`, message: "Inválido" }]
          : []),
      ])
      if (details.length) return apiError(400, "VALIDACAO", "Confira os itens destacados.", details)
      const next = input.items.map((it) => {
        const prev = it.id ? o.items.find((p) => p.id === it.id) : undefined
        return orderEffects.enrichItem({
          id: prev?.id ?? uid(),
          type: it.type,
          description: it.description.trim(),
          partId: it.type === "PECA" ? it.partId : null,
          quantity: it.quantity,
          unitPriceCents: it.unitPriceCents,
          discountCents: it.discountCents || 0,
          totalCents: itemTotal(it),
          unitCostCents: prev && prev.partId === it.partId ? prev.unitCostCents : null,
        })
      })
      const refused = orderEffects.onItemsChange(o, next, user)
      if (refused) return refused
      o.items = next
      o.discountCents = Math.max(0, input.discountCents || 0)
      o.version += 1
      persist()
      const body = orderDto(o, user)
      if (key) idempotency.set(key, body)
      return HttpResponse.json(body)
    }),
  ),
  http.put(
    `${API}/service-orders/:id/checklist`,
    authed(async (user, { request, params }) => {
      const o = find(params.id!)
      if (!o) return notFound()
      const input = await json<{ version: number; items: MockOrder["checklist"] }>(request)
      if (input.version !== o.version) return conflict()
      o.checklist = input.items
      o.version += 1
      persist()
      return HttpResponse.json(orderDto(o, user))
    }),
  ),
  http.post(
    `${API}/service-orders/:id/photos`,
    authed(async (user, { request, params }) => {
      const o = find(params.id!)
      if (!o) return notFound()
      const { fileKey, caption } = await json<{ fileKey: string; caption: string | null }>(request)
      if (o.photos.length >= 20) return apiError(400, "VALIDACAO", "Limite de 20 fotos por OS.")
      o.photos.push({
        id: uid(),
        fileKey,
        caption,
        takenAt: nowISO(),
        url: `data:image/svg+xml;utf8,${encodeURIComponent(
          '<svg xmlns="http://www.w3.org/2000/svg" width="160" height="120"><rect width="100%" height="100%" fill="#ddd"/><text x="50%" y="50%" text-anchor="middle" font-family="sans-serif" font-size="14" fill="#555">foto</text></svg>',
        )}`,
      })
      persist()
      return HttpResponse.json(orderDto(o, user), { status: 201 })
    }),
  ),
  http.delete(
    `${API}/service-orders/:id/photos/:photoId`,
    authed((user, { params }) => {
      const o = find(params.id!)
      if (!o) return notFound()
      o.photos = o.photos.filter((p) => p.id !== params.photoId)
      persist()
      return HttpResponse.json(orderDto(o, user))
    }),
  ),
  http.get(
    `${API}/service-orders/:id/events`,
    authed((_u, { params }) => {
      if (!find(params.id!)) return notFound()
      const rows = db()
        .orderEvents.filter((e) => e.orderId === params.id)
        .sort((a, b) => a.at.localeCompare(b.at))
        .map((e) => ({
          id: e.id,
          from: e.from,
          to: e.to,
          at: e.at,
          reason: e.reason,
          userName: userName(e.userId) ?? "",
        }))
      return HttpResponse.json(rows)
    }),
  ),
  http.get(
    `${API}/service-orders/:id/print`,
    authed((user, { params }) => {
      const o = find(params.id!)
      return o
        ? HttpResponse.json({ order: orderDto(o, user), workshop: db().workshop })
        : notFound()
    }),
  ),
  http.post(
    `${API}/service-orders/:id/:action`,
    authed(async (user, { request, params }) => {
      const action = params.action as TransitionAction
      if (!ACTIONS.includes(action)) return apiError(404, "NAO_ENCONTRADO", "Rota não encontrada.")
      const o = find(params.id!)
      if (!o) return notFound()
      const key = request.headers.get("Idempotency-Key")
      if (key && idempotency.has(key)) return HttpResponse.json(idempotency.get(key))
      const body = await json<{ version: number; reason?: string; payment?: DeliverPayment }>(
        request,
      )
      if (body.version !== o.version) return conflict()
      const t = TRANSITIONS[o.status].find((x) => x.action === action)
      if (!t) return apiError(409, "TRANSICAO_INVALIDA", "Esta mudança de status não é permitida.")
      if (t.permission && !hasPermission(user, t.permission))
        return apiError(403, "SEM_PERMISSAO", "Você não tem permissão para esta ação.")
      const reason = body.reason?.trim() || null
      if (t.needsReason && !reason)
        return apiError(400, "VALIDACAO", "Informe o motivo.", [
          { path: "reason", message: "Obrigatório" },
        ])
      if (action === "approve" && o.items.length === 0)
        return apiError(409, "OS_SEM_ITENS", "Inclua ao menos um serviço ou peça antes de aprovar.")
      if (action === "deliver") {
        const invalid = validatePayment(o, body.payment)
        if (invalid) return invalid
      }
      const from = o.status
      for (const guard of orderEffects.guards) {
        const blocked = guard(o, from, t.to)
        if (blocked) return blocked
      }
      const refused = orderEffects.onTransition(o, from, t.to, user)
      if (refused) return refused
      o.status = t.to
      o.version += 1
      if (action === "approve") {
        o.approvedAt = nowISO()
        o.approvedById = user.id
      }
      if (action === "reject") o.rejectionReason = reason
      if (action === "back-to-quote") o.rejectionReason = null
      if (action === "cancel") o.cancellationReason = reason
      if (action === "deliver") {
        o.deliveredAt = nowISO()
        o.payment = body.payment ?? null
      }
      addEvent(o, from, t.to, user, reason)
      orderEffects.afterTransition(o, from, t.to, user)
      persist()
      const dto = orderDto(o, user)
      if (key) idempotency.set(key, dto)
      return HttpResponse.json(dto)
    }),
  ),
]
