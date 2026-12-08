import { describe, expect, it, vi } from "vitest"
import { fireEvent, screen, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { accountsApi, financeApi } from "@/features/finance/api"
import { ordersApi } from "@/features/service-orders/api"
import { purchasesApi } from "@/features/purchasing/api"
import { isSettleable, normalizeStatus } from "@/features/finance/types"
import { buildManualInstallments } from "@/features/finance/new-account-dialog"
import { accountFilters, AccountsPage } from "@/features/finance/accounts-page"
import { CashFlowPage, monthRange, periodLabel } from "@/features/finance/cash-flow-page"
import { OrderPaymentBlock } from "@/features/finance/order-payment-block"
import { periodStart } from "@/mocks/handlers/finance"
import { ApiError } from "@/lib/api/client"
import { addDaysISO, todayISO } from "@/lib/format"
import { loginAs, renderWithClient } from "./utils"

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  usePathname: () => "/financeiro/receber/",
  useSearchParams: () => new URLSearchParams(),
}))

const rec = accountsApi("receivables")
const pay = accountsApi("payables")
const today = todayISO()

async function errorOf(p: Promise<unknown>) {
  return (await p.catch((e: unknown) => e)) as ApiError
}

async function deliveredOrder(paymentMethodId: string, amounts: number[]) {
  let o = await ordersApi.create({
    customerId: "cust-1",
    vehicleId: "veh-1",
    mileage: null,
    complaint: null,
    expectedDeliveryAt: null,
    mechanicId: null,
  })
  const total = amounts.reduce((a, b) => a + b, 0)
  o = await ordersApi.saveItems(
    o.id,
    o.version,
    [
      {
        type: "SERVICO",
        description: "Serviço",
        partId: null,
        quantity: 1,
        unitPriceCents: total,
        discountCents: 0,
      },
    ],
    0,
  )
  for (const action of ["approve", "start", "ready"] as const)
    o = await ordersApi.transition(o.id, action, { version: o.version }, `${o.id}-${action}`)
  return ordersApi.transition(
    o.id,
    "deliver",
    {
      version: o.version,
      payment: {
        paymentMethodId,
        installments: amounts.map((amountCents, i) => ({
          number: i + 1,
          dueDate: addDaysISO(today, 30 * (i + 1)),
          amountCents,
        })),
      },
    },
    `${o.id}-deliver`,
  )
}

describe("regras puras do financeiro", () => {
  it("normaliza status e sabe quando dá baixa", () => {
    expect(normalizeStatus("RECEBIDA")).toBe("PAGA")
    expect(normalizeStatus("PARCIAL")).toBe("PARCIAL")
    expect(isSettleable({ status: "PARCIAL", openCents: 10 })).toBe(true)
    expect(isSettleable({ status: "RECEBIDA", openCents: 0 })).toBe(false)
  })

  it("parcelas manuais mensais com resto na última", () => {
    const inst = buildManualInstallments(10000, 3, "2026-01-31")
    expect(inst.map((i) => i.amountCents)).toEqual([3333, 3333, 3334])
    expect(inst.map((i) => i.dueDate)).toEqual(["2026-01-31", "2026-02-28", "2026-03-31"])
  })

  it("períodos do fluxo de caixa", () => {
    expect(periodStart("2026-12-10", "week")).toBe("2026-12-07") // quinta -> segunda
    expect(periodStart("2026-12-06", "week")).toBe("2026-11-30") // domingo -> segunda anterior
    expect(periodStart("2026-12-10", "month")).toBe("2026-12-01")
    expect(periodLabel("2026-12-01", "month")).toBe("dez/2026")
    expect(monthRange("2026-02-14")).toEqual({ from: "2026-02-01", to: "2026-02-28" })
    expect(accountFilters("payables").find((f) => f.key === "pagas")!.status).toEqual(["PAGA"])
  })
})

