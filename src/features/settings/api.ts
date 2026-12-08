import { apiFetch, type Page } from "@/lib/api/client"
import type {
  ChecklistTemplate,
  FinancialCategory,
  FinancialCategoryInput,
  PaymentMethod,
  PaymentMethodInput,
  TeamMember,
  TeamMemberInput,
  User,
  UserInput,
  Workshop,
  WorkshopInput,
} from "@/features/settings/types"

const ALL = { page: 1, pageSize: 100 }

export const settingsApi = {
  workshop: () => apiFetch<Workshop>("/v1/workshop"),
  updateWorkshop: (input: WorkshopInput) =>
    apiFetch<Workshop>("/v1/workshop", { method: "PATCH", body: input }),

  checklistTemplate: () => apiFetch<ChecklistTemplate>("/v1/workshop/checklist-template"),
  saveChecklistTemplate: (input: ChecklistTemplate) =>
    apiFetch<ChecklistTemplate>("/v1/workshop/checklist-template", { method: "PUT", body: input }),

  users: () => apiFetch<Page<User>>("/v1/users", { query: ALL }),
  createUser: (input: UserInput & { password: string }) =>
    apiFetch<User>("/v1/users", { method: "POST", body: input }),
  updateUser: (id: string, input: Partial<Omit<UserInput, "password">>) =>
    apiFetch<User>(`/v1/users/${id}`, { method: "PATCH", body: input }),
  deactivateUser: (id: string) =>
    apiFetch<User>(`/v1/users/${id}/deactivate`, { method: "POST", body: {} }),
  activateUser: (id: string) =>
    apiFetch<User>(`/v1/users/${id}/activate`, { method: "POST", body: {} }),

  teamMembers: () => apiFetch<Page<TeamMember>>("/v1/team-members", { query: ALL }),
  createTeamMember: (input: TeamMemberInput) =>
    apiFetch<TeamMember>("/v1/team-members", { method: "POST", body: input }),
  updateTeamMember: (id: string, input: Partial<TeamMemberInput>) =>
    apiFetch<TeamMember>(`/v1/team-members/${id}`, { method: "PATCH", body: input }),

  paymentMethods: () => apiFetch<Page<PaymentMethod>>("/v1/payment-methods", { query: ALL }),
  createPaymentMethod: (input: PaymentMethodInput) =>
    apiFetch<PaymentMethod>("/v1/payment-methods", {
      method: "POST",
      body: { ...input, receivingDays: input.receivingDays ?? 0 },
    }),
  updatePaymentMethod: (id: string, input: Partial<PaymentMethodInput>) =>
    apiFetch<PaymentMethod>(`/v1/payment-methods/${id}`, {
      method: "PATCH",
      body: { ...input, receivingDays: input.receivingDays ?? undefined },
    }),

  categories: () => apiFetch<Page<FinancialCategory>>("/v1/financial-categories", { query: ALL }),
  createCategory: (input: FinancialCategoryInput) =>
    apiFetch<FinancialCategory>("/v1/financial-categories", { method: "POST", body: input }),
  updateCategory: (id: string, input: Partial<FinancialCategoryInput>) =>
    apiFetch<FinancialCategory>(`/v1/financial-categories/${id}`, { method: "PATCH", body: input }),
}
