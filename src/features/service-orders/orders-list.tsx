"use client"

import { useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { Plus } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { PageHeader } from "@/components/domain/page-header"
import { DataTable } from "@/components/domain/data-table"
import {
  StatusBadge,
  ORDER_STATUS_LABELS,
  type OrderStatus,
} from "@/components/domain/status-badge"
import { ErrorState } from "@/components/domain/states"
import { useOrders } from "@/features/service-orders/hooks"
import { IN_SHOP_STATUSES } from "@/features/service-orders/status"
import { MechanicSelect } from "@/features/service-orders/mechanic-select"
import { useDebounced } from "@/features/customers/hooks"
import { formatDate, formatPlate } from "@/lib/format"
import { formatCents } from "@/lib/money"
import { cn } from "@/lib/utils"

/** Filtros rápidos: "Na oficina" é a visão dos carros no pátio. */
export const STATUS_FILTERS: { key: string; label: string; statuses: OrderStatus[] }[] = [
  { key: "oficina", label: "Na oficina", statuses: IN_SHOP_STATUSES },
  ...(Object.keys(ORDER_STATUS_LABELS) as OrderStatus[]).map((s) => ({
    key: s,
    label: ORDER_STATUS_LABELS[s],
    statuses: [s],
  })),
  { key: "todas", label: "Todas", statuses: [] },
]

export function OrdersList() {
  const router = useRouter()
  const [filter, setFilter] = useState("oficina")
  const [q, setQ] = useState("")
  const [from, setFrom] = useState("")
  const [to, setTo] = useState("")
  const [mechanicId, setMechanicId] = useState<string | null>(null)
  const [page, setPage] = useState(1)
  const term = useDebounced(q)
  const statuses = STATUS_FILTERS.find((f) => f.key === filter)?.statuses ?? []
  const { data, isPending, error } = useOrders({
    status: statuses,
    q: term,
    from,
    to,
    mechanicId: mechanicId ?? undefined,
    page,
  })
  const reset = () => setPage(1)

  return (
    <>
      <PageHeader
        title="Ordens de serviço"
        description="Carros na oficina, orçamentos e histórico"
        actions={
          <Button asChild>
            <Link href="/ordens/nova/">
              <Plus /> Nova OS
            </Link>
          </Button>
        }
      />
      <div role="tablist" aria-label="Filtrar por status" className="mb-3 flex flex-wrap gap-1">
        {STATUS_FILTERS.map((f) => (
          <button
            key={f.key}
            role="tab"
            aria-selected={filter === f.key}
            onClick={() => {
              setFilter(f.key)
              reset()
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
      <div className="mb-3 grid grid-cols-1 gap-3 sm:grid-cols-[2fr_1fr_1fr_1.5fr]">
        <div className="grid gap-1">
          <Label htmlFor="os-q">Busca</Label>
          <Input
            id="os-q"
            placeholder="Número, cliente ou placa"
            value={q}
            onChange={(e) => (setQ(e.target.value), reset())}
          />
        </div>
        <div className="grid gap-1">
          <Label htmlFor="os-from">De</Label>
          <Input
            id="os-from"
            type="date"
            value={from}
            onChange={(e) => (setFrom(e.target.value), reset())}
          />
        </div>
        <div className="grid gap-1">
          <Label htmlFor="os-to">Até</Label>
          <Input
            id="os-to"
            type="date"
            value={to}
            onChange={(e) => (setTo(e.target.value), reset())}
          />
        </div>
        <div className="grid gap-1">
          <Label htmlFor="os-mech">Mecânico</Label>
          <MechanicSelect
            id="os-mech"
            allowAll
            value={mechanicId}
            onChange={(v) => (setMechanicId(v), reset())}
          />
        </div>
      </div>
      {error ? <ErrorState error={error} /> : null}
      <DataTable
        aria-label="Ordens de serviço"
        rows={data?.data}
        loading={isPending}
        rowKey={(o) => o.id}
        onRowClick={(o) => router.push(`/ordens/detalhe/?id=${o.id}`)}
        empty="Nenhuma OS com estes filtros."
        pagination={
          data
            ? { page: data.page, pageSize: data.pageSize, total: data.total, onPageChange: setPage }
            : undefined
        }
        columns={[
          {
            key: "number",
            header: "OS",
            cell: (o) => <span className="font-medium">#{o.number}</span>,
          },
          { key: "date", header: "Abertura", cell: (o) => formatDate(o.openedAt) },
          { key: "customer", header: "Cliente", cell: (o) => o.customerName },
          {
            key: "vehicle",
            header: "Veículo",
            cell: (o) => (
              <>
                <span className="font-mono">{formatPlate(o.plate)}</span>{" "}
                <span className="text-muted-foreground">{o.vehicleDescription}</span>
              </>
            ),
          },
          { key: "mech", header: "Mecânico", cell: (o) => o.mechanicName ?? "—" },
          { key: "status", header: "Status", cell: (o) => <StatusBadge status={o.status} /> },
          { key: "total", header: "Total", align: "right", cell: (o) => formatCents(o.totalCents) },
        ]}
      />
    </>
  )
}
