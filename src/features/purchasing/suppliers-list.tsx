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
import { useSuppliers } from "@/features/purchasing/hooks"
import { SupplierFormDialog } from "@/features/purchasing/supplier-form"
import { useDebounced } from "@/features/customers/hooks"
import { formatCpfCnpj, formatPhone } from "@/lib/format"

export function SuppliersList() {
  const router = useRouter()
  const [q, setQ] = useState("")
  const [showInactive, setShowInactive] = useState(false)
  const [page, setPage] = useState(1)
  const [creating, setCreating] = useState(false)
  const term = useDebounced(q)
  const { data, isPending, error } = useSuppliers({
    q: term,
    active: showInactive ? undefined : true,
    page,
  })
  return (
    <>
      <PageHeader
        title="Fornecedores"
        description="Autopeças e prestadores de quem a oficina compra"
        actions={
          <Button onClick={() => setCreating(true)}>
            <Plus /> Novo fornecedor
          </Button>
        }
      />
      <div className="mb-3 flex flex-wrap items-center gap-4">
        <Input
          aria-label="Buscar fornecedores"
          placeholder="Nome, fantasia, CNPJ ou telefone"
          className="max-w-sm"
          value={q}
          onChange={(e) => {
            setQ(e.target.value)
            setPage(1)
          }}
        />
        <div className="flex items-center gap-2">
          <Checkbox
            id="sup-inactive"
            checked={showInactive}
            onCheckedChange={(c) => setShowInactive(c === true)}
          />
          <Label htmlFor="sup-inactive">Mostrar inativos</Label>
        </div>
      </div>
      {error ? <ErrorState error={error} /> : null}
      <DataTable
        aria-label="Fornecedores"
        rows={data?.data}
        loading={isPending}
        rowKey={(s) => s.id}
        onRowClick={(s) => router.push(`/fornecedores/detalhe/?id=${s.id}`)}
        empty={term ? "Nenhum fornecedor encontrado." : "Nenhum fornecedor cadastrado ainda."}
        pagination={
          data
            ? { page: data.page, pageSize: data.pageSize, total: data.total, onPageChange: setPage }
            : undefined
        }
        columns={[
          {
            key: "name",
            header: "Fornecedor",
            cell: (s) => (
              <>
                <span className="font-medium">{s.tradeName ?? s.name}</span>
                {s.tradeName ? <span className="text-muted-foreground"> · {s.name}</span> : null}
              </>
            ),
          },
          { key: "doc", header: "CNPJ/CPF", cell: (s) => formatCpfCnpj(s.document) || "—" },
          { key: "phone", header: "Telefone", cell: (s) => formatPhone(s.phone) || "—" },
          { key: "contact", header: "Contato", cell: (s) => s.contactName ?? "—" },
          { key: "active", header: "Situação", cell: (s) => <ActiveBadge active={s.active} /> },
        ]}
      />
      <SupplierFormDialog
        supplier={null}
        open={creating}
        onOpenChange={setCreating}
        onSaved={(s) => router.push(`/fornecedores/detalhe/?id=${s.id}`)}
      />
    </>
  )
}
