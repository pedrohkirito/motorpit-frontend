import { describe, expect, it, vi } from "vitest"
import { screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { settingsApi } from "@/features/settings/api"
import { workshopSchema } from "@/features/settings/workshop-form"
import { userSchema } from "@/features/settings/users-team"
import { paymentMethodSchema } from "@/features/settings/payment-methods"
import { ChecklistEditor, moveItem } from "@/features/settings/checklist-editor"
import { RequirePermission } from "@/components/domain/require-permission"
import { uploadFile } from "@/features/files/upload"
import { lookupCep } from "@/lib/cep"
import { loginAs, renderWithClient } from "./utils"

vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: vi.fn() }),
  usePathname: () => "/",
}))

describe("API de configurações (simulada)", () => {
  it("exige login e permissão", async () => {
    await expect(settingsApi.workshop()).rejects.toMatchObject({ status: 401 })
    loginAs("atendente")
    await expect(settingsApi.updateWorkshop({ name: "X" })).rejects.toMatchObject({ status: 403 })
    await expect(settingsApi.users()).rejects.toMatchObject({ code: "SEM_PERMISSAO" })
  })

  it("Admin edita oficina, usuários, equipe, formas e categorias", async () => {
    loginAs("admin")
    expect((await settingsApi.updateWorkshop({ name: "Nova" })).name).toBe("Nova")
    const u = await settingsApi.createUser({
      name: "Bia",
      email: "bia@x.com",
      role: "ATENDENTE",
      password: "12345678",
    })
    await expect(
      settingsApi.createUser({
        name: "B",
        email: "bia@x.com",
        role: "ATENDENTE",
        password: "12345678",
      }),
    ).rejects.toMatchObject({ status: 409 })
    expect((await settingsApi.deactivateUser(u.id)).active).toBe(false)
    expect((await settingsApi.activateUser(u.id)).active).toBe(true)
    expect((await settingsApi.updateUser(u.id, { role: "ADMIN" })).role).toBe("ADMIN")
    const m = await settingsApi.createTeamMember({ name: "Zé", role: "Mecânico" })
    expect((await settingsApi.updateTeamMember(m.id, { active: false })).active).toBe(false)
    const pm = await settingsApi.createPaymentMethod({
      name: "Vale",
      allowsInstallments: false,
      settlesImmediately: true,
      receivingDays: null,
      active: true,
    })
    expect((await settingsApi.paymentMethods()).data.some((x) => x.id === pm.id)).toBe(true)
    await settingsApi.createCategory({ name: "Marketing", type: "DESPESA", active: true })
    expect((await settingsApi.categories()).data.map((c) => c.name)).toContain("Marketing")
  })

  it("faz upload por URL pré-assinada", async () => {
    loginAs("admin")
    const key = await uploadFile(new Blob(["x"], { type: "image/png" }), "company_logo")
    expect(key).toMatch(/^companies\/company-1\/company_logo\//)
    await expect(
      uploadFile(new Blob([new Uint8Array(9 * 1024 * 1024)]), "company_logo"),
    ).rejects.toThrow(/8 MB/)
  })

  it("busca CEP", async () => {
    expect(await lookupCep("88117-000")).toMatchObject({ city: "São José", state: "SC" })
    expect(await lookupCep("00000000")).toBeNull()
    expect(await lookupCep("123")).toBeNull()
  })
})

describe("schemas de configurações", () => {
  const base = {
    name: "Oficina",
    legalName: "",
    cnpj: "",
    phone: "",
    email: "",
    address: {
      zipCode: "",
      street: "",
      number: "",
      complement: "",
      district: "",
      city: "",
      state: "",
    },
    quoteValidityDays: "7",
    defaultMarginPercent: "40",
  }
  it("valida oficina", () => {
    expect(workshopSchema.safeParse(base).success).toBe(true)
    expect(workshopSchema.safeParse({ ...base, cnpj: "11.222.333/0001-80" }).success).toBe(false)
    expect(workshopSchema.safeParse({ ...base, quoteValidityDays: "0" }).success).toBe(false)
  })
  it("exige senha só ao criar usuário", () => {
    const u = { name: "Ana", email: "a@b.com", role: "ATENDENTE" as const, password: "" }
    expect(userSchema(true).safeParse(u).success).toBe(false)
    expect(userSchema(false).safeParse(u).success).toBe(true)
  })
  it("valida prazo da forma de pagamento", () => {
    const pm = {
      name: "Pix",
      allowsInstallments: false,
      settlesImmediately: true,
      receivingDays: "x",
    }
    expect(paymentMethodSchema.safeParse(pm).success).toBe(false)
    expect(paymentMethodSchema.safeParse({ ...pm, receivingDays: "" }).success).toBe(true)
  })
})

describe("checklist", () => {
  it("reordena itens", () => {
    expect(moveItem(["a", "b", "c"], 0, 1)).toEqual(["b", "a", "c"])
    expect(moveItem(["a", "b"], 0, -1)).toEqual(["a", "b"])
  })

  it("edita e salva o modelo", async () => {
    loginAs("admin")
    renderWithClient(<ChecklistEditor />)
    expect(await screen.findByDisplayValue("Lataria")).toBeInTheDocument()
    await userEvent.type(screen.getByLabelText("Novo item"), "Estepe extra")
    await userEvent.click(screen.getByRole("button", { name: "Adicionar" }))
    await userEvent.click(screen.getAllByRole("button", { name: "Remover" })[0]!)
    await userEvent.click(screen.getByRole("button", { name: "Salvar checklist" }))
    await waitFor(async () => {
      const t = await settingsApi.checklistTemplate()
      expect(t.items.map((i) => i.label)).toContain("Estepe extra")
      expect(t.items.map((i) => i.label)).not.toContain("Lataria")
    })
  })
})

describe("RequirePermission", () => {
  it("bloqueia Atendente", async () => {
    loginAs("atendente")
    renderWithClient(
      <RequirePermission permission="config.editar">
        <p>secreto</p>
      </RequirePermission>,
    )
    expect(await screen.findByText("Sem permissão")).toBeInTheDocument()
    expect(screen.queryByText("secreto")).not.toBeInTheDocument()
  })
})
