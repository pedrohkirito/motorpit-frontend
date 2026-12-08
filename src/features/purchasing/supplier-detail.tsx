"use client"

import { useState } from "react"
import Link from "next/link"
import { Pencil, ShoppingCart } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { PageHeader } from "@/components/domain/page-header"
import { InfoList } from "@/components/domain/info-list"
import { ActiveBadge } from "@/components/domain/active-badge"
import { LoadingState, ErrorState } from "@/components/domain/states"
import { usePurchases, usePurchasingMutation, useSupplier } from "@/features/purchasing/hooks"
import { suppliersApi } from "@/features/purchasing/api"
import { SupplierFormDialog } from "@/features/purchasing/supplier-form"
import { PurchasesTable } from "@/features/purchasing/purchases-table"
import { formatAddress } from "@/lib/address"
import { formatCpfCnpj, formatPhone } from "@/lib/format"
import { useIdParam } from "@/lib/use-id-param"

export function SupplierDetail() {
  const id = useIdParam()
  const { data: s, isPending, error } = useSupplier(id)
  const [page, setPage] = useState(1)
  const purchases = usePurchases({ supplierId: id, page }, !!id)
  const [editing, setEditing] = useState(false)
  const toggle = usePurchasingMutation((active: boolean) => suppliersApi.update(id, { active }))

  if (!id) return <ErrorState error={new Error("Fornecedor não informado.")} />
  if (isPending) return <LoadingState />
  if (error) return <ErrorState error={error} />

  return (
    <>
      <PageHeader
        title={s.tradeName ?? s.name}
        description={<ActiveBadge active={s.active} />}
        actions={
          <>
            <Button variant="outline" onClick={() => setEditing(true)}>
              <Pencil /> Editar
            </Button>
            <Button variant="outline" onClick={() => toggle.mutate(!s.active)}>
              {s.active ? "Inativar" : "Reativar"}
            </Button>
            <Button asChild disabled={!s.active}>
              <Link href={`/compras/nova/?supplierId=${s.id}`}>
                <ShoppingCart /> Nova compra
              </Link>
            </Button>
          </>
        }
      />
      <Card className="mb-4">
        <CardContent>
          <InfoList
            items={[
              { label: "Razão social", value: s.name },
              { label: "CNPJ/CPF", value: formatCpfCnpj(s.document) },
              { label: "Contato", value: s.contactName },
              { label: "Telefone", value: formatPhone(s.phone) },
              { label: "E-mail", value: s.email },
              { label: "Condições de pagamento", value: s.paymentTerms },
              { label: "Endereço", value: formatAddress(s.address) },
              { label: "Observações", value: s.notes },
            ]}
          />
        </CardContent>
      </Card>
      <h2 className="mb-2 font-medium">Compras</h2>
      <PurchasesTable
        data={purchases.data}
        loading={purchases.isPending}
        onPageChange={setPage}
        hideSupplier
      />
      <SupplierFormDialog supplier={s} open={editing} onOpenChange={setEditing} />
    </>
  )
}
