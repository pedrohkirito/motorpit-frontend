import { apiFetch } from "@/lib/api/client"
import type { LoginInput, Session } from "@/features/auth/types"

export const authApi = {
  session: () => apiFetch<Session>("/v1/auth/session", { skipAuthRedirect: true }),
  login: (input: LoginInput) =>
    apiFetch<Session>("/v1/auth/login", { method: "POST", body: input, skipAuthRedirect: true }),
  logout: () => apiFetch<void>("/v1/auth/logout", { method: "POST", body: {} }),
  forgotPassword: (email: string) =>
    apiFetch<void>("/v1/auth/password/forgot", {
      method: "POST",
      body: { email },
      skipAuthRedirect: true,
    }),
  resetPassword: (token: string, newPassword: string) =>
    apiFetch<void>("/v1/auth/password/reset", {
      method: "POST",
      body: { token, newPassword },
      skipAuthRedirect: true,
    }),
  changePassword: (currentPassword: string, newPassword: string) =>
    apiFetch<void>("/v1/auth/me/password", {
      method: "POST",
      body: { currentPassword, newPassword },
    }),
}
