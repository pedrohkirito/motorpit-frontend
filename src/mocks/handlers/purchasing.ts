import { http, HttpResponse } from "msw"
import { db, persist, uid, nowISO } from "@/mocks/db"
import { API, apiError, matchesQuery, paginate } from "@/mocks/http"
import { authed } from "@/mocks/auth"
import { addMovement } from "@/mocks/handlers/inventory"
import type { MockPurchase, MockUser } from "@/mocks/seed"
import type {
  Purchase,
  PurchaseInput,
  PurchaseSummary,
  Supplier,
  SupplierInput,
} from "@/features/purchasing/types"
import { multiplyCents } from "@/lib/money"

const json = async <T>(r: Request) => (await r.json()) as T

/** Gancho do financeiro (M5): gera contas a pagar a partir da compra. */
export const purchaseEffects: { onCreate: (p: MockPurchase, user: MockUser) => void } = {
  onCreate: () => undefined,
}

const purchaseKeys = new Map<string, Purchase>()

function supplierName(id: string) {
  const s = db().suppliers.find((x) => x.id === id)
  return s?.tradeName ?? s?.name ?? ""
}

function purchaseTotal(p: MockPurchase) {
  return p.items.reduce((s, i) => s + multiplyCents(i.unitCostCents, i.quantity), 0)
}

export function purchaseDto(p: MockPurchase): Purchase {
  const s = db()
  const pm = p.payment ? s.paymentMethods.find((m) => m.id === p.payment!.paymentMethodId) : null
  return {
    id: p.id,
    supplierId: p.supplierId,
    supplierName: supplierName(p.supplierId),
    date: p.date,
    invoiceNumber: p.invoiceNumber,
    accessKey: p.accessKey,
    serviceOrderId: p.serviceOrderId,
    serviceOrderNumber: s.orders.find((o) => o.id === p.serviceOrderId)?.number ?? null,
    items: p.items.map((i) => {
      const part = s.parts.find((x) => x.id === i.partId)
      return {
        ...i,
        partCode: part?.code ?? "",
        description: part?.description ?? "",
        totalCents: multiplyCents(i.unitCostCents, i.quantity),
      }
    }),
    totalCents: purchaseTotal(p),
    payment: p.payment ? { ...p.payment, paymentMethodName: pm?.name ?? "" } : null,
    notes: p.notes,
    userName: s.users.find((u) => u.id === p.userId)?.name ?? "",
    createdAt: p.createdAt,
  }
}

function summaryDto(p: MockPurchase): PurchaseSummary {
  return {
    id: p.id,
    supplierName: supplierName(p.supplierId),
    date: p.date,
    invoiceNumber: p.invoiceNumber,
    serviceOrderNumber: db().orders.find((o) => o.id === p.serviceOrderId)?.number ?? null,
    totalCents: purchaseTotal(p),
    itemCount: p.items.length,
  }
}

