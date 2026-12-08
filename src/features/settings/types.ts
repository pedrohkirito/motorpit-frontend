import type { Role } from "@/lib/permissions"

/** Endereço da oficina: inclui o código IBGE do município (exigido na NFS-e). */
export type WorkshopAddress = Address & { cityCode?: string | null }

export interface Address {
  zipCode: string
  street: string
  number: string
  complement?: string | null
  district: string
  city: string
  state: string
}

export interface Workshop {
  id: string
  name: string
  legalName: string | null
  cnpj: string | null
  phone: string | null
  email: string | null
  address: WorkshopAddress | null
  logoFileKey: string | null
  logoUrl: string | null
  quoteValidityDays: number
  defaultMarginPercent: number
}

export type WorkshopInput = Partial<Omit<Workshop, "id" | "logoUrl">>

export interface User {
  id: string
  name: string
  email: string
  role: Role
  active: boolean
  createdAt: string
}

export interface UserInput {
  name: string
  email: string
  role: Role
  password?: string
}

export interface TeamMember {
  id: string
  name: string
  role: string
  active: boolean
  userId: string | null
}

export interface TeamMemberInput {
  name: string
  role: string
  active?: boolean
}

export interface PaymentMethod {
  id: string
  name: string
  allowsInstallments: boolean
  /** "Liquida na hora" (dinheiro, Pix, débito): a conta já nasce recebida. */
  settlesImmediately: boolean
  receivingDays: number | null
  active: boolean
}

export type PaymentMethodInput = Omit<PaymentMethod, "id">

export type CategoryType = "RECEITA" | "DESPESA"

export interface FinancialCategory {
  id: string
  name: string
  type: CategoryType
  active: boolean
}

export type FinancialCategoryInput = Omit<FinancialCategory, "id">

export interface ChecklistTemplate {
  items: { id?: string; label: string }[]
}

export interface PresignInput {
  purpose: "company_logo" | "os_photo" | "purchase_xml"
  contentType: string
  sizeBytes: number
  osId?: string
}

export interface PresignResult {
  uploadUrl: string
  fileKey: string
  expiresInSeconds?: number
  /** Cabeçalhos que o PUT no S3 precisa enviar (assinados junto com a URL). */
  headers?: Record<string, string>
}
