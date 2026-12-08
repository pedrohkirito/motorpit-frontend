// Gera os tipos do cliente HTTP a partir do OpenAPI do backend.
// Uso: OPENAPI_SOURCE=../motorpit-backend/openapi.json npm run api:generate
// (aceita caminho local ou URL; padrão: ../motorpit-backend/openapi.json)
import { execFileSync } from "node:child_process"

const source = process.env.OPENAPI_SOURCE ?? "../motorpit-backend/openapi.json"
execFileSync("npx", ["openapi-typescript", source, "-o", "src/lib/api/schema.d.ts"], {
  stdio: "inherit",
})
console.log(`Tipos gerados de ${source} em src/lib/api/schema.d.ts`)
