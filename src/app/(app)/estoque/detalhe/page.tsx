import { Suspense } from "react"
import { PartDetail } from "@/features/inventory/part-detail"

export const metadata = { title: "Peça" }

export default function Page() {
  return (
    <Suspense>
      <PartDetail />
    </Suspense>
  )
}
