import { expect, test } from "@playwright/test"
import { login, logout, USERS } from "./helpers"

test("painel, relatórios e exportação CSV pelo admin; atendente não vê números", async ({
  page,
}) => {
  await login(page, USERS.admin, "/inicio/")
  await expect(page.getByText("Faturamento do mês")).toBeVisible()
  await expect(page.getByRole("list", { name: "OS por status" })).toBeVisible()

  await page.getByRole("link", { name: "Relatórios" }).first().click()
  await expect(page.getByRole("table", { name: "Faturamento por período" })).toBeVisible()
  await page.getByLabel("De").fill("2026-10-01")
  await page.getByLabel("Até").fill("2026-10-31")
  await expect(page.getByRole("table", { name: "Faturamento por período" })).toContainText(
    "06/10/2026",
  )
  const download = page.waitForEvent("download")
  await page.getByRole("button", { name: "Exportar CSV" }).click()
  expect((await download).suggestedFilename()).toBe("faturamento-2026-10-01-2026-10-31.csv")

  await page.getByRole("tab", { name: "Lucro por OS" }).click()
  await expect(page.getByRole("table", { name: "Lucro por OS" })).toContainText("#1")

  await logout(page)
  await login(page, USERS.atendente, "/inicio/")
  await expect(page.getByText("A receber (7 dias)")).toBeVisible()
  await expect(page.getByText("Faturamento do mês")).toHaveCount(0)
  await expect(page.getByRole("link", { name: "Relatórios" })).toHaveCount(0)
})
