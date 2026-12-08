"use client"

import { Suspense } from "react"
import { OrderDetail } from "@/features/service-orders/order-detail"
import { orderSlots } from "@/features/service-orders/slots"

export default function OsDetalhePage() {
  return (
    <Suspense>
      <OrderDetail slots={orderSlots} />
    </Suspense>
  )
}
