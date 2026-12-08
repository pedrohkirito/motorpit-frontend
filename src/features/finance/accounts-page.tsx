"use client"

import { useState } from "react"
import Link from "next/link"
import { Plus } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { PageHeader } from "@/components/domain/page-header"
import { DataTable } from "@/components/domain/data-table"
import { ErrorState } from "@/components/domain/states"
import { useAccounts } from "@/features/finance/hooks"
import { AccountSheet } from "@/features/finance/account-sheet"
import { AccountStatusBadge } from "@/features/finance/account-status-badge"
import { NewAccountDialog } from "@/features/finance/new-account-dialog"
import type { AccountKind } from "@/features/finance/types"
import { useDebounced } from "@/features/customers/hooks"
import { formatDate } from "@/lib/format"
import { formatCents } from "@/lib/money"
import { cn } from "@/lib/utils"

type FilterKey = "abertas" | "vencidas" | "pagas" | "canceladas" | "todas"

export function accountFilters(kind: AccountKind): {
  key: FilterKey
  label: string
  status?: string[]
  overdue?: boolean
}[] {
  return [
    { key: "abertas", label: "Em aberto", status: ["ABERTA", "PARCIAL"] },
    { key: "vencidas", label: "Vencidas", status: ["ABERTA", "PARCIAL"], overdue: true },
    {
      key: "pagas",
      label: kind === "receivables" ? "Recebidas" : "Pagas",
      status: [kind === "receivables" ? "RECEBIDA" : "PAGA"],
    },
    { key: "canceladas", label: "Canceladas", status: ["CANCELADA"] },
    { key: "todas", label: "Todas" },
  ]
}

export function AccountsPage({ kind }: { kind: AccountKind }) {
  const filters = accountFilters(kind)
  const [filter, setFilter] = useState<FilterKey>("abertas")
  const [q, setQ] = useState("")
  const [dueFrom, setDueFrom] = useState("")
  const [dueTo, setDueTo] = useState("")
  const [page, setPage] = useState(1)
  const [selected, setSelected] = useState<string | null>(null)
  const [creating, setCreating] = useState(false)
  const term = useDebounced(q)
  const f = filters.find((x) => x.key === filter)!
  const { data, isPending, error } = useAccounts(kind, {
    status: f.status,
    overdue: f.overdue,
    q: term,
    dueFrom,
    dueTo,
    page,
  })
  const isRec = kind === "receivables"

  return (
    <>
      <PageHeader
        title={isRec ? "Contas a receber" : "Contas a pagar"}
        description={
          isRec
            ? "Geradas na entrega da OS; lançamentos avulsos também"
            : "Geradas pelas compras; despesas fixas lançadas aqui"
        }
        actions={
          <Button onClick={() => setCreating(true)}>
            <Plus /> Nova conta
          </Button>
        }
      />
      <div className="mb-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
        {[
          { label: "Em aberto", value: data?.summary.openCents, cls: "" },
          { label: "Vencido", value: data?.summary.overdueCents, cls: "text-destructive" },
          {
            label: isRec ? "Recebido" : "Pago",
            value: data?.summary.paidCents,
            cls: "text-emerald-700",
          },
        ].map((c) => (
          <Card key={c.label} className="py-3">
            <CardContent>
              <div className="text-muted-foreground text-xs">{c.label} (filtro atual)</div>
              <div
                className={cn("text-xl font-semibold tabular-nums", c.cls)}
                data-testid={`summary-${c.label}`}
              >
                {c.value == null ? "—" : formatCents(c.value)}
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
      <div role="tablist" aria-label="Filtrar contas" className="mb-3 flex flex-wrap gap-1">
        {filters.map((x) => (
          <button
            key={x.key}
            role="tab"
            aria-selected={filter === x.key}
            onClick={() => {
              setFilter(x.key)
              setPage(1)
            }}
            className={cn(
              "rounded-full border px-3 py-1 text-sm",
              filter === x.key
                ? "bg-primary text-primary-foreground border-primary"
                : "hover:bg-muted",
            )}
          >
            {x.label}
          </button>
        ))}
      </div>
      <div className="mb-3 grid grid-cols-1 gap-3 sm:grid-cols-[2fr_1fr_1fr]">
        <div className="grid gap-1">
          <Label htmlFor="acc-q">Busca</Label>
          <Input
            id="acc-q"
            placeholder={
              isRec ? "Cliente, descrição ou nº da OS" : "Fornecedor, favorecido ou descrição"
            }
            value={q}
            onChange={(e) => {
              setQ(e.target.value)
              setPage(1)
            }}
          />
        </div>
        <div className="grid gap-1">
          <Label htmlFor="acc-from">Vencimento de</Label>
          <Input
            id="acc-from"
            type="date"
            value={dueFrom}
            onChange={(e) => setDueFrom(e.target.value)}
          />
        </div>
        <div className="grid gap-1">
          <Label htmlFor="acc-to">até</Label>
          <Input id="acc-to" type="date" value={dueTo} onChange={(e) => setDueTo(e.target.value)} />
        </div>
      </div>
      {error ? <ErrorState error={error} /> : null}
      <DataTable
        aria-label={isRec ? "Contas a receber" : "Contas a pagar"}
        rows={data?.data}
        loading={isPending}
        rowKey={(a) => a.id}
        onRowClick={(a) => setSelected(a.id)}
        empty="Nenhuma conta neste filtro."
        pagination={
          data
            ? { page: data.page, pageSize: data.pageSize, total: data.total, onPageChange: setPage }
            : undefined
        }
        columns={[
          {
            key: "due",
            header: "Vencimento",
            cell: (a) => (
              <span className={cn(a.overdue && "text-destructive font-medium")}>
                {formatDate(a.dueDate)}
              </span>
            ),
          },
          {
            key: "party",
            header: isRec ? "Cliente" : "Fornecedor",
            cell: (a) => a.partyName ?? "—",
          },
          { key: "desc", header: "Descrição", cell: (a) => a.description },
          {
            key: "origin",
            header: "Origem",
            cell: (a) =>
              a.serviceOrderId ? (
                <Link
                  className="text-primary hover:underline"
                  href={`/ordens/detalhe/?id=${a.serviceOrderId}`}
                  onClick={(e) => e.stopPropagation()}
                >
                  OS #{a.serviceOrderNumber}
                </Link>
              ) : a.purchaseId ? (
                "Compra"
              ) : (
                (a.categoryName ?? "Manual")
              ),
          },
          {
            key: "inst",
            header: "Parcela",
            align: "center",
            cell: (a) => `${a.installmentNumber}/${a.installmentCount}`,
          },
          {
            key: "amount",
            header: "Valor",
            align: "right",
            cell: (a) => formatCents(a.amountCents),
          },
          {
            key: "open",
            header: "Em aberto",
            align: "right",
            cell: (a) => formatCents(a.openCents),
          },
          {
            key: "status",
            header: "Situação",
            cell: (a) => <AccountStatusBadge kind={kind} account={a} />,
          },
        ]}
      />
      <AccountSheet kind={kind} accountId={selected} onClose={() => setSelected(null)} />
      {creating ? <NewAccountDialog kind={kind} open onOpenChange={setCreating} /> : null}
    </>
  )
}
