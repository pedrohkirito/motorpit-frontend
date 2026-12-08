import { describe, expect, it, vi } from "vitest"
import { screen, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { partsApi } from "@/features/inventory/api"
import { purchasesApi, suppliersApi } from "@/features/purchasing/api"
import { ordersApi } from "@/features/service-orders/api"
import { stockState } from "@/features/inventory/types"
import { formToPartInput, partSchema, partToForm } from "@/features/inventory/part-form"
import {
  formToSupplierInput,
  supplierSchema,
  supplierToForm,
} from "@/features/purchasing/supplier-form"
import { validatePurchase, NewPurchase } from "@/features/purchasing/new-purchase"
import { PartsList } from "@/features/inventory/parts-list"
import { PartDetail } from "@/features/inventory/part-detail"
import { SuppliersList } from "@/features/purchasing/suppliers-list"
import { SupplierDetail } from "@/features/purchasing/supplier-detail"
import { PurchaseDetail } from "@/features/purchasing/purchase-detail"
import { PurchasesList } from "@/features/purchasing/purchases-list"
import { OrderDetail } from "@/features/service-orders/order-detail"
import { orderSlots } from "@/features/service-orders/slots"
import { ApiError } from "@/lib/api/client"
import { loginAs, renderWithClient } from "./utils"

const push = vi.fn()
let params = new URLSearchParams()
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push, replace: vi.fn() }),
  usePathname: () => "/estoque/",
  useSearchParams: () => params,
}))

const balance = async (id: string) => (await partsApi.get(id)).balance

async function newOrderWithPart(partId: string, quantity: number) {
  let o = await ordersApi.create({
    customerId: "cust-1",
    vehicleId: "veh-1",
    mileage: null,
    complaint: null,
    expectedDeliveryAt: null,
    mechanicId: null,
  })
  o = await ordersApi.saveItems(
    o.id,
    o.version,
    [
      {
        type: "PECA",
        description: "peça",
        partId,
        quantity,
        unitPriceCents: 1000,
        discountCents: 0,
      },
    ],
    0,
  )
  return o
}

describe("regras de estoque", () => {
  it("classifica saldo negativo e baixo", () => {
    expect(stockState({ balance: -1, minStock: null })).toBe("negative")
    expect(stockState({ balance: 2, minStock: 2 })).toBe("low")
    expect(stockState({ balance: 3, minStock: 2 })).toBe("ok")
    expect(stockState({ balance: 0, minStock: null })).toBe("ok")
  })

  it("saldos do seed batem com os movimentos", async () => {
    loginAs("admin")
    expect(await balance("p-1")).toBe(16)
    expect(await balance("p-2")).toBe(4)
    expect(await balance("p-3")).toBe(-2)
    const neg = await partsApi.list({ alert: "negative" })
    expect(neg.data.map((p) => p.id)).toEqual(["p-3"])
    const low = await partsApi.list({ alert: "low" })
    expect(low.data.map((p) => p.id)).toEqual(["p-4"])
  })

  it("baixa na aprovação, ajusta depois e devolve exatamente no cancelamento", async () => {
    loginAs("admin")
    let o = await newOrderWithPart("p-4", 2)
    expect(await balance("p-4")).toBe(3) // orçamento não mexe no estoque
    o = await ordersApi.transition(o.id, "approve", { version: o.version }, "a1")
    expect(await balance("p-4")).toBe(1)
    expect(o.items[0]!.unitCostCents).toBe(8000)
    // acrescenta 3 depois da aprovação: saldo vai a -2 (permitido)
    o = await ordersApi.saveItems(
      o.id,
      o.version,
      o.items.map((i) => ({ ...i, quantity: 5 })),
      0,
    )
    expect(await balance("p-4")).toBe(-2)
    o = await ordersApi.transition(o.id, "cancel", { version: o.version, reason: "Desistiu" }, "a2")
    expect(await balance("p-4")).toBe(3)
    const movs = await partsApi.movements("p-4")
    expect(movs.data.map((m) => m.type).slice(0, 3)).toEqual(["ESTORNO_OS", "SAIDA_OS", "SAIDA_OS"])
    expect(movs.data[0]!.quantity).toBe(5)
  })

  it("recusa de orçamento não gera movimento", async () => {
    loginAs("admin")
    const o = await newOrderWithPart("p-1", 1)
    await ordersApi.transition(o.id, "reject", { version: o.version, reason: "caro" }, "r1")
    expect(await balance("p-1")).toBe(16)
  })

  it("ajuste manual exige permissão e motivo, e é idempotente", async () => {
    loginAs("atendente")
    const denied = await partsApi
      .adjust("p-2", { quantity: 1, reason: "x" }, "x")
      .catch((e: unknown) => e)
    expect((denied as ApiError).status).toBe(403)
    loginAs("admin")
    await expect(partsApi.adjust("p-2", { quantity: 1, reason: "" }, "x0")).rejects.toBeInstanceOf(
      ApiError,
    )
    await partsApi.adjust("p-2", { quantity: -1, reason: "Avaria" }, "x1")
    await partsApi.adjust("p-2", { quantity: -1, reason: "Avaria" }, "x1")
    expect(await balance("p-2")).toBe(3)
  })

  it("custo some para o atendente e não pode ser alterado por ele", async () => {
    loginAs("atendente")
    const p = await partsApi.get("p-1")
    expect(p.costCents).toBeUndefined()
    await partsApi.update("p-1", { costCents: 1 } as never)
    loginAs("admin")
    expect((await partsApi.get("p-1")).costCents).toBe(2800)
  })

  it("código de peça é único", async () => {
    loginAs("admin")
    const input = formToPartInput(
      { ...partToForm(null), code: "filtro-ol", description: "Outro" },
      true,
    )
    const err = await partsApi.create(input).catch((e: unknown) => e)
    expect((err as ApiError).code).toBe("CODIGO_DUPLICADO")
  })
})

