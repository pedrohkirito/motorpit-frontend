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
import type { MovementType, Part } from "@/features/inventory/types"
import type { FiscalDocument, FiscalSettings } from "@/features/fiscal/types"
import type { PurchasePayment, Supplier } from "@/features/purchasing/types"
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
  /** Saldo não fica aqui: é a soma dos movimentos (fonte da verdade). */
  parts: Omit<Part, "balance">[]
  stockMovements: MockMovement[]
  suppliers: Supplier[]
  purchases: MockPurchase[]
  accounts: MockAccount[]
  settlements: MockSettlement[]
  fiscalSettings: FiscalSettings & {
    tokenValues: { homologacao: string | null; producao: string | null }
  }
  fiscalDocuments: MockFiscalDocument[]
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

export interface MockMovement {
  id: string
  partId: string
  type: MovementType
  quantity: number
  unitCostCents: number | null
  originType: "OS" | "COMPRA" | "AJUSTE"
  originId: string | null
  reason: string | null
  userId: string
  at: string
}

export interface MockPurchase {
  id: string
  supplierId: string
  date: string
  invoiceNumber: string | null
  accessKey: string | null
  serviceOrderId: string | null
  items: { partId: string; quantity: number; unitCostCents: number }[]
  payment: PurchasePayment | null
  notes: string | null
  userId: string
  createdAt: string
}

export interface MockAccount {
  id: string
  kind: "receivables" | "payables"
  /** customerId (receber) ou supplierId (pagar). */
  partyId: string | null
  partyName: string | null
  serviceOrderId: string | null
  purchaseId: string | null
  description: string
  categoryId: string | null
  installmentNumber: number
  installmentCount: number
  amountCents: number
  dueDate: string
  paymentMethodId: string | null
  cancelled: boolean
  cancelReason: string | null
  version: number
  createdAt: string
}

export interface MockSettlement {
  id: string
  accountId: string
  amountCents: number
  date: string
  paymentMethodId: string
  userId: string
  createdAt: string
  reversedAt: string | null
  reversedById: string | null
  reverseReason: string | null
}

