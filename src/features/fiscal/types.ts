export type FiscalDocType = "NFE" | "NFSE"
export type FiscalStatus = "PROCESSANDO" | "AUTORIZADA" | "REJEITADA" | "CANCELADA" | "ERRO"
export type TaxRegime = "SIMPLES_NACIONAL" | "SIMPLES_EXCESSO" | "NORMAL" | "MEI"
export type FiscalEnvironment = "HOMOLOGACAO" | "PRODUCAO"

export const DOC_TYPE_LABELS: Record<FiscalDocType, string> = {
  NFE: "NF-e (peças)",
  NFSE: "NFS-e (serviços)",
}

export const FISCAL_STATUS_LABELS: Record<FiscalStatus, string> = {
  PROCESSANDO: "Processando",
  AUTORIZADA: "Autorizada",
  REJEITADA: "Rejeitada",
  CANCELADA: "Cancelada",
  ERRO: "Erro",
}

export const REGIME_LABELS: Record<TaxRegime, string> = {
  SIMPLES_NACIONAL: "Simples Nacional",
  SIMPLES_EXCESSO: "Simples Nacional (excesso de sublimite)",
  NORMAL: "Regime normal (Lucro Presumido/Real)",
  MEI: "MEI",
}

export interface FiscalSettings {
  regime: TaxRegime
  stateRegistration: string | null
  municipalRegistration: string | null
  cnae: string | null
  nfeSeries: number
  nfeNextNumber: number
  nfseSeries: number
  nfseNextNumber: number
  /** Item da lista de serviços (LC 116) / código municipal. */
  serviceCode: string | null
  /** Alíquota de ISS em pontos-base (200 = 2%). */
  issRateBp: number
  nfseMode: "MUNICIPAL" | "NACIONAL"
  environment: FiscalEnvironment
  accountantEmail: string | null
  /** Permite emitir antes da entrega (status Pronto). */
  allowBeforeDelivery: boolean
  /** Tokens nunca voltam da API; só se estão configurados. */
  tokens: { homologacao: boolean; producao: boolean }
  certificate: { validUntil: string | null; subject: string | null }
}

export type FiscalSettingsInput = Omit<FiscalSettings, "tokens" | "certificate"> & {
  /** Só enviados quando o usuário digita um novo valor. */
  tokenHomologacao?: string
  tokenProducao?: string
}

export interface CertificateInput {
  fileBase64: string
  password: string
}

export interface FiscalDocument {
  id: string
  type: FiscalDocType
  ref: string
  serviceOrderId: string
  serviceOrderNumber: number
  customerName: string
  status: FiscalStatus
  environment: FiscalEnvironment
  number: string | null
  series: string | null
  accessKey: string | null
  totalCents: number
  rejectionReason: string | null
  cancelReason: string | null
  pdfUrl: string | null
  xmlUrl: string | null
  issuedAt: string | null
  emailSentAt: string | null
  createdAt: string
  updatedAt: string
}

export interface FiscalPreviewItem {
  description: string
  code: string | null
  ncm: string | null
  cfop: string | null
  quantity: number
  unitPriceCents: number
  totalCents: number
}

export interface FiscalPreview {
  type: FiscalDocType
  environment: FiscalEnvironment
  /** Sem problemas = pode emitir. */
  problems: { field: string; message: string }[]
  issuer: { name: string; cnpj: string | null }
  recipient: { name: string; document: string | null; email: string | null; address: string | null }
  items: FiscalPreviewItem[]
  totalCents: number
  /** Estimativa exibida (ISS na NFS-e). */
  taxes: { issCents: number | null }
  serviceCode: string | null
}

export const ACTIVE_STATUSES: FiscalStatus[] = ["PROCESSANDO", "AUTORIZADA"]

export function certificateDaysLeft(validUntil: string | null, today: string): number | null {
  if (!validUntil) return null
  const ms = Date.parse(`${validUntil}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)
  return Math.round(ms / 86_400_000)
}

/** Justificativa de cancelamento: mínimo de 15 caracteres (regra da SEFAZ). */
export function isValidJustification(text: string): boolean {
  return text.trim().length >= 15
}
