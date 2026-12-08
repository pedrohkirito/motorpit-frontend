"use client"

import { useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { ClipboardPlus, Pencil, Plus } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { PageHeader } from "@/components/domain/page-header"
import { InfoList } from "@/components/domain/info-list"
import { ActiveBadge } from "@/components/domain/active-badge"
import { DataTable } from "@/components/domain/data-table"
import { LoadingState, ErrorState } from "@/components/domain/states"
import { customersApi } from "@/features/customers/api"
import {
  useCustomer,
  useCustomerHistory,
  useCustomerMutation,
  useCustomerVehicles,
} from "@/features/customers/hooks"
import { CustomerFormDialog } from "@/features/customers/customer-form"
import { VehicleFormDialog } from "@/features/customers/vehicle-form"
import { OrderHistoryTable } from "@/features/customers/order-history-table"
import { formatCpfCnpj, formatDate, formatNumber, formatPhone, formatPlate } from "@/lib/format"
import { formatAddress } from "@/lib/address"
import { formatCents } from "@/lib/money"
import { errorMessage } from "@/lib/api/client"
import { useIdParam } from "@/lib/use-id-param"

export function CustomerDetail() {
  const id = useIdParam()
  const router = useRouter()
  const { data: c, isPending, error } = useCustomer(id)
  const vehicles = useCustomerVehicles(id)
  const history = useCustomerHistory(id)
  const [editing, setEditing] = useState(false)
  const [addingVehicle, setAddingVehicle] = useState(false)
  const toggle = useCustomerMutation(() =>
    c!.active ? customersApi.deactivate(id) : customersApi.activate(id),
  )

  if (!id) return <ErrorState error={new Error("Cliente não informado.")} />
  if (isPending) return <LoadingState />
  if (error) return <ErrorState error={error} />

  return (
    <>
      <PageHeader
        title={
          <span className="flex items-center gap-2">
            {c.name} <ActiveBadge active={c.active} />
          </span>
        }
        description={c.type === "PF" ? "Pessoa física" : "Pessoa jurídica"}
        actions={
          <>
            <Button variant="outline" onClick={() => setEditing(true)}>
              <Pencil /> Editar
            </Button>
            <Button
              variant="outline"
              onClick={() =>
                toggle.mutate(undefined, {
                  onSuccess: () =>
                    toast.success(c.active ? "Cliente inativado." : "Cliente reativado."),
                  onError: (e) => toast.error(errorMessage(e)),
                })
              }
            >
              {c.active ? "Inativar" : "Reativar"}
            </Button>
            <Button asChild disabled={!c.active}>
              <Link href={`/ordens/nova/?customerId=${c.id}`}>
                <ClipboardPlus /> Nova OS
              </Link>
            </Button>
          </>
        }
      />
      <div className="grid gap-5">
        <Card>
          <CardHeader>
            <CardTitle>Dados do cliente</CardTitle>
          </CardHeader>
          <CardContent>
            <InfoList
              items={[
                { label: c.type === "PF" ? "CPF" : "CNPJ", value: formatCpfCnpj(c.document) },
                { label: "Telefone / WhatsApp", value: formatPhone(c.phone) },
                { label: "E-mail", value: c.email },
                { label: "Endereço", value: formatAddress(c.address) },
                { label: "Nascimento", value: c.birthDate ? formatDate(c.birthDate) : "" },
                {
                  label: "Total gasto",
                  value: history.data ? formatCents(history.data.totalSpentCents) : "",
                },
                { label: "Observações", value: c.notes },
              ]}
            />
          </CardContent>
        </Card>
        <section>
          <div className="mb-2 flex items-center justify-between">
            <h2 className="font-semibold">Veículos</h2>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setAddingVehicle(true)}
              disabled={!c.active}
            >
              <Plus /> Novo veículo
            </Button>
          </div>
          <DataTable
            aria-label="Veículos do cliente"
            rows={vehicles.data?.data}
            loading={vehicles.isPending}
            rowKey={(v) => v.id}
            onRowClick={(v) => router.push(`/veiculos/detalhe/?id=${v.id}`)}
            empty="Nenhum veículo cadastrado."
            columns={[
              {
                key: "plate",
                header: "Placa",
                cell: (v) => <span className="font-mono font-medium">{formatPlate(v.plate)}</span>,
              },
              {
                key: "model",
                header: "Veículo",
                cell: (v) => `${v.brand} ${v.model}${v.year ? ` ${v.year}` : ""}`,
              },
              { key: "color", header: "Cor", cell: (v) => v.color ?? "—" },
              { key: "km", header: "Km atual", cell: (v) => formatNumber(v.mileage) },
            ]}
          />
        </section>
        <section>
          <h2 className="mb-2 font-semibold">Histórico de OS</h2>
          <OrderHistoryTable orders={history.data?.orders} loading={history.isPending} />
        </section>
      </div>
      <CustomerFormDialog customer={c} open={editing} onOpenChange={setEditing} />
      <VehicleFormDialog
        vehicle={null}
        customerId={c.id}
        open={addingVehicle}
        onOpenChange={setAddingVehicle}
      />
    </>
  )
}
