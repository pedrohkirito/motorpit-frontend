"use client"

import { useState } from "react"
import { Plus, X } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { useParts } from "@/features/inventory/hooks"
import { PartFormDialog } from "@/features/inventory/part-form"
import type { Part } from "@/features/inventory/types"
import { useDebounced } from "@/features/customers/hooks"
import { formatCents } from "@/lib/money"
import { formatNumber } from "@/lib/format"
import { cn } from "@/lib/utils"

/**
 * Busca de peça do cadastro com opção de cadastrar na hora (compra sob demanda).
 * Mostra a peça escolhida com botão para trocar.
 */
export function PartSearch({
  selected,
  onSelect,
  disabled,
  label,
}: {
  selected: { code?: string | null; description: string } | null
  onSelect: (p: Part) => void
  disabled?: boolean
  label: string
}) {
  const [q, setQ] = useState("")
  const [editing, setEditing] = useState(!selected)
  const [open, setOpen] = useState(false)
  const [creating, setCreating] = useState(false)
  const term = useDebounced(q, 200)
  const { data } = useParts({ q: term, active: true, pageSize: 8 }, editing && term.length >= 1)
  const rows = term.length >= 1 ? (data?.data ?? []) : []

  function pick(p: Part) {
    onSelect(p)
    setEditing(false)
    setOpen(false)
    setQ("")
  }

  if (selected && !editing) {
    return (
      <div className="flex items-center gap-2">
        <span className="truncate text-sm" title={selected.description}>
          {selected.code ? <span className="font-mono">{selected.code} · </span> : null}
          {selected.description}
        </span>
        {!disabled ? (
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            aria-label={`Trocar peça (${label})`}
            onClick={() => setEditing(true)}
          >
            <X />
          </Button>
        ) : null}
      </div>
    )
  }

  return (
    <div className="relative">
      <Input
        aria-label={label}
        placeholder="Buscar peça por código ou descrição"
        value={q}
        disabled={disabled}
        onChange={(e) => {
          setQ(e.target.value)
          setOpen(true)
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => setTimeout(() => setOpen(false), 150)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && rows[0]) {
            e.preventDefault()
            pick(rows[0])
          }
          if (e.key === "Escape" && selected) setEditing(false)
        }}
      />
      {open && q.trim().length >= 1 ? (
        <ul
          role="listbox"
          aria-label="Peças encontradas"
          className="bg-popover absolute top-full z-30 mt-1 w-[28rem] overflow-hidden rounded-md border shadow-md"
        >
          {rows.map((p) => (
            <li
              key={p.id}
              role="option"
              aria-selected={false}
              onMouseDown={(e) => {
                e.preventDefault()
                pick(p)
              }}
              className="hover:bg-muted flex cursor-pointer items-center justify-between gap-3 border-b px-3 py-2 text-sm"
            >
              <span className="truncate">
                <span className="font-mono">{p.code}</span> · {p.description}
                {p.brand ? <span className="text-muted-foreground"> · {p.brand}</span> : null}
              </span>
              <span className="text-muted-foreground shrink-0 text-xs tabular-nums">
                <span className={cn(p.balance < 0 && "text-destructive")}>
                  saldo {formatNumber(p.balance)}
                </span>{" "}
                · {formatCents(p.priceCents)}
              </span>
            </li>
          ))}
          <li
            role="option"
            aria-selected={false}
            onMouseDown={(e) => {
              e.preventDefault()
              setCreating(true)
              setOpen(false)
            }}
            className="text-primary hover:bg-muted flex cursor-pointer items-center gap-2 px-3 py-2 text-sm"
          >
            <Plus className="size-4" /> Cadastrar peça “{q.trim()}”
          </li>
        </ul>
      ) : null}
      <PartFormDialog
        part={null}
        open={creating}
        onOpenChange={setCreating}
        defaults={{ description: q.trim() }}
        onSaved={pick}
      />
    </div>
  )
}
