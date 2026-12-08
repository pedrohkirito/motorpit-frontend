import { http, HttpResponse } from "msw"
import { env } from "@/lib/env"
import { authHandlers } from "@/mocks/handlers/auth"
import { settingsHandlers } from "@/mocks/handlers/settings"

export const handlers = [
  http.get(`${env.apiUrl}/health`, () => HttpResponse.json({ status: "ok" })),
  ...authHandlers,
  ...settingsHandlers,
]
