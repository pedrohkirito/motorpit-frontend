import { Suspense } from "react"
import { PrintView } from "@/features/service-orders/print-view"

export const metadata = { title: "Imprimir OS" }

export default function ImprimirPage() {
  return (
    <Suspense>
      <PrintView />
    </Suspense>
  )
}