describe("API simulada do financeiro", () => {
  it("entrega a prazo gera parcelas em aberto; baixa parcial, total e idempotente", async () => {
    loginAs("atendente")
    const o = await deliveredOrder("pm-credito-parc", [10000, 10001])
    const list = await rec.list({ serviceOrderId: o.id })
    expect(list.data.map((a) => [a.installmentNumber, a.amountCents, a.status])).toEqual([
      [1, 10000, "ABERTA"],
      [2, 10001, "ABERTA"],
    ])
    let a = list.data[0]!
    a = await rec.settle(
      a.id,
      { version: a.version, amountCents: 4000, date: today, paymentMethodId: "pm-pix" },
      "s1",
    )
    expect(a.status).toBe("PARCIAL")
    expect(a.openCents).toBe(6000)
    const again = await rec.settle(
      a.id,
      { version: 1, amountCents: 4000, date: today, paymentMethodId: "pm-pix" },
      "s1",
    )
    expect(again.paidCents).toBe(4000)
    expect(
      (
        await errorOf(
          rec.settle(
            a.id,
            { version: a.version, amountCents: 7000, date: today, paymentMethodId: "pm-pix" },
            "s2",
          ),
        )
      ).status,
    ).toBe(400)
    expect(
      (
        await errorOf(
          rec.settle(
            a.id,
            { version: 1, amountCents: 1, date: today, paymentMethodId: "pm-pix" },
            "s3",
          ),
        )
      ).code,
    ).toBe("CONFLITO_VERSAO")
    a = await rec.settle(
      a.id,
      { version: a.version, amountCents: 6000, date: today, paymentMethodId: "pm-pix" },
      "s4",
    )
    expect(a.status).toBe("RECEBIDA")
    // estorno: só com permissão
    expect(
      (
        await errorOf(
          rec.reverse(a.id, a.settlements[0]!.id, { version: a.version, reason: "erro" }, "r1"),
        )
      ).status,
    ).toBe(403)
    loginAs("admin")
    a = await rec.reverse(
      a.id,
      a.settlements[0]!.id,
      { version: a.version, reason: "Pix devolvido" },
      "r2",
    )
    expect(a.status).toBe("PARCIAL")
    expect(a.settlements[0]!.reversed).toBe(true)
    expect(a.settlements[0]!.reverseReason).toBe("Pix devolvido")
  })

  it("forma que liquida na hora já nasce recebida", async () => {
    loginAs("atendente")
    const o = await deliveredOrder("pm-dinheiro", [5000])
    const [a] = (await rec.list({ serviceOrderId: o.id })).data
    expect(a!.status).toBe("RECEBIDA")
    expect(a!.settlements).toHaveLength(1)
  })

  it("compra gera contas a pagar; atendente não vê contas a pagar", async () => {
    loginAs("admin")
    await purchasesApi.create(
      {
        supplierId: "sup-1",
        date: today,
        invoiceNumber: "900",
        accessKey: null,
        serviceOrderId: null,
        items: [{ partId: "p-1", quantity: 10, unitCostCents: 3000 }],
        payment: {
          paymentMethodId: "pm-boleto",
          installments: [
            { number: 1, dueDate: addDaysISO(today, 28), amountCents: 15000 },
            { number: 2, dueDate: addDaysISO(today, 56), amountCents: 15000 },
          ],
        },
        notes: null,
      },
      "p900",
    )
    const list = await pay.list({ q: "NF 900" })
    expect(list.data).toHaveLength(2)
    expect(list.data[0]!.partyName).toBe("Autopeças Kobrasol")
    expect(list.summary.openCents).toBe(30000)
    loginAs("atendente")
    expect((await errorOf(pay.list())).status).toBe(403)
  })

  it("lançamento manual, cancelamento e vencidas", async () => {
    loginAs("admin")
    const created = await pay.create(
      {
        partyId: null,
        partyName: "Celesc",
        description: "Energia",
        categoryId: "cat-d2",
        paymentMethodId: null,
        installments: [{ number: 1, dueDate: addDaysISO(today, -3), amountCents: 45000 }],
      },
      "m1",
    )
    const a = created[0]!
    expect(a.overdue).toBe(true)
    expect((await pay.list({ overdue: true })).data.map((x) => x.id)).toContain(a.id)
    const cancelled = await pay.cancel(a.id, { version: a.version, reason: "Lançado em dobro" })
    expect(cancelled.status).toBe("CANCELADA")
    expect(cancelled.openCents).toBe(0)
  })

  it("fluxo de caixa soma realizado e previsto", async () => {
    loginAs("admin")
    const cf = await financeApi.cashFlow("2026-10-01", "2026-10-31", "month")
    expect(cf.openingBalanceCents).toBe(0)
    expect(cf.rows).toHaveLength(1)
    expect(cf.totals.realizedInCents).toBe(56800)
    expect(cf.totals.realizedOutCents).toBe(66000)
    expect(cf.rows[0]!.realizedBalanceCents).toBe(-9200)
    const dec = await financeApi.cashFlow("2026-12-01", "2026-12-31", "day")
    expect(dec.openingBalanceCents).toBe(-9200)
    expect(dec.rows).toHaveLength(31)
    expect(dec.totals.expectedOutCents).toBe(250000)
    expect(dec.rows.at(-1)!.projectedBalanceCents).toBe(-259200)
  })
})

