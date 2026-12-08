import { Suspense } from "react"
import { NewOrder } from "@/features/service-orders/new-order"

export const metadata = { title: "Nova OS" }

export default function NovaOsPage() {
  return (
    <Suspense>
      <NewOrder />
    </Suspense>
  )
}
