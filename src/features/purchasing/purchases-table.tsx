"use client"

import { useRouter } from "next/navigation"
import { DataTable } from "@/components/domain/data-table"
import type { Page } from "@/lib/api/client"
import type { PurchaseSummary } from "@/features/purchasing/types"
import { formatDate } from "@/lib/format"
import { formatCents } from "@/lib/money"

export function PurchasesTable({
  data,
  loading,
  onPageChange,
  hideSupplier,
}: {
  data: Page<PurchaseSummary> | undefined
  loading: boolean
  onPageChange: (p: number) => void
  hideSupplier?: boolean
}) {
  const router = useRouter()
  return (
    <DataTable
      aria-label="Compras"
      rows={data?.data}
      loading={loading}
      rowKey={(p) => p.id}
      onRowClick={(p) => router.push(`/compras/detalhe/?id=${p.id}`)}
      empty="Nenhuma compra lançada."
      pagination={
        data
          ? { page: data.page, pageSize: data.pageSize, total: data.total, onPageChange }
          : undefined
      }
      columns={[
        { key: "date", header: "Data", cell: (p) => formatDate(p.date) },
        ...(hideSupplier
          ? []
          : [{ key: "sup", header: "Fornecedor", cell: (p: PurchaseSummary) => p.supplierName }]),
        { key: "nf", header: "Nota", cell: (p) => p.invoiceNumber ?? "—" },
        {
          key: "os",
          header: "OS",
          cell: (p) => (p.serviceOrderNumber ? `#${p.serviceOrderNumber}` : "—"),
        },
        { key: "items", header: "Itens", align: "center", cell: (p) => p.itemCount },
        { key: "total", header: "Total", align: "right", cell: (p) => formatCents(p.totalCents) },
      ]}
    />
  )
}
