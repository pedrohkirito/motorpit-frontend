import { describe, expect, it, vi } from "vitest"
import { screen, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { reportsApi } from "@/features/reports/api"
import { ordersApi } from "@/features/service-orders/api"
import type { OrderItemInput } from "@/features/service-orders/types"
import { marginLabel } from "@/features/reports/types"
import { toCsv } from "@/mocks/handlers/reports"
import { Dashboard } from "@/features/reports/dashboard"
import { ReportsPage } from "@/features/reports/reports-page"
import { ApiError } from "@/lib/api/client"
import { todayISO } from "@/lib/format"
import { loginAs, renderWithClient } from "./utils"

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  usePathname: () => "/relatorios/",
  useSearchParams: () => new URLSearchParams(),
}))

const today = todayISO()

async function deliver(items: OrderItemInput[], discountCents: number, total: number) {
  let o = await ordersApi.create({
    customerId: "cust-1",
    vehicleId: "veh-1",
    mileage: null,
    complaint: null,
    expectedDeliveryAt: null,
    mechanicId: null,
  })
  o = await ordersApi.saveItems(o.id, o.version, items, discountCents)
  for (const action of ["approve", "start", "ready"] as const)
    o = await ordersApi.transition(o.id, action, { version: o.version }, `${o.id}-${action}`)
  return ordersApi.transition(
    o.id,
    "deliver",
    {
      version: o.version,
      payment: {
        paymentMethodId: "pm-pix",
        installments: [{ number: 1, dueDate: today, amountCents: total }],
      },
    },
    `${o.id}-deliver`,
  )
}

const svc = (description: string, unitPriceCents: number): OrderItemInput => ({
  type: "SERVICO",
  description,
  partId: null,
  quantity: 1,
  unitPriceCents,
  discountCents: 0,
})

describe("relatórios — cenário fixo conferido à mão", () => {
  it("faturamento, lucro, mais vendidos e contas batem com a planilha", async () => {
    await loginAs("admin")
    // OS A: 2 filtros (R$ 38 cada, custo R$ 20) + troca de óleo R$ 100, desconto geral R$ 10 → R$ 156,00
    await deliver(
      [
        {
          type: "PECA",
          description: "Filtro de óleo",
          partId: "p-2",
          quantity: 2,
          unitPriceCents: 3800,
          discountCents: 0,
        },
        svc("Troca de óleo", 10000),
      ],
      1000,
      16600,
    )
    // OS B: alinhamento R$ 50,00
    await deliver([svc("Alinhamento", 5000)], 0, 5000)

    const rev = await reportsApi.revenue({ from: today, to: today, groupBy: "day" })
    expect(rev.totals).toEqual({
      orderCount: 2,
      servicesCents: 15000,
      partsCents: 7600,
      discountCents: 1000,
      totalCents: 21600,
      averageTicketCents: 10800,
    })
    expect(rev.rows).toHaveLength(1)

    const profit = await reportsApi.profit({ from: today, to: today })
    expect(profit.totals).toEqual({
      revenueCents: 21600,
      partsCostCents: 4000,
      profitCents: 17600,
      marginBp: 8148,
    })
    expect(profit.data.map((r) => r.profitCents)).toEqual([12600, 5000])

    const parts = await reportsApi.topItems({ from: today, to: today, type: "PECA" })
    expect(parts.rows).toEqual([
      expect.objectContaining({
        code: "FILTRO-OL",
        quantity: 2,
        revenueCents: 7600,
        orderCount: 1,
      }),
    ])
    const services = await reportsApi.topItems({ from: today, to: today, type: "SERVICO" })
    expect(services.rows.map((r) => r.description)).toEqual(["Troca de óleo", "Alinhamento"])

    const due = await reportsApi.dueAccounts({ kind: "receivables", days: 30 })
    expect(due.totals.totalCents).toBe(due.rows.reduce((t, r) => t + r.openCents, 0))
    expect(due.totals.overdueCents + due.totals.dueCents).toBe(due.totals.totalCents)
    // Pix à vista é baixado na entrega: não aparece como conta a vencer.
    expect(due.rows.some((r) => r.dueDate === today && r.openCents === 5000)).toBe(false)

    const dash = await reportsApi.dashboard()
    expect(dash.month!.revenueCents).toBeGreaterThanOrEqual(21600)
    expect(dash.payables).not.toBeNull()
  })

  it("atendente não vê faturamento, lucro nem contas a pagar", async () => {
    await loginAs("atendente")
    const dash = await reportsApi.dashboard()
    expect(dash.month).toBeNull()
    expect(dash.payables).toBeNull()
    const e = (await reportsApi
      .revenue({ from: today, to: today, groupBy: "day" })
      .catch((x) => x)) as ApiError
    expect(e.status).toBe(403)
  })
})

describe("utilitários", () => {
  it("formata margem e gera CSV para Excel", () => {
    expect(marginLabel(8148)).toBe("81,5%")
    expect(marginLabel(null)).toBe("—")
    const csv = toCsv(
      ["A", "B"],
      [
        ["x;y", 1],
        [null, 'diz "oi"'],
      ],
    )
    expect(csv.startsWith("\uFEFFA;B\r\n")).toBe(true)
    expect(csv).toContain('"x;y";1')
    expect(csv).toContain(';"diz ""oi"""')
  })
})

describe("telas", () => {
  it("painel mostra OS por status e faturamento", async () => {
    await loginAs("admin")
    renderWithClient(<Dashboard />)
    expect(await screen.findByText("Faturamento do mês")).toBeInTheDocument()
    expect(screen.getByRole("list", { name: "OS por status" })).toBeInTheDocument()
  })

  it("relatórios: troca de aba e mostra mais vendidos", async () => {
    await loginAs("admin")
    renderWithClient(<ReportsPage />)
    expect(
      await screen.findByRole("table", { name: "Faturamento por período" }),
    ).toBeInTheDocument()
    await userEvent.click(screen.getByRole("tab", { name: "Mais vendidos" }))
    const t = await screen.findByRole("table", { name: "Mais vendidos" })
    expect(within(t).getByRole("columnheader", { name: "Receita" })).toBeInTheDocument()
  })
})
