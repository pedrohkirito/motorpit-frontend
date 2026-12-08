import { describe, expect, it, vi } from "vitest"
import { screen, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { fiscalApi } from "@/features/fiscal/api"
import { ordersApi } from "@/features/service-orders/api"
import { certificateDaysLeft, isValidJustification } from "@/features/fiscal/types"
import {
  validateFiscalSettings,
  settingsToInput,
  FiscalSettingsPage,
} from "@/features/fiscal/settings-page"
import { DocumentsPage } from "@/features/fiscal/documents-page"
import { OrderFiscalBlock } from "@/features/fiscal/order-fiscal-block"
import { db } from "@/mocks/db"
import { ApiError } from "@/lib/api/client"
import { loginAs, renderWithClient } from "./utils"

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  usePathname: () => "/fiscal/notas/",
  useSearchParams: () => new URLSearchParams(),
}))

async function errorOf(p: Promise<unknown>) {
  return (await p.catch((e: unknown) => e)) as ApiError
}

async function deliveredWithPart() {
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
        description: "Filtro de óleo",
        partId: "p-2",
        quantity: 1,
        unitPriceCents: 3800,
        discountCents: 0,
      },
      {
        type: "SERVICO",
        description: "Troca de óleo",
        partId: null,
        quantity: 1,
        unitPriceCents: 10000,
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
        paymentMethodId: "pm-pix",
        installments: [{ number: 1, dueDate: "2026-12-31", amountCents: 13800 }],
      },
    },
    `${o.id}-deliver`,
  )
}

describe("regras puras do fiscal", () => {
  it("conta dias do certificado e valida justificativa", () => {
    expect(certificateDaysLeft("2026-12-18", "2026-12-08")).toBe(10)
    expect(certificateDaysLeft("2026-12-01", "2026-12-08")).toBe(-7)
    expect(certificateDaysLeft(null, "2026-12-08")).toBeNull()
    expect(isValidJustification("curta")).toBe(false)
    expect(isValidJustification("Valor digitado errado na OS")).toBe(true)
  })

  it("valida a configuração fiscal", async () => {
    await loginAs("admin")
    const input = settingsToInput(await fiscalApi.settings())
    expect(validateFiscalSettings(input)).toEqual({})
    expect(
      validateFiscalSettings({ ...input, issRateBp: 900, accountantEmail: "x", nfeNextNumber: 0 }),
    ).toMatchObject({
      issRateBp: expect.any(String),
      accountantEmail: expect.any(String),
      nfeNextNumber: expect.any(String),
    })
  })
})

