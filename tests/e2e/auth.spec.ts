import { expect, test } from "@playwright/test"
import { login, logout, USERS } from "./helpers"

test("login com senha errada mostra erro", async ({ page }) => {
  await page.goto("/login/")
  await page.getByLabel("E-mail").fill(USERS.admin.email)
  await page.getByLabel("Senha").fill("errada")
  await page.getByRole("button", { name: "Entrar" }).click()
  await expect(page.getByText("E-mail ou senha incorretos.")).toBeVisible()
})

test("Admin cria atendente; atendente entra e não vê Configurações", async ({ page }) => {
  await login(page, USERS.admin, "/configuracoes/usuarios-e-equipe/")
  await page.getByRole("button", { name: "Novo usuário" }).click()
  await page.getByLabel("Nome").fill("Rita Recepção")
  await page.getByLabel("E-mail (login)").fill("rita@oficina.com")
  await page.getByLabel("Senha inicial").fill("senha-rita-1")
  await page.getByRole("button", { name: "Salvar" }).click()
  await expect(page.getByRole("cell", { name: "rita@oficina.com" })).toBeVisible()
  await logout(page)

  await login(page, { email: "rita@oficina.com", password: "senha-rita-1" })
  await expect(page.getByRole("link", { name: "Configurações" })).toHaveCount(0)
  await page.goto("/configuracoes/oficina/")
  await expect(page.getByText("Sem permissão")).toBeVisible()
})

test("Admin edita os dados da oficina", async ({ page }) => {
  await login(page, USERS.admin, "/configuracoes/oficina/")
  await page.getByLabel("Nome da oficina").fill("Auto Center Barreiros")
  await page.getByRole("button", { name: "Salvar dados da oficina" }).click()
  await expect(page.getByText("Dados da oficina salvos.")).toBeVisible()
  await page.reload()
  await expect(page.getByLabel("Nome da oficina")).toHaveValue("Auto Center Barreiros")
})

test("esqueci e redefini a senha", async ({ page }) => {
  await page.goto("/esqueci-senha/")
  await page.getByLabel("E-mail").fill("alguem@oficina.com")
  await page.getByRole("button", { name: "Enviar link" }).click()
  await expect(page.getByText(/Se este e-mail estiver cadastrado/)).toBeVisible()
  await page.goto("/redefinir-senha/?token=token-de-teste")
  await page.getByLabel("Nova senha").fill("novasenha123")
  await page.getByLabel("Confirmar senha").fill("novasenha123")
  await page.getByRole("button", { name: "Salvar nova senha" }).click()
  await expect(page.getByText(/Senha alterada/)).toBeVisible()
})
