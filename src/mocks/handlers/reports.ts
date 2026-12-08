import { http, HttpResponse } from "msw"
import { db } from "@/mocks/db"
import { API, apiError } from "@/mocks/http"
import { authed } from "@/mocks/auth"
import { orderTotals } from "@/mocks/handlers/orders"
import { accountDto } from "@/mocks/handlers/finance"
import { balanceOf } from "@/mocks/handlers/inventory"
import type { MockOrder, MockUser } from "@/mocks/seed"
import type {
  Dashboard,
  DueAccount,
  DueAccountsReport,
  ProfitRow,
  ReportGroup,
  RevenueReport,
  RevenueRow,
  TopItem,
} from "@/features/reports/types"
import type { OrderStatus } from "@/features/service-orders/types"
import { addDaysISO, todayISO } from "@/lib/format"
import { multiplyCents } from "@/lib/money"
import { hasPermission, PERMISSIONS } from "@/lib/permissions"

const STATUSES: OrderStatus[] = [
  "ORCAMENTO",
  "APROVADO",
  "EM_EXECUCAO",
  "PRONTO",
  "ENTREGUE",
  "RECUSADO",
  "CANCELADO",
]

/** Data local (America/Sao_Paulo) da entrega: o faturamento é por competência da entrega. */
const deliveredOn = (o: MockOrder) => todayISO(new Date(o.deliveredAt!))

export function deliveredBetween(from: string, to: string): MockOrder[] {
  return db()
    .orders.filter((o) => o.status === "ENTREGUE" && o.deliveredAt)
    .filter((o) => deliveredOn(o) >= from && deliveredOn(o) <= to)
    .sort((a, b) => a.deliveredAt!.localeCompare(b.deliveredAt!))
}

const avg = (total: number, n: number) => (n ? Math.round(total / n) : 0)
const margin = (profit: number, revenue: number) =>
  revenue ? Math.round((profit / revenue) * 10000) : null

export function revenueReport(from: string, to: string, groupBy: ReportGroup): RevenueReport {
  const rows = new Map<string, RevenueRow>()
  for (const o of deliveredBetween(from, to)) {
    const day = deliveredOn(o)
    const period = groupBy === "month" ? day.slice(0, 7) : day
    const t = orderTotals(o)
    const r = rows.get(period) ?? {
      period,
      orderCount: 0,
      servicesCents: 0,
      partsCents: 0,
      discountCents: 0,
      totalCents: 0,
    }
    r.orderCount += 1
    r.servicesCents += t.servicesCents
    r.partsCents += t.partsCents
    r.discountCents += t.discountCents
    r.totalCents += t.totalCents
    rows.set(period, r)
  }
  const list = [...rows.values()]
  const sum = (k: keyof Omit<RevenueRow, "period">) => list.reduce((a, r) => a + r[k], 0)
  const totals = {
    orderCount: sum("orderCount"),
    servicesCents: sum("servicesCents"),
    partsCents: sum("partsCents"),
    discountCents: sum("discountCents"),
    totalCents: sum("totalCents"),
    averageTicketCents: 0,
  }
  totals.averageTicketCents = avg(totals.totalCents, totals.orderCount)
  return { from, to, groupBy, totals, rows: list }
}

export function profitRows(from: string, to: string): ProfitRow[] {
  const s = db()
  return deliveredBetween(from, to).map((o) => {
    const revenueCents = orderTotals(o).totalCents
    const partsCostCents = o.items
      .filter((i) => i.type === "PECA")
      .reduce((a, i) => a + multiplyCents(i.unitCostCents ?? 0, i.quantity), 0)
    const profitCents = revenueCents - partsCostCents
    return {
      serviceOrderId: o.id,
      number: o.number,
      deliveredAt: o.deliveredAt!,
      customerName: s.customers.find((c) => c.id === o.customerId)?.name ?? "",
      revenueCents,
      partsCostCents,
      profitCents,
      marginBp: margin(profitCents, revenueCents),
    }
  })
}

/** Receita por item = total da linha (desconto geral da OS não é rateado). */
export function topItems(
  from: string,
  to: string,
  type: "PECA" | "SERVICO",
  limit: number,
): TopItem[] {
  const s = db()
  const map = new Map<string, TopItem & { orders: Set<string> }>()
  for (const o of deliveredBetween(from, to)) {
    for (const i of o.items.filter((x) => x.type === type)) {
      const key = i.partId ?? i.description.trim().toLowerCase()
      const part = i.partId ? s.parts.find((p) => p.id === i.partId) : undefined
      const t = map.get(key) ?? {
        key,
        type,
        description: part?.description ?? i.description,
        code: part?.code ?? null,
        quantity: 0,
        revenueCents: 0,
        orderCount: 0,
        orders: new Set<string>(),
      }
      t.quantity += i.quantity
      t.revenueCents += i.totalCents
      t.orders.add(o.id)
      t.orderCount = t.orders.size
      map.set(key, t)
    }
  }
  return [...map.values()]
    .sort((a, b) => b.revenueCents - a.revenueCents || b.quantity - a.quantity)
    .slice(0, limit)
    .map(({ orders: _o, ...t }) => t)
}

