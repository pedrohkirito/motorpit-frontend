import { expect, test } from "@playwright/test"

test("abre o app e mostra o menu principal", async ({ page }) => {
  await page.goto("/")
  await expect(page).toHaveURL(/\/inicio\/$/)
  await expect(page.getByRole("heading", { name: "Início" })).toBeVisible()
  await expect(page.getByRole("navigation", { name: "Menu principal" })).toBeVisible()
})

test("rota inexistente mostra a página 404", async ({ page }) => {
  await page.goto("/nao-existe/")
  await expect(page.getByRole("heading", { name: "Página não encontrada" })).toBeVisible()
})
