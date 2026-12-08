import { http, HttpResponse } from "msw"
import { db, persist, uid, nowISO } from "@/mocks/db"
import { API, apiError, matchesQuery, paginate } from "@/mocks/http"
import { authed } from "@/mocks/auth"
import { orderEffects, orderTotals } from "@/mocks/handlers/orders"
import { purchaseEffects } from "@/mocks/handlers/purchasing"
import type { MockAccount, MockSettlement, MockUser } from "@/mocks/seed"
import type {
  Account,
  AccountInput,
  AccountKind,
  ApiAccountStatus,
  CashFlowGroup,
  CashFlowRow,
} from "@/features/finance/types"
import { addDaysISO, addMonthsISO, todayISO } from "@/lib/format"
import { PERMISSIONS } from "@/lib/permissions"

const json = async <T>(r: Request) => (await r.json()) as T
const keys = new Map<string, unknown>()

function activeSettlements(a: MockAccount) {
  return db().settlements.filter((s) => s.accountId === a.id && !s.reversedAt)
}

export function paidOf(a: MockAccount) {
  return activeSettlements(a).reduce((s, x) => s + x.amountCents, 0)
}

export function statusOf(a: MockAccount): ApiAccountStatus {
  if (a.cancelled) return "CANCELADA"
  const paid = paidOf(a)
  if (paid >= a.amountCents) return a.kind === "receivables" ? "RECEBIDA" : "PAGA"
  return paid > 0 ? "PARCIAL" : "ABERTA"
}

const isOpen = (a: MockAccount) => ["ABERTA", "PARCIAL"].includes(statusOf(a))

function partyName(a: MockAccount) {
  const s = db()
  if (a.partyId) {
    if (a.kind === "receivables") return s.customers.find((c) => c.id === a.partyId)?.name ?? null
    const sup = s.suppliers.find((x) => x.id === a.partyId)
    return sup?.tradeName ?? sup?.name ?? null
  }
  return a.partyName
}

export function accountDto(a: MockAccount): Account {
  const s = db()
  const paid = paidOf(a)
  const status = statusOf(a)
  const name = (id: string | null) => s.users.find((u) => u.id === id)?.name ?? null
  const pm = (id: string | null) => s.paymentMethods.find((m) => m.id === id)?.name ?? null
  return {
    id: a.id,
    partyId: a.partyId,
    partyName: partyName(a),
    serviceOrderId: a.serviceOrderId,
    serviceOrderNumber: s.orders.find((o) => o.id === a.serviceOrderId)?.number ?? null,
    purchaseId: a.purchaseId,
    description: a.description,
    categoryId: a.categoryId,
    categoryName: s.categories.find((c) => c.id === a.categoryId)?.name ?? null,
    installmentNumber: a.installmentNumber,
    installmentCount: a.installmentCount,
    amountCents: a.amountCents,
    paidCents: paid,
    openCents: status === "CANCELADA" ? 0 : Math.max(0, a.amountCents - paid),
    dueDate: a.dueDate,
    paymentMethodId: a.paymentMethodId,
    paymentMethodName: pm(a.paymentMethodId),
    status,
    overdue: (status === "ABERTA" || status === "PARCIAL") && a.dueDate < todayISO(),
    cancelReason: a.cancelReason,
    version: a.version,
    settlements: s.settlements
      .filter((x) => x.accountId === a.id)
      .sort((x, y) => x.createdAt.localeCompare(y.createdAt))
      .map((x) => ({
        id: x.id,
        amountCents: x.amountCents,
        date: x.date,
        paymentMethodId: x.paymentMethodId,
        paymentMethodName: pm(x.paymentMethodId) ?? "",
        userName: name(x.userId) ?? "",
        createdAt: x.createdAt,
        reversed: !!x.reversedAt,
        reversedAt: x.reversedAt,
        reversedByName: name(x.reversedById),
        reverseReason: x.reverseReason,
      })),
    createdAt: a.createdAt,
  }
}

function settle(
  a: MockAccount,
  amountCents: number,
  date: string,
  paymentMethodId: string,
  user: MockUser,
) {
  const st: MockSettlement = {
    id: uid(),
    accountId: a.id,
    amountCents,
    date,
    paymentMethodId,
    userId: user.id,
    createdAt: nowISO(),
    reversedAt: null,
    reversedById: null,
    reverseReason: null,
  }
  db().settlements.push(st)
}