export function dueAccounts(
  kind: "receivables" | "payables",
  days: number,
  today = todayISO(),
): DueAccountsReport {
  const s = db()
  const limit = addDaysISO(today, days)
  const rows: DueAccount[] = s.accounts
    .filter((a) => a.kind === kind)
    .map(accountDto)
    .filter((a) => a.openCents > 0 && a.status !== "CANCELADA" && a.dueDate <= limit)
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate))
    .map((a) => ({
      id: a.id,
      kind,
      description: a.description,
      partyName: a.partyName,
      serviceOrderNumber: a.serviceOrderNumber ?? null,
      dueDate: a.dueDate,
      openCents: a.openCents,
      overdue: a.dueDate < today,
    }))
  const overdueCents = rows.filter((r) => r.overdue).reduce((t, r) => t + r.openCents, 0)
  const totalCents = rows.reduce((t, r) => t + r.openCents, 0)
  return { rows, totals: { overdueCents, dueCents: totalCents - overdueCents, totalCents } }
}

export function dashboard(user: MockUser, today = todayISO()): Dashboard {
  const s = db()
  const summary = (kind: "receivables" | "payables") => {
    const r = dueAccounts(kind, 7, today)
    const overdue = r.rows.filter((x) => x.overdue)
    return {
      count: r.rows.length,
      totalCents: r.totals.totalCents,
      overdueCount: overdue.length,
      overdueCents: r.totals.overdueCents,
    }
  }
  const canCosts = hasPermission(user, PERMISSIONS.FINANCEIRO_VER_CUSTOS)
  const monthFrom = `${today.slice(0, 7)}-01`
  const rev = revenueReport(monthFrom, today, "month").totals
  const upcoming = [
    ...dueAccounts("receivables", 7, today).rows,
    ...(canCosts ? dueAccounts("payables", 7, today).rows : []),
  ]
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate))
    .slice(0, 8)
    .map((a) => ({
      id: a.id,
      kind: a.kind,
      description: a.description,
      partyName: a.partyName,
      dueDate: a.dueDate,
      openCents: a.openCents,
    }))
  return {
    today,
    month: hasPermission(user, PERMISSIONS.RELATORIOS_VER)
      ? {
          revenueCents: rev.totalCents,
          deliveredCount: rev.orderCount,
          averageTicketCents: rev.averageTicketCents,
        }
      : null,
    ordersByStatus: STATUSES.map((status) => ({
      status,
      count: s.orders.filter((o) => o.status === status).length,
    })),
    receivables: summary("receivables"),
    payables: canCosts ? summary("payables") : null,
    upcoming,
    lowStockCount: s.parts.filter(
      (p) => p.active && p.minStock !== null && balanceOf(p.id) <= p.minStock,
    ).length,
    readyForPickup: s.orders
      .filter((o) => o.status === "PRONTO")
      .map((o) => ({
        id: o.id,
        number: o.number,
        customerName: s.customers.find((c) => c.id === o.customerId)?.name ?? "",
        plate: s.vehicles.find((v) => v.id === o.vehicleId)?.plate ?? null,
      })),
  }
}

// ---- CSV ----
const money = (c: number) => (c / 100).toFixed(2).replace(".", ",")
const cell = (v: string | number | null) => {
  const t = v === null ? "" : String(v)
  return /[;"\n]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t
}
/** CSV para Excel pt-BR: separador `;`, decimal com vírgula, BOM UTF-8. */
export function toCsv(header: string[], rows: (string | number | null)[][]): string {
  return "\uFEFF" + [header, ...rows].map((r) => r.map(cell).join(";")).join("\r\n") + "\r\n"
}
const csvResponse = (name: string, body: string) =>
  new HttpResponse(body, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${name}.csv"`,
    },
  })

function period(url: URL) {
  const sp = url.searchParams
  const today = todayISO()
  return {
    from: sp.get("from") || `${today.slice(0, 7)}-01`,
    to: sp.get("to") || today,
    csv: sp.get("format") === "csv",
  }
}

