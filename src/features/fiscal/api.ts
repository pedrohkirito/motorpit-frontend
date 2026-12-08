import { apiFetch, type Page } from "@/lib/api/client"
import type {
  CertificateInput,
  FiscalDocType,
  FiscalDocument,
  FiscalPreview,
  FiscalSettings,
  FiscalSettingsInput,
} from "@/features/fiscal/types"

export interface FiscalDocFilters {
  type?: FiscalDocType
  status?: string[]
  q?: string
  from?: string
  to?: string
  serviceOrderId?: string
  page?: number
  pageSize?: number
}

export const fiscalApi = {
  settings: () => apiFetch<FiscalSettings>("/v1/fiscal/settings"),
  saveSettings: (input: FiscalSettingsInput) =>
    apiFetch<FiscalSettings>("/v1/fiscal/settings", { method: "PUT", body: input }),
  uploadCertificate: (input: CertificateInput) =>
    apiFetch<FiscalSettings["certificate"]>("/v1/fiscal/certificate", {
      method: "POST",
      body: input,
    }),
  preview: (orderId: string, type: FiscalDocType) =>
    apiFetch<FiscalPreview>(`/v1/service-orders/${orderId}/fiscal/preview`, { query: { type } }),
  emit: (orderId: string, type: FiscalDocType, idempotencyKey: string) =>
    apiFetch<FiscalDocument>(`/v1/service-orders/${orderId}/fiscal/${type.toLowerCase()}`, {
      method: "POST",
      body: {},
      idempotencyKey,
    }),
  documents: (f: FiscalDocFilters = {}) =>
    apiFetch<Page<FiscalDocument>>("/v1/fiscal/documents", {
      query: {
        type: f.type,
        status: f.status,
        q: f.q,
        from: f.from,
        to: f.to,
        serviceOrderId: f.serviceOrderId,
        page: f.page ?? 1,
        pageSize: f.pageSize ?? 20,
        sort: "-createdAt",
      },
    }),
  document: (id: string) => apiFetch<FiscalDocument>(`/v1/fiscal/documents/${id}`),
  cancel: (id: string, justification: string, idempotencyKey: string) =>
    apiFetch<FiscalDocument>(`/v1/fiscal/documents/${id}/cancel`, {
      method: "POST",
      body: { justification },
      idempotencyKey,
    }),
  resendEmail: (id: string, email: string | null) =>
    apiFetch<FiscalDocument>(`/v1/fiscal/documents/${id}/resend-email`, {
      method: "POST",
      body: { email },
    }),
}
