import { http, HttpResponse } from "msw"
import { db, persist, uid, nowISO } from "@/mocks/db"
import { API, apiError, matchesQuery, paginate } from "@/mocks/http"
import { authed } from "@/mocks/auth"
import { orderEffects } from "@/mocks/handlers/orders"
import type { MockMovement, MockOrder, MockState, MockUser } from "@/mocks/seed"
import type { Part, PartInput, StockMovement } from "@/features/inventory/types"
import { stockState } from "@/features/inventory/types"
import type { OrderStatus } from "@/features/service-orders/types"
import { hasPermission, PERMISSIONS } from "@/lib/permissions"

type MockPart = MockState["parts"][number]
const json = async <T>(r: Request) => (await r.json()) as T
const round3 = (n: number) => Math.round(n * 1000) / 1000

export function balanceOf(partId: string): number {
  return round3(
    db()
      .stockMovements.filter((m) => m.partId === partId)
      .reduce((s, m) => s + m.quantity, 0),
  )
}

export function partDto(p: MockPart, user: MockUser): Part {
  const { costCents, ...rest } = p
  const base = { ...rest, balance: balanceOf(p.id) }
  return hasPermission(user, PERMISSIONS.FINANCEIRO_VER_CUSTOS) ? { ...base, costCents } : base
}

export function addMovement(m: Omit<MockMovement, "id" | "at"> & { at?: string }) {
  db().stockMovements.push({ id: uid(), at: m.at ?? nowISO(), ...m })
}

/** Status em que as peças da OS estão fora do estoque. */
const OUT_STATUSES: OrderStatus[] = ["APROVADO", "EM_EXECUCAO", "PRONTO", "ENTREGUE"]

/**
 * Reconcilia o estoque com a OS: a quantidade fora do estoque deve ser a soma das
 * peças da OS quando ela está aprovada em diante, e zero antes disso ou se recusada/cancelada.
 * Gera SAIDA_OS ou ESTORNO_OS só da diferença, então cancelar devolve exatamente o que saiu.
 */
export function syncOrderStock(
  o: MockOrder,
  items: MockOrder["items"],
  status: OrderStatus,
  user: MockUser,
) {
  const desired = new Map<string, number>()
  if (OUT_STATUSES.includes(status))
    for (const it of items)
      if (it.type === "PECA" && it.partId)
        desired.set(it.partId, (desired.get(it.partId) ?? 0) + it.quantity)
  const current = new Map<string, number>()
  for (const m of db().stockMovements)
    if (m.originType === "OS" && m.originId === o.id)
      current.set(m.partId, (current.get(m.partId) ?? 0) - m.quantity)
  for (const partId of new Set([...desired.keys(), ...current.keys()])) {
    const delta = round3((desired.get(partId) ?? 0) - (current.get(partId) ?? 0))
    if (delta === 0) continue
    const part = db().parts.find((p) => p.id === partId)
    addMovement({
      partId,
      type: delta > 0 ? "SAIDA_OS" : "ESTORNO_OS",
      quantity: -delta,
      unitCostCents: part?.costCents ?? null,
      originType: "OS",
      originId: o.id,
      reason: null,
      userId: user.id,
    })
  }
}

orderEffects.onItemsChange = (o, next, user) => {
  syncOrderStock(o, next, o.status, user)
}
orderEffects.onTransition = (o, _from, to, user) => {
  syncOrderStock(o, o.items, to, user)
}
orderEffects.enrichItem = (item) => {
  if (!item.partId) return item
  const part = db().parts.find((p) => p.id === item.partId)
  return {
    ...item,
    partCode: part?.code ?? null,
    unitCostCents: item.unitCostCents ?? part?.costCents ?? null,
  }
}

function movementDto(m: MockMovement, balanceAfter: number, showCost: boolean): StockMovement {
  const s = db()
  let label = "Ajuste"
  if (m.originType === "OS")
    label = `OS #${s.orders.find((o) => o.id === m.originId)?.number ?? "?"}`
  if (m.originType === "COMPRA") {
    const p = s.purchases.find((x) => x.id === m.originId)
    const sup = s.suppliers.find((x) => x.id === p?.supplierId)
    label =
      `Compra ${p?.invoiceNumber ? `NF ${p.invoiceNumber}` : ""} · ${sup?.tradeName ?? sup?.name ?? ""}`.trim()
  }
  return {
    id: m.id,
    partId: m.partId,
    type: m.type,
    quantity: m.quantity,
    balanceAfter,
    ...(showCost ? { unitCostCents: m.unitCostCents } : {}),
    origin: { type: m.originType, id: m.originId, label },
    reason: m.reason,
    userName: s.users.find((u) => u.id === m.userId)?.name ?? "",
    at: m.at,
  }
}

