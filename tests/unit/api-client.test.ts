import { describe, expect, it, vi } from "vitest"
import { http, HttpResponse } from "msw"
import { server } from "@/mocks/node"
import {
  ApiError,
  apiFetch,
  buildUrl,
  errorMessage,
  setUnauthorizedHandler,
} from "@/lib/api/client"
import { env } from "@/lib/env"

const url = (p: string) => `${env.apiUrl}${p}`

describe("apiFetch", () => {
  it("envia cookie, header do cliente e Idempotency-Key", async () => {
    let seen: Request | undefined
    server.use(
      http.post(url("/v1/teste"), async ({ request }) => {
        seen = request.clone()
        return HttpResponse.json({ ok: true })
      }),
    )
    const res = await apiFetch<{ ok: boolean }>("/v1/teste", {
      method: "POST",
      body: { a: 1 },
      idempotencyKey: true,
    })
    expect(res.ok).toBe(true)
    expect(seen?.headers.get("x-motorpit-client")).toBe("web")
    expect(seen?.headers.get("content-type")).toBe("application/json")
    expect(seen?.headers.get("idempotency-key")).toMatch(/[0-9a-f-]{36}/)
    expect(await seen?.json()).toEqual({ a: 1 })
  })

  it("usa credentials: include (cookie de sessão)", async () => {
    const spy = vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response("{}", { status: 200 }))
    await apiFetch("/v1/qualquer")
    expect(spy.mock.calls[0]?.[1]?.credentials).toBe("include")
    spy.mockRestore()
  })

  it("monta query string ignorando vazios e repetindo arrays", () => {
    const u = new URL(
      buildUrl("/v1/x", { q: "abc", empty: "", none: undefined, status: ["A", "B"], page: 2 }),
    )
    expect(u.searchParams.get("q")).toBe("abc")
    expect(u.searchParams.has("empty")).toBe(false)
    expect(u.searchParams.getAll("status")).toEqual(["A", "B"])
    expect(u.searchParams.get("page")).toBe("2")
  })

  it("converte erro da API em ApiError", async () => {
    server.use(
      http.get(url("/v1/erro"), () =>
        HttpResponse.json(
          {
            error: {
              code: "VALIDACAO",
              message: "Dados inválidos",
              details: [{ path: "nome", message: "obrigatório" }],
            },
          },
          { status: 400 },
        ),
      ),
    )
    const err = await apiFetch("/v1/erro").catch((e: unknown) => e)
    expect(err).toBeInstanceOf(ApiError)
    expect((err as ApiError).code).toBe("VALIDACAO")
    expect((err as ApiError).details).toHaveLength(1)
    expect(errorMessage(err)).toBe("Dados inválidos")
  })

  it("usa mensagem padrão quando o corpo não é JSON", async () => {
    server.use(http.get(url("/v1/falha"), () => new HttpResponse("boom", { status: 500 })))
    const err = (await apiFetch("/v1/falha").catch((e: unknown) => e)) as ApiError
    expect(err.code).toBe("ERRO_INTERNO")
    expect(err.message).toMatch(/servidor/)
  })

  it("chama o handler global em 401, exceto com skipAuthRedirect", async () => {
    const handler = vi.fn()
    setUnauthorizedHandler(handler)
    server.use(http.get(url("/v1/privado"), () => new HttpResponse(null, { status: 401 })))
    await apiFetch("/v1/privado").catch(() => undefined)
    await apiFetch("/v1/privado", { skipAuthRedirect: true }).catch(() => undefined)
    expect(handler).toHaveBeenCalledTimes(1)
    setUnauthorizedHandler(null)
  })

  it("devolve undefined em 204 e trata falha de rede", async () => {
    server.use(
      http.delete(url("/v1/item"), () => new HttpResponse(null, { status: 204 })),
      http.get(url("/v1/rede"), () => HttpResponse.error()),
    )
    await expect(apiFetch("/v1/item", { method: "DELETE" })).resolves.toBeUndefined()
    const err = (await apiFetch("/v1/rede").catch((e: unknown) => e)) as ApiError
    expect(err.code).toBe("SEM_CONEXAO")
    expect(errorMessage("x")).toBe("Erro inesperado.")
    expect(errorMessage(new Error("oops"))).toBe("oops")
  })
})
