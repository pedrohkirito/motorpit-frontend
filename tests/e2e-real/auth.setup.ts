import { expect, test as setup } from "@playwright/test"
import { ADMIN } from "./env"

setup("entra como admin e guarda a sessão", async ({ page }) => {
  await page.goto("/login/")
  await page.getByLabel("E-mail").fill(ADMIN.email)
  await page.getByLabel("Senha").fill(ADMIN.password)
  await page.getByRole("button", { name: "Entrar" }).click()
  await expect(page.getByRole("navigation", { name: "Menu principal" })).toBeVisible()
  await page.context().storageState({ path: "test-results/.auth/admin.json" })
})
