"use client"

import { useRouter } from "next/navigation"
import { DataTable } from "@/components/domain/data-table"
import { StatusBadge } from "@/components/domain/status-badge"
import type { OrderHistoryItem } from "@/features/customers/types"
import { formatDate, formatNumber, formatPlate } from "@/lib/format"
import { formatCents } from "@/lib/money"

export function OrderHistoryTable({
  orders,
  loading,
  showPlate = true,
}: {
  orders?: OrderHistoryItem[]
  loading?: boolean
  showPlate?: boolean
}) {
  const router = useRouter()
  return (
    <DataTable
      aria-label="Histórico de OS"
      rows={orders}
      loading={loading}
      rowKey={(o) => o.id}
      onRowClick={(o) => router.push(`/ordens/detalhe/?id=${o.id}`)}
      empty="Nenhuma OS ainda."
      columns={[
        { key: "number", header: "OS", cell: (o) => `#${o.number}` },
        { key: "date", header: "Data", cell: (o) => formatDate(o.deliveredAt ?? o.openedAt) },
        ...(showPlate
          ? [{ key: "plate", header: "Placa", cell: (o: OrderHistoryItem) => formatPlate(o.plate) }]
          : []),
        { key: "km", header: "Km", cell: (o) => formatNumber(o.mileage) },
        {
          key: "summary",
          header: "Serviços",
          cell: (o) => <span className="line-clamp-1">{o.summary || "—"}</span>,
        },
        { key: "status", header: "Status", cell: (o) => <StatusBadge status={o.status} /> },
        { key: "total", header: "Total", align: "right", cell: (o) => formatCents(o.totalCents) },
      ]}
    />
  )
}
