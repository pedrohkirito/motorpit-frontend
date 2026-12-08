import { expect, test, type Page } from "@playwright/test"

/** Admin criado pelo seed do backend (SEED_ADMIN_EMAIL / SEED_ADMIN_PASSWORD). */
const ADMIN = {
  email: process.env.REAL_ADMIN_EMAIL ?? "admin@motorpit.local",
  password: process.env.REAL_ADMIN_PASSWORD ?? "motorpit123",
}

// Dados únicos por execução (o banco real persiste entre rodadas).
const run = Date.now().toString(36).toUpperCase().slice(-4)
const letters = run
  .replace(/[^A-Z]/g, "X")
  .padEnd(3, "X")
  .slice(0, 3)
const PLATE = `${letters}${(Date.now() % 10).toString()}A${String(Date.now() % 100).padStart(2, "0")}`
const CUSTOMER = `Cliente E2E ${run}`
const SUPPLIER = `Fornecedor E2E ${run}`
const PART_CODE = `E2E-${run}`

/** CPF válido e único por execução (o backend recusa documento repetido). */
function randomCpf(): string {
  const d = Array.from({ length: 9 }, () => Math.floor(Math.random() * 10))
  for (const len of [9, 10]) {
    const sum = d.slice(0, len).reduce((t, n, i) => t + n * (len + 1 - i), 0)
    d.push(((sum * 10) % 11) % 10)
  }
  return d.join("")
}
const CPF = randomCpf()

test.describe.configure({ mode: "serial" })

/** Opção da peça existente (não a "Cadastrar peça …" que aparece antes da busca responder). */
const partOption = (page: Page) =>
  page.getByRole("option", { name: new RegExp(PART_CODE) }).filter({ hasNotText: "Cadastrar" })

async function login(page: Page, path = "/inicio/") {
  await page.goto(`/login/?next=${encodeURIComponent(path)}`)
  await page.getByLabel("E-mail").fill(ADMIN.email)
  await page.getByLabel("Senha").fill(ADMIN.password)
  await page.getByRole("button", { name: "Entrar" }).click()
  await expect(page.getByRole("navigation", { name: "Menu principal" })).toBeVisible()
}

