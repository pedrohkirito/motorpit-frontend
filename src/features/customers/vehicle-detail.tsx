"use client"

import { useState } from "react"
import Link from "next/link"
import { ArrowRightLeft, ClipboardPlus, Pencil } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { PageHeader } from "@/components/domain/page-header"
import { InfoList } from "@/components/domain/info-list"
import { LoadingState, ErrorState } from "@/components/domain/states"
import { useVehicle, useVehicleHistory } from "@/features/customers/hooks"
import { VehicleFormDialog } from "@/features/customers/vehicle-form"
import { TransferDialog } from "@/features/customers/transfer-dialog"
import { OrderHistoryTable } from "@/features/customers/order-history-table"
import { FUEL_LABELS } from "@/features/customers/types"
import { formatDate, formatNumber, formatPlate } from "@/lib/format"
import { useIdParam } from "@/lib/use-id-param"

export function VehicleDetail() {
  const id = useIdParam()
  const { data: v, isPending, error } = useVehicle(id)
  const history = useVehicleHistory(id)
  const [editing, setEditing] = useState(false)
  const [transferring, setTransferring] = useState(false)

  if (!id) return <ErrorState error={new Error("Veículo não informado.")} />
  if (isPending) return <LoadingState />
  if (error) return <ErrorState error={error} />

  return (
    <>
      <PageHeader
        title={
          <span>
            <span className="font-mono">{formatPlate(v.plate)}</span> · {v.brand} {v.model}
          </span>
        }
        description={
          <>
            Dono atual:{" "}
            <Link
              className="text-primary hover:underline"
              href={`/clientes/detalhe/?id=${v.customerId}`}
            >
              {v.customerName}
            </Link>
          </>
        }
        actions={
          <>
            <Button variant="outline" onClick={() => setEditing(true)}>
              <Pencil /> Editar
            </Button>
            <Button variant="outline" onClick={() => setTransferring(true)}>
              <ArrowRightLeft /> Transferir
            </Button>
            <Button asChild>
              <Link href={`/ordens/nova/?customerId=${v.customerId}&vehicleId=${v.id}`}>
                <ClipboardPlus /> Nova OS
              </Link>
            </Button>
          </>
        }
      />
      <div className="grid gap-5">
        <Card>
          <CardHeader>
            <CardTitle>Dados do veículo</CardTitle>
          </CardHeader>
          <CardContent>
            <InfoList
              columns={4}
              items={[
                { label: "Ano", value: v.year },
                { label: "Cor", value: v.color },
                { label: "Combustível", value: v.fuel ? FUEL_LABELS[v.fuel] : "" },
                { label: "Km atual", value: formatNumber(v.mileage) },
                { label: "Chassi", value: v.chassis },
                { label: "Observações", value: v.notes },
              ]}
            />
          </CardContent>
        </Card>
        <section>
          <h2 className="mb-2 font-semibold">Linha do tempo de OS</h2>
          <OrderHistoryTable
            orders={history.data?.orders}
            loading={history.isPending}
            showPlate={false}
          />
        </section>
        {history.data && history.data.ownerships.length > 0 ? (
          <section>
            <h2 className="mb-2 font-semibold">Donos</h2>
            <ul className="grid gap-1 text-sm" aria-label="Histórico de donos">
              {history.data.ownerships.map((o) => (
                <li key={`${o.customerId}-${o.from}`}>
                  <Link href={`/clientes/detalhe/?id=${o.customerId}`} className="hover:underline">
                    {o.customerName}
                  </Link>{" "}
                  <span className="text-muted-foreground">
                    desde {formatDate(o.from)}
                    {o.to ? ` até ${formatDate(o.to)}` : " (atual)"}
                  </span>
                </li>
              ))}
            </ul>
          </section>
        ) : null}
      </div>
      <VehicleFormDialog
        vehicle={v}
        customerId={v.customerId}
        open={editing}
        onOpenChange={setEditing}
      />
      <TransferDialog vehicle={v} open={transferring} onOpenChange={setTransferring} />
    </>
  )
}
