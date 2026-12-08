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
import type {
  DeliverPayment,
  OrderChecklistItem,
  OrderItem,
  OrderPhoto,
  OrderStatus,
} from "@/features/service-orders/types"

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
  orders: MockOrder[]
  orderEvents: MockOrderEvent[]
  orderSeq: number
}

/** Credenciais de exemplo (só na API simulada). */
export interface MockOrder {
  id: string
  number: number
  status: OrderStatus
  version: number
  customerId: string
  vehicleId: string
  mileage: number | null
  mechanicId: string | null
  attendantId: string
  expectedDeliveryAt: string | null
  complaint: string | null
  diagnosis: string | null
  customerNotes: string | null
  internalNotes: string | null
  discountCents: number
  items: (OrderItem & { id: string; unitCostCents: number | null })[]
  checklist: OrderChecklistItem[]
  photos: (OrderPhoto & { fileKey: string })[]
  quoteValidUntil: string | null
  openedAt: string
  approvedAt: string | null
  approvedById: string | null
  deliveredAt: string | null
  rejectionReason: string | null
  cancellationReason: string | null
  payment: DeliverPayment | null
}

export interface MockOrderEvent {
  id: string
  orderId: string
  from: OrderStatus | null
  to: OrderStatus
  at: string
  userId: string
  reason: string | null
}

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
    schemaVersion: 4,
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
    orderSeq: 2,
    orders: [
      {
        id: "os-1",
        number: 1,
        status: "ENTREGUE",
        version: 5,
        customerId: "cust-2",
        vehicleId: "veh-2",
        mileage: 40000,
        mechanicId: "tm-1",
        attendantId: "user-atendente",
        expectedDeliveryAt: null,
        complaint: "Revisão dos 40 mil km",
        diagnosis: null,
        customerNotes: null,
        internalNotes: null,
        discountCents: 0,
        items: [
          seedItem("it-1", "SERVICO", "Revisão completa", 1, 35000, null),
          seedItem("it-2", "PECA", "Óleo 5W30 (litro)", 4, 4500, 2800),
          seedItem("it-3", "PECA", "Filtro de óleo", 1, 3800, 2000),
        ],
        checklist: [],
        photos: [],
        quoteValidUntil: null,
        openedAt: "2026-10-05T12:00:00.000Z",
        approvedAt: "2026-10-05T13:00:00.000Z",
        approvedById: "user-atendente",
        deliveredAt: "2026-10-06T20:00:00.000Z",
        rejectionReason: null,
        cancellationReason: null,
        payment: {
          paymentMethodId: "pm-pix",
          installments: [{ number: 1, dueDate: "2026-10-06", amountCents: 56800 }],
        },
      },
      {
        id: "os-2",
        number: 2,
        status: "EM_EXECUCAO",
        version: 3,
        customerId: "cust-1",
        vehicleId: "veh-1",
        mileage: 85000,
        mechanicId: "tm-1",
        attendantId: "user-atendente",
        expectedDeliveryAt: null,
        complaint: "Barulho na suspensão dianteira",
        diagnosis: "Bieletas gastas",
        customerNotes: null,
        internalNotes: null,
        discountCents: 0,
        items: [
          seedItem("it-4", "SERVICO", "Troca de bieletas", 1, 18000, null),
          seedItem("it-5", "PECA", "Bieleta dianteira", 2, 9500, 5200),
        ],
        checklist: [],
        photos: [],
        quoteValidUntil: null,
        openedAt: "2026-12-07T12:00:00.000Z",
        approvedAt: "2026-12-07T14:00:00.000Z",
        approvedById: "user-atendente",
        deliveredAt: null,
        rejectionReason: null,
        cancellationReason: null,
        payment: null,
      },
    ],
    orderEvents: [
      ev("ev-1", "os-1", null, "ORCAMENTO", "2026-10-05T12:00:00.000Z"),
      ev("ev-2", "os-1", "ORCAMENTO", "APROVADO", "2026-10-05T13:00:00.000Z"),
      ev("ev-3", "os-1", "APROVADO", "EM_EXECUCAO", "2026-10-05T14:00:00.000Z"),
      ev("ev-4", "os-1", "EM_EXECUCAO", "PRONTO", "2026-10-06T18:00:00.000Z"),
      ev("ev-5", "os-1", "PRONTO", "ENTREGUE", "2026-10-06T20:00:00.000Z"),
      ev("ev-6", "os-2", null, "ORCAMENTO", "2026-12-07T12:00:00.000Z"),
      ev("ev-7", "os-2", "ORCAMENTO", "APROVADO", "2026-12-07T14:00:00.000Z"),
      ev("ev-8", "os-2", "APROVADO", "EM_EXECUCAO", "2026-12-07T15:00:00.000Z"),
    ],
  }
}

function seedItem(
  id: string,
  type: "SERVICO" | "PECA",
  description: string,
  quantity: number,
  unitPriceCents: number,
  unitCostCents: number | null,
): MockOrder["items"][number] {
  return {
    id,
    type,
    description,
    partId: null,
    quantity,
    unitPriceCents,
    discountCents: 0,
    totalCents: Math.round(quantity * unitPriceCents),
    unitCostCents,
  }
}

function ev(
  id: string,
  orderId: string,
  from: OrderStatus | null,
  to: OrderStatus,
  at: string,
): MockOrderEvent {
  return { id, orderId, from, to, at, userId: "user-atendente", reason: null }
}
