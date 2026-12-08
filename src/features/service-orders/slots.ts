import type { OrderDetailSlots } from "@/features/service-orders/order-detail"
import { OrderPartPicker } from "@/features/inventory/order-part-picker"
import { OrderPaymentBlock } from "@/features/finance/order-payment-block"
import { OrderFiscalBlock } from "@/features/fiscal/order-fiscal-block"

/** Blocos da tela da OS fornecidos pelos outros módulos (estoque, financeiro, fiscal). */
export const orderSlots: OrderDetailSlots = {
  PartPicker: OrderPartPicker,
  PaymentBlock: OrderPaymentBlock,
  FiscalBlock: OrderFiscalBlock,
}
