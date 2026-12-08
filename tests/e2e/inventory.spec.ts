import { expect, test } from "@playwright/test"
import { login, USERS } from "./helpers"

test("compra sob demanda: peça nova na OS, saldo negativo e compra regulariza", async ({
  page,
}) => {
  await login(page, USERS.atendente, "/ordens/detalhe/?id=os-2")
  await expect(page.getByRole("heading", { name: /OS #2/ })).toBeVisible()

  // peça nova cadastrada na hora, direto na OS em execução
  await page.getByRole("button", { name: "Adicionar peça" }).click()
  await page.getByLabel("Peça", { exact: true }).fill("Amortecedor dianteiro")
  await page.getByRole("option", { name: /Cadastrar peça/ }).click()
  const dialog = page.getByRole("dialog")
  await expect(dialog.getByLabel("Descrição")).toHaveValue("Amortecedor dianteiro")
  await dialog.getByLabel("Código interno").fill("AMORT-D")
  await dialog.getByLabel("Preço de venda").fill("420,00")
  await dialog.getByLabel("NCM").fill("87088000")
  await dialog.getByRole("button", { name: "Salvar peça" }).click()
  await expect(page.getByLabel("Valor unitário do item 3")).toHaveValue("420,00")
  await page.getByLabel("Quantidade do item 3").fill("2")
  await page.getByRole("button", { name: "Salvar itens" }).click()
  await expect(page.getByTestId("header-total")).toHaveText("R$ 1.210,00")

  // OS já aprovada: a peça saiu do estoque e o saldo ficou negativo
  await page.getByRole("link", { name: "Estoque" }).click()
  await page.getByRole("tab", { name: "Saldo negativo" }).click()
  const table = page.getByRole("table", { name: "Peças" })
  await expect(table.getByRole("row", { name: /AMORT-D/ })).toContainText("-2")

  // entrada da compra ligada à OS
  await page.goto("/compras/nova/")
  await page.getByLabel("Fornecedor").click()
  await page.getByRole("option", { name: "Autopeças Kobrasol" }).click()
  await page.getByLabel("Nº da nota").fill("5555")
  await page.getByLabel("OS relacionada (opcional)").click()
  await page.getByRole("option", { name: /#2/ }).click()
  await page.getByLabel("Peça do item 1").fill("AMORT")
  await page.getByRole("option", { name: /AMORT-D/ }).click()
  await page.getByLabel("Quantidade do item 1").fill("2")
  await page.getByLabel("Custo do item 1").fill("250,00")
  await expect(page.getByTestId("purchase-total")).toHaveText("R$ 500,00")
  await page.getByLabel("Forma de pagamento").click()
  await page.getByRole("option", { name: "Boleto" }).click()
  await page.getByRole("button", { name: "Lançar compra" }).click()
  await expect(page.getByRole("heading", { name: "Compra NF 5555" })).toBeVisible()

  await page.getByRole("link", { name: /AMORT-D/ }).click()
  await expect(page.getByRole("table", { name: "Movimentações" })).toContainText(
    "Entrada por compra",
  )
  await expect(page.getByText("0 UN", { exact: true })).toBeVisible()
})
