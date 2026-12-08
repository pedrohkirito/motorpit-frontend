import { expect, test, type Page } from "@playwright/test"
import { login, USERS } from "./helpers"

async function openNewOrderForGol(page: Page) {
  await page.goto("/veiculos/detalhe/?id=veh-1")
  await page.getByRole("link", { name: "Nova OS" }).click()
  await expect(page.getByRole("heading", { name: "Nova OS" })).toBeVisible()
  await page.getByLabel("Km de entrada").fill("86000")
  await page.getByLabel("Relato do cliente").fill("Revisão e freios")
  await page.getByRole("button", { name: "Abrir OS" }).click()
  await expect(page.getByRole("heading", { name: /OS #3/ })).toBeVisible()
  await expect(page.getByText("Orçamento", { exact: true }).first()).toBeVisible()
}

test("OS do orçamento à entrega com pagamento parcelado", async ({ page }) => {
  await login(page, USERS.atendente, "/ordens/")
  await expect(page.getByRole("table", { name: "Ordens de serviço" })).toContainText("#2")
  await openNewOrderForGol(page)

  // aprovar sem itens é bloqueado
  await page.getByRole("button", { name: "Aprovar" }).click()
  await expect(page.getByText(/Lance pelo menos um serviço/)).toBeVisible()

  await page.getByRole("button", { name: "Adicionar serviço" }).click()
  await page.getByLabel("Descrição do item 1").fill("Troca de pastilhas")
  await page.getByLabel("Valor unitário do item 1").fill("150,00")
  await page.getByRole("button", { name: "Adicionar peça" }).click()
  await page.getByLabel("Peça", { exact: true }).fill("PASTILHA")
  await page.getByRole("option", { name: /PASTILHA-D/ }).click()
  await expect(page.getByLabel("Valor unitário do item 2")).toHaveValue("150,00")
  await page.getByLabel("Valor unitário do item 2").fill("150,01")
  await expect(page.getByTestId("total-geral")).toHaveText("R$ 300,01")
  await page.getByRole("button", { name: "Salvar itens" }).click()
  await expect(page.getByTestId("header-total")).toHaveText("R$ 300,01")

  await page.getByRole("button", { name: "Aprovar" }).click()
  await expect(page.getByRole("button", { name: "Iniciar execução" })).toBeVisible()
  await page.getByRole("button", { name: "Iniciar execução" }).click()
  await page.getByRole("button", { name: "Marcar como pronto" }).click()
  await page.getByRole("button", { name: "Entregar" }).click()

  const dialog = page.getByRole("dialog")
  await dialog.getByLabel("Forma de pagamento").click()
  await page.getByRole("option", { name: "Crédito parcelado" }).click()
  await dialog.getByRole("spinbutton", { name: "Parcelas" }).fill("3")
  await expect(dialog.getByLabel("Valor da parcela 3")).toHaveValue("100,01")
  await dialog.getByRole("button", { name: "Confirmar entrega" }).click()

  await expect(page.getByText("Entregue", { exact: true }).first()).toBeVisible()
  await page.getByRole("tab", { name: "Pagamento e notas" }).click()
  await expect(page.getByText("Crédito parcelado")).toBeVisible()
  await expect(page.getByText(/Parcela 3\/3 · R\$ 100,01/)).toBeVisible()
  await expect(page.getByTestId("order-open")).toHaveText("R$ 300,01")
  await page.getByRole("tab", { name: "Histórico" }).click()
  await expect(page.getByText(/Pronto → Entregue|Entregue/).first()).toBeVisible()

  // aparece no histórico do veículo
  await page.goto("/veiculos/detalhe/?id=veh-1")
  await expect(page.getByRole("cell", { name: "#3" })).toBeVisible()
})

test("recusa e volta para orçamento; admin cancela OS em execução", async ({ page }) => {
  await login(page, USERS.admin, "/ordens/")
  await openNewOrderForGol(page)
  await page.getByRole("button", { name: "Recusar" }).click()
  const dialog = page.getByRole("dialog")
  await dialog.getByLabel("Motivo").fill("Achou caro")
  await dialog.getByRole("button", { name: "Recusar" }).click()
  await expect(page.getByText("Motivo: Achou caro")).toBeVisible()
  await page.getByRole("button", { name: "Voltar para orçamento" }).click()
  await expect(page.getByRole("button", { name: "Aprovar" })).toBeVisible()

  await page.goto("/ordens/detalhe/?id=os-2")
  await page.getByRole("button", { name: "Cancelar" }).click()
  await dialog.getByLabel("Motivo").fill("Cliente desistiu")
  await dialog.getByRole("button", { name: "Cancelar OS" }).click()
  await expect(page.getByText("Motivo: Cliente desistiu")).toBeVisible()
})

test("impressão do orçamento", async ({ page }) => {
  await login(page, USERS.atendente)
  await page.goto("/ordens/imprimir/?id=os-1")
  await expect(page.getByText(/Ordem de serviço nº 1/)).toBeVisible()
  await expect(page.getByText("Revisão completa")).toBeVisible()
})