/** Cria as parcelas; forma que liquida na hora já nasce baixada na data de vencimento. */
export function createInstallments(
  base: Omit<
    MockAccount,
    | "id"
    | "installmentNumber"
    | "installmentCount"
    | "amountCents"
    | "dueDate"
    | "version"
    | "createdAt"
    | "cancelled"
    | "cancelReason"
  >,
  installments: { number: number; dueDate: string; amountCents: number }[],
  user: MockUser,
): MockAccount[] {
  const pm = db().paymentMethods.find((m) => m.id === base.paymentMethodId)
  return installments.map((i) => {
    const a: MockAccount = {
      ...base,
      id: uid(),
      installmentNumber: i.number,
      installmentCount: installments.length,
      amountCents: i.amountCents,
      dueDate: i.dueDate,
      cancelled: false,
      cancelReason: null,
      version: 1,
      createdAt: nowISO(),
    }
    db().accounts.push(a)
    if (pm?.settlesImmediately) settle(a, a.amountCents, i.dueDate, pm.id, user)
    return a
  })
}

const category = (name: string) => db().categories.find((c) => c.name === name)?.id ?? null

// Entrega da OS gera as contas a receber; cancelamento cancela as abertas.
orderEffects.afterTransition = (o, _from, to, user) => {
  if (to === "ENTREGUE" && o.payment && orderTotals(o).totalCents > 0)
    createInstallments(
      {
        kind: "receivables",
        partyId: o.customerId,
        partyName: null,
        serviceOrderId: o.id,
        purchaseId: null,
        description: `OS #${o.number}`,
        categoryId: category("Serviços"),
        paymentMethodId: o.payment.paymentMethodId,
      },
      o.payment.installments,
      user,
    )
  if (to === "CANCELADO")
    for (const a of db().accounts)
      if (a.serviceOrderId === o.id && isOpen(a) && paidOf(a) === 0) {
        a.cancelled = true
        a.cancelReason = "OS cancelada"
        a.version += 1
      }
}

// Compra gera as contas a pagar ao fornecedor.
purchaseEffects.onCreate = (p, user) => {
  if (!p.payment) return
  createInstallments(
    {
      kind: "payables",
      partyId: p.supplierId,
      partyName: null,
      serviceOrderId: null,
      purchaseId: p.id,
      description: p.invoiceNumber ? `Compra NF ${p.invoiceNumber}` : "Compra",
      categoryId: category("Fornecedores"),
      paymentMethodId: p.payment.paymentMethodId,
    },
    p.payment.installments,
    user,
  )
}

/** Início do período (semana começa na segunda). */
export function periodStart(date: string, g: CashFlowGroup): string {
  if (g === "day") return date
  if (g === "month") return `${date.slice(0, 7)}-01`
  const [y, m, d] = date.split("-").map(Number) as [number, number, number]
  const dow = new Date(Date.UTC(y, m - 1, d)).getUTCDay() // 0 = domingo
  return addDaysISO(date, -((dow + 6) % 7))
}

export function cashFlow(from: string, to: string, g: CashFlowGroup) {
  const s = db()
  const sign = (a: MockAccount) => (a.kind === "receivables" ? 1 : -1)
  const byId = new Map(s.accounts.map((a) => [a.id, a]))
  const periods: string[] = []
  for (let p = periodStart(from, g); p <= to;) {
    periods.push(p)
    p = g === "day" ? addDaysISO(p, 1) : g === "week" ? addDaysISO(p, 7) : addMonthsISO(p, 1)
  }
  const rows = new Map<string, CashFlowRow>(
    periods.map((p) => [
      p,
      {
        period: p,
        realizedInCents: 0,
        realizedOutCents: 0,
        expectedInCents: 0,
        expectedOutCents: 0,
        realizedBalanceCents: 0,
        projectedBalanceCents: 0,
      },
    ]),
  )
  let opening = 0
  for (const st of s.settlements) {
    const a = byId.get(st.accountId)
    if (!a || st.reversedAt) continue
    if (st.date < from) opening += sign(a) * st.amountCents
    else if (st.date <= to) {
      const r = rows.get(periodStart(st.date, g))!
      if (a.kind === "receivables") r.realizedInCents += st.amountCents
      else r.realizedOutCents += st.amountCents
    }
  }
  for (const a of s.accounts) {
    if (!isOpen(a) || a.dueDate < from || a.dueDate > to) continue
    const open = a.amountCents - paidOf(a)
    const r = rows.get(periodStart(a.dueDate, g))!
    if (a.kind === "receivables") r.expectedInCents += open
    else r.expectedOutCents += open
  }
  let realized = opening
  let projected = opening
  const list = [...rows.values()]
  for (const r of list) {
    realized += r.realizedInCents - r.realizedOutCents
    projected += r.realizedInCents - r.realizedOutCents + r.expectedInCents - r.expectedOutCents
    r.realizedBalanceCents = realized
    r.projectedBalanceCents = projected
  }
  const sum = (k: keyof CashFlowRow) => list.reduce((t, r) => t + (r[k] as number), 0)
  return {
    from,
    to,
    groupBy: g,
    openingBalanceCents: opening,
    rows: list,
    totals: {
      realizedInCents: sum("realizedInCents"),
      realizedOutCents: sum("realizedOutCents"),
      expectedInCents: sum("expectedInCents"),
      expectedOutCents: sum("expectedOutCents"),
    },
  }
}

