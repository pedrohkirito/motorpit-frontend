"use client"

import { useState } from "react"
import Link from "next/link"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { PageHeader } from "@/components/domain/page-header"
import { DataTable } from "@/components/domain/data-table"
import { ErrorState } from "@/components/domain/states"
import { useFiscalDocuments } from "@/features/fiscal/hooks"
import { FiscalStatusBadge } from "@/features/fiscal/fiscal-status-badge"
import { DocumentActions } from "@/features/fiscal/document-actions"
import { CertificateAlert } from "@/features/fiscal/certificate-alert"
import {
  DOC_TYPE_LABELS,
  FISCAL_STATUS_LABELS,
  type FiscalDocType,
  type FiscalStatus,
} from "@/features/fiscal/types"
import { useDebounced } from "@/features/customers/hooks"
import { formatDateTime } from "@/lib/format"
import { formatCents } from "@/lib/money"

const ALL = "__all__"

export function DocumentsPage() {
  const [type, setType] = useState<string>(ALL)
  const [status, setStatus] = useState<string>(ALL)
  const [q, setQ] = useState("")
  const [from, setFrom] = useState("")
  const [to, setTo] = useState("")
  const [page, setPage] = useState(1)
  const term = useDebounced(q)
  const { data, isPending, error } = useFiscalDocuments({
    type: type === ALL ? undefined : (type as FiscalDocType),
    status: status === ALL ? undefined : [status],
    q: term,
    from,
    to,
    page,
  })
  const reset = () => setPage(1)

  return (
    <>
      <PageHeader
        title="Notas fiscais"
        description="NF-e de peças e NFS-e de serviços emitidas pelas OS"
      />
      <CertificateAlert />
      <div className="mb-3 grid grid-cols-1 gap-3 sm:grid-cols-[2fr_1fr_1fr_1fr_1fr]">
        <div className="grid gap-1">
          <Label htmlFor="fd-q">Busca</Label>
          <Input
            id="fd-q"
            placeholder="Cliente, número da nota ou #OS"
            value={q}
            onChange={(e) => (setQ(e.target.value), reset())}
          />
        </div>
        <div className="grid gap-1">
          <Label htmlFor="fd-type">Tipo</Label>
          <Select value={type} onValueChange={(v) => (setType(v), reset())}>
            <SelectTrigger id="fd-type" className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL}>Todos</SelectItem>
              {Object.entries(DOC_TYPE_LABELS).map(([k, l]) => (
                <SelectItem key={k} value={k}>
                  {l}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="grid gap-1">
          <Label htmlFor="fd-status">Situação</Label>
          <Select value={status} onValueChange={(v) => (setStatus(v), reset())}>
            <SelectTrigger id="fd-status" className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL}>Todas</SelectItem>
              {(Object.keys(FISCAL_STATUS_LABELS) as FiscalStatus[]).map((k) => (
                <SelectItem key={k} value={k}>
                  {FISCAL_STATUS_LABELS[k]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="grid gap-1">
          <Label htmlFor="fd-from">De</Label>
          <Input
            id="fd-from"
            type="date"
            value={from}
            onChange={(e) => (setFrom(e.target.value), reset())}
          />
        </div>
        <div className="grid gap-1">
          <Label htmlFor="fd-to">Até</Label>
          <Input
            id="fd-to"
            type="date"
            value={to}
            onChange={(e) => (setTo(e.target.value), reset())}
          />
        </div>
      </div>
      {error ? <ErrorState error={error} /> : null}
      <DataTable
        aria-label="Notas fiscais"
        rows={data?.data}
        loading={isPending}
        rowKey={(d) => d.id}
        empty="Nenhuma nota neste filtro."
        pagination={
          data
            ? { page: data.page, pageSize: data.pageSize, total: data.total, onPageChange: setPage }
            : undefined
        }
        columns={[
          { key: "at", header: "Data", cell: (d) => formatDateTime(d.issuedAt ?? d.createdAt) },
          { key: "type", header: "Tipo", cell: (d) => (d.type === "NFE" ? "NF-e" : "NFS-e") },
          {
            key: "num",
            header: "Número",
            cell: (d) => (d.number ? `${d.number}${d.series ? `/${d.series}` : ""}` : "—"),
          },
          {
            key: "os",
            header: "OS",
            cell: (d) => (
              <Link
                className="text-primary hover:underline"
                href={`/ordens/detalhe/?id=${d.serviceOrderId}`}
              >
                #{d.serviceOrderNumber}
              </Link>
            ),
          },
          { key: "cust", header: "Cliente", cell: (d) => d.customerName },
          { key: "total", header: "Valor", align: "right", cell: (d) => formatCents(d.totalCents) },
          {
            key: "status",
            header: "Situação",
            cell: (d) => (
              <span className="grid gap-1">
                <FiscalStatusBadge status={d.status} />
                {d.environment === "HOMOLOGACAO" ? (
                  <span className="text-muted-foreground text-xs">homologação</span>
                ) : null}
              </span>
            ),
          },
          { key: "act", header: "", cell: (d) => <DocumentActions doc={d} /> },
        ]}
      />
    </>
  )
}
