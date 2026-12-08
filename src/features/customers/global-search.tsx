"use client"

import { useEffect, useRef, useState } from "react"
import { useRouter } from "next/navigation"
import { Car, Search, User } from "lucide-react"
import { Input } from "@/components/ui/input"
import { useDebounced, useGlobalSearch } from "@/features/customers/hooks"
import type { SearchResult } from "@/features/customers/types"
import { cn } from "@/lib/utils"

export function resultHref(r: SearchResult): string {
  return r.type === "vehicle" ? `/veiculos/detalhe/?id=${r.id}` : `/clientes/detalhe/?id=${r.id}`
}

/** Busca global (nome, telefone, CPF/CNPJ ou placa). Atalho: tecla "/". */
export function GlobalSearch() {
  const router = useRouter()
  const inputRef = useRef<HTMLInputElement>(null)
  const [q, setQ] = useState("")
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(0)
  const term = useDebounced(q, 200)
  const { data, isFetching } = useGlobalSearch(term)
  const results = term.trim().length >= 2 ? (data?.results ?? []) : []

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const el = e.target as HTMLElement | null
      const typing =
        el && (el.tagName === "INPUT" || el.tagName === "TEXTAREA" || el.isContentEditable)
      if (typing || e.ctrlKey || e.metaKey || e.altKey) return
      if (e.key === "/") {
        e.preventDefault()
        inputRef.current?.focus()
      } else if (e.key === "n" && !document.querySelector("[role=dialog]")) {
        e.preventDefault()
        router.push("/ordens/nova/")
      }
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [router])

  function go(r: SearchResult) {
    setOpen(false)
    setQ("")
    router.push(resultHref(r))
  }

  return (
    <div className="relative w-full max-w-md">
      <Search className="text-muted-foreground pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2" />
      <Input
        ref={inputRef}
        role="combobox"
        aria-expanded={open && results.length > 0}
        aria-controls="global-search-results"
        aria-label="Busca global"
        placeholder="Buscar cliente, telefone, CPF/CNPJ ou placa  ( / )"
        className="pl-8"
        value={q}
        onChange={(e) => {
          setQ(e.target.value)
          setOpen(true)
          setActive(0)
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => setTimeout(() => setOpen(false), 150)}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown") setActive((a) => Math.min(a + 1, results.length - 1))
          else if (e.key === "ArrowUp") setActive((a) => Math.max(a - 1, 0))
          else if (e.key === "Enter" && results[active]) go(results[active])
          else if (e.key === "Escape") setOpen(false)
        }}
      />
      {open && term.trim().length >= 2 ? (
        <ul
          id="global-search-results"
          role="listbox"
          className="bg-popover absolute top-full z-30 mt-1 w-full overflow-hidden rounded-md border shadow-md"
        >
          {results.length === 0 ? (
            <li className="text-muted-foreground p-3 text-sm">
              {isFetching ? "Buscando..." : "Nada encontrado."}
            </li>
          ) : (
            results.map((r, i) => (
              <li
                key={`${r.type}-${r.id}`}
                role="option"
                aria-selected={i === active}
                onMouseDown={(e) => {
                  e.preventDefault()
                  go(r)
                }}
                className={cn(
                  "flex cursor-pointer items-center gap-2 px-3 py-2 text-sm",
                  i === active && "bg-muted",
                )}
              >
                {r.type === "vehicle" ? <Car className="size-4" /> : <User className="size-4" />}
                <span className="font-medium">{r.title}</span>
                <span className="text-muted-foreground truncate text-xs">{r.subtitle}</span>
              </li>
            ))
          )}
        </ul>
      ) : null}
    </div>
  )
}
