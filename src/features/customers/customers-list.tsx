"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { Plus } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Checkbox } from "@/components/ui/checkbox"
import { Label } from "@/components/ui/label"
import { PageHeader } from "@/components/domain/page-header"
import { DataTable } from "@/components/domain/data-table"
import { ActiveBadge } from "@/components/domain/active-badge"
import { ErrorState } from "@/components/domain/states"
import { useCustomers, useDebounced } from "@/features/customers/hooks"
import { CustomerFormDialog } from "@/features/customers/customer-form"
import { formatCpfCnpj, formatPhone } from "@/lib/format"

export function CustomersList() {
  const router = useRouter()
  const [q, setQ] = useState("")
  const [showInactive, setShowInactive] = useState(false)
  const [page, setPage] = useState(1)
  const [creating, setCreating] = useState(false)
  const term = useDebounced(q)
  const { data, isPending, error } = useCustomers({
    q: term,
    active: showInactive ? undefined : true,
    page,
  })

  return (
    <>
      <PageHeader
        title="Clientes e veículos"
        description="Busque por nome, telefone, CPF/CNPJ ou placa"
        actions={
          <Button onClick={() => setCreating(true)}>
            <Plus /> Novo cliente
          </Button>
        }
      />
      <div className="mb-3 flex flex-wrap items-center gap-4">
        <Input
          aria-label="Buscar clientes"
          placeholder="Buscar..."
          className="max-w-sm"
          value={q}
          onChange={(e) => {
            setQ(e.target.value)
            setPage(1)
          }}
        />
        <div className="flex items-center gap-2">
          <Checkbox
            id="show-inactive"
            checked={showInactive}
            onCheckedChange={(c) => setShowInactive(c === true)}
          />
          <Label htmlFor="show-inactive">Mostrar inativos</Label>
        </div>
      </div>
      {error ? <ErrorState error={error} /> : null}
      <DataTable
        aria-label="Clientes"
        rows={data?.data}
        loading={isPending}
        rowKey={(c) => c.id}
        onRowClick={(c) => router.push(`/clientes/detalhe/?id=${c.id}`)}
        empty={term ? "Nenhum cliente encontrado." : "Nenhum cliente cadastrado ainda."}
        pagination={
          data
            ? { page: data.page, pageSize: data.pageSize, total: data.total, onPageChange: setPage }
            : undefined
        }
        columns={[
          {
            key: "name",
            header: "Nome",
            cell: (c) => <span className="font-medium">{c.name}</span>,
          },
          { key: "phone", header: "Telefone", cell: (c) => formatPhone(c.phone) || "—" },
          { key: "doc", header: "CPF/CNPJ", cell: (c) => formatCpfCnpj(c.document) || "—" },
          { key: "vehicles", header: "Veículos", align: "center", cell: (c) => c.vehicleCount },
          { key: "active", header: "Situação", cell: (c) => <ActiveBadge active={c.active} /> },
        ]}
      />
      <CustomerFormDialog
        customer={null}
        open={creating}
        onOpenChange={setCreating}
        onSaved={(c) => router.push(`/clientes/detalhe/?id=${c.id}`)}
      />
    </>
  )
}
