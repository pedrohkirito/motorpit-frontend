import { http, HttpResponse } from "msw"
import { env } from "@/lib/env"
import { authHandlers } from "@/mocks/handlers/auth"
import { settingsHandlers } from "@/mocks/handlers/settings"
import { customerHandlers } from "@/mocks/handlers/customers"
import { orderHandlers } from "@/mocks/handlers/orders"
import { inventoryHandlers } from "@/mocks/handlers/inventory"
import { purchasingHandlers } from "@/mocks/handlers/purchasing"
import { financeHandlers } from "@/mocks/handlers/finance"
import { fiscalHandlers } from "@/mocks/handlers/fiscal"
import { reportHandlers } from "@/mocks/handlers/reports"

export const handlers = [
  http.get(`${env.apiUrl}/health`, () => HttpResponse.json({ status: "ok" })),
  ...authHandlers,
  ...settingsHandlers,
  ...customerHandlers,
  ...orderHandlers,
  ...inventoryHandlers,
  ...purchasingHandlers,
  ...financeHandlers,
  ...fiscalHandlers,
  ...reportHandlers,
]
