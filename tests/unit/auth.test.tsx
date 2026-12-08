import { describe, expect, it, vi } from "vitest"
import { screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { hasPermission, permissionsFor, PERMISSIONS } from "@/lib/permissions"
import { loginUrl, safeNext } from "@/features/auth/hooks"
import { authApi } from "@/features/auth/api"
import { LoginForm } from "@/features/auth/login-form"
import { changePasswordSchema } from "@/features/auth/change-password-dialog"
import { resetSchema } from "@/features/auth/reset-password-form"
import { MOCK_RESET_TOKEN } from "@/mocks/handlers/auth"
import { MOCK_USERS } from "@/mocks/seed"
import { loginAs, renderWithClient } from "./utils"

const replace = vi.fn()
let search = new URLSearchParams()
vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace, push: vi.fn() }),
  useSearchParams: () => search,
  usePathname: () => "/login/",
}))

describe("permissões", () => {
  it("Admin tem tudo, Atendente não vê configurações/relatórios/custos", () => {
    expect(hasPermission({ role: "ADMIN" }, PERMISSIONS.CONFIG_EDITAR)).toBe(true)
    expect(hasPermission({ role: "ATENDENTE" }, PERMISSIONS.CONFIG_EDITAR)).toBe(false)
    expect(hasPermission({ role: "ATENDENTE" }, PERMISSIONS.RELATORIOS_VER)).toBe(false)
    expect(hasPermission(null, PERMISSIONS.CONFIG_EDITAR)).toBe(false)
  })
  it("usa a lista da API quando vier na sessão", () => {
    expect(permissionsFor("ATENDENTE", ["os.cancelar"])).toEqual(["os.cancelar"])
    expect(hasPermission({ role: "ATENDENTE", permissions: ["os.cancelar"] }, "os.cancelar")).toBe(
      true,
    )
  })
})

describe("redirecionamento", () => {
  it("só aceita caminhos internos", () => {
    expect(safeNext("/clientes/")).toBe("/clientes/")
    expect(safeNext("//evil.com")).toBe("/inicio/")
    expect(safeNext("https://evil.com")).toBe("/inicio/")
    expect(safeNext("/login/?next=x")).toBe("/inicio/")
    expect(safeNext(null)).toBe("/inicio/")
    expect(loginUrl("/ordens/detalhe/?id=1")).toBe("/login/?next=%2Fordens%2Fdetalhe%2F%3Fid%3D1")
  })
})

describe("API de autenticação (simulada)", () => {
  it("login, sessão e logout", async () => {
    await expect(authApi.session()).rejects.toMatchObject({ status: 401 })
    const s = await authApi.login(MOCK_USERS.admin)
    expect(s.role).toBe("ADMIN")
    await expect(authApi.session()).resolves.toMatchObject({
      user: { email: MOCK_USERS.admin.email },
    })
    await authApi.logout()
    await expect(authApi.session()).rejects.toMatchObject({ status: 401 })
  })
  it("recusa senha errada e troca senha", async () => {
    await expect(
      authApi.login({ email: MOCK_USERS.admin.email, password: "x" }),
    ).rejects.toMatchObject({ code: "CREDENCIAIS_INVALIDAS" })
    loginAs("admin")
    await expect(authApi.changePassword("errada", "novasenha1")).rejects.toMatchObject({
      status: 422,
    })
    await authApi.changePassword(MOCK_USERS.admin.password, "novasenha1")
    await expect(
      authApi.login({ email: MOCK_USERS.admin.email, password: "novasenha1" }),
    ).resolves.toBeTruthy()
  })
  it("recuperação de senha", async () => {
    await expect(authApi.forgotPassword("qualquer@x.com")).resolves.toBeUndefined()
    await expect(authApi.resetPassword("ruim", "12345678")).rejects.toMatchObject({ status: 422 })
    await expect(authApi.resetPassword(MOCK_RESET_TOKEN, "12345678")).resolves.toBeUndefined()
  })
})

describe("schemas", () => {
  it("confere confirmação de senha", () => {
    expect(
      changePasswordSchema.safeParse({
        currentPassword: "a",
        newPassword: "12345678",
        confirm: "x",
      }).success,
    ).toBe(false)
    expect(resetSchema.safeParse({ password: "12345678", confirm: "12345678" }).success).toBe(true)
    expect(resetSchema.safeParse({ password: "123", confirm: "123" }).success).toBe(false)
  })
})

describe("LoginForm", () => {
  it("valida, mostra erro da API e redireciona para ?next", async () => {
    search = new URLSearchParams("next=/configuracoes/oficina/")
    renderWithClient(<LoginForm />)
    await userEvent.click(screen.getByRole("button", { name: "Entrar" }))
    expect(await screen.findByText("Informe um e-mail válido")).toBeInTheDocument()

    await userEvent.type(screen.getByLabelText("E-mail"), MOCK_USERS.admin.email)
    await userEvent.type(screen.getByLabelText("Senha"), "errada")
    await userEvent.click(screen.getByRole("button", { name: "Entrar" }))
    expect(await screen.findByText("E-mail ou senha incorretos.")).toBeInTheDocument()

    await userEvent.clear(screen.getByLabelText("Senha"))
    await userEvent.type(screen.getByLabelText("Senha"), MOCK_USERS.admin.password)
    await userEvent.click(screen.getByRole("button", { name: "Entrar" }))
    await waitFor(() => expect(replace).toHaveBeenCalledWith("/configuracoes/oficina/"))
  })
})