test("login, sessão e logout", async ({ page }) => {
  await page.goto("/login/")
  await page.getByLabel("E-mail").fill(ADMIN.email)
  await page.getByLabel("Senha").fill("senha-errada")
  await page.getByRole("button", { name: "Entrar" }).click()
  await expect(page.getByRole("alert").filter({ hasText: /senha/i }).first()).toBeVisible()
  await login(page)
  await page.reload()
  await expect(page.getByRole("navigation", { name: "Menu principal" })).toBeVisible()
  await page.getByRole("button", { name: "Menu do usuário" }).click()
  await page.getByRole("menuitem", { name: "Sair" }).click()
  await expect(page).toHaveURL(/\/login\//)
})

test("cliente e veículo", async ({ page }) => {
  await login(page, "/clientes/")
  await page.getByRole("button", { name: "Novo cliente" }).click()
  const dialog = page.getByRole("dialog")
  await dialog.getByLabel("Nome").fill(CUSTOMER)
  await dialog.getByLabel("CPF").fill(CPF)
  await dialog.getByLabel("Telefone / WhatsApp").fill("48977776666")
  await dialog.getByRole("button", { name: "Salvar cliente" }).click()
  await expect(page.getByRole("heading", { name: new RegExp(CUSTOMER) })).toBeVisible()

  await page.getByRole("button", { name: "Novo veículo" }).click()
  await dialog.getByLabel("Placa").fill(PLATE)
  await dialog.getByLabel("Marca").fill("Chevrolet")
  await dialog.getByLabel("Modelo").fill("Onix")
  await dialog.getByLabel("Ano").fill("2022")
  await dialog.getByRole("button", { name: "Salvar veículo" }).click()
  await expect(
    page.getByRole("cell", { name: `${PLATE.slice(0, 3)}-${PLATE.slice(3)}` }),
  ).toBeVisible()

  await page.getByLabel("Busca global").fill(PLATE.slice(3))
  await page
    .getByRole("option", { name: new RegExp(PLATE.slice(3)) })
    .first()
    .click()
  await expect(page.getByRole("heading", { name: new RegExp(PLATE.slice(3)) })).toBeVisible()
})

test("fornecedor, peça e compra com boleto", async ({ page }) => {
  await login(page, "/fornecedores/")
  await page.getByRole("button", { name: "Novo fornecedor" }).click()
  const dialog = page.getByRole("dialog")
  await dialog.getByLabel("Razão social / nome").fill(SUPPLIER)
  await dialog.getByRole("button", { name: "Salvar fornecedor" }).click()
  await expect(page.getByText(SUPPLIER).first()).toBeVisible()

  await page.goto("/estoque/")
  await page.getByRole("button", { name: "Nova peça" }).click()
  await dialog.getByLabel("Descrição").fill(`Pastilha E2E ${run}`)
  await dialog.getByLabel("Código interno").fill(PART_CODE)
  await dialog.getByLabel("Preço de venda").fill("150,00")
  await dialog.getByLabel("NCM").fill("87083090")
  await dialog.getByRole("button", { name: "Salvar peça" }).click()
  await expect(page.getByText(PART_CODE).first()).toBeVisible()

  await page.goto("/compras/nova/")
  await page.getByLabel("Fornecedor").click()
  await page.getByRole("option", { name: SUPPLIER }).click()
  await page.getByLabel("Nº da nota").fill(`9${run}`)
  await page.getByLabel("Peça do item 1").fill(PART_CODE)
  await partOption(page).click()
  await page.getByLabel("Quantidade do item 1").fill("4")
  await page.getByLabel("Custo do item 1").fill("80,00")
  await expect(page.getByTestId("purchase-total")).toHaveText("R$ 320,00")
  await page.getByLabel("Forma de pagamento").click()
  await page.getByRole("option", { name: "Boleto" }).click()
  await page.getByRole("button", { name: "Lançar compra" }).click()
  await expect(page.getByRole("heading", { name: `Compra NF 9${run}` })).toBeVisible()
  await page.getByRole("link", { name: new RegExp(PART_CODE) }).click()
  await expect(page.getByRole("table", { name: "Movimentações" })).toContainText(
    "Entrada por compra",
  )
  await expect(page.getByText("4 UN", { exact: true })).toBeVisible()
})

test("OS do orçamento à entrega com peça do estoque e parcelas", async ({ page }) => {
  await login(page, "/clientes/")
  await page.getByLabel("Busca global").fill(PLATE.slice(3))
  await page
    .getByRole("option", { name: new RegExp(PLATE.slice(3)) })
    .first()
    .click()
  await page.getByRole("link", { name: "Nova OS" }).click()
  await page.getByLabel("Km de entrada").fill("42000")
  await page.getByLabel("Relato do cliente").fill("Barulho no freio")
  await page.getByRole("button", { name: "Abrir OS" }).click()
  await expect(page.getByRole("heading", { name: /OS #\d+/ })).toBeVisible()

  await page.getByRole("button", { name: "Adicionar serviço" }).click()
  await page.getByLabel("Descrição do item 1").fill("Troca de pastilhas")
  await page.getByLabel("Valor unitário do item 1").fill("150,00")
  await page.getByRole("button", { name: "Adicionar peça" }).click()
  await page.getByLabel("Peça", { exact: true }).fill(PART_CODE)
  await partOption(page).click()
  await expect(page.getByLabel("Valor unitário do item 2")).toHaveValue("150,00")
  await page.getByLabel("Quantidade do item 2").fill("2")
  await expect(page.getByTestId("total-geral")).toHaveText("R$ 450,00")
  await page.getByRole("button", { name: "Salvar itens" }).click()
  await expect(page.getByTestId("header-total")).toHaveText("R$ 450,00")

  await page.getByRole("button", { name: "Aprovar" }).click()
  await page.getByRole("button", { name: "Iniciar execução" }).click()
  await page.getByRole("button", { name: "Marcar como pronto" }).click()
  await page.getByRole("button", { name: "Entregar" }).click()
  const dialog = page.getByRole("dialog")
  await dialog.getByLabel("Forma de pagamento").click()
  await page.getByRole("option", { name: "Cartão de crédito" }).click()
  await dialog.getByRole("spinbutton", { name: "Parcelas" }).fill("3")
  await expect(dialog.getByLabel("Valor da parcela 3")).toHaveValue("150,00")
  await dialog.getByRole("button", { name: "Confirmar entrega" }).click()
  await expect(page.getByText("Entregue", { exact: true }).first()).toBeVisible()

  await page.getByRole("tab", { name: "Pagamento e notas" }).click()
  await expect(page.getByText(/Parcela 3\/3 · R\$ 150,00/)).toBeVisible()
  await page.getByRole("tab", { name: "Histórico" }).click()
  await expect(page.getByText(/Entregue/).first()).toBeVisible()

  // estoque baixou 2 (4 da compra − 2 da OS)
  await page.goto("/estoque/")
  await expect(
    page.getByRole("table", { name: "Peças" }).getByRole("row", { name: new RegExp(PART_CODE) }),
  ).toContainText("2")
})

test("financeiro: recebe parcela da OS e paga o boleto da compra", async ({ page }) => {
  await login(page, "/financeiro/receber/")
  const rec = page.getByRole("table", { name: "Contas a receber" })
  await rec
    .getByRole("row", { name: new RegExp(CUSTOMER) })
    .first()
    .click()
  const sheet = page.getByRole("dialog")
  await sheet.getByRole("button", { name: "Registrar recebimento" }).click()
  const settle = page.getByRole("dialog").filter({ hasText: "Registrar recebimento" }).last()
  await settle.getByRole("button", { name: "Confirmar recebimento" }).click()
  await expect(sheet.getByRole("list", { name: "Baixas" })).toContainText("R$ 150,00")
  await page.keyboard.press("Escape")

  await page.goto("/financeiro/pagar/")
  const pay = page.getByRole("table", { name: "Contas a pagar" })
  await pay
    .getByRole("row", { name: new RegExp(SUPPLIER) })
    .first()
    .click()
  await sheet.getByRole("button", { name: "Registrar pagamento" }).click()
  const settlePay = page.getByRole("dialog").filter({ hasText: "Registrar pagamento" }).last()
  await settlePay.getByLabel("Forma de pagamento").click()
  await page.getByRole("option", { name: "Pix" }).click()
  await settlePay.getByRole("button", { name: "Confirmar pagamento" }).click()
  await expect(sheet.getByRole("list", { name: "Baixas" })).toContainText("R$ 320,00")

  await page.goto("/financeiro/fluxo-de-caixa/")
  await expect(page.getByRole("table").first()).toContainText("R$ 150,00")
})
