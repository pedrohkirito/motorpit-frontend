import { defineConfig, devices } from "@playwright/test"

const PORT = Number(process.env.E2E_PORT ?? 3100)

/**
 * E2E full-stack: front estático apontando para a API real (sem MSW).
 * 1) backend: docker compose (Postgres) + migrate + seed + API em REAL_API_URL (padrão http://localhost:3101,
 *    com CORS_ORIGIN=http://localhost:3100);
 * 2) `NEXT_PUBLIC_API_URL=$REAL_API_URL npm run build`;
 * 3) `npm run e2e:real`. Os testes criam os próprios dados (o seed só tem oficina + admin).
 */
export default defineConfig({
  testDir: "./tests/e2e-real",
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: process.env.CI ? [["github"], ["html", { open: "never" }]] : "list",
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: "retain-on-failure",
    viewport: { width: 1366, height: 768 },
  },
  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"], viewport: { width: 1366, height: 768 } },
    },
  ],
  webServer: {
    command: `node scripts/serve-static.mjs out ${PORT}`,
    url: `http://localhost:${PORT}/`,
    reuseExistingServer: !process.env.CI,
  },
})
