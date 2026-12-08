import { Suspense } from "react"
import { SupplierDetail } from "@/features/purchasing/supplier-detail"

export const metadata = { title: "Fornecedor" }

export default function Page() {
  return (
    <Suspense>
      <SupplierDetail />
    </Suspense>
  )
}
