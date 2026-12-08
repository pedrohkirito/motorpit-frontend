"use client"

import { useState, type ReactNode } from "react"
import Link from "next/link"
import { Pencil, Printer } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { StatusBadge } from "@/components/domain/status-badge"
import { InfoList } from "@/components/domain/info-list"
import { LoadingState, ErrorState } from "@/components/domain/states"
import { useOrder } from "@/features/service-orders/hooks"
import { ItemsEditor, type PartPickerProps } from "@/features/service-orders/items-editor"
import { Checklist, Photos } from "@/features/service-orders/checklist-photos"
import { ObservationsForm } from "@/features/service-orders/observations-form"
import { HistoryTab } from "@/features/service-orders/history-tab"
import { TransitionBar } from "@/features/service-orders/transition-bar"
import { HeaderDialog } from "@/features/service-orders/header-dialog"
import type { ServiceOrder } from "@/features/service-orders/types"
import { useCan } from "@/features/auth/hooks"
import { PERMISSIONS } from "@/lib/permissions"
import { formatDate, formatDateTime, formatNumber, formatPlate } from "@/lib/format"
import { formatCents } from "@/lib/money"
import { useIdParam } from "@/lib/use-id-param"

/** Pontos de extensão dos marcos seguintes (estoque, financeiro, fiscal). */
export interface OrderDetailSlots {
  PartPicker?: (props: PartPickerProps) => ReactNode
  PaymentBlock?: (props: { order: ServiceOrder }) => ReactNode
  FiscalBlock?: (props: { order: ServiceOrder }) => ReactNode
}

function DefaultPaymentBlock({ order }: { order: ServiceOrder }) {
  if (!order.payment)
    return <p className="text-muted-foreground text-sm">O pagamento é registrado na entrega.</p>
  return (
    <div className="grid gap-1 text-sm">
      <div>
        Forma: <strong>{order.payment.paymentMethodName}</strong>
      </div>
      {order.payment.installments.map((i) => (
        <div key={i.number}>
          Parcela {i.number}/{order.payment!.installments.length}: {formatCents(i.amountCents)} ·
          vence {formatDate(i.dueDate)}
        </div>
      ))}
    </div>
  )
}

export function OrderDetail({ slots = {} }: { slots?: OrderDetailSlots }) {
  const id = useIdParam()
  const can = useCan()
  const { data: order, isPending, error } = useOrder(id)
  const [editingHeader, setEditingHeader] = useState(false)
  if (!id) return <ErrorState error={new Error("OS não informada.")} />
  if (isPending) return <LoadingState />
  if (error) return <ErrorState error={error} />
  const PaymentBlock = slots.PaymentBlock ?? DefaultPaymentBlock
  const FiscalBlock = slots.FiscalBlock

  return (
    <>
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-3 text-xl font-semibold">
            OS #{order.number} <StatusBadge status={order.status} />
          </h1>
          <p className="text-muted-foreground text-sm">
            Aberta em {formatDateTime(order.openedAt)} por {order.attendantName}
            {order.approvedAt
              ? ` · aprovada em ${formatDateTime(order.approvedAt)} por ${order.approvedByName}`
              : ""}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" asChild>
            <Link href={`/ordens/imprimir/?id=${order.id}`} target="_blank">
              <Printer /> Imprimir
            </Link>
          </Button>
          <TransitionBar order={order} />
        </div>
      </div>
      {order.rejectionReason || order.cancellationReason ? (
        <Alert className="mb-4">
          <AlertDescription>
            Motivo: {order.rejectionReason ?? order.cancellationReason}
          </AlertDescription>
        </Alert>
      ) : null}
      <Card className="mb-4">
        <CardContent className="flex items-start gap-4">
          <div className="flex-1">
            <InfoList
              columns={4}
              items={[
                {
                  label: "Cliente",
                  value: (
                    <Link
                      className="text-primary hover:underline"
                      href={`/clientes/detalhe/?id=${order.customerId}`}
                    >
                      {order.customerName}
                    </Link>
                  ),
                },
                {
                  label: "Veículo",
                  value: (
                    <Link
                      className="text-primary hover:underline"
                      href={`/veiculos/detalhe/?id=${order.vehicleId}`}
                    >
                      <span className="font-mono">{formatPlate(order.plate)}</span> ·{" "}
                      {order.vehicleDescription}
                    </Link>
                  ),
                },
                { label: "Km de entrada", value: formatNumber(order.mileage) },
                { label: "Mecânico", value: order.mechanicName ?? "—" },
                {
                  label: "Previsão de entrega",
                  value: order.expectedDeliveryAt ? formatDate(order.expectedDeliveryAt) : "—",
                },
                {
                  label: "Validade do orçamento",
                  value: order.quoteValidUntil ? formatDate(order.quoteValidUntil) : "—",
                },
                {
                  label: "Entregue em",
                  value: order.deliveredAt ? formatDateTime(order.deliveredAt) : "—",
                },
                {
                  label: "Total",
                  value: (
                    <strong data-testid="header-total">
                      {formatCents(order.totals.totalCents)}
                    </strong>
                  ),
                },
              ]}
            />
          </div>
          {order.status !== "ENTREGUE" && order.status !== "CANCELADO" ? (
            <Button variant="ghost" size="sm" onClick={() => setEditingHeader(true)}>
              <Pencil /> Editar
            </Button>
          ) : null}
        </CardContent>
      </Card>
      <Tabs defaultValue="itens">
        <TabsList>
          <TabsTrigger value="itens">Serviços e peças</TabsTrigger>
          <TabsTrigger value="checklist">Checklist e fotos</TabsTrigger>
          <TabsTrigger value="obs">Observações</TabsTrigger>
          <TabsTrigger value="pagamento">Pagamento e notas</TabsTrigger>
          <TabsTrigger value="historico">Histórico</TabsTrigger>
        </TabsList>
        <TabsContent value="itens" className="pt-3">
          <ItemsEditor
            key={order.version}
            order={order}
            showCosts={can(PERMISSIONS.FINANCEIRO_VER_CUSTOS)}
            PartPicker={slots.PartPicker}
          />
        </TabsContent>
        <TabsContent value="checklist" className="grid gap-6 pt-3">
          <Checklist key={order.version} order={order} />
          <Photos order={order} />
        </TabsContent>
        <TabsContent value="obs" className="pt-3">
          <ObservationsForm key={order.version} order={order} />
        </TabsContent>
        <TabsContent value="pagamento" className="grid gap-6 pt-3">
          <section>
            <h3 className="mb-2 font-medium">Pagamento</h3>
            <PaymentBlock order={order} />
          </section>
          {FiscalBlock ? (
            <section>
              <h3 className="mb-2 font-medium">Notas fiscais</h3>
              <FiscalBlock order={order} />
            </section>
          ) : null}
        </TabsContent>
        <TabsContent value="historico" className="pt-3">
          <HistoryTab orderId={order.id} />
        </TabsContent>
      </Tabs>
      {editingHeader ? <HeaderDialog order={order} open onOpenChange={setEditingHeader} /> : null}
    </>
  )
}
