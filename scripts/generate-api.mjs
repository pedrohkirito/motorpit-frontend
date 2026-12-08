// Gera os tipos do cliente HTTP a partir do OpenAPI do backend.
// Uso: OPENAPI_SOURCE=../motorpit-backend/openapi.json npm run api:generate
//   - copia o arquivo para openapi/backend-openapi.json (cópia versionada, usada no CI);
//   - gera src/lib/api/schema.d.ts;
//   - depois rode `npm run typecheck`: src/lib/api/contract-guard.ts falha se houver divergência.
// `npm run api:check` (CI) regenera a partir da cópia versionada e falha se schema.d.ts estiver desatualizado.
import { copyFileSync, existsSync, readFileSync, writeFileSync } from "node:fs"
import { execFileSync } from "node:child_process"

const VENDORED = "openapi/backend-openapi.json"
const OUT = "src/lib/api/schema.d.ts"
const check = process.argv.includes("--check")

if (!check) {
  const source = process.env.OPENAPI_SOURCE ?? "../motorpit-backend/openapi.json"
  if (source.startsWith("http")) {
    const res = await fetch(source)
    if (!res.ok) throw new Error(`Falha ao baixar ${source}: ${res.status}`)
    writeFileSync(VENDORED, await res.text())
  } else {
    if (!existsSync(source)) throw new Error(`Não encontrei ${source}`)
    copyFileSync(source, VENDORED)
  }
  console.log(`OpenAPI copiado de ${source} para ${VENDORED}`)
}

const before = existsSync(OUT) ? readFileSync(OUT, "utf8") : ""
execFileSync("npx", ["openapi-typescript", VENDORED, "-o", OUT], { stdio: "inherit" })
if (check && readFileSync(OUT, "utf8") !== before) {
  console.error(`${OUT} está desatualizado em relação a ${VENDORED}. Rode npm run api:generate.`)
  process.exit(1)
}
