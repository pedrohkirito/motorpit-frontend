"use client"

import { useState } from "react"
import { Input } from "@/components/ui/input"
import { useCustomers, useDebounced } from "@/features/customers/hooks"
import type { Customer } from "@/features/customers/types"
import { formatCpfCnpj, formatPhone } from "@/lib/format"
import { cn } from "@/lib/utils"

/** Busca e seleção de cliente (nome, telefone ou CPF/CNPJ). */
export function CustomerPicker({
  onSelect,
  excludeId,
  selectedId,
  id = "customer-picker",
}: {
  onSelect: (c: Customer) => void
  excludeId?: string
  selectedId?: string
  id?: string
}) {
  const [q, setQ] = useState("")
  const term = useDebounced(q, 250)
  const { data, isFetching } = useCustomers({ q: term, active: true, pageSize: 8 })
  const rows = (data?.data ?? []).filter((c) => c.id !== excludeId)
  return (
    <div className="grid gap-2">
      <Input
        id={id}
        placeholder="Buscar cliente por nome, telefone ou CPF/CNPJ"
        value={q}
        onChange={(e) => setQ(e.target.value)}
      />
      <ul
        role="listbox"
        aria-label="Clientes encontrados"
        className="max-h-56 overflow-y-auto rounded-md border"
      >
        {rows.length === 0 ? (
          <li className="text-muted-foreground p-3 text-sm">
            {isFetching ? "Buscando..." : "Nenhum cliente encontrado."}
          </li>
        ) : (
          rows.map((c) => (
            <li
              key={c.id}
              role="option"
              aria-selected={c.id === selectedId}
              tabIndex={0}
              onClick={() => onSelect(c)}
              onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && onSelect(c)}
              className={cn(
                "hover:bg-muted cursor-pointer border-b px-3 py-2 text-sm last:border-0",
                c.id === selectedId && "bg-primary/10",
              )}
            >
              <div className="font-medium">{c.name}</div>
              <div className="text-muted-foreground text-xs">
                {[formatPhone(c.phone), formatCpfCnpj(c.document)].filter(Boolean).join(" · ") ||
                  "Sem contato"}
              </div>
            </li>
          ))
        )}
      </ul>
    </div>
  )
}
