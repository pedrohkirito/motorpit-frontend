import type { Address } from "@/features/settings/types"

export type PersonType = "PF" | "PJ"
export type Fuel = "GASOLINA" | "ETANOL" | "FLEX" | "DIESEL" | "GNV" | "ELETRICO" | "HIBRIDO"

export const FUEL_LABELS: Record<Fuel, string> = {
  GASOLINA: "Gasolina",
  ETANOL: "Etanol",
  FLEX: "Flex",
  DIESEL: "Diesel",
  GNV: "GNV",
  ELETRICO: "Elétrico",
  HIBRIDO: "Híbrido",
}

export interface Customer {
  id: string
  type: PersonType
  name: string
  document: string | null
  phone: string | null
  email: string | null
  address: Address | null
  birthDate: string | null
  notes: string | null
  active: boolean
  vehicleCount: number
  createdAt: string
}

export type CustomerInput = Omit<Customer, "id" | "active" | "vehicleCount" | "createdAt">

export interface Vehicle {
  id: string
  customerId: string
  customerName: string
  plate: string
  brand: string
  model: string
  year: number | null
  color: string | null
  fuel: Fuel | null
  chassis: string | null
  mileage: number | null
  notes: string | null
  active: boolean
}

export type VehicleInput = Omit<Vehicle, "id" | "customerName" | "active">

/** Linha do histórico (OS) do cliente ou do veículo. */
export interface OrderHistoryItem {
  id: string
  number: number
  status: string
  openedAt: string
  deliveredAt: string | null
  vehicleId: string
  plate: string
  mileage: number | null
  totalCents: number
  summary: string
}

export interface CustomerHistory {
  orders: OrderHistoryItem[]
  totalSpentCents: number
}

export interface VehicleHistory {
  orders: OrderHistoryItem[]
  ownerships: { customerId: string; customerName: string; from: string; to: string | null }[]
}

export interface SearchResult {
  type: "customer" | "vehicle"
  id: string
  title: string
  subtitle: string
  customerId: string
}
