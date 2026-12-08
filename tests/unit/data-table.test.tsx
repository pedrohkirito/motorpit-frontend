import { describe, expect, it, vi } from "vitest"
import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { DataTable } from "@/components/domain/data-table"

type Row = { id: string; name: string }
const columns = [{ key: "name", header: "Nome", cell: (r: Row) => r.name }]

describe("DataTable", () => {
  it("renderiza linhas e clique", async () => {
    const onRowClick = vi.fn()
    render(
      <DataTable
        columns={columns}
        rows={[{ id: "1", name: "Ana" }]}
        rowKey={(r) => r.id}
        onRowClick={onRowClick}
      />,
    )
    await userEvent.click(screen.getByText("Ana"))
    expect(onRowClick).toHaveBeenCalledWith({ id: "1", name: "Ana" })
  })

  it("mostra estado vazio e carregando", () => {
    const { rerender, container } = render(
      <DataTable columns={columns} rows={undefined} rowKey={(r: Row) => r.id} loading />,
    )
    expect(container.querySelectorAll("[data-slot=skeleton]").length).toBeGreaterThan(0)
    rerender(<DataTable columns={columns} rows={[]} rowKey={(r: Row) => r.id} empty="Vazio" />)
    expect(screen.getByText("Vazio")).toBeInTheDocument()
  })

  it("pagina", async () => {
    const onPageChange = vi.fn()
    render(
      <DataTable
        columns={columns}
        rows={[{ id: "1", name: "Ana" }]}
        rowKey={(r) => r.id}
        pagination={{ page: 1, pageSize: 1, total: 3, onPageChange }}
      />,
    )
    expect(screen.getByText(/Página 1 de 3/)).toBeInTheDocument()
    expect(screen.getByRole("button", { name: "Anterior" })).toBeDisabled()
    await userEvent.click(screen.getByRole("button", { name: "Próxima" }))
    expect(onPageChange).toHaveBeenCalledWith(2)
  })
})