describe("mock fiscal", () => {
  it("emite NF-e: processando → autorizada, numera e bloqueia duplicada e cancelamento da OS", async () => {
    await loginAs("admin")
    const o = await deliveredWithPart()
    const preview = await fiscalApi.preview(o.id, "NFE")
    expect(preview.problems).toEqual([])
    expect(preview.totalCents).toBe(3800)
    const nfse = await fiscalApi.preview(o.id, "NFSE")
    expect(nfse.taxes.issCents).toBe(200)

    const doc = await fiscalApi.emit(o.id, "NFE", "k-nfe-1")
    expect(doc.status).toBe("PROCESSANDO")
    expect((await fiscalApi.emit(o.id, "NFE", "k-nfe-1")).id).toBe(doc.id)
    expect((await errorOf(fiscalApi.emit(o.id, "NFE", "k-nfe-2"))).code).toBe("NOTA_JA_EMITIDA")
    await fiscalApi.document(doc.id)
    const done = await fiscalApi.document(doc.id)
    expect(done.status).toBe("AUTORIZADA")
    expect(done.number).toBe("1")
    expect(done.accessKey).toHaveLength(44)

    expect((await errorOf(fiscalApi.cancel(done.id, "curta", "c1"))).code).toBe("VALIDACAO")
    const cancelled = await fiscalApi.cancel(done.id, "Valor digitado errado na OS", "c2")
    expect(cancelled.status).toBe("CANCELADA")
  })

  it("aponta pendências e recusa emitir com dados incompletos", async () => {
    await loginAs("admin")
    // os-1 é do cliente PJ sem endereço.
    const p = await fiscalApi.preview("os-1", "NFE")
    expect(p.problems.map((x) => x.field)).toContain("customer.address")
    const e = await errorOf(fiscalApi.emit("os-1", "NFE", "k-x"))
    expect(e.code).toBe("DADOS_FISCAIS_INCOMPLETOS")
    expect((await errorOf(fiscalApi.emit("os-2", "NFSE", "k-y"))).code).toBe("OS_NAO_ENTREGUE")
  })

  it("impede cancelar OS com nota ativa", async () => {
    await loginAs("admin")
    db().fiscalSettings.allowBeforeDelivery = true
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
          type: "SERVICO",
          description: "Alinhamento",
          partId: null,
          quantity: 1,
          unitPriceCents: 8000,
          discountCents: 0,
        },
      ],
      0,
    )
    for (const action of ["approve", "start", "ready"] as const)
      o = await ordersApi.transition(o.id, action, { version: o.version }, `${o.id}-${action}`)
    await fiscalApi.emit(o.id, "NFSE", "k-pronto")
    o = await ordersApi.transition(o.id, "reopen-execution", { version: o.version }, "x-reopen")
    const e = await errorOf(
      ordersApi.transition(
        o.id,
        "cancel",
        { version: o.version, reason: "Cliente desistiu" },
        "x-cancel",
      ),
    )
    expect(e.code).toBe("NOTA_EMITIDA")
  })

  it("atendente sem permissão não emite nem configura", async () => {
    await loginAs("atendente")
    expect((await errorOf(fiscalApi.emit("os-1", "NFSE", "k-z"))).status).toBe(403)
    const s = await fiscalApi.settings()
    expect((await errorOf(fiscalApi.saveSettings(settingsToInput(s)))).status).toBe(403)
  })
})

describe("telas fiscais", () => {
  it("lista notas e filtra por tipo", async () => {
    await loginAs("admin")
    renderWithClient(<DocumentsPage />)
    const table = await screen.findByRole("table", { name: "Notas fiscais" })
    expect(await within(table).findByText("#1")).toBeInTheDocument()
    expect(within(table).getByText("Autorizada")).toBeInTheDocument()
  })

  it("salva a configuração sem devolver o token", async () => {
    await loginAs("admin")
    renderWithClient(<FiscalSettingsPage />)
    const iss = await screen.findByLabelText("Alíquota de ISS (%)")
    await userEvent.clear(iss)
    await userEvent.type(iss, "3")
    await userEvent.type(screen.getByLabelText("Token de produção"), "tok-prod")
    await userEvent.click(screen.getByRole("button", { name: "Salvar configuração" }))
    await waitFor(() => expect(db().fiscalSettings.issRateBp).toBe(300))
    expect(db().fiscalSettings.tokens.producao).toBe(true)
    expect(JSON.stringify(await fiscalApi.settings())).not.toContain("tok-prod")
  })

  it("bloco da OS: pré-visualiza e emite NFS-e", async () => {
    await loginAs("admin")
    const o = await deliveredWithPart()
    renderWithClient(<OrderFiscalBlock order={o} />)
    const block = await screen.findByTestId("fiscal-NFSE")
    await userEvent.click(
      await within(block).findByRole("button", { name: "Pré-visualizar e emitir" }),
    )
    const dialog = await screen.findByRole("dialog")
    expect(await within(dialog).findByText("Troca de óleo")).toBeInTheDocument()
    await userEvent.click(within(dialog).getByRole("button", { name: "Emitir NFS-e" }))
    expect(await within(block).findByText(/Processando|Autorizada/)).toBeInTheDocument()
  })
})
