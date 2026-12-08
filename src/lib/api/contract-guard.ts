/**
 * Guarda de contrato: falha o `typecheck` (e o build) se o OpenAPI do backend
 * (openapi/backend-openapi.json → schema.d.ts) divergir dos tipos que as telas usam.
 *
 * - Respostas: o que o backend devolve precisa ser atribuível ao tipo do frontend.
 * - Corpos de requisição: o que o frontend envia precisa ser aceito pelo backend.
 *
 * Atualize com `npm run api:generate` (copia o openapi.json do backend) e rode `npm run typecheck`.
 */
import type { paths } from "@/lib/api/schema"
import type { Page } from "@/lib/api/client"
import type { LoginInput, Session } from "@/features/auth/types"
import type {
  Customer,
  CustomerInput,
  CustomerHistory,
  SearchResult,
  Vehicle,
  VehicleHistory,
  VehicleInput,
} from "@/features/customers/types"
import type {
  Account,
  AccountInput,
  AccountSummary,
  AccountUpdate,
  CashFlow,
  SettlementInput,
} from "@/features/finance/types"
import type {
  CertificateInput,
  FiscalDocument,
  FiscalPreview,
  FiscalSettings,
  FiscalSettingsInput,
} from "@/features/fiscal/types"
import type {
  Dashboard,
  DueAccountsReport,
  ProfitReport,
  RevenueReport,
  TopItem,
} from "@/features/reports/types"
import type { AdjustmentInput, Part, PartInput, StockMovement } from "@/features/inventory/types"
import type {
  Purchase,
  PurchaseInput,
  PurchaseSummary,
  Supplier,
  SupplierInput,
} from "@/features/purchasing/types"
import type {
  CreateOrderInput,
  OrderEvent,
  OrderItemInput,
  PrintData,
  ServiceOrder,
  ServiceOrderSummary,
  UpdateOrderInput,
} from "@/features/service-orders/types"
import type {
  ChecklistTemplate,
  FinancialCategory,
  FinancialCategoryInput,
  PaymentMethod,
  PaymentMethodInput,
  PresignInput,
  PresignResult,
  TeamMember,
  TeamMemberInput,
  User,
  UserInput,
  Workshop,
  WorkshopInput,
} from "@/features/settings/types"

type Method = "get" | "post" | "put" | "patch" | "delete"
type Op<P extends keyof paths, M extends Method> = NonNullable<paths[P][M]>
type Json<R> = R extends { content: { "application/json": infer J } } ? J : never
type Ok<R> = R extends { 200: infer A } ? Json<A> : R extends { 201: infer B } ? Json<B> : never
/** Corpo de resposta 200/201 do endpoint. */
export type ApiRes<P extends keyof paths, M extends Method> =
  Op<P, M> extends { responses: infer R } ? Ok<R> : never
/** Corpo JSON da requisição do endpoint. */
export type ApiBody<P extends keyof paths, M extends Method> =
  Op<P, M> extends {
    requestBody?: infer B
  }
    ? Json<NonNullable<B>>
    : never

/** Compila só se A for atribuível a B (e nenhum dos dois for `never`). */
type Check<A extends B, B> = [A] extends [never] ? "never" : true
const ok = <T extends true>() => 0 as unknown as T

