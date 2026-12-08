import { expect, test } from "@playwright/test"
import { login, logout, USERS } from "./helpers"

test("cancela NFS-e pela lista, reemite pela OS e vê pendência da NF-e", async ({ page }) => {
  await login(page, USERS.admin, "/fiscal/notas/")
  const table = page.getByRole("table", { name: "Notas fiscais" })
  const row = table.getByRole("row", { name: /#1/ })
  await expect(row).toContainText("Autorizada")
  await row.getByRole("button", { name: "Cancelar nota" }).click()
  const dialog = page.getByRole("dialog")
  const confirm = dialog.getByRole("button", { name: "Cancelar nota" })
  await dialog.getByLabel("Justificativa").fill("curta")
  await expect(confirm).toBeDisabled()
  await dialog.getByLabel("Justificativa").fill("Serviço lançado com valor errado")
  await confirm.click()
  await expect(row).toContainText("Cancelada")

  await page.goto("/ordens/detalhe/?id=os-1")
  await page.getByRole("tab", { name: "Pagamento e notas" }).click()
  const nfse = page.getByTestId("fiscal-NFSE")
  await nfse.getByRole("button", { name: "Pré-visualizar e emitir" }).click()
  const preview = page.getByRole("dialog")
  await expect(preview).toContainText("homologação")
  await preview.getByRole("button", { name: "Emitir NFS-e" }).click()
  await expect(nfse.getByText("Autorizada")).toBeVisible({ timeout: 10_000 })

  const nfe = page.getByTestId("fiscal-NFE")
  await nfe.getByRole("button", { name: "Pré-visualizar e emitir" }).click()
  await expect(page.getByRole("list", { name: "Pendências" })).toContainText("sem endereço")
  await expect(page.getByRole("dialog").getByRole("button", { name: "Emitir NF-e" })).toBeDisabled()
})

test("atendente não vê a configuração fiscal; admin salva", async ({ page }) => {
  await login(page, USERS.atendente, "/inicio/")
  await expect(page.getByRole("link", { name: "Configuração fiscal" })).toHaveCount(0)
  await logout(page)
  await login(page, USERS.admin, "/fiscal/configuracoes/")
  await page.getByLabel("Código do serviço (LC 116)").fill("14.02")
  await page.getByRole("button", { name: "Salvar configuração" }).click()
  await expect(page.getByText("Configuração fiscal salva.")).toBeVisible()
})
