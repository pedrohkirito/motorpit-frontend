import type { OrderDetailSlots } from "@/features/service-orders/order-detail"
import { OrderPartPicker } from "@/features/inventory/order-part-picker"

/** Blocos da tela da OS fornecidos pelos outros módulos (estoque, financeiro, fiscal). */
export const orderSlots: OrderDetailSlots = {
  PartPicker: OrderPartPicker,
}
