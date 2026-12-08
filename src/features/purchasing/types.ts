import type { Address } from "@/features/settings/types"
import type { InstallmentInput } from "@/features/service-orders/types"

export interface Supplier {
  id: string
  name: string
  tradeName: string | null
  document: string | null
  contactName: string | null
  phone: string | null
  email: string | null
  address: Address | null
  paymentTerms: string | null
  notes: string | null
  active: boolean
}

export type SupplierInput = Omit<Supplier, "id" | "active">

export interface PurchaseItem {
  partId: string
  partCode: string
  description: string
  quantity: number
  unitCostCents: number
  totalCents: number
}

export interface PurchasePayment {
  paymentMethodId: string
  installments: InstallmentInput[]
}

export interface Purchase {
  id: string
  supplierId: string
  supplierName: string
  date: string
  invoiceNumber: string | null
  accessKey: string | null
  serviceOrderId: string | null
  serviceOrderNumber: number | null
  items: PurchaseItem[]
  totalCents: number
  payment: (PurchasePayment & { paymentMethodName: string }) | null
  notes: string | null
  userName: string
  createdAt: string
}

export type PurchaseSummary = Pick<
  Purchase,
  "id" | "supplierName" | "date" | "invoiceNumber" | "serviceOrderNumber" | "totalCents"
> & { itemCount: number }

export interface PurchaseInput {
  supplierId: string
  date: string
  invoiceNumber: string | null
  accessKey: string | null
  serviceOrderId: string | null
  items: { partId: string; quantity: number; unitCostCents: number }[]
  payment: PurchasePayment | null
  notes: string | null
}
