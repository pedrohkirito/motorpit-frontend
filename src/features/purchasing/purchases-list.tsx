"use client"

import { useState } from "react"
import Link from "next/link"
import { Plus } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { PageHeader } from "@/components/domain/page-header"
import { ErrorState } from "@/components/domain/states"
import { usePurchases } from "@/features/purchasing/hooks"
import { PurchasesTable } from "@/features/purchasing/purchases-table"
import { useDebounced } from "@/features/customers/hooks"

export function PurchasesList() {
  const [q, setQ] = useState("")
  const [from, setFrom] = useState("")
  const [to, setTo] = useState("")
  const [page, setPage] = useState(1)
  const term = useDebounced(q)
  const { data, isPending, error } = usePurchases({ q: term, from, to, page })
  return (
    <>
      <PageHeader
        title="Compras"
        description="Entradas de mercadoria: aumentam o saldo, atualizam o custo e geram contas a pagar"
        actions={
          <Button asChild>
            <Link href="/compras/nova/">
              <Plus /> Nova compra
            </Link>
          </Button>
        }
      />
      <div className="mb-3 grid grid-cols-1 gap-3 sm:grid-cols-[2fr_1fr_1fr]">
        <div className="grid gap-1">
          <Label htmlFor="pur-q">Busca</Label>
          <Input
            id="pur-q"
            placeholder="Fornecedor ou número da nota"
            value={q}
            onChange={(e) => {
              setQ(e.target.value)
              setPage(1)
            }}
          />
        </div>
        <div className="grid gap-1">
          <Label htmlFor="pur-from">De</Label>
          <Input id="pur-from" type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
        </div>
        <div className="grid gap-1">
          <Label htmlFor="pur-to">Até</Label>
          <Input id="pur-to" type="date" value={to} onChange={(e) => setTo(e.target.value)} />
        </div>
      </div>
      {error ? <ErrorState error={error} /> : null}
      <PurchasesTable data={data} loading={isPending} onPageChange={setPage} />
    </>
  )
}
