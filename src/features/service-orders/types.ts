import type { OrderStatus } from "@/components/domain/status-badge"

export type { OrderStatus }
export type ItemType = "SERVICO" | "PECA"
export type ChecklistStatus = "OK" | "AVARIA" | "NAO_VERIFICADO"

export interface OrderItem {
  id?: string
  type: ItemType
  description: string
  partId: string | null
  partCode?: string | null
  quantity: number
  unitPriceCents: number
  discountCents: number
  totalCents: number
  /** Snapshot do custo; a API só envia para quem tem `financeiro.ver_custos`. */
  unitCostCents?: number | null
}

export type OrderItemInput = Pick<
  OrderItem,
  "id" | "type" | "description" | "partId" | "quantity" | "unitPriceCents" | "discountCents"
>

export interface OrderChecklistItem {
  id: string
  label: string
  status: ChecklistStatus
  note: string | null
}

export interface OrderPhoto {
  id: string
  url: string
  caption: string | null
  takenAt: string
}

export interface OrderTotals {
  servicesCents: number
  partsCents: number
  discountCents: number
  totalCents: number
  /** Só para Admin. */
  partsCostCents?: number | null
}

export interface InstallmentInput {
  number: number
  dueDate: string
  amountCents: number
}

export interface DeliverPayment {
  paymentMethodId: string
  installments: InstallmentInput[]
}

export interface ServiceOrder {
  id: string
  number: number
  status: OrderStatus
  version: number
  customerId: string
  customerName: string
  customerDocument: string | null
  customerPhone: string | null
  vehicleId: string
  plate: string
  vehicleDescription: string
  mileage: number | null
  mechanicId: string | null
  mechanicName: string | null
  attendantName: string
  expectedDeliveryAt: string | null
  complaint: string | null
  diagnosis: string | null
  customerNotes: string | null
  internalNotes: string | null
  discountCents: number
  items: OrderItem[]
  checklist: OrderChecklistItem[]
  photos: OrderPhoto[]
  totals: OrderTotals
  quoteValidUntil: string | null
  openedAt: string
  approvedAt: string | null
  approvedByName: string | null
  deliveredAt: string | null
  rejectionReason: string | null
  cancellationReason: string | null
  payment: (DeliverPayment & { paymentMethodName: string }) | null
}

export interface ServiceOrderSummary {
  id: string
  number: number
  status: OrderStatus
  openedAt: string
  customerName: string
  plate: string
  vehicleDescription: string
  mechanicName: string | null
  totalCents: number
}

export interface OrderEvent {
  id: string
  from: OrderStatus | null
  to: OrderStatus
  at: string
  userName: string
  reason: string | null
}

export interface CreateOrderInput {
  customerId: string
  vehicleId: string
  mileage: number | null
  complaint: string | null
  expectedDeliveryAt: string | null
  mechanicId: string | null
}

export type UpdateOrderInput = Partial<
  Pick<
    ServiceOrder,
    | "mileage"
    | "mechanicId"
    | "expectedDeliveryAt"
    | "complaint"
    | "diagnosis"
    | "customerNotes"
    | "internalNotes"
  >
>

export interface PrintData {
  order: ServiceOrder
  workshop: import("@/features/settings/types").Workshop
}
