import { describe, expect, it, vi } from "vitest"
import { screen, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { UsersAndTeam } from "@/features/settings/users-team"
import { Categories } from "@/features/settings/categories"
import { PaymentMethods } from "@/features/settings/payment-methods"
import { WorkshopForm } from "@/features/settings/workshop-form"
import { AuthGuard } from "@/features/auth/auth-guard"
import { UserMenu } from "@/features/auth/user-menu"
import { SubNav } from "@/components/domain/sub-nav"
import { PageHeader } from "@/components/domain/page-header"
import { db } from "@/mocks/db"
import { loginAs, renderWithClient } from "./utils"

const replace = vi.fn()
vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace, push: vi.fn() }),
  usePathname: () => "/configuracoes/oficina/",
  useSearchParams: () => new URLSearchParams(),
}))

describe("Usuários e equipe", () => {
  it("cria usuário e desativa membro da equipe", async () => {
    loginAs("admin")
    renderWithClient(<UsersAndTeam />)
    expect(
      await screen.findByText("ana atendente".replace(/\b\w/g, (c) => c.toUpperCase())),
    ).toBeInTheDocument()
    await userEvent.click(screen.getByRole("button", { name: "Novo usuário" }))
    const dialog = await screen.findByRole("dialog")
    await userEvent.type(within(dialog).getByLabelText("Nome"), "Rita")
    await userEvent.type(within(dialog).getByLabelText("E-mail (login)"), "rita@x.com")
    await userEvent.type(within(dialog).getByLabelText("Senha inicial"), "12345678")
    await userEvent.click(within(dialog).getByRole("button", { name: "Salvar" }))
    expect(await screen.findByText("rita@x.com")).toBeInTheDocument()

    const row = screen.getByText("João Mecânico").closest("tr")!
    await userEvent.click(within(row).getByRole("button", { name: "Desativar" }))
    await waitFor(() => expect(db().teamMembers.find((m) => m.id === "tm-1")?.active).toBe(false))

    await userEvent.click(screen.getByRole("button", { name: "Novo membro da equipe" }))
    const d2 = await screen.findByRole("dialog")
    await userEvent.type(within(d2).getByLabelText("Nome"), "Paulo")
    await userEvent.click(within(d2).getByRole("button", { name: "Salvar" }))
    expect(await screen.findByText("Paulo")).toBeInTheDocument()
  })
})

describe("Categorias e formas de pagamento", () => {
  it("adiciona categoria", async () => {
    loginAs("admin")
    renderWithClient(<Categories />)
    await screen.findByText("Aluguel")
    await userEvent.type(screen.getByLabelText("Nome da categoria"), "Marketing")
    await userEvent.click(screen.getByRole("button", { name: "Adicionar" }))
    expect(await screen.findByText("Marketing")).toBeInTheDocument()
    const row = screen.getByText("Aluguel").closest("tr")!
    await userEvent.click(within(row).getByRole("button", { name: "Desativar" }))
    await waitFor(() => expect(within(row).getByText("Inativo")).toBeInTheDocument())
  })

  it("cria forma de pagamento", async () => {
    loginAs("admin")
    renderWithClient(<PaymentMethods />)
    await screen.findByText("Pix")
    await userEvent.click(screen.getByRole("button", { name: "Nova forma de pagamento" }))
    const dialog = await screen.findByRole("dialog")
    await userEvent.type(within(dialog).getByLabelText("Nome"), "Vale")
    await userEvent.click(within(dialog).getByLabelText(/Liquida na hora/))
    await userEvent.click(within(dialog).getByRole("button", { name: "Salvar" }))
    expect(await screen.findByText("Vale")).toBeInTheDocument()
  })
})

describe("Dados da oficina", () => {
  it("carrega e salva", async () => {
    loginAs("admin")
    renderWithClient(<WorkshopForm />)
    const name = await screen.findByLabelText("Nome da oficina")
    expect(screen.getByLabelText("CNPJ")).toHaveValue("11.222.333/0001-81")
    await userEvent.clear(name)
    await userEvent.type(name, "Auto Center")
    await userEvent.clear(screen.getByLabelText("Telefone"))
    await userEvent.type(screen.getByLabelText("Telefone"), "48988887777")
    expect(screen.getByLabelText("Telefone")).toHaveValue("(48) 98888-7777")
    await userEvent.click(screen.getByRole("button", { name: "Salvar dados da oficina" }))
    await waitFor(() => expect(db().workshop.name).toBe("Auto Center"))
    expect(db().workshop.phone).toBe("48988887777")
  })
})

describe("AuthGuard e menu do usuário", () => {
  it("sem sessão redireciona para o login", async () => {
    renderWithClient(
      <AuthGuard>
        <p>privado</p>
      </AuthGuard>,
    )
    await waitFor(() =>
      expect(replace).toHaveBeenCalledWith(expect.stringMatching(/^\/login\/\?next=/)),
    )
    expect(screen.queryByText("privado")).not.toBeInTheDocument()
  })

  it("com sessão mostra o conteúdo e permite sair", async () => {
    loginAs("admin")
    renderWithClient(
      <AuthGuard>
        <UserMenu />
      </AuthGuard>,
    )
    await userEvent.click(await screen.findByRole("button", { name: "Menu do usuário" }))
    await userEvent.click(await screen.findByRole("menuitem", { name: /Sair/ }))
    await waitFor(() => expect(db().sessionUserId).toBeNull())
  })
})

describe("componentes de layout", () => {
  it("SubNav marca a seção atual e PageHeader mostra ações", () => {
    renderWithClient(
      <>
        <PageHeader title="Título" description="desc" actions={<button>Ação</button>} />
        <SubNav
          label="Seções"
          items={[
            { label: "Oficina", href: "/configuracoes/oficina/" },
            { label: "Outra", href: "/x/" },
          ]}
        />
      </>,
    )
    expect(screen.getByRole("link", { name: "Oficina" })).toHaveAttribute("aria-current", "page")
    expect(screen.getByRole("button", { name: "Ação" })).toBeInTheDocument()
  })
})
