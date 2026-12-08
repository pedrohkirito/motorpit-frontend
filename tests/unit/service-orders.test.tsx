import { describe, expect, it, vi } from "vitest"
import { screen, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { ordersApi } from "@/features/service-orders/api"
import {
  availableTransitions,
  canTransition,
  itemsAffectStock,
  itemsEditable,
} from "@/features/service-orders/status"
import { computeTotals, itemTotal } from "@/features/service-orders/totals"
import { buildInstallments, installmentsMatchTotal } from "@/features/service-orders/payment"
import { emptyItem, validateItems } from "@/features/service-orders/items-editor"
import { OrderDetail } from "@/features/service-orders/order-detail"
import { OrdersList, STATUS_FILTERS } from "@/features/service-orders/orders-list"
import { NewOrder } from "@/features/service-orders/new-order"
import { PrintView } from "@/features/service-orders/print-view"
import { ApiError } from "@/lib/api/client"
import { db } from "@/mocks/db"
import { loginAs, renderWithClient } from "./utils"

const push = vi.fn()
let params = new URLSearchParams()
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push, replace: vi.fn() }),
  usePathname: () => "/ordens/",
  useSearchParams: () => params,
}))

const svc = (unit: number, qty = 1, discount = 0) => ({
  type: "SERVICO" as const,
  description: "x",
  partId: null,
  quantity: qty,
  unitPriceCents: unit,
  discountCents: discount,
})

async function expectApiError(p: Promise<unknown>, status: number, code: string) {
  const err = await p.catch((e: unknown) => e)
  expect(err).toBeInstanceOf(ApiError)
  expect((err as ApiError).status).toBe(status)
  expect((err as ApiError).code).toBe(code)
}

describe("regras puras da OS", () => {
  it("segue a tabela de transições e respeita permissões", () => {
    expect(canTransition("ORCAMENTO", "APROVADO")).toBe(true)
    expect(canTransition("ORCAMENTO", "ENTREGUE")).toBe(false)
    expect(canTransition("PRONTO", "EM_EXECUCAO")).toBe(true)
    expect(canTransition("ENTREGUE", "CANCELADO")).toBe(false)
    const none = () => false
    expect(availableTransitions("APROVADO", none).map((t) => t.action)).toEqual(["start"])
    expect(availableTransitions("APROVADO", () => true).map((t) => t.action)).toContain("cancel")
    expect(availableTransitions("ORCAMENTO", none).map((t) => t.action)).toContain("cancel")
    expect(itemsEditable("ENTREGUE")).toBe(false)
    expect(itemsEditable("PRONTO")).toBe(true)
    expect(itemsAffectStock("ORCAMENTO")).toBe(false)
    expect(itemsAffectStock("EM_EXECUCAO")).toBe(true)
  })

  it("calcula totais em centavos com descontos", () => {
    expect(itemTotal(svc(1000, 3, 500))).toBe(2500)
    expect(itemTotal(svc(1000, 1, 5000))).toBe(0)
    const t = computeTotals([svc(10000), { ...svc(3333, 1.5), type: "PECA" }], 2000)
    expect(t.servicesCents).toBe(10000)
    expect(t.partsCents).toBe(5000)
    expect(t.totalCents).toBe(13000)
    expect(t.discountCents).toBe(2000)
    expect(computeTotals([svc(100)], 999).totalCents).toBe(0)
  })

  it("monta parcelas com o resto na última e valida a soma", () => {
    const method = { settlesImmediately: false, allowsInstallments: true, receivingDays: 30 }
    const inst = buildInstallments(10000, method, 3, "2026-01-31", "2026-01-31")
    expect(inst.map((i) => i.amountCents)).toEqual([3333, 3333, 3334])
    expect(inst.map((i) => i.dueDate)).toEqual(["2026-01-31", "2026-02-28", "2026-03-31"])
    expect(installmentsMatchTotal(inst, 10000)).toBe(true)
    expect(installmentsMatchTotal(inst, 9999)).toBe(false)
    const pix = buildInstallments(5000, { ...method, settlesImmediately: true }, 4, "2026-05-10")
    expect(pix).toEqual([{ number: 1, dueDate: "2026-05-10", amountCents: 5000 }])
    expect(installmentsMatchTotal([], 0)).toBe(false)
  })

  it("valida itens antes de salvar", () => {
    expect(validateItems([svc(100)])).toBeNull()
    expect(validateItems([{ ...emptyItem("SERVICO") }])).not.toBeNull()
    expect(validateItems([{ ...svc(100), quantity: 0 }])).not.toBeNull()
  })
})