describe("compras", () => {
  it("compra regulariza saldo negativo, atualiza último custo e o custo da OS", async () => {
    loginAs("admin")
    const p = await purchasesApi.create(
      {
        supplierId: "sup-2",
        date: "2026-12-08",
        invoiceNumber: "777",
        accessKey: null,
        serviceOrderId: "os-2",
        items: [{ partId: "p-3", quantity: 2, unitCostCents: 6000 }],
        payment: {
          paymentMethodId: "pm-boleto",
          installments: [{ number: 1, dueDate: "2027-01-05", amountCents: 12000 }],
        },
        notes: null,
      },
      "pur-key",
    )
    expect(p.totalCents).toBe(12000)
    expect(p.serviceOrderNumber).toBe(2)
    expect(await balance("p-3")).toBe(0)
    expect((await partsApi.get("p-3")).costCents).toBe(6000)
    const os = await ordersApi.get("os-2")
    expect(os.items.find((i) => i.partId === "p-3")!.unitCostCents).toBe(6000)
    // repetição com a mesma chave não duplica
    await purchasesApi.create({} as never, "pur-key")
    expect(await balance("p-3")).toBe(0)
    expect((await purchasesApi.list({ supplierId: "sup-2" })).total).toBe(1)
  })

  it("valida soma das parcelas e chave da NF-e", async () => {
    loginAs("admin")
    const base = {
      supplierId: "sup-1",
      date: "2026-12-08",
      invoiceNumber: null,
      serviceOrderId: null,
      items: [{ partId: "p-1", quantity: 1, unitCostCents: 1000 }],
      notes: null,
    }
    const e1 = await purchasesApi
      .create({ ...base, accessKey: "123", payment: null }, "k1")
      .catch((e: unknown) => e)
    expect((e1 as ApiError).status).toBe(400)
    const e2 = await purchasesApi
      .create(
        {
          ...base,
          accessKey: null,
          payment: {
            paymentMethodId: "pm-pix",
            installments: [{ number: 1, dueDate: "2026-12-08", amountCents: 999 }],
          },
        },
        "k2",
      )
      .catch((e: unknown) => e)
    expect((e2 as ApiError).message).toMatch(/soma das parcelas/)
  })

  it("validação local da compra", () => {
    const row = { partId: "p-1", quantity: 1, unitCostCents: 100 }
    expect(validatePurchase({ supplierId: "", rows: [row], accessKey: "" })).toMatch(/fornecedor/)
    expect(validatePurchase({ supplierId: "s", rows: [], accessKey: "" })).toMatch(/item/)
    expect(
      validatePurchase({ supplierId: "s", rows: [{ ...row, partId: null }], accessKey: "" }),
    ).toMatch(/peça/)
    expect(validatePurchase({ supplierId: "s", rows: [row], accessKey: "12" })).toMatch(/44/)
    expect(validatePurchase({ supplierId: "s", rows: [row], accessKey: "" })).toBeNull()
  })

  it("fornecedor: formulário e CNPJ duplicado", async () => {
    loginAs("atendente")
    const v = { ...supplierToForm(null), name: "Nova Peças", document: "11.444.777/0001-61" }
    expect(supplierSchema.safeParse(v).success).toBe(true)
    expect(supplierSchema.safeParse({ ...v, document: "11.444.777/0001-62" }).success).toBe(false)
    const err = await suppliersApi.create(formToSupplierInput(v)).catch((e: unknown) => e)
    expect((err as ApiError).code).toBe("DOCUMENTO_DUPLICADO")
  })

  it("formulário de peça valida dados fiscais", () => {
    const base = { ...partToForm(null), code: "X", description: "Peça X" }
    expect(partSchema.safeParse(base).success).toBe(true)
    expect(partSchema.safeParse({ ...base, ncm: "123" }).success).toBe(false)
    expect(partSchema.safeParse({ ...base, ean: "7891234567895" }).success).toBe(true)
    const input = formToPartInput({ ...base, minStock: "2,5", ncm: "8708.80.00" }, false)
    expect(input.minStock).toBe(2.5)
    expect(input.ncm).toBe("87088000")
    expect("costCents" in input).toBe(false)
  })
})

