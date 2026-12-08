// Servidor estático mínimo para os testes e2e. Imita a CloudFront Function do
// stack edge: `/rota` e `/rota/` viram `/rota/index.html`.
import { createServer } from "node:http"
import { readFile, stat } from "node:fs/promises"
import path from "node:path"

const root = path.resolve(process.argv[2] ?? "out")
const port = Number(process.argv[3] ?? 3100)

const types = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json",
  ".txt": "text/plain; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".ico": "image/x-icon",
  ".woff2": "font/woff2",
}

async function resolveFile(urlPath) {
  let p = decodeURIComponent(urlPath.split("?")[0])
  if (p.endsWith("/")) p += "index.html"
  else if (!path.extname(p)) p += "/index.html"
  const file = path.join(root, p)
  if (!file.startsWith(root)) return null
  try {
    const s = await stat(file)
    return s.isFile() ? file : null
  } catch {
    return null
  }
}

createServer(async (req, res) => {
  const file = (await resolveFile(req.url ?? "/")) ?? path.join(root, "404.html")
  try {
    const body = await readFile(file)
    const status = file.endsWith("404.html") && !req.url?.startsWith("/404") ? 404 : 200
    res.writeHead(status, {
      "content-type": types[path.extname(file)] ?? "application/octet-stream",
    })
    res.end(body)
  } catch {
    res.writeHead(404)
    res.end("not found")
  }
}).listen(port, () => console.log(`serve-static: ${root} em http://localhost:${port}`))