const notFound = () => apiError(404, "NAO_ENCONTRADO", "Conta não encontrada.")
const conflict = () =>
  apiError(409, "CONFLITO_VERSAO", "Esta conta foi alterada por outra pessoa. Recarregue.")

function accountHandlers(kind: AccountKind) {
  const base = `${API}/${kind}`
  const partyParam = kind === "receivables" ? "customerId" : "supplierId"
  // Contas a pagar revelam custos: só com financeiro.ver_custos.
  const perm = kind === "payables" ? PERMISSIONS.FINANCEIRO_VER_CUSTOS : undefined
  const find = (id: string) => db().accounts.find((a) => a.kind === kind && a.id === id)

  const cached = (request: Request) => {
    const k = request.headers.get("Idempotency-Key")
    return k && keys.has(`${kind}:${k}`)
      ? HttpResponse.json(keys.get(`${kind}:${k}`) as object)
      : null
  }
  const remember = (request: Request, body: unknown) => {
    const k = request.headers.get("Idempotency-Key")
    if (k) keys.set(`${kind}:${k}`, body)
  }

  return [
    http.get(
      base,
      authed((_u, { request }) => {
        const url = new URL(request.url)
        const sp = url.searchParams
        const statuses = sp
          .getAll("status")
          .flatMap((x) => x.split(","))
          .filter(Boolean)
        const overdue = sp.get("overdue") === "true"
        const q = sp.get("q")
        const party = sp.get(partyParam)
        const orderId = sp.get("serviceOrderId")
        const dueFrom = sp.get("dueFrom")
        const dueTo = sp.get("dueTo")
        const rows = db()
          .accounts.filter((a) => a.kind === kind)
          .filter((a) => !party || a.partyId === party)
          .filter((a) => !orderId || a.serviceOrderId === orderId)
          .filter((a) => !dueFrom || a.dueDate >= dueFrom)
          .filter((a) => !dueTo || a.dueDate <= dueTo)
          .map(accountDto)
          .filter((a) => !statuses.length || statuses.includes(a.status))
          .filter((a) => !overdue || a.overdue)
          .filter((a) => {
            if (!q) return true
            if (
              /^#?\d+$/.test(q.trim()) &&
              String(a.serviceOrderNumber) === q.trim().replace("#", "")
            )
              return true
            return matchesQuery(q, a.partyName, a.description)
          })
          .sort(
            (x, y) =>
              x.dueDate.localeCompare(y.dueDate) || x.installmentNumber - y.installmentNumber,
          )
        const summary = {
          openCents: rows.reduce((t, a) => t + a.openCents, 0),
          overdueCents: rows.reduce((t, a) => t + (a.overdue ? a.openCents : 0), 0),
          paidCents: rows.reduce((t, a) => t + a.paidCents, 0),
        }
        return HttpResponse.json({ ...paginate(rows, url), summary })
      }, perm),
    ),
    http.post(
      base,
      authed(async (user, { request }) => {
        const c = cached(request)
        if (c) return c
        const input = await json<AccountInput>(request)
        if (!input.description?.trim() || !input.categoryId || !input.installments?.length)
          return apiError(400, "VALIDACAO", "Informe descrição, categoria e valor.")
        if (input.installments.some((i) => !(i.amountCents > 0)))
          return apiError(400, "VALIDACAO", "Parcelas precisam ter valor positivo.")
        const created = createInstallments(
          {
            kind,
            partyId: input.partyId,
            partyName: input.partyName,
            serviceOrderId: null,
            purchaseId: null,
            description: input.description.trim(),
            categoryId: input.categoryId,
            paymentMethodId: input.paymentMethodId,
          },
          input.installments,
          user,
        ).map(accountDto)
        persist()
        remember(request, created)
        return HttpResponse.json(created, { status: 201 })
      }, perm),
    ),
    http.get(
      `${base}/:id`,
      authed((_u, { params }) => {
        const a = find(params.id!)
        return a ? HttpResponse.json(accountDto(a)) : notFound()
      }, perm),
    ),
    http.patch(
      `${base}/:id`,
      authed(async (_u, { request, params }) => {
        const a = find(params.id!)
        if (!a) return notFound()
        const input = await json<{ version: number } & Partial<MockAccount>>(request)
        if (input.version !== a.version) return conflict()
        if (!isOpen(a))
          return apiError(422, "CONTA_FECHADA", "Conta quitada ou cancelada não pode ser alterada.")
        for (const k of ["description", "dueDate", "categoryId", "paymentMethodId"] as const)
          if (input[k] !== undefined) (a as unknown as Record<string, unknown>)[k] = input[k]
        a.version += 1
        persist()
        return HttpResponse.json(accountDto(a))
      }, perm),
    ),
    http.post(
      `${base}/:id/settlements`,
      authed(async (user, { request, params }) => {
        const c = cached(request)
        if (c) return c
        const a = find(params.id!)
        if (!a) return notFound()
        const input = await json<{
          version: number
          amountCents: number
          date: string
          paymentMethodId: string
        }>(request)
        if (input.version !== a.version) return conflict()
        if (!isOpen(a)) return apiError(422, "CONTA_FECHADA", "Esta conta não tem valor em aberto.")
        const open = a.amountCents - paidOf(a)
        if (!(input.amountCents > 0) || input.amountCents > open)
          return apiError(
            400,
            "VALIDACAO",
            "Valor deve ser positivo e no máximo o valor em aberto.",
          )
        if (!input.date || !db().paymentMethods.some((m) => m.id === input.paymentMethodId))
          return apiError(400, "VALIDACAO", "Informe data e forma de pagamento.")
        settle(a, input.amountCents, input.date, input.paymentMethodId, user)
        a.version += 1
        persist()
        const dto = accountDto(a)
        remember(request, dto)
        return HttpResponse.json(dto, { status: 201 })
      }, perm),
    ),
    http.post(
      `${base}/:id/settlements/:sid/reverse`,
      authed(async (user, { request, params }) => {
        const c = cached(request)
        if (c) return c
        const a = find(params.id!)
        if (!a) return notFound()
        const input = await json<{ version: number; reason: string }>(request)
        if (input.version !== a.version) return conflict()
        if (!input.reason?.trim()) return apiError(400, "VALIDACAO", "Informe o motivo do estorno.")
        const st = db().settlements.find((x) => x.id === params.sid && x.accountId === a.id)
        if (!st || st.reversedAt)
          return apiError(422, "BAIXA_INVALIDA", "Baixa inexistente ou já estornada.")
        st.reversedAt = nowISO()
        st.reversedById = user.id
        st.reverseReason = input.reason.trim()
        a.version += 1
        persist()
        const dto = accountDto(a)
        remember(request, dto)
        return HttpResponse.json(dto)
      }, PERMISSIONS.FINANCEIRO_ESTORNAR),
    ),
    http.post(
      `${base}/:id/cancel`,
      authed(async (_u, { request, params }) => {
        const a = find(params.id!)
        if (!a) return notFound()
        const input = await json<{ version: number; reason: string }>(request)
        if (input.version !== a.version) return conflict()
        if (activeSettlements(a).length)
          return apiError(422, "CONTA_COM_BAIXAS", "Estorne as baixas antes de cancelar a conta.")
        if (a.cancelled) return apiError(422, "CONTA_FECHADA", "Conta já cancelada.")
        a.cancelled = true
        a.cancelReason = input.reason?.trim() || null
        a.version += 1
        persist()
        return HttpResponse.json(accountDto(a))
      }, PERMISSIONS.FINANCEIRO_ESTORNAR),
    ),
  ]
}

export const financeHandlers = [
  ...accountHandlers("receivables"),
  ...accountHandlers("payables"),
  http.get(
    `${API}/cash-flow`,
    authed((_u, { request }) => {
      const sp = new URL(request.url).searchParams
      const from = sp.get("from") ?? todayISO()
      const to = sp.get("to") ?? from
      const g = (sp.get("groupBy") ?? "day") as CashFlowGroup
      if (from > to) return apiError(400, "VALIDACAO", "Período inválido.")
      return HttpResponse.json(cashFlow(from, to, g))
    }, PERMISSIONS.FINANCEIRO_VER_CUSTOS),
  ),
]
