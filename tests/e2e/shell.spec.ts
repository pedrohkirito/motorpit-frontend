import { expect, test } from "@playwright/test"
import { login } from "./helpers"

test("sem login, a raiz leva para o login e depois para o início", async ({ page }) => {
  await page.goto("/")
  await expect(page).toHaveURL(/\/login\/\?next=/)
  await login(page)
  await expect(page.getByRole("heading", { name: "Início" })).toBeVisible()
})

test("rota inexistente mostra a página 404", async ({ page }) => {
  await page.goto("/nao-existe/")
  await expect(page.getByRole("heading", { name: "Página não encontrada" })).toBeVisible()
})
