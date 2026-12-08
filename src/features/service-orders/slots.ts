import type { OrderDetailSlots } from "@/features/service-orders/order-detail"
import { OrderPartPicker } from "@/features/inventory/order-part-picker"
import { OrderPaymentBlock } from "@/features/finance/order-payment-block"

/** Blocos da tela da OS fornecidos pelos outros módulos (estoque, financeiro, fiscal). */
export const orderSlots: OrderDetailSlots = {
  PartPicker: OrderPartPicker,
  PaymentBlock: OrderPaymentBlock,
}
