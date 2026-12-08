import { http, HttpResponse } from "msw"
import { db, persist } from "@/mocks/db"
import { API, apiError } from "@/mocks/http"
import { authed, currentUser, sessionDto } from "@/mocks/auth"

/** Token aceito por /password/reset na API simulada. */
export const MOCK_RESET_TOKEN = "token-de-teste"

export const authHandlers = [
  http.get(`${API}/auth/session`, () => {
    const u = currentUser()
    return u
      ? HttpResponse.json(sessionDto(u))
      : apiError(401, "NAO_AUTENTICADO", "Não autenticado.")
  }),
  http.post(`${API}/auth/login`, async ({ request }) => {
    const { email, password } = (await request.json()) as { email: string; password: string }
    const s = db()
    const u = s.users.find((x) => x.email.toLowerCase() === email.toLowerCase())
    if (!u || u.password !== password || !u.active)
      return apiError(401, "CREDENCIAIS_INVALIDAS", "E-mail ou senha incorretos.")
    s.sessionUserId = u.id
    persist()
    return HttpResponse.json(sessionDto(u))
  }),
  http.post(`${API}/auth/logout`, () => {
    db().sessionUserId = null
    persist()
    return new HttpResponse(null, { status: 204 })
  }),
  http.post(`${API}/auth/password/forgot`, () => new HttpResponse(null, { status: 202 })),
  http.post(`${API}/auth/password/reset`, async ({ request }) => {
    const { token } = (await request.json()) as { token: string }
    if (token !== MOCK_RESET_TOKEN)
      return apiError(422, "TOKEN_INVALIDO", "Link expirado ou inválido. Peça um novo.")
    return new HttpResponse(null, { status: 204 })
  }),
  http.post(
    `${API}/auth/me/password`,
    authed(async (user, { request }) => {
      const { currentPassword, newPassword } = (await request.json()) as {
        currentPassword: string
        newPassword: string
      }
      if (user.password !== currentPassword)
        return apiError(422, "SENHA_ATUAL_INCORRETA", "A senha atual não confere.")
      user.password = newPassword
      persist()
      return new HttpResponse(null, { status: 204 })
    }),
  ),
]
