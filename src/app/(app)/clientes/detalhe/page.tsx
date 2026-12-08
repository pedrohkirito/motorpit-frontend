import { Suspense } from "react"
import { CustomerDetail } from "@/features/customers/customer-detail"

export default function Page() {
  return (
    <Suspense>
      <CustomerDetail />
    </Suspense>
  )
}
