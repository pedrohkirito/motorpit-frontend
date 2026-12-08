import { expect, test, type APIRequestContext } from "@playwright/test"

const API = process.env.REAL_API_URL ?? "http://localhost:3101"
const FRONT = `http://localhost:${process.env.E2E_PORT ?? 3100}`
const run = Date.now().toString(36).toUpperCase().slice(-4)

test.describe.configure({ mode: "serial" })

/** Chamada direta à API real com a sessão do storageState (para montar o cenário). */
async function api<T>(
  req: APIRequestContext,
  method: string,
  path: string,
  data?: unknown,
  key?: string,
) {
  const res = await req.fetch(`${API}${path}`, {
    method,
    data,
    headers: {
      "X-MotorPit-Client": "web",
      Origin: FRONT,
      ...(key ? { "Idempotency-Key": key } : {}),
    },
  })
  expect(res.ok(), `${method} ${path}: ${res.status()} ${await res.text()}`).toBeTruthy()
  return (await res.json()) as T
}

function randomCpf(): string {
  const d = Array.from({ length: 9 }, () => Math.floor(Math.random() * 10))
  for (const len of [9, 10]) {
    const sum = d.slice(0, len).reduce((t, n, i) => t + n * (len + 1 - i), 0)
    d.push(((sum * 10) % 11) % 10)
  }
  return d.join("")
}

let orderId = ""
let orderNumber = 0

test("cenário: oficina com CNPJ e OS de serviço entregue (via API)", async ({ page }) => {
  const r = page.request
  await api(r, "PATCH", "/v1/workshop", {
    cnpj: "11222333000181",
    legalName: "Oficina Piloto Ltda",
    address: {
      zipCode: "88117000",
      street: "Rua A",
      number: "10",
      complement: null,
      district: "Barreiros",
      city: "São José",
      state: "SC",
      cityCode: "4216602",
    },
  })
  const c = await api<{ id: string }>(r, "POST", "/v1/customers", {
    type: "PF",
    name: `Cliente Fiscal ${run}`,
    document: randomCpf(),
    phone: "48999990000",
    email: `fiscal${run.toLowerCase()}@exemplo.com`,
  })
  const v = await api<{ id: string }>(r, "POST", "/v1/vehicles", {
    customerId: c.id,
    plate: `FSC${Date.now() % 10}B${String(Date.now() % 100).padStart(2, "0")}`,
    brand: "Fiat",
    model: "Argo",
  })
  let o = await api<{ id: string; number: number; version: number }>(
    r,
    "POST",
    "/v1/service-orders",
    {
      customerId: c.id,
      vehicleId: v.id,
    },
  )
  o = await api(
    r,
    "PUT",
    `/v1/service-orders/${o.id}/items`,
    {
      version: o.version,
      discountCents: 0,
      items: [
        {
          type: "SERVICO",
          description: "Revisão completa",
          partId: null,
          quantity: 1,
          unitPriceCents: 30000,
          discountCents: 0,
        },
      ],
    },
    crypto.randomUUID(),
  )
  for (const a of ["approve", "start", "ready"])
    o = await api(
      r,
      "POST",
      `/v1/service-orders/${o.id}/${a}`,
      { version: o.version },
      crypto.randomUUID(),
    )
  const methods = await api<{ data: { id: string; name: string }[] }>(
    r,
    "GET",
    "/v1/payment-methods",
  )
  const pix = methods.data.find((m) => m.name === "Pix")!
  const today = new Date().toLocaleDateString("sv-SE", { timeZone: "America/Sao_Paulo" })
  o = await api(
    r,
    "POST",
    `/v1/service-orders/${o.id}/deliver`,
    {
      version: o.version,
      payment: {
        paymentMethodId: pix.id,
        installments: [{ number: 1, dueDate: today, amountCents: 30000 }],
      },
    },
    crypto.randomUUID(),
  )
  orderId = o.id
  orderNumber = o.number
})

test("configuração fiscal pela tela", async ({ page }) => {
  await page.goto("/fiscal/configuracoes/")
  await page.getByLabel("Código do serviço (LC 116)").fill("14.01")
  await page.getByLabel("Inscrição municipal").fill("98765")
  await page.getByLabel("Token de homologação").fill(`token-homolog-${run}`)
  await page.getByRole("button", { name: "Salvar configuração" }).click()
  await expect(page.getByText("Configuração fiscal salva.")).toBeVisible()
  await page.reload()
  await expect(page.getByText("Configurado. Preencha só para trocar.").first()).toBeVisible()
})

test("emite NFS-e pela OS (gateway simulado) e vê na lista de notas", async ({ page }) => {
  await page.goto(`/ordens/detalhe/?id=${orderId}`)
  await page.getByRole("tab", { name: "Pagamento e notas" }).click()
  const nfse = page.getByTestId("fiscal-NFSE")
  await nfse.getByRole("button", { name: "Pré-visualizar e emitir" }).click()
  const preview = page.getByRole("dialog")
  await expect(preview).toContainText("Revisão completa")
  await expect(preview.getByRole("list", { name: "Pendências" })).toHaveCount(0)
  await preview.getByRole("button", { name: "Emitir NFS-e" }).click()
  await expect(nfse.getByText("Autorizada")).toBeVisible({ timeout: 30_000 })

  await page.goto("/fiscal/notas/")
  await expect(
    page
      .getByRole("table", { name: "Notas fiscais" })
      .getByRole("row", { name: new RegExp(`#${orderNumber}\\b`) }),
  ).toContainText("Autorizada")
})

test("painel e relatórios com a API real, exportando CSV", async ({ page }) => {
  await page.goto("/inicio/")
  await expect(page.getByText("Faturamento do mês")).toBeVisible()
  await page.goto("/relatorios/")
  const table = page.getByRole("table", { name: "Faturamento por período" })
  await expect(table.getByRole("row").nth(1)).toBeVisible()
  const download = page.waitForEvent("download")
  await page.getByRole("button", { name: "Exportar CSV" }).click()
  expect((await download).suggestedFilename()).toMatch(/^faturamento-.*\.csv$/)
  await page.getByRole("tab", { name: "Lucro por OS" }).click()
  await expect(page.getByRole("table", { name: "Lucro por OS" })).toContainText(`#${orderNumber}`)
  await page.getByRole("tab", { name: "Mais vendidos" }).click()
  await page.getByLabel("Tipo").click()
  await page.getByRole("option", { name: "Serviços" }).click()
  await expect(page.getByRole("table", { name: "Mais vendidos" })).toContainText("Revisão completa")
  await page.getByRole("tab", { name: "Contas a vencer" }).click()
  await expect(page.getByRole("table", { name: "Contas a vencer" })).toBeVisible()
})
