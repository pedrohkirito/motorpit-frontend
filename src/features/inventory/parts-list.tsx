"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { Plus } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { PageHeader } from "@/components/domain/page-header"
import { DataTable } from "@/components/domain/data-table"
import { ActiveBadge } from "@/components/domain/active-badge"
import { ErrorState } from "@/components/domain/states"
import { useParts } from "@/features/inventory/hooks"
import { PartFormDialog } from "@/features/inventory/part-form"
import { StockBalance } from "@/features/inventory/stock-badge"
import type { Part, StockAlert } from "@/features/inventory/types"
import { useDebounced } from "@/features/customers/hooks"
import { useCan } from "@/features/auth/hooks"
import { PERMISSIONS } from "@/lib/permissions"
import { formatCents } from "@/lib/money"
import { cn } from "@/lib/utils"

const FILTERS: { key: StockAlert | "all" | "inactive"; label: string }[] = [
  { key: "all", label: "Todas" },
  { key: "negative", label: "Saldo negativo" },
  { key: "low", label: "Estoque baixo" },
  { key: "inactive", label: "Inativas" },
]

export function PartsList() {
  const router = useRouter()
  const can = useCan()
  const showCost = can(PERMISSIONS.FINANCEIRO_VER_CUSTOS)
  const [q, setQ] = useState("")
  const [filter, setFilter] = useState<(typeof FILTERS)[number]["key"]>("all")
  const [page, setPage] = useState(1)
  const [creating, setCreating] = useState(false)
  const term = useDebounced(q)
  const { data, isPending, error } = useParts({
    q: term,
    alert: filter === "negative" || filter === "low" ? filter : undefined,
    active: filter !== "inactive",
    page,
  })

  return (
    <>
      <PageHeader
        title="Estoque"
        description="Peças, saldos e alertas. Saldo negativo = peça usada em OS sem compra lançada."
        actions={
          <Button onClick={() => setCreating(true)}>
            <Plus /> Nova peça
          </Button>
        }
      />
      <div className="mb-3 flex flex-wrap items-center gap-3">
        <Input
          aria-label="Buscar peças"
          placeholder="Código, descrição, marca ou código do fabricante"
          className="max-w-md"
          value={q}
          onChange={(e) => {
            setQ(e.target.value)
            setPage(1)
          }}
        />
        <div role="tablist" aria-label="Filtrar peças" className="flex gap-1">
          {FILTERS.map((f) => (
            <button
              key={f.key}
              role="tab"
              aria-selected={filter === f.key}
              onClick={() => {
                setFilter(f.key)
                setPage(1)
              }}
              className={cn(
                "rounded-full border px-3 py-1 text-sm",
                filter === f.key
                  ? "bg-primary text-primary-foreground border-primary"
                  : "hover:bg-muted",
              )}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>
      {error ? <ErrorState error={error} /> : null}
      <DataTable
        aria-label="Peças"
        rows={data?.data}
        loading={isPending}
        rowKey={(p) => p.id}
        onRowClick={(p) => router.push(`/estoque/detalhe/?id=${p.id}`)}
        empty={term ? "Nenhuma peça encontrada." : "Nenhuma peça neste filtro."}
        pagination={
          data
            ? { page: data.page, pageSize: data.pageSize, total: data.total, onPageChange: setPage }
            : undefined
        }
        columns={[
          {
            key: "code",
            header: "Código",
            cell: (p) => <span className="font-mono">{p.code}</span>,
          },
          {
            key: "desc",
            header: "Descrição",
            cell: (p) => (
              <>
                <span className="font-medium">{p.description}</span>
                {p.brand ? <span className="text-muted-foreground"> · {p.brand}</span> : null}
              </>
            ),
          },
          { key: "loc", header: "Local", cell: (p) => p.location ?? "—" },
          ...(showCost
            ? [
                {
                  key: "cost",
                  header: "Custo",
                  align: "right" as const,
                  cell: (p: Part) => formatCents(p.costCents ?? null),
                },
              ]
            : []),
          { key: "price", header: "Preço", align: "right", cell: (p) => formatCents(p.priceCents) },
          { key: "bal", header: "Saldo", cell: (p) => <StockBalance part={p} /> },
          { key: "active", header: "Situação", cell: (p) => <ActiveBadge active={p.active} /> },
        ]}
      />
      <PartFormDialog
        part={null}
        open={creating}
        onOpenChange={setCreating}
        onSaved={(p) => router.push(`/estoque/detalhe/?id=${p.id}`)}
      />
    </>
  )
}
