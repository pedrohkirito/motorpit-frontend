import { http, HttpResponse } from "msw"
import { db, persist, uid, nowISO } from "@/mocks/db"
import { API, apiError, paginate } from "@/mocks/http"
import { authed, publicUser } from "@/mocks/auth"
import { PERMISSIONS } from "@/lib/permissions"
import { env } from "@/lib/env"
import type { Workshop } from "@/features/settings/types"

const body = async <T>(r: Request) => (await r.json()) as T
const CONFIG = PERMISSIONS.CONFIG_EDITAR
const USERS = PERMISSIONS.USUARIOS_GERENCIAR
const LOGO_PLACEHOLDER =
  "data:image/svg+xml;utf8," +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" width="120" height="40"><rect width="120" height="40" fill="#f97316"/><text x="10" y="26" fill="white" font-family="Arial" font-size="16">LOGO</text></svg>',
  )

export const settingsHandlers = [
  http.get(
    `${API}/workshop`,
    authed(() => HttpResponse.json(db().workshop)),
  ),
  http.patch(
    `${API}/workshop`,
    authed(async (_u, { request }) => {
      const input = await body<Partial<Workshop>>(request)
      const s = db()
      s.workshop = { ...s.workshop, ...input }
      if (input.logoFileKey) s.workshop.logoUrl = LOGO_PLACEHOLDER
      persist()
      return HttpResponse.json(s.workshop)
    }, CONFIG),
  ),
  http.get(
    `${API}/workshop/checklist-template`,
    authed(() => HttpResponse.json({ items: db().checklist })),
  ),
  http.put(
    `${API}/workshop/checklist-template`,
    authed(async (_u, { request }) => {
      const { items } = await body<{ items: { id?: string; label: string }[] }>(request)
      db().checklist = items.map((i) => ({ id: i.id ?? uid(), label: i.label }))
      persist()
      return HttpResponse.json({ items: db().checklist })
    }, CONFIG),
  ),

  // Arquivos (URL pré-assinada simulada)
  http.post(
    `${API}/files/presign`,
    authed(async (_u, { request }) => {
      const { purpose, contentType, sizeBytes } = await body<{
        purpose: string
        contentType: string
        sizeBytes: number
      }>(request)
      if (sizeBytes > 8 * 1024 * 1024) return apiError(400, "VALIDACAO", "Arquivo maior que 8 MB.")
      const fileKey = `companies/${db().company.id}/${purpose}/${uid()}`
      return HttpResponse.json({
        uploadUrl: `${env.apiUrl}/__mock-s3/${fileKey}`,
        fileKey,
        contentType,
      })
    }),
  ),
  http.put(`${env.apiUrl}/__mock-s3/*`, () => new HttpResponse(null, { status: 200 })),

  // Usuários
  http.get(
    `${API}/users`,
    authed(
      (_u, { request }) =>
        HttpResponse.json(paginate(db().users.map(publicUser), new URL(request.url))),
      USERS,
    ),
  ),
  http.post(
    `${API}/users`,
    authed(async (_u, { request }) => {
      const input = await body<{
        name: string
        email: string
        role: "ADMIN" | "ATENDENTE"
        password: string
      }>(request)
      const s = db()
      if (s.users.some((u) => u.email.toLowerCase() === input.email.toLowerCase()))
        return apiError(409, "EMAIL_EM_USO", "Já existe um usuário com este e-mail.")
      const created = {
        id: uid(),
        name: input.name,
        email: input.email,
        role: input.role,
        active: true,
        createdAt: nowISO(),
        password: input.password,
      }
      s.users.push(created)
      persist()
      return HttpResponse.json(publicUser(created), { status: 201 })
    }, USERS),
  ),
  http.patch(
    `${API}/users/:id`,
    authed(async (_u, { request, params }) => {
      const u = db().users.find((x) => x.id === params.id)
      if (!u) return apiError(404, "NAO_ENCONTRADO", "Usuário não encontrado.")
      Object.assign(u, await body<object>(request))
      persist()
      return HttpResponse.json(publicUser(u))
    }, USERS),
  ),
  ...(["deactivate", "activate"] as const).map((action) =>
    http.post(
      `${API}/users/:id/${action}`,
      authed((me, { params }) => {
        const u = db().users.find((x) => x.id === params.id)
        if (!u) return apiError(404, "NAO_ENCONTRADO", "Usuário não encontrado.")
        if (u.id === me.id)
          return apiError(422, "REGRA", "Você não pode desativar o próprio usuário.")
        u.active = action === "activate"
        persist()
        return HttpResponse.json(publicUser(u))
      }, USERS),
    ),
  ),

  // Listas simples: equipe, formas de pagamento, categorias
  ...(
    [
      ["team-members", "teamMembers", USERS],
      ["payment-methods", "paymentMethods", CONFIG],
      ["financial-categories", "categories", CONFIG],
    ] as const
  ).flatMap(([path, key, perm]) => [
    http.get(
      `${API}/${path}`,
      authed((_u, { request }) =>
        HttpResponse.json(paginate(db()[key] as unknown[], new URL(request.url))),
      ),
    ),
    http.post(
      `${API}/${path}`,
      authed(async (_u, { request }) => {
        const item = { id: uid(), active: true, userId: null, ...(await body<object>(request)) }
        ;(db()[key] as unknown[]).push(item)
        persist()
        return HttpResponse.json(item, { status: 201 })
      }, perm),
    ),
    http.patch(
      `${API}/${path}/:id`,
      authed(async (_u, { request, params }) => {
        const item = (db()[key] as { id: string }[]).find((x) => x.id === params.id)
        if (!item) return apiError(404, "NAO_ENCONTRADO", "Registro não encontrado.")
        Object.assign(item, await body<object>(request))
        persist()
        return HttpResponse.json(item)
      }, perm),
    ),
  ]),

  // ViaCEP (externo) também simulado
  http.get("https://viacep.com.br/ws/:cep/json/", ({ params }) =>
    params.cep === "88117000"
      ? HttpResponse.json({
          logradouro: "Rua das Oficinas",
          bairro: "Barreiros",
          localidade: "São José",
          ibge: "4216602",
          uf: "SC",
        })
      : HttpResponse.json({ erro: true }),
  ),
]