export const purchasingHandlers = [
  http.get(
    `${API}/suppliers`,
    authed((_u, { request }) => {
      const url = new URL(request.url)
      const q = url.searchParams.get("q")
      const active = url.searchParams.get("active")
      const rows = db()
        .suppliers.filter((s) => (active === null ? true : String(s.active) === active))
        .filter((s) => matchesQuery(q, s.name, s.tradeName, s.document, s.phone))
        .sort((a, b) => (a.tradeName ?? a.name).localeCompare(b.tradeName ?? b.name, "pt-BR"))
      return HttpResponse.json(paginate(rows, url))
    }),
  ),
  http.post(
    `${API}/suppliers`,
    authed(async (_u, { request }) => {
      const input = await json<SupplierInput>(request)
      if (!input.name?.trim())
        return apiError(400, "VALIDACAO", "Dados inválidos", [
          { path: "name", message: "Obrigatório" },
        ])
      if (input.document && db().suppliers.some((s) => s.document === input.document))
        return apiError(409, "DOCUMENTO_DUPLICADO", "Já existe um fornecedor com este CNPJ/CPF.")
      const s: Supplier = { ...input, id: uid(), active: true }
      db().suppliers.push(s)
      persist()
      return HttpResponse.json(s, { status: 201 })
    }),
  ),
  http.get(
    `${API}/suppliers/:id`,
    authed((_u, { params }) => {
      const s = db().suppliers.find((x) => x.id === params.id)
      return s
        ? HttpResponse.json(s)
        : apiError(404, "NAO_ENCONTRADO", "Fornecedor não encontrado.")
    }),
  ),
  http.patch(
    `${API}/suppliers/:id`,
    authed(async (_u, { request, params }) => {
      const s = db().suppliers.find((x) => x.id === params.id)
      if (!s) return apiError(404, "NAO_ENCONTRADO", "Fornecedor não encontrado.")
      Object.assign(s, await json<Partial<Supplier>>(request))
      persist()
      return HttpResponse.json(s)
    }),
  ),
  http.get(
    `${API}/purchases`,
    authed((_u, { request }) => {
      const url = new URL(request.url)
      const sp = url.searchParams
      const q = sp.get("q")
      const supplierId = sp.get("supplierId")
      const from = sp.get("from")
      const to = sp.get("to")
      const rows = db()
        .purchases.filter((p) => !supplierId || p.supplierId === supplierId)
        .filter((p) => !from || p.date >= from)
        .filter((p) => !to || p.date <= to)
        .filter((p) => matchesQuery(q, supplierName(p.supplierId), p.invoiceNumber))
        .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt))
        .map(summaryDto)
      return HttpResponse.json(paginate(rows, url))
    }),
  ),
  http.get(
    `${API}/purchases/:id`,
    authed((_u, { params }) => {
      const p = db().purchases.find((x) => x.id === params.id)
      return p
        ? HttpResponse.json(purchaseDto(p))
        : apiError(404, "NAO_ENCONTRADO", "Compra não encontrada.")
    }),
  ),
  http.post(
    `${API}/purchases`,
    authed(async (user, { request }) => {
      const key = request.headers.get("Idempotency-Key")
      if (key && purchaseKeys.has(key))
        return HttpResponse.json(purchaseKeys.get(key), { status: 201 })
      const input = await json<PurchaseInput>(request)
      const s = db()
      if (!s.suppliers.some((x) => x.id === input.supplierId))
        return apiError(400, "VALIDACAO", "Fornecedor inválido.")
      if (!input.items?.length) return apiError(400, "VALIDACAO", "Inclua ao menos um item.")
      const details = input.items.flatMap((it, i) => [
        ...(!s.parts.some((p) => p.id === it.partId)
          ? [{ path: `items.${i}.partId`, message: "Peça inválida" }]
          : []),
        ...(!(it.quantity > 0)
          ? [{ path: `items.${i}.quantity`, message: "Deve ser maior que zero" }]
          : []),
        ...(it.unitCostCents < 0
          ? [{ path: `items.${i}.unitCostCents`, message: "Inválido" }]
          : []),
      ])
      if (details.length) return apiError(400, "VALIDACAO", "Confira os itens.", details)
      if (input.accessKey && !/^\d{44}$/.test(input.accessKey))
        return apiError(400, "VALIDACAO", "A chave da NF-e tem 44 dígitos.")
      const total = input.items.reduce((t, i) => t + multiplyCents(i.unitCostCents, i.quantity), 0)
      if (input.payment) {
        const sum = input.payment.installments.reduce((t, i) => t + i.amountCents, 0)
        if (sum !== total)
          return apiError(
            400,
            "VALIDACAO",
            "A soma das parcelas precisa ser igual ao total da compra.",
          )
      }
      const p: MockPurchase = { ...input, id: uid(), userId: user.id, createdAt: nowISO() }
      s.purchases.push(p)
      for (const it of p.items) {
        addMovement({
          partId: it.partId,
          type: "ENTRADA_COMPRA",
          quantity: it.quantity,
          unitCostCents: it.unitCostCents,
          originType: "COMPRA",
          originId: p.id,
          reason: null,
          userId: user.id,
        })
        const part = s.parts.find((x) => x.id === it.partId)!
        part.costCents = it.unitCostCents // último custo
      }
      // Compra ligada à OS: o custo real passa a compor o lucro da OS.
      const order = s.orders.find((o) => o.id === p.serviceOrderId)
      if (order)
        for (const item of order.items) {
          const bought = p.items.find((i) => i.partId === item.partId)
          if (bought) item.unitCostCents = bought.unitCostCents
        }
      purchaseEffects.onCreate(p, user)
      persist()
      const dto = purchaseDto(p)
      if (key) purchaseKeys.set(key, dto)
      return HttpResponse.json(dto, { status: 201 })
    }),
  ),
]
