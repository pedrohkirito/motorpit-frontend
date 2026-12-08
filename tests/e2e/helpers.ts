import { expect, type Page } from "@playwright/test"

export const USERS = {
  admin: { email: "admin@oficina.com", password: "motorpit123" },
  atendente: { email: "atendente@oficina.com", password: "motorpit123" },
}

export async function login(
  page: Page,
  who: { email: string; password: string } = USERS.admin,
  path = "/inicio/",
) {
  await page.goto(`/login/?next=${encodeURIComponent(path)}`)
  await page.getByLabel("E-mail").fill(who.email)
  await page.getByLabel("Senha").fill(who.password)
  await page.getByRole("button", { name: "Entrar" }).click()
  await expect(page.getByRole("navigation", { name: "Menu principal" })).toBeVisible()
}

export async function logout(page: Page) {
  await page.getByRole("button", { name: "Menu do usuário" }).click()
  await page.getByRole("menuitem", { name: "Sair" }).click()
  await expect(page).toHaveURL(/\/login\//)
}