function validatePart(input: Partial<PartInput>, exceptId?: string): Response | null {
  const details: { path: string; message: string }[] = []
  if (input.code !== undefined && !input.code.trim())
    details.push({ path: "code", message: "Obrigatório" })
  if (input.description !== undefined && !input.description.trim())
    details.push({ path: "description", message: "Obrigatório" })
  if (details.length) return apiError(400, "VALIDACAO", "Dados inválidos", details)
  if (
    input.code &&
    db().parts.some(
      (p) => p.id !== exceptId && p.code.toLowerCase() === input.code!.trim().toLowerCase(),
    )
  )
    return apiError(409, "CODIGO_DUPLICADO", "Já existe uma peça com este código.")
  return null
}

export const inventoryHandlers = [
  http.get(
    `${API}/parts`,
    authed((user, { request }) => {
      const url = new URL(request.url)
      const q = url.searchParams.get("q")
      const alert = url.searchParams.get("alert")
      const active = url.searchParams.get("active")
      const rows = db()
        .parts.filter((p) => (active === null ? true : String(p.active) === active))
        .filter((p) => matchesQuery(q, p.code, p.description, p.brand, p.manufacturerCode, p.ean))
        .map((p) => partDto(p, user))
        .filter((p) => !alert || stockState(p) === alert)
        .sort((a, b) => a.description.localeCompare(b.description, "pt-BR"))
      return HttpResponse.json(paginate(rows, url))
    }),
  ),
  http.post(
    `${API}/parts`,
    authed(async (user, { request }) => {
      const input = await json<PartInput>(request)
      const invalid = validatePart(input)
      if (invalid) return invalid
      const canCost = hasPermission(user, PERMISSIONS.FINANCEIRO_VER_CUSTOS)
      const p: MockPart = {
        ...input,
        code: input.code.trim(),
        description: input.description.trim(),
        costCents: canCost ? (input.costCents ?? null) : null,
        active: true,
        id: uid(),
      }
      db().parts.push(p)
      persist()
      return HttpResponse.json(partDto(p, user), { status: 201 })
    }),
  ),
  http.get(
    `${API}/parts/:id`,
    authed((user, { params }) => {
      const p = db().parts.find((x) => x.id === params.id)
      return p
        ? HttpResponse.json(partDto(p, user))
        : apiError(404, "NAO_ENCONTRADO", "Peça não encontrada.")
    }),
  ),
  http.patch(
    `${API}/parts/:id`,
    authed(async (user, { request, params }) => {
      const p = db().parts.find((x) => x.id === params.id)
      if (!p) return apiError(404, "NAO_ENCONTRADO", "Peça não encontrada.")
      const input = await json<Partial<PartInput> & { active?: boolean }>(request)
      const invalid = validatePart(input, p.id)
      if (invalid) return invalid
      if (!hasPermission(user, PERMISSIONS.FINANCEIRO_VER_CUSTOS)) delete input.costCents
      Object.assign(p, input)
      persist()
      return HttpResponse.json(partDto(p, user))
    }),
  ),
  http.get(
    `${API}/parts/:id/movements`,
    authed((user, { request, params }) => {
      const url = new URL(request.url)
      const showCost = hasPermission(user, PERMISSIONS.FINANCEIRO_VER_CUSTOS)
      const list = db()
        .stockMovements.filter((m) => m.partId === params.id)
        .sort((a, b) => a.at.localeCompare(b.at))
      let running = 0
      const rows = list
        .map((m) => {
          running = round3(running + m.quantity)
          return movementDto(m, running, showCost)
        })
        .reverse()
      return HttpResponse.json(paginate(rows, url))
    }),
  ),
  http.post(
    `${API}/parts/:id/adjustments`,
    authed(async (user, { request, params }) => {
      const p = db().parts.find((x) => x.id === params.id)
      if (!p) return apiError(404, "NAO_ENCONTRADO", "Peça não encontrada.")
      const key = request.headers.get("Idempotency-Key")
      if (key && adjustKeys.has(key)) return HttpResponse.json(partDto(p, user))
      const { quantity, reason } = await json<{ quantity: number; reason: string }>(request)
      if (!quantity || !reason?.trim())
        return apiError(400, "VALIDACAO", "Informe a quantidade e o motivo.")
      addMovement({
        partId: p.id,
        type: "AJUSTE",
        quantity,
        unitCostCents: p.costCents ?? null,
        originType: "AJUSTE",
        originId: null,
        reason: reason.trim(),
        userId: user.id,
      })
      if (key) adjustKeys.add(key)
      persist()
      return HttpResponse.json(partDto(p, user), { status: 201 })
    }, PERMISSIONS.ESTOQUE_AJUSTAR),
  ),
]

const adjustKeys = new Set<string>()