export type MockFiscalDocument = Omit<FiscalDocument, "serviceOrderNumber" | "customerName"> & {
  pollsUntilDone: number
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
    schemaVersion: 7,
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
          seedItem("it-2", "PECA", "Óleo 5W30 sintético", 4, 4500, 2800, "p-1"),
          seedItem("it-3", "PECA", "Filtro de óleo", 1, 3800, 2000, "p-2"),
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
          seedItem("it-5", "PECA", "Bieleta dianteira", 2, 9500, 5200, "p-3"),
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
    parts: [
      part(
        "p-1",
        "OLEO-5W30",
        "Óleo 5W30 sintético",
        "L",
        2800,
        4500,
        "27101932",
        null,
        "Prateleira A1",
      ),
      part("p-2", "FILTRO-OL", "Filtro de óleo", "UN", 2000, 3800, "84212300", 2, "Prateleira A2"),
      part("p-3", "BIELETA-D", "Bieleta dianteira", "UN", 5200, 9500, "87088000", null, null),
      part(
        "p-4",
        "PASTILHA-D",
        "Jogo de pastilhas dianteiras",
        "JG",
        8000,
        15000,
        "87083090",
        4,
        "Prateleira B1",
      ),
    ],
    suppliers: [
      {
        id: "sup-1",
        name: "Autopeças Kobrasol Ltda",
        tradeName: "Autopeças Kobrasol",
        document: "11444777000161",
        contactName: "Marcos",
        phone: "4832411234",
        email: "vendas@kobrasolpecas.com.br",
        address: null,
        paymentTerms: "28 dias no boleto",
        notes: null,
        active: true,
      },
      {
        id: "sup-2",
        name: "Distribuidora Sul Peças",
        tradeName: null,
        document: null,
        contactName: null,
        phone: "48988887777",
        email: null,
        address: null,
        paymentTerms: null,
        notes: null,
        active: true,
      },
    ],
    purchases: [
      {
        id: "pur-1",
        supplierId: "sup-1",
        date: "2026-10-01",
        invoiceNumber: "1234",
        accessKey: null,
        serviceOrderId: null,
        items: [
          { partId: "p-1", quantity: 20, unitCostCents: 2800 },
          { partId: "p-2", quantity: 5, unitCostCents: 2000 },
        ],
        payment: {
          paymentMethodId: "pm-boleto",
          installments: [{ number: 1, dueDate: "2026-10-29", amountCents: 66000 }],
        },
        notes: null,
        userId: "user-admin",
        createdAt: "2026-10-01T13:00:00.000Z",
      },
    ],
    stockMovements: [
      mov("mv-1", "p-1", "ENTRADA_COMPRA", 20, 2800, "COMPRA", "pur-1", "2026-10-01T13:00:00.000Z"),
      mov("mv-2", "p-2", "ENTRADA_COMPRA", 5, 2000, "COMPRA", "pur-1", "2026-10-01T13:00:00.000Z"),
      mov(
        "mv-3",
        "p-4",
        "AJUSTE",
        3,
        null,
        "AJUSTE",
        null,
        "2026-10-01T12:00:00.000Z",
        "Inventário inicial",
      ),
      mov("mv-4", "p-1", "SAIDA_OS", -4, 2800, "OS", "os-1", "2026-10-05T13:00:00.000Z"),
      mov("mv-5", "p-2", "SAIDA_OS", -1, 2000, "OS", "os-1", "2026-10-05T13:00:00.000Z"),
      mov("mv-6", "p-3", "SAIDA_OS", -2, 5200, "OS", "os-2", "2026-12-07T14:00:00.000Z"),
    ],
    accounts: [
      acc(
        "ar-1",
        "receivables",
        "cust-2",
        null,
        "os-1",
        null,
        "OS #1",
        "cat-r0",
        1,
        1,
        56800,
        "2026-10-06",
        "pm-pix",
      ),
      acc(
        "ap-1",
        "payables",
        "sup-1",
        null,
        null,
        "pur-1",
        "Compra NF 1234",
        "cat-d0",
        1,
        1,
        66000,
        "2026-10-29",
        "pm-boleto",
      ),
      acc(
        "ap-2",
        "payables",
        null,
        "Imobiliária Central",
        null,
        null,
        "Aluguel dezembro",
        "cat-d1",
        1,
        1,
        250000,
        "2026-12-10",
        "pm-pix",
      ),
    ],
    settlements: [
      {
        id: "st-1",
        accountId: "ar-1",
        amountCents: 56800,
        date: "2026-10-06",
        paymentMethodId: "pm-pix",
        userId: "user-atendente",
        createdAt: "2026-10-06T20:00:00.000Z",
        reversedAt: null,
        reversedById: null,
        reverseReason: null,
      },
      {
        id: "st-2",
        accountId: "ap-1",
        amountCents: 66000,
        date: "2026-10-28",
        paymentMethodId: "pm-boleto",
        userId: "user-admin",
        createdAt: "2026-10-28T15:00:00.000Z",
        reversedAt: null,
        reversedById: null,
        reverseReason: null,
      },
    ],
    fiscalSettings: {
      regime: "SIMPLES_NACIONAL",
      stateRegistration: "123456789",
      municipalRegistration: "98765",
      cnae: "4520001",
      nfeSeries: 1,
      nfeNextNumber: 1,
      nfseSeries: 1,
      nfseNextNumber: 2,
      serviceCode: "14.01",
      issRateBp: 200,
      nfseMode: "MUNICIPAL",
      environment: "HOMOLOGACAO",
      accountantEmail: "contador@escritorio.com.br",
      allowBeforeDelivery: false,
      tokens: { homologacao: true, producao: false },
      tokenValues: { homologacao: "token-homologacao", producao: null },
      certificate: { validUntil: "2027-06-30", subject: "OFICINA PILOTO LTDA:11222333000181" },
    },
    fiscalDocuments: [
      {
        id: "fd-1",
        type: "NFSE",
        ref: "company-1-NFSE-1",
        serviceOrderId: "os-1",
        status: "AUTORIZADA",
        environment: "HOMOLOGACAO",
        number: "1",
        series: "1",
        accessKey: null,
        totalCents: 35000,
        rejectionReason: null,
        cancelReason: null,
        pdfUrl: "data:application/pdf;base64,",
        xmlUrl: "data:application/xml;base64,",
        issuedAt: "2026-10-06T20:10:00.000Z",
        emailSentAt: "2026-10-06T20:10:00.000Z",
        createdAt: "2026-10-06T20:09:00.000Z",
        updatedAt: "2026-10-06T20:10:00.000Z",
        pollsUntilDone: 0,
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
  partId: string | null = null,
): MockOrder["items"][number] {
  return {
    id,
    type,
    description,
    partId,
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

function part(
  id: string,
  code: string,
  description: string,
  unit: Part["unit"],
  costCents: number,
  priceCents: number,
  ncm: string,
  minStock: number | null,
  location: string | null,
): MockState["parts"][number] {
  return {
    id,
    code,
    description,
    brand: null,
    manufacturerCode: null,
    unit,
    category: null,
    costCents,
    priceCents,
    minStock,
    location,
    ncm,
    cfop: "5405",
    origin: "0",
    cest: null,
    ean: null,
    active: true,
  }
}

function mov(
  id: string,
  partId: string,
  type: MovementType,
  quantity: number,
  unitCostCents: number | null,
  originType: MockMovement["originType"],
  originId: string | null,
  at: string,
  reason: string | null = null,
): MockMovement {
  return {
    id,
    partId,
    type,
    quantity,
    unitCostCents,
    originType,
    originId,
    reason,
    userId: "user-admin",
    at,
  }
}

function acc(
  id: string,
  kind: MockAccount["kind"],
  partyId: string | null,
  partyName: string | null,
  serviceOrderId: string | null,
  purchaseId: string | null,
  description: string,
  categoryId: string,
  installmentNumber: number,
  installmentCount: number,
  amountCents: number,
  dueDate: string,
  paymentMethodId: string | null,
): MockAccount {
  return {
    id,
    kind,
    partyId,
    partyName,
    serviceOrderId,
    purchaseId,
    description,
    categoryId,
    installmentNumber,
    installmentCount,
    amountCents,
    dueDate,
    paymentMethodId,
    cancelled: false,
    cancelReason: null,
    version: 1,
    createdAt: `${dueDate}T12:00:00.000Z`,
  }
}
