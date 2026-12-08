import { http, HttpResponse } from "msw"
import { db, persist, uid, nowISO } from "@/mocks/db"
import { API, apiError, matchesQuery, paginate } from "@/mocks/http"
import { authed } from "@/mocks/auth"
import { orderEffects } from "@/mocks/handlers/orders"
import type { MockFiscalDocument, MockOrder } from "@/mocks/seed"
import type {
  FiscalDocType,
  FiscalDocument,
  FiscalPreview,
  FiscalSettingsInput,
} from "@/features/fiscal/types"
import { ACTIVE_STATUSES } from "@/features/fiscal/types"
import { formatAddress } from "@/lib/address"
import { todayISO } from "@/lib/format"
import { PERMISSIONS } from "@/lib/permissions"

const json = async <T>(r: Request) => (await r.json()) as T
const keys = new Map<string, FiscalDocument>()

/** Quantas consultas a nota fica "processando" antes de autorizar (simula a SEFAZ). */
export const MOCK_POLLS_UNTIL_DONE = 1

function docDto(d: MockFiscalDocument): FiscalDocument {
  const s = db()
  const o = s.orders.find((x) => x.id === d.serviceOrderId)
  const { pollsUntilDone: _p, ...rest } = d
  return {
    ...rest,
    serviceOrderNumber: o?.number ?? 0,
    customerName: s.customers.find((c) => c.id === o?.customerId)?.name ?? "",
  }
}

/** Avança a nota processando (o backend faz isso por webhook ou polling na Focus). */
function advance(d: MockFiscalDocument) {
  if (d.status !== "PROCESSANDO") return
  if (d.pollsUntilDone > 0) {
    d.pollsUntilDone -= 1
    return
  }
  const fs = db().fiscalSettings
  const isNfe = d.type === "NFE"
  const number = isNfe ? fs.nfeNextNumber++ : fs.nfseNextNumber++
  d.status = "AUTORIZADA"
  d.number = String(number)
  d.series = String(isNfe ? fs.nfeSeries : fs.nfseSeries)
  d.accessKey = isNfe
    ? `4226121122233300018155001${String(number).padStart(9, "0")}1234567890`
    : null
  d.pdfUrl = "data:application/pdf;base64,"
  d.xmlUrl = "data:application/xml;base64,"
  d.issuedAt = nowISO()
  d.updatedAt = nowISO()
  persist()
}

export function buildPreview(o: MockOrder, type: FiscalDocType): FiscalPreview {
  const s = db()
  const fs = s.fiscalSettings
  const c = s.customers.find((x) => x.id === o.customerId)
  const problems: FiscalPreview["problems"] = []
  const items = o.items
    .filter((i) => i.type === (type === "NFE" ? "PECA" : "SERVICO"))
    .map((i) => {
      const part = s.parts.find((p) => p.id === i.partId)
      if (type === "NFE" && !part?.ncm)
        problems.push({
          field: `items.${i.id}.ncm`,
          message: `Peça "${i.description}" sem NCM no cadastro.`,
        })
      return {
        description: i.description,
        code: part?.code ?? null,
        ncm: part?.ncm ?? null,
        cfop: part?.cfop ?? null,
        quantity: i.quantity,
        unitPriceCents: i.unitPriceCents,
        totalCents: i.totalCents,
      }
    })
  if (!items.length)
    problems.push({
      field: "items",
      message: type === "NFE" ? "A OS não tem peças." : "A OS não tem serviços.",
    })
  if (!c?.document) problems.push({ field: "customer.document", message: "Cliente sem CPF/CNPJ." })
  if (type === "NFE" && !c?.address)
    problems.push({
      field: "customer.address",
      message: "Cliente sem endereço (obrigatório na NF-e).",
    })
  if (!s.workshop.cnpj) problems.push({ field: "workshop.cnpj", message: "Oficina sem CNPJ." })
  if (type === "NFSE" && !fs.serviceCode)
    problems.push({ field: "fiscal.serviceCode", message: "Código do serviço não configurado." })
  const env = fs.environment === "HOMOLOGACAO" ? "homologacao" : "producao"
  if (!fs.tokens[env])
    problems.push({
      field: "fiscal.token",
      message: "Token da Focus NFe não configurado para este ambiente.",
    })
  const validUntil = fs.certificate.validUntil
  if (type === "NFE" && (!validUntil || validUntil < todayISO()))
    problems.push({
      field: "fiscal.certificate",
      message: "Certificado digital ausente ou vencido.",
    })
  const totalCents = items.reduce((t, i) => t + i.totalCents, 0)
  // Desconto geral da OS fica fora da nota nesta versão (só descontos por item).
  return {
    type,
    environment: fs.environment,
    problems,
    issuer: { name: s.workshop.legalName ?? s.workshop.name, cnpj: s.workshop.cnpj },
    recipient: {
      name: c?.name ?? "",
      document: c?.document ?? null,
      email: c?.email ?? null,
      address: c?.address ? formatAddress(c.address) : null,
    },
    items,
    totalCents,
    taxes: { issCents: type === "NFSE" ? Math.round((totalCents * fs.issRateBp) / 10000) : null },
    serviceCode: type === "NFSE" ? fs.serviceCode : null,
  }
}

