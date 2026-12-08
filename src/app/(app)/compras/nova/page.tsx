import { Suspense } from "react"
import { NewPurchase } from "@/features/purchasing/new-purchase"

export const metadata = { title: "Nova compra" }

export default function Page() {
  return (
    <Suspense>
      <NewPurchase />
    </Suspense>
  )
}