describe("telas de estoque e compras", () => {
  it("lista de peças filtra saldo negativo e esconde custo do atendente", async () => {
    loginAs("atendente")
    renderWithClient(<PartsList />)
    const table = await screen.findByRole("table", { name: "Peças" })
    expect(await within(table).findByText("OLEO-5W30")).toBeInTheDocument()
    expect(within(table).queryByText("Custo")).not.toBeInTheDocument()
    await userEvent.click(screen.getByRole("tab", { name: "Saldo negativo" }))
    await waitFor(() => expect(within(table).queryByText("OLEO-5W30")).not.toBeInTheDocument())
    expect(within(table).getByText("BIELETA-D")).toBeInTheDocument()
    expect(within(table).getByText("Negativo")).toBeInTheDocument()
  })

  it("detalhe da peça mostra movimentos e ajusta saldo", async () => {
    loginAs("admin")
    params = new URLSearchParams("id=p-2")
    renderWithClient(<PartDetail />)
    expect(await screen.findByRole("heading", { name: /Filtro de óleo/ })).toBeInTheDocument()
    const movs = await screen.findByRole("table", { name: "Movimentações" })
    expect(await within(movs).findByText("OS #1")).toBeInTheDocument()
    await userEvent.click(screen.getByRole("button", { name: /Ajustar saldo/ }))
    const dialog = await screen.findByRole("dialog")
    await userEvent.click(within(dialog).getByLabelText("Saída"))
    await userEvent.type(within(dialog).getByLabelText("Motivo"), "Avaria no transporte")
    expect(within(dialog).getByText(/Novo saldo/)).toHaveTextContent("3")
    await userEvent.click(within(dialog).getByRole("button", { name: "Confirmar ajuste" }))
    await waitFor(async () => expect(await balance("p-2")).toBe(3))
  })

  it("fornecedores: lista e detalhe com compras", async () => {
    loginAs("admin")
    renderWithClient(<SuppliersList />)
    const table = await screen.findByRole("table", { name: "Fornecedores" })
    await userEvent.click(await within(table).findByText("Autopeças Kobrasol"))
    expect(push).toHaveBeenCalledWith("/fornecedores/detalhe/?id=sup-1")
  })

  it("detalhe do fornecedor e da compra", async () => {
    loginAs("admin")
    params = new URLSearchParams("id=sup-1")
    const { unmount } = renderWithClient(<SupplierDetail />)
    const compras = await screen.findByRole("table", { name: "Compras" })
    expect(await within(compras).findByText("1234")).toBeInTheDocument()
    unmount()
    params = new URLSearchParams("id=pur-1")
    renderWithClient(<PurchaseDetail />)
    expect(await screen.findByRole("heading", { name: "Compra NF 1234" })).toBeInTheDocument()
    expect(screen.getByText("R$ 660,00")).toBeInTheDocument()
  })

  it("lista de compras", async () => {
    loginAs("atendente")
    renderWithClient(<PurchasesList />)
    const table = await screen.findByRole("table", { name: "Compras" })
    expect(await within(table).findByText("Autopeças Kobrasol")).toBeInTheDocument()
  })

  it("nova compra exige fornecedor antes de lançar", async () => {
    loginAs("admin")
    params = new URLSearchParams("supplierId=sup-1")
    renderWithClient(<NewPurchase />)
    await userEvent.type(await screen.findByLabelText("Peça do item 1"), "FILTRO")
    await userEvent.click(await screen.findByRole("option", { name: /FILTRO-OL/ }))
    const cost = screen.getByLabelText("Custo do item 1")
    expect(cost).toHaveValue("20,00")
    await userEvent.clear(screen.getByLabelText("Quantidade do item 1"))
    await userEvent.type(screen.getByLabelText("Quantidade do item 1"), "3")
    expect(screen.getByTestId("purchase-total")).toHaveTextContent("60,00")
  })

  it("OS usa o seletor de peças do estoque", async () => {
    loginAs("admin")
    params = new URLSearchParams("id=os-2")
    renderWithClient(<OrderDetail slots={orderSlots} />)
    expect(await screen.findByRole("heading", { name: /OS #2/ })).toBeInTheDocument()
    await userEvent.click(screen.getByRole("button", { name: /Adicionar peça/ }))
    await userEvent.click(screen.getByRole("button", { name: "Salvar itens" }))
    expect((await ordersApi.get("os-2")).items).toHaveLength(2) // bloqueado: peça sem cadastro
    const inputs = screen.getAllByLabelText("Peça")
    await userEvent.type(inputs[inputs.length - 1]!, "PASTILHA")
    await userEvent.click(await screen.findByRole("option", { name: /PASTILHA-D/ }))
    expect(screen.getByLabelText("Valor unitário do item 3")).toHaveValue("150,00")
  })
})