export const responses = [
  ok<Check<ApiRes<"/v1/auth/session", "get">, Session>>(),
  ok<Check<ApiRes<"/v1/auth/login", "post">, Session>>(),
  ok<Check<ApiRes<"/v1/workshop", "get">, Workshop>>(),
  ok<Check<ApiRes<"/v1/workshop/checklist-template", "get">, ChecklistTemplate>>(),
  ok<Check<ApiRes<"/v1/users", "get">, Page<User>>>(),
  ok<Check<ApiRes<"/v1/team-members", "get">, Page<TeamMember>>>(),
  ok<Check<ApiRes<"/v1/payment-methods", "get">, Page<PaymentMethod>>>(),
  ok<Check<ApiRes<"/v1/financial-categories", "get">, Page<FinancialCategory>>>(),
  ok<Check<ApiRes<"/v1/files/presign", "post">, PresignResult>>(),
  ok<Check<ApiRes<"/v1/customers", "get">, Page<Customer>>>(),
  ok<Check<ApiRes<"/v1/customers/{id}", "get">, Customer>>(),
  ok<Check<ApiRes<"/v1/customers/{id}/history", "get">, CustomerHistory>>(),
  ok<Check<ApiRes<"/v1/vehicles", "get">, Page<Vehicle>>>(),
  ok<Check<ApiRes<"/v1/vehicles/{id}", "get">, Vehicle>>(),
  ok<Check<ApiRes<"/v1/vehicles/{id}/history", "get">, VehicleHistory>>(),
  ok<Check<ApiRes<"/v1/search", "get">, { results: SearchResult[] }>>(),
  ok<Check<ApiRes<"/v1/service-orders", "get">, Page<ServiceOrderSummary>>>(),
  ok<Check<ApiRes<"/v1/service-orders/{id}", "get">, ServiceOrder>>(),
  ok<Check<ApiRes<"/v1/service-orders/{id}/deliver", "post">, ServiceOrder>>(),
  ok<Check<ApiRes<"/v1/service-orders/{id}/events", "get">, OrderEvent[]>>(),
  ok<Check<ApiRes<"/v1/service-orders/{id}/print", "get">, PrintData>>(),
  ok<Check<ApiRes<"/v1/parts", "get">, Page<Part>>>(),
  ok<Check<ApiRes<"/v1/parts/{id}", "get">, Part>>(),
  ok<Check<ApiRes<"/v1/parts/{id}/movements", "get">, Page<StockMovement>>>(),
  ok<Check<ApiRes<"/v1/suppliers", "get">, Page<Supplier>>>(),
  ok<Check<ApiRes<"/v1/purchases", "get">, Page<PurchaseSummary>>>(),
  ok<Check<ApiRes<"/v1/purchases/{id}", "get">, Purchase>>(),
  ok<Check<ApiRes<"/v1/receivables", "get">, Page<Account> & { summary: AccountSummary }>>(),
  ok<Check<ApiRes<"/v1/receivables/{id}", "get">, Account>>(),
  ok<Check<ApiRes<"/v1/payables/{id}", "get">, Account>>(),
  ok<Check<ApiRes<"/v1/cash-flow", "get">, CashFlow>>(),
  ok<Check<ApiRes<"/v1/fiscal/settings", "get">, FiscalSettings>>(),
  ok<Check<ApiRes<"/v1/fiscal/certificate", "post">, FiscalSettings["certificate"]>>(),
  ok<Check<ApiRes<"/v1/service-orders/{id}/fiscal/preview", "get">, FiscalPreview>>(),
  ok<Check<ApiRes<"/v1/service-orders/{id}/fiscal/nfe", "post">, FiscalDocument>>(),
  ok<Check<ApiRes<"/v1/service-orders/{id}/fiscal/nfse", "post">, FiscalDocument>>(),
  ok<Check<ApiRes<"/v1/fiscal/documents", "get">, Page<FiscalDocument>>>(),
  ok<Check<ApiRes<"/v1/fiscal/documents/{id}", "get">, FiscalDocument>>(),
  ok<Check<ApiRes<"/v1/fiscal/documents/{id}/cancel", "post">, FiscalDocument>>(),
  ok<Check<ApiRes<"/v1/fiscal/documents/{id}/resend-email", "post">, FiscalDocument>>(),
  ok<Check<ApiRes<"/v1/reports/dashboard", "get">, Dashboard>>(),
  ok<Check<ApiRes<"/v1/reports/revenue", "get">, RevenueReport>>(),
  ok<Check<ApiRes<"/v1/reports/profit-by-order", "get">, ProfitReport>>(),
  ok<Check<ApiRes<"/v1/reports/top-items", "get">, { rows: TopItem[] }>>(),
  ok<Check<ApiRes<"/v1/reports/due-accounts", "get">, DueAccountsReport>>(),
]

export const requests = [
  ok<Check<LoginInput, ApiBody<"/v1/auth/login", "post">>>(),
  ok<Check<WorkshopInput, ApiBody<"/v1/workshop", "patch">>>(),
  ok<Check<UserInput & { password: string }, ApiBody<"/v1/users", "post">>>(),
  ok<Check<Partial<Omit<UserInput, "password">>, ApiBody<"/v1/users/{id}", "patch">>>(),
  ok<Check<TeamMemberInput, ApiBody<"/v1/team-members", "post">>>(),
  ok<
    Check<PaymentMethodInput & { receivingDays: number }, ApiBody<"/v1/payment-methods", "post">>
  >(),
  ok<Check<FinancialCategoryInput, ApiBody<"/v1/financial-categories", "post">>>(),
  ok<Check<PresignInput, ApiBody<"/v1/files/presign", "post">>>(),
  ok<Check<CustomerInput, ApiBody<"/v1/customers", "post">>>(),
  ok<Check<VehicleInput, ApiBody<"/v1/vehicles", "post">>>(),
  ok<Check<CreateOrderInput, ApiBody<"/v1/service-orders", "post">>>(),
  ok<Check<UpdateOrderInput & { version: number }, ApiBody<"/v1/service-orders/{id}", "patch">>>(),
  ok<
    Check<
      { version: number; items: OrderItemInput[]; discountCents: number },
      ApiBody<"/v1/service-orders/{id}/items", "put">
    >
  >(),
  ok<Check<PartInput, ApiBody<"/v1/parts", "post">>>(),
  ok<Check<AdjustmentInput, ApiBody<"/v1/parts/{id}/adjustments", "post">>>(),
  ok<Check<SupplierInput, ApiBody<"/v1/suppliers", "post">>>(),
  ok<Check<PurchaseInput, ApiBody<"/v1/purchases", "post">>>(),
  ok<Check<AccountInput, ApiBody<"/v1/receivables", "post">>>(),
  ok<Check<AccountUpdate, ApiBody<"/v1/receivables/{id}", "patch">>>(),
  ok<Check<SettlementInput, ApiBody<"/v1/receivables/{id}/settlements", "post">>>(),
  ok<Check<FiscalSettingsInput, ApiBody<"/v1/fiscal/settings", "put">>>(),
  ok<Check<CertificateInput, ApiBody<"/v1/fiscal/certificate", "post">>>(),
  ok<Check<{ justification: string }, ApiBody<"/v1/fiscal/documents/{id}/cancel", "post">>>(),
  ok<Check<{ email: string | null }, ApiBody<"/v1/fiscal/documents/{id}/resend-email", "post">>>(),
]