export const reportHandlers = [
  http.get(
    `${API}/reports/dashboard`,
    authed((user) => HttpResponse.json(dashboard(user))),
  ),
  http.get(
    `${API}/reports/revenue`,
    authed((_u, { request }) => {
      const url = new URL(request.url)
      const { from, to, csv } = period(url)
      if (from > to) return apiError(400, "VALIDACAO", "Período inválido.")
      const g = (url.searchParams.get("groupBy") === "month" ? "month" : "day") as ReportGroup
      const r = revenueReport(from, to, g)
      if (!csv) return HttpResponse.json(r)
      return csvResponse(
        "faturamento",
        toCsv(
          ["Período", "OS entregues", "Serviços", "Peças", "Descontos", "Total"],
          r.rows.map((x) => [
            x.period,
            x.orderCount,
            money(x.servicesCents),
            money(x.partsCents),
            money(x.discountCents),
            money(x.totalCents),
          ]),
        ),
      )
    }, PERMISSIONS.RELATORIOS_VER),
  ),
  http.get(
    `${API}/reports/profit-by-order`,
    authed((_u, { request }) => {
      const url = new URL(request.url)
      const { from, to, csv } = period(url)
      const rows = profitRows(from, to)
      if (csv)
        return csvResponse(
          "lucro-por-os",
          toCsv(
            ["OS", "Entrega", "Cliente", "Receita", "Custo das peças", "Lucro bruto", "Margem %"],
            rows.map((r) => [
              r.number,
              todayISO(new Date(r.deliveredAt)),
              r.customerName,
              money(r.revenueCents),
              money(r.partsCostCents),
              money(r.profitCents),
              r.marginBp === null ? "" : (r.marginBp / 100).toFixed(1).replace(".", ","),
            ]),
          ),
        )
      const page = Math.max(1, Number(url.searchParams.get("page") ?? 1))
      const pageSize = Math.min(100, Math.max(1, Number(url.searchParams.get("pageSize") ?? 20)))
      const revenueCents = rows.reduce((a, r) => a + r.revenueCents, 0)
      const partsCostCents = rows.reduce((a, r) => a + r.partsCostCents, 0)
      return HttpResponse.json({
        data: rows.slice((page - 1) * pageSize, page * pageSize),
        page,
        pageSize,
        total: rows.length,
        totals: {
          revenueCents,
          partsCostCents,
          profitCents: revenueCents - partsCostCents,
          marginBp: margin(revenueCents - partsCostCents, revenueCents),
        },
      })
    }, PERMISSIONS.FINANCEIRO_VER_CUSTOS),
  ),
  http.get(
    `${API}/reports/top-items`,
    authed((_u, { request }) => {
      const url = new URL(request.url)
      const { from, to, csv } = period(url)
      const type = url.searchParams.get("type") === "SERVICO" ? "SERVICO" : "PECA"
      const limit = Math.min(100, Number(url.searchParams.get("limit") ?? 10))
      const rows = topItems(from, to, type, limit)
      if (!csv) return HttpResponse.json({ rows })
      return csvResponse(
        type === "PECA" ? "pecas-mais-vendidas" : "servicos-mais-vendidos",
        toCsv(
          ["Código", "Descrição", "Quantidade", "OS", "Receita"],
          rows.map((r) => [
            r.code,
            r.description,
            String(r.quantity).replace(".", ","),
            r.orderCount,
            money(r.revenueCents),
          ]),
        ),
      )
    }, PERMISSIONS.RELATORIOS_VER),
  ),
  http.get(
    `${API}/reports/due-accounts`,
    authed((user, { request }) => {
      const url = new URL(request.url)
      const kind = url.searchParams.get("kind") === "payables" ? "payables" : "receivables"
      if (kind === "payables" && !hasPermission(user, PERMISSIONS.FINANCEIRO_VER_CUSTOS))
        return apiError(403, "SEM_PERMISSAO", "Você não tem permissão para esta ação.")
      const days = Math.min(365, Math.max(0, Number(url.searchParams.get("days") ?? 30)))
      const r = dueAccounts(kind, days)
      if (url.searchParams.get("format") !== "csv") return HttpResponse.json(r)
      return csvResponse(
        kind === "payables" ? "contas-a-pagar" : "contas-a-receber",
        toCsv(
          [
            "Vencimento",
            "Descrição",
            kind === "payables" ? "Fornecedor" : "Cliente",
            "OS",
            "Em aberto",
            "Situação",
          ],
          r.rows.map((x) => [
            x.dueDate,
            x.description,
            x.partyName,
            x.serviceOrderNumber,
            money(x.openCents),
            x.overdue ? "Vencida" : "A vencer",
          ]),
        ),
      )
    }, PERMISSIONS.RELATORIOS_VER),
  ),
]