describe("API simulada de OS", () => {
  it("cria orçamento numerado, com checklist do modelo e validade", async () => {
    loginAs("atendente")
    const o = await ordersApi.create({
      customerId: "cust-1",
      vehicleId: "veh-1",
      mileage: 90000,
      complaint: "Freio fazendo barulho",
      expectedDeliveryAt: null,
      mechanicId: "tm-2",
    })
    expect(o.number).toBe(3)
    expect(o.status).toBe("ORCAMENTO")
    expect(o.checklist).toHaveLength(db().checklist.length)
    expect(o.quoteValidUntil).toMatch(/^\d{4}-\d{2}-\d{2}$/)
    expect(o.mechanicName).toBe("Carlos Eletricista")
    expect(db().vehicles.find((v) => v.id === "veh-1")!.mileage).toBe(90000)
    await expectApiError(
      ordersApi.create({ ...o, customerId: "cust-2", vehicleId: "veh-1" }),
      400,
      "VALIDACAO",
    )
  })

  it("percorre o fluxo completo com entrega parcelada", async () => {
    loginAs("admin")
    let o = await ordersApi.create({
      customerId: "cust-1",
      vehicleId: "veh-1",
      mileage: null,
      complaint: null,
      expectedDeliveryAt: null,
      mechanicId: null,
    })
    await expectApiError(
      ordersApi.transition(o.id, "approve", { version: o.version }, "k0"),
      409,
      "OS_SEM_ITENS",
    )
    o = await ordersApi.saveItems(o.id, o.version, [svc(10000), svc(5000, 2)], 0)
    expect(o.totals.totalCents).toBe(20000)
    await expectApiError(ordersApi.saveItems(o.id, o.version - 1, [], 0), 409, "CONFLITO_VERSAO")
    await expectApiError(
      ordersApi.transition(o.id, "deliver", { version: o.version }, "k1"),
      409,
      "TRANSICAO_INVALIDA",
    )
    o = await ordersApi.transition(o.id, "approve", { version: o.version }, "k2")
    expect(o.approvedByName).toBe("Pedro Admin")
    // mesma chave de idempotência devolve o mesmo resultado sem nova transição
    const again = await ordersApi.transition(o.id, "approve", { version: o.version - 1 }, "k2")
    expect(again.version).toBe(o.version)
    o = await ordersApi.transition(o.id, "start", { version: o.version }, "k3")
    o = await ordersApi.transition(o.id, "ready", { version: o.version }, "k4")
    const bad = {
      paymentMethodId: "pm-credito-parc",
      installments: [{ number: 1, dueDate: "2026-12-10", amountCents: 100 }],
    }
    await expectApiError(
      ordersApi.transition(o.id, "deliver", { version: o.version, payment: bad }, "k5"),
      400,
      "VALIDACAO",
    )
    o = await ordersApi.transition(
      o.id,
      "deliver",
      {
        version: o.version,
        payment: {
          paymentMethodId: "pm-credito-parc",
          installments: [
            { number: 1, dueDate: "2027-01-08", amountCents: 10000 },
            { number: 2, dueDate: "2027-02-08", amountCents: 10000 },
          ],
        },
      },
      "k6",
    )
    expect(o.status).toBe("ENTREGUE")
    expect(o.payment?.installments).toHaveLength(2)
    await expectApiError(ordersApi.saveItems(o.id, o.version, [], 0), 409, "OS_TRAVADA")
    const events = await ordersApi.events(o.id)
    expect(events.map((e) => e.to)).toEqual([
      "ORCAMENTO",
      "APROVADO",
      "EM_EXECUCAO",
      "PRONTO",
      "ENTREGUE",
    ])
  })

  it("exige motivo e permissão para cancelar e esconde custos do atendente", async () => {
    loginAs("atendente")
    const o = await ordersApi.get("os-2")
    expect(o.items.every((i) => i.unitCostCents === undefined)).toBe(true)
    expect(o.totals.partsCostCents).toBeUndefined()
    await expectApiError(
      ordersApi.transition("os-2", "cancel", { version: o.version, reason: "Desistiu" }, "c1"),
      403,
      "SEM_PERMISSAO",
    )
    loginAs("admin")
    const admin = await ordersApi.get("os-2")
    expect(admin.totals.partsCostCents).toBe(10400)
    await expectApiError(
      ordersApi.transition("os-2", "cancel", { version: o.version }, "c2"),
      400,
      "VALIDACAO",
    )
    const cancelled = await ordersApi.transition(
      "os-2",
      "cancel",
      { version: o.version, reason: "Cliente desistiu" },
      "c3",
    )
    expect(cancelled.status).toBe("CANCELADO")
    expect(cancelled.cancellationReason).toBe("Cliente desistiu")
  })

  it("filtra a lista por status, busca e mecânico", async () => {
    loginAs("atendente")
    expect((await ordersApi.list({ status: ["EM_EXECUCAO"] })).data.map((o) => o.number)).toEqual([
      2,
    ])
    expect((await ordersApi.list({ q: "QWE" })).data.map((o) => o.number)).toEqual([1])
    expect((await ordersApi.list({ q: "#2" })).data.map((o) => o.number)).toEqual([2])
    expect((await ordersApi.list({ mechanicId: "tm-2" })).total).toBe(0)
    expect((await ordersApi.list({ from: "2026-12-01" })).data.map((o) => o.number)).toEqual([2])
  })
})