// OS com nota autorizada (ou processando) não pode ser cancelada.
orderEffects.guards.push((o, _from, to) => {
  if (to !== "CANCELADO") return
  const active = db().fiscalDocuments.some(
    (d) => d.serviceOrderId === o.id && ACTIVE_STATUSES.includes(d.status),
  )
  if (active)
    return apiError(
      422,
      "NOTA_EMITIDA",
      "Esta OS tem nota fiscal emitida. Cancele a nota antes de cancelar a OS.",
    )
})

export const fiscalHandlers = [
  http.get(
    `${API}/fiscal/settings`,
    authed(() => {
      const { tokenValues: _t, ...rest } = db().fiscalSettings
      return HttpResponse.json(rest)
    }),
  ),
  http.put(
    `${API}/fiscal/settings`,
    authed(async (_u, { request }) => {
      const { tokenHomologacao, tokenProducao, ...input } = await json<FiscalSettingsInput>(request)
      const fs = db().fiscalSettings
      Object.assign(fs, input)
      if (tokenHomologacao) fs.tokenValues.homologacao = tokenHomologacao
      if (tokenProducao) fs.tokenValues.producao = tokenProducao
      fs.tokens = { homologacao: !!fs.tokenValues.homologacao, producao: !!fs.tokenValues.producao }
      persist()
      const { tokenValues: _t, ...rest } = fs
      return HttpResponse.json(rest)
    }, PERMISSIONS.FISCAL_CONFIGURAR),
  ),
  http.post(
    `${API}/fiscal/certificate`,
    authed(async (_u, { request }) => {
      const { fileBase64, password } = await json<{ fileBase64: string; password: string }>(request)
      if (!fileBase64 || !password) return apiError(400, "VALIDACAO", "Envie o arquivo e a senha.")
      if (password === "errada")
        return apiError(422, "CERTIFICADO_INVALIDO", "Senha do certificado incorreta.")
      const fs = db().fiscalSettings
      const next = new Date()
      next.setFullYear(next.getFullYear() + 1)
      fs.certificate = {
        validUntil: todayISO(next),
        subject: `${db().workshop.legalName?.toUpperCase()}:${db().workshop.cnpj}`,
      }
      persist()
      return HttpResponse.json(fs.certificate)
    }, PERMISSIONS.FISCAL_CONFIGURAR),
  ),
  http.get(
    `${API}/service-orders/:id/fiscal/preview`,
    authed((_u, { request, params }) => {
      const o = db().orders.find((x) => x.id === params.id)
      if (!o) return apiError(404, "NAO_ENCONTRADO", "OS não encontrada.")
      const type = (new URL(request.url).searchParams.get("type") ?? "NFE") as FiscalDocType
      return HttpResponse.json(buildPreview(o, type))
    }),
  ),
  http.post(
    `${API}/service-orders/:id/fiscal/:type`,
    authed((_u, { request, params }) => {
      const k = request.headers.get("Idempotency-Key")
      if (k && keys.has(k)) return HttpResponse.json(keys.get(k), { status: 201 })
      const s = db()
      const o = s.orders.find((x) => x.id === params.id)
      if (!o) return apiError(404, "NAO_ENCONTRADO", "OS não encontrada.")
      const type = String(params.type).toUpperCase() as FiscalDocType
      if (type !== "NFE" && type !== "NFSE")
        return apiError(404, "NAO_ENCONTRADO", "Tipo inválido.")
      const allowed =
        o.status === "ENTREGUE" || (o.status === "PRONTO" && s.fiscalSettings.allowBeforeDelivery)
      if (!allowed) return apiError(422, "OS_NAO_ENTREGUE", "A nota é emitida depois da entrega.")
      if (
        s.fiscalDocuments.some(
          (d) => d.serviceOrderId === o.id && d.type === type && ACTIVE_STATUSES.includes(d.status),
        )
      )
        return apiError(409, "NOTA_JA_EMITIDA", "Já existe uma nota deste tipo para a OS.")
      const preview = buildPreview(o, type)
      if (preview.problems.length)
        return apiError(
          422,
          "DADOS_FISCAIS_INCOMPLETOS",
          "Corrija os dados antes de emitir.",
          preview.problems.map((p) => ({ path: p.field, message: p.message })),
        )
      const seq = s.fiscalDocuments.filter((d) => d.type === type).length + 1
      const d: MockFiscalDocument = {
        id: uid(),
        type,
        ref: `${s.company.id}-${type}-${seq}`,
        serviceOrderId: o.id,
        status: "PROCESSANDO",
        environment: s.fiscalSettings.environment,
        number: null,
        series: null,
        accessKey: null,
        totalCents: preview.totalCents,
        rejectionReason: null,
        cancelReason: null,
        pdfUrl: null,
        xmlUrl: null,
        issuedAt: null,
        emailSentAt: null,
        createdAt: nowISO(),
        updatedAt: nowISO(),
        pollsUntilDone: MOCK_POLLS_UNTIL_DONE,
      }
      s.fiscalDocuments.push(d)
      persist()
      const dto = docDto(d)
      if (k) keys.set(k, dto)
      return HttpResponse.json(dto, { status: 201 })
    }, PERMISSIONS.FISCAL_EMITIR),
  ),
  http.get(
    `${API}/fiscal/documents`,
    authed((_u, { request }) => {
      const url = new URL(request.url)
      const sp = url.searchParams
      const type = sp.get("type")
      const statuses = sp
        .getAll("status")
        .flatMap((x) => x.split(","))
        .filter(Boolean)
      const q = sp.get("q")
      const from = sp.get("from")
      const to = sp.get("to")
      const orderId = sp.get("serviceOrderId")
      const all = db().fiscalDocuments
      all.forEach(advance)
      const rows = all
        .filter((d) => !type || d.type === type)
        .filter((d) => !orderId || d.serviceOrderId === orderId)
        .map(docDto)
        .filter((d) => !statuses.length || statuses.includes(d.status))
        .filter((d) => !from || todayISO(new Date(d.createdAt)) >= from)
        .filter((d) => !to || todayISO(new Date(d.createdAt)) <= to)
        .filter((d) => {
          if (!q) return true
          if (/^#\d+$/.test(q.trim())) return `#${d.serviceOrderNumber}` === q.trim()
          return matchesQuery(q, d.customerName, d.number)
        })
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      return HttpResponse.json(paginate(rows, url))
    }),
  ),
  http.get(
    `${API}/fiscal/documents/:id`,
    authed((_u, { params }) => {
      const d = db().fiscalDocuments.find((x) => x.id === params.id)
      if (!d) return apiError(404, "NAO_ENCONTRADO", "Nota não encontrada.")
      advance(d)
      return HttpResponse.json(docDto(d))
    }),
  ),
  http.post(
    `${API}/fiscal/documents/:id/cancel`,
    authed(async (_u, { request, params }) => {
      const k = request.headers.get("Idempotency-Key")
      if (k && keys.has(k)) return HttpResponse.json(keys.get(k))
      const d = db().fiscalDocuments.find((x) => x.id === params.id)
      if (!d) return apiError(404, "NAO_ENCONTRADO", "Nota não encontrada.")
      const { justification } = await json<{ justification: string }>(request)
      if ((justification ?? "").trim().length < 15)
        return apiError(400, "VALIDACAO", "A justificativa precisa ter ao menos 15 caracteres.")
      if (d.status !== "AUTORIZADA")
        return apiError(422, "NOTA_NAO_CANCELAVEL", "Só notas autorizadas podem ser canceladas.")
      d.status = "CANCELADA"
      d.cancelReason = justification.trim()
      d.updatedAt = nowISO()
      persist()
      const dto = docDto(d)
      if (k) keys.set(k, dto)
      return HttpResponse.json(dto)
    }, PERMISSIONS.FISCAL_EMITIR),
  ),
  http.post(
    `${API}/fiscal/documents/:id/resend-email`,
    authed((_u, { params }) => {
      const d = db().fiscalDocuments.find((x) => x.id === params.id)
      if (!d) return apiError(404, "NAO_ENCONTRADO", "Nota não encontrada.")
      if (d.status !== "AUTORIZADA")
        return apiError(422, "NOTA_NAO_AUTORIZADA", "A nota não está autorizada.")
      d.emailSentAt = nowISO()
      persist()
      return HttpResponse.json(docDto(d))
    }),
  ),
]
