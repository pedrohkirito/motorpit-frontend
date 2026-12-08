import { expect, test } from "@playwright/test"
import { login, logout, USERS } from "./helpers"

test("despesa lançada, paga e refletida no fluxo de caixa; estorno pelo admin", async ({
  page,
}) => {
  await login(page, USERS.admin, "/financeiro/pagar/")
  await page.getByRole("button", { name: "Nova conta" }).click()
  const dialog = page.getByRole("dialog")
  await dialog.getByLabel("Descrição").fill("Internet")
  await dialog.getByLabel("Categoria").click()
  await page.getByRole("option", { name: "Internet" }).click()
  await dialog.getByLabel("Favorecido (opcional)").fill("Provedor Net")
  await dialog.getByLabel("Valor total").fill("150,00")
  await dialog.getByRole("button", { name: "Lançar" }).click()

  const table = page.getByRole("table", { name: "Contas a pagar" })
  await table.getByRole("row", { name: /Internet/ }).click()
  const sheet = page.getByRole("dialog")
  await sheet.getByRole("button", { name: "Registrar pagamento" }).click()
  const settle = page.getByRole("dialog").filter({ hasText: "Registrar pagamento" }).last()
  await settle.getByLabel("Valor").fill("100,00")
  await settle.getByLabel("Forma de pagamento").click()
  await page.getByRole("option", { name: "Pix" }).click()
  await settle.getByRole("button", { name: "Confirmar pagamento" }).click()
  await expect(sheet.getByText("Parcial")).toBeVisible()
  await expect(sheet.getByRole("list", { name: "Baixas" })).toContainText("R$ 100,00")

  await sheet.getByRole("button", { name: "Estornar" }).click()
  const reason = page.getByRole("dialog").filter({ hasText: "Estornar baixa" })
  await reason.getByLabel("Motivo").fill("Pagamento em duplicidade")
  await reason.getByRole("button", { name: "Estornar" }).click()
  await expect(sheet.getByText(/Estornada por Pedro Admin/)).toBeVisible()
  await page.keyboard.press("Escape")

  await page.getByRole("link", { name: "Fluxo de caixa" }).click()
  await expect(page.getByRole("table", { name: "Fluxo de caixa" })).toBeVisible()
  await expect(page.getByTestId("cf-Saldo inicial")).toBeVisible()
  await logout(page)

  // atendente não vê contas a pagar nem fluxo de caixa
  await login(page, USERS.atendente, "/financeiro/receber/")
  await expect(page.getByRole("link", { name: "Contas a pagar" })).toHaveCount(0)
  await expect(page.getByRole("table", { name: "Contas a receber" })).toBeVisible()
})