describe("telas de OS", () => {
  it("lista começa em 'Na oficina' e troca de filtro", async () => {
    loginAs("atendente")
    renderWithClient(<OrdersList />)
    expect(STATUS_FILTERS[0]!.label).toBe("Na oficina")
    const table = await screen.findByRole("table", { name: "Ordens de serviço" })
    expect(await within(table).findByText("#2")).toBeInTheDocument()
    expect(within(table).queryByText("#1")).not.toBeInTheDocument()
    await userEvent.click(screen.getByRole("tab", { name: "Todas" }))
    expect(await within(table).findByText("#1")).toBeInTheDocument()
    await userEvent.click(within(table).getByText("#1"))
    expect(push).toHaveBeenCalledWith("/ordens/detalhe/?id=os-1")
  })

  it("detalhe edita itens, recalcula total e salva", async () => {
    loginAs("admin")
    params = new URLSearchParams("id=os-2")
    renderWithClient(<OrderDetail />)
    expect(await screen.findByRole("heading", { name: /OS #2/ })).toBeInTheDocument()
    expect(screen.getByTestId("total-geral")).toHaveTextContent("370,00")
    await userEvent.click(screen.getByRole("button", { name: /Adicionar serviço/ }))
    await userEvent.type(screen.getByLabelText("Descrição do item 3"), "Alinhamento")
    const price = screen.getByLabelText("Valor unitário do item 3")
    await userEvent.clear(price)
    await userEvent.type(price, "80,00")
    await waitFor(() => expect(screen.getByTestId("total-geral")).toHaveTextContent("450,00"))
    await userEvent.click(screen.getByRole("button", { name: "Salvar itens" }))
    await waitFor(() => expect(db().orders.find((o) => o.id === "os-2")!.items).toHaveLength(3))
    expect(await screen.findByTestId("header-total")).toHaveTextContent("450,00")
  })

  it("cancelamento pede motivo", async () => {
    loginAs("admin")
    params = new URLSearchParams("id=os-2")
    renderWithClient(<OrderDetail />)
    await userEvent.click(await screen.findByRole("button", { name: "Cancelar" }))
    const dialog = await screen.findByRole("dialog")
    const confirm = within(dialog).getByRole("button", { name: "Cancelar OS" })
    expect(confirm).toBeDisabled()
    await userEvent.type(within(dialog).getByLabelText("Motivo"), "Cliente desistiu")
    await userEvent.click(confirm)
    await waitFor(() => expect(db().orders.find((o) => o.id === "os-2")!.status).toBe("CANCELADO"))
  })

  it("atendente não vê Cancelar numa OS em execução", async () => {
    loginAs("atendente")
    params = new URLSearchParams("id=os-2")
    renderWithClient(<OrderDetail />)
    expect(await screen.findByRole("button", { name: "Marcar como pronto" })).toBeInTheDocument()
    expect(screen.queryByRole("button", { name: "Cancelar" })).not.toBeInTheDocument()
  })

  it("nova OS a partir de cliente e veículo pré-selecionados", async () => {
    loginAs("atendente")
    params = new URLSearchParams("customerId=cust-1&vehicleId=veh-1")
    renderWithClient(<NewOrder />)
    expect(await screen.findByRole("button", { name: "Trocar cliente" })).toBeInTheDocument()
    expect(screen.getByText("Maria da Silva")).toBeInTheDocument()
    await userEvent.type(await screen.findByLabelText("Km de entrada"), "80000")
    expect(await screen.findByText(/Menor que o km atual/)).toBeInTheDocument()
    await userEvent.type(screen.getByLabelText("Relato do cliente"), "Luz do motor acesa")
    await userEvent.click(screen.getByRole("button", { name: "Abrir OS" }))
    await waitFor(() =>
      expect(push).toHaveBeenCalledWith(expect.stringMatching(/^\/ordens\/detalhe\/\?id=/)),
    )
    expect(db().orders.at(-1)!.complaint).toBe("Luz do motor acesa")
  })

  it("impressão mostra oficina, itens e total", async () => {
    loginAs("atendente")
    params = new URLSearchParams("id=os-1")
    renderWithClient(<PrintView />)
    expect(await screen.findByText(/Ordem de serviço nº 1/)).toBeInTheDocument()
    expect(screen.getAllByText("Oficina Piloto").length).toBeGreaterThan(0)
    expect(screen.getByText("Filtro de óleo")).toBeInTheDocument()
    expect(screen.getByText("Assinatura do cliente")).toBeInTheDocument()
  })
})
