import { expect, test } from "@playwright/test"
import { login } from "./helpers"

test("cadastra cliente e veículo, acha pela placa e transfere o veículo", async ({ page }) => {
  await login(page, undefined, "/clientes/")
  await page.getByRole("button", { name: "Novo cliente" }).click()
  const dialog = page.getByRole("dialog")
  await dialog.getByLabel("Nome").fill("Roberto Souza")
  await dialog.getByLabel("CPF").fill("52998224725")
  await dialog.getByLabel("Telefone / WhatsApp").fill("48977776666")
  await dialog.getByRole("button", { name: "Salvar cliente" }).click()
  await expect(page.getByRole("heading", { name: /Roberto Souza/ })).toBeVisible()
  await expect(page.getByText("529.982.247-25")).toBeVisible()

  await page.getByRole("button", { name: "Novo veículo" }).click()
  await dialog.getByLabel("Placa").fill("RST2E45")
  await dialog.getByLabel("Marca").fill("Chevrolet")
  await dialog.getByLabel("Modelo").fill("Onix")
  await dialog.getByLabel("Ano").fill("2022")
  await dialog.getByRole("button", { name: "Salvar veículo" }).click()
  await expect(page.getByRole("cell", { name: "RST-2E45" })).toBeVisible()

  // placa duplicada é recusada
  await page.getByRole("button", { name: "Novo veículo" }).click()
  await dialog.getByLabel("Placa").fill("ABC1D23")
  await dialog.getByLabel("Marca").fill("VW")
  await dialog.getByLabel("Modelo").fill("Gol")
  await dialog.getByRole("button", { name: "Salvar veículo" }).click()
  await expect(page.getByText("Já existe um veículo ativo com esta placa.")).toBeVisible()
  await dialog.getByRole("button", { name: "Cancelar" }).click()

  // busca global por placa parcial
  await page.getByLabel("Busca global").fill("2E4")
  await page.getByRole("option", { name: /RST-2E45/ }).click()
  await expect(page.getByRole("heading", { name: /RST-2E45/ })).toBeVisible()

  await page.getByRole("button", { name: "Transferir" }).click()
  await dialog.getByPlaceholder(/Buscar cliente/).fill("Maria")
  await dialog.getByRole("option", { name: /Maria da Silva/ }).click()
  await dialog.getByRole("button", { name: /Transferir para Maria/ }).click()
  await expect(page.getByText("Dono atual: Maria da Silva", { exact: true })).toBeVisible()
  await expect(page.getByRole("list", { name: "Histórico de donos" })).toContainText(
    "Roberto Souza",
  )
})
