import { describe, expect, it, vi } from "vitest"
import { render, screen } from "@testing-library/react"
import { Home, Settings } from "lucide-react"
import { AppShell, visibleNavigation } from "@/components/domain/app-shell"
import { isActive } from "@/lib/navigation"

vi.mock("next/navigation", () => ({ usePathname: () => "/inicio/" }))

describe("AppShell", () => {
  it("mostra o menu e marca a página atual", () => {
    render(
      <AppShell companyName="Oficina Teste" header={<span>topo</span>}>
        <p>conteúdo</p>
      </AppShell>,
    )
    expect(screen.getByRole("navigation", { name: "Menu principal" })).toBeInTheDocument()
    expect(screen.getByRole("link", { name: /Início/ })).toHaveAttribute("aria-current", "page")
    expect(screen.getByText("Oficina Teste")).toBeInTheDocument()
    expect(screen.getByText("conteúdo")).toBeInTheDocument()
  })

  it("filtra itens por permissão", () => {
    const groups = [
      {
        items: [
          { label: "Início", href: "/inicio/", icon: Home },
          {
            label: "Configurações",
            href: "/configuracoes/",
            icon: Settings,
            permission: "config.editar",
          },
        ],
      },
      {
        label: "Admin",
        items: [{ label: "Só admin", href: "/x/", icon: Settings, permission: "config.editar" }],
      },
    ]
    const visible = visibleNavigation(groups, () => false)
    expect(visible).toHaveLength(1)
    expect(visible[0]?.items.map((i) => i.label)).toEqual(["Início"])
  })

  it("detecta rota ativa com ou sem barra final", () => {
    expect(isActive("/clientes/detalhe/", "/clientes/")).toBe(true)
    expect(isActive("/clientes", "/clientes/")).toBe(true)
    expect(isActive("/inicio/", "/clientes/")).toBe(false)
  })
})
