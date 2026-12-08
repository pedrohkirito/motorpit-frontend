/** Dados iniciais da API simulada: a "oficina piloto" (company 1). */
import type { Role } from "@/lib/permissions"
import type {
  FinancialCategory,
  PaymentMethod,
  TeamMember,
  User,
  Workshop,
} from "@/features/settings/types"
import type { Customer, Vehicle } from "@/features/customers/types"

export interface MockCompany {
  id: string
  name: string
}

export interface MockUser extends User {
  password: string
}

export interface MockState {
  schemaVersion: number
  company: MockCompany
  sessionUserId: string | null
  workshop: Workshop
  users: MockUser[]
  teamMembers: TeamMember[]
  paymentMethods: PaymentMethod[]
  categories: FinancialCategory[]
  checklist: { id: string; label: string }[]
  customers: Omit<Customer, "vehicleCount">[]
  vehicles: Omit<Vehicle, "customerName">[]
  ownerships: { vehicleId: string; customerId: string; from: string; to: string | null }[]
}

/** Credenciais de exemplo (só na API simulada). */
export const MOCK_USERS = {
  admin: { email: "admin@oficina.com", password: "motorpit123" },
  atendente: { email: "atendente@oficina.com", password: "motorpit123" },
} as const

const T0 = "2026-12-01T12:00:00.000Z"

function user(id: string, name: string, email: string, role: Role): MockUser {
  return { id, name, email, role, active: true, createdAt: T0, password: "motorpit123" }
}

export function createSeed(): MockState {
  return {
    schemaVersion: 3,
    company: { id: "company-1", name: "Oficina Piloto" },
    sessionUserId: null,
    workshop: {
      id: "company-1",
      name: "Oficina Piloto",
      legalName: "Oficina Piloto Ltda",
      cnpj: "11222333000181",
      phone: "48999998888",
      email: "contato@oficinapiloto.com.br",
      address: {
        zipCode: "88117000",
        street: "Rua das Oficinas",
        number: "100",
        complement: "",
        district: "Barreiros",
        city: "São José",
        state: "SC",
      },
      logoFileKey: null,
      logoUrl: null,
      quoteValidityDays: 7,
      defaultMarginPercent: 40,
    },
    users: [
      user("user-admin", "Pedro Admin", MOCK_USERS.admin.email, "ADMIN"),
      user("user-atendente", "Ana Atendente", MOCK_USERS.atendente.email, "ATENDENTE"),
    ],
    teamMembers: [
      { id: "tm-1", name: "João Mecânico", role: "Mecânico", active: true, userId: null },
      { id: "tm-2", name: "Carlos Eletricista", role: "Eletricista", active: true, userId: null },
    ],
    paymentMethods: [
      {
        id: "pm-dinheiro",
        name: "Dinheiro",
        allowsInstallments: false,
        settlesImmediately: true,
        receivingDays: null,
        active: true,
      },
      {
        id: "pm-pix",
        name: "Pix",
        allowsInstallments: false,
        settlesImmediately: true,
        receivingDays: null,
        active: true,
      },
      {
        id: "pm-debito",
        name: "Débito",
        allowsInstallments: false,
        settlesImmediately: true,
        receivingDays: 1,
        active: true,
      },
      {
        id: "pm-credito",
        name: "Crédito à vista",
        allowsInstallments: false,
        settlesImmediately: false,
        receivingDays: 30,
        active: true,
      },
      {
        id: "pm-credito-parc",
        name: "Crédito parcelado",
        allowsInstallments: true,
        settlesImmediately: false,
        receivingDays: 30,
        active: true,
      },
      {
        id: "pm-boleto",
        name: "Boleto",
        allowsInstallments: true,
        settlesImmediately: false,
        receivingDays: null,
        active: true,
      },
    ],
    categories: [
      ...["Serviços", "Peças", "Outras receitas"].map((name, i) => ({
        id: `cat-r${i}`,
        name,
        type: "RECEITA" as const,
        active: true,
      })),
      ...[
        "Fornecedores",
        "Aluguel",
        "Energia",
        "Água",
        "Internet",
        "Salários",
        "Impostos",
        "Outras despesas",
      ].map((name, i) => ({
        id: `cat-d${i}`,
        name,
        type: "DESPESA" as const,
        active: true,
      })),
    ],
    checklist: [
      "Lataria",
      "Para-choques",
      "Vidros",
      "Faróis e lanternas",
      "Pneus e estepe",
      "Nível de combustível",
      "Luzes acesas no painel",
      "Objetos de valor no carro",
    ].map((label, i) => ({ id: `ck-${i}`, label })),
    customers: [
      {
        id: "cust-1",
        type: "PF",
        name: "Maria da Silva",
        document: "52998224725",
        phone: "48991234567",
        email: "maria@email.com",
        address: {
          zipCode: "88117000",
          street: "Rua A",
          number: "10",
          complement: "",
          district: "Barreiros",
          city: "São José",
          state: "SC",
        },
        birthDate: "1985-04-12",
        notes: null,
        active: true,
        createdAt: T0,
      },
      {
        id: "cust-2",
        type: "PJ",
        name: "Transportes Kobrasol Ltda",
        document: "11222333000181",
        phone: "4833334444",
        email: "frota@kobrasol.com.br",
        address: null,
        birthDate: null,
        notes: "Frota com 3 carros",
        active: true,
        createdAt: T0,
      },
    ],
    vehicles: [
      {
        id: "veh-1",
        customerId: "cust-1",
        plate: "ABC1D23",
        brand: "Volkswagen",
        model: "Gol",
        year: 2018,
        color: "Prata",
        fuel: "FLEX",
        chassis: null,
        mileage: 85000,
        notes: null,
        active: true,
      },
      {
        id: "veh-2",
        customerId: "cust-2",
        plate: "QWE4567",
        brand: "Fiat",
        model: "Strada",
        year: 2021,
        color: "Branca",
        fuel: "FLEX",
        chassis: null,
        mileage: 42000,
        notes: null,
        active: true,
      },
    ],
    ownerships: [
      { vehicleId: "veh-1", customerId: "cust-1", from: T0, to: null },
      { vehicleId: "veh-2", customerId: "cust-2", from: T0, to: null },
    ],
  }
}
