import { Suspense } from "react"
import { PurchaseDetail } from "@/features/purchasing/purchase-detail"

export const metadata = { title: "Compra" }

export default function Page() {
  return (
    <Suspense>
      <PurchaseDetail />
    </Suspense>
  )
}