describe("telas do financeiro", () => {
  it("contas a receber: filtros, resumo e baixa pela gaveta", async () => {
    loginAs("atendente")
    const o = await deliveredOrder("pm-boleto", [25000])
    renderWithClient(<AccountsPage kind="receivables" />)
    const table = await screen.findByRole("table", { name: "Contas a receber" })
    const row = (await within(table).findAllByText(`OS #${o.number}`))[0]!.closest("tr")!
    expect(screen.getByTestId("summary-Em aberto")).toHaveTextContent("250,00")
    await userEvent.click(row)
    const sheet = await screen.findByRole("dialog")
    await userEvent.click(
      await within(sheet).findByRole("button", { name: "Registrar recebimento" }),
    )
    const dialogs = await screen.findAllByRole("dialog")
    const settle = dialogs.at(-1)!
    await userEvent.click(within(settle).getByRole("button", { name: "Confirmar recebimento" }))
    await waitFor(async () =>
      expect((await rec.list({ serviceOrderId: o.id })).data[0]!.status).toBe("RECEBIDA"),
    )
    await userEvent.keyboard("{Escape}")
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument())
    await userEvent.click(screen.getByRole("tab", { name: "Recebidas" }))
    expect((await within(table).findAllByText(`OS #${o.number}`)).length).toBeGreaterThan(0)
  })

  it("contas a pagar: lança despesa parcelada", async () => {
    loginAs("admin")
    renderWithClient(<AccountsPage kind="payables" />)
    await userEvent.click(await screen.findByRole("button", { name: /Nova conta/ }))
    const dialog = await screen.findByRole("dialog")
    await userEvent.type(within(dialog).getByLabelText("Descrição"), "Contador")
    await userEvent.click(within(dialog).getByLabelText("Categoria"))
    await userEvent.click(await screen.findByRole("option", { name: "Outras despesas" }))
    await userEvent.type(within(dialog).getByLabelText("Valor total"), "300,00")
    fireEvent.change(within(dialog).getByLabelText("Parcelas"), { target: { value: "3" } })
    expect(within(dialog).getByText(/3x de R\$\s100,00/)).toBeInTheDocument()
    await userEvent.click(within(dialog).getByRole("button", { name: "Lançar" }))
    await waitFor(async () => expect((await pay.list({ q: "Contador" })).total).toBe(3))
  })

  it("fluxo de caixa renderiza totais", async () => {
    loginAs("admin")
    renderWithClient(<CashFlowPage />)
    expect(await screen.findByRole("table", { name: "Fluxo de caixa" })).toBeInTheDocument()
    expect(await screen.findByTestId("cf-Saldo inicial")).toBeInTheDocument()
  })

  it("bloco de pagamento da OS mostra parcelas e permite receber", async () => {
    loginAs("atendente")
    const o = await deliveredOrder("pm-credito-parc", [5000, 5000])
    renderWithClient(<OrderPaymentBlock order={o} />)
    expect(await screen.findByTestId("order-open")).toHaveTextContent("100,00")
    expect(screen.getAllByRole("button", { name: "Receber" })).toHaveLength(2)
  })
})
