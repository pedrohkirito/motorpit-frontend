import type { OrderItemInput, OrderTotals } from "@/features/service-orders/types"
import { multiplyCents } from "@/lib/money"

export function itemTotal(
  item: Pick<OrderItemInput, "quantity" | "unitPriceCents" | "discountCents">,
): number {
  return Math.max(0, multiplyCents(item.unitPriceCents, item.quantity) - (item.discountCents || 0))
}

/** Totais da OS em centavos (mesma regra da API, para pré-visualizar durante a edição). */
export function computeTotals(items: OrderItemInput[], orderDiscountCents = 0): OrderTotals {
  let services = 0
  let parts = 0
  let itemDiscounts = 0
  for (const it of items) {
    const t = itemTotal(it)
    itemDiscounts += Math.min(it.discountCents || 0, multiplyCents(it.unitPriceCents, it.quantity))
    if (it.type === "SERVICO") services += t
    else parts += t
  }
  const subtotal = services + parts
  const orderDiscount = Math.min(Math.max(0, orderDiscountCents), subtotal)
  return {
    servicesCents: services,
    partsCents: parts,
    discountCents: itemDiscounts + orderDiscount,
    totalCents: subtotal - orderDiscount,
  }
}
