import { Suspense } from "react"
import { VehicleDetail } from "@/features/customers/vehicle-detail"

export default function Page() {
  return (
    <Suspense>
      <VehicleDetail />
    </Suspense>
  )
}
