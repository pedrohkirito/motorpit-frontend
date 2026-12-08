"use client"

import { useState } from "react"
import { AlertTriangle, Plus, Trash2, Wrench, Package } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
  Table,
  TableBody,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { MoneyInput } from "@/components/domain/money-input"
import { QuantityInput } from "@/components/domain/quantity-input"
import { ordersApi } from "@/features/service-orders/api"
import { useOrderMutation } from "@/features/service-orders/hooks"
import { itemsAffectStock, itemsEditable } from "@/features/service-orders/status"
import { computeTotals, itemTotal } from "@/features/service-orders/totals"
import type { OrderItemInput, ServiceOrder } from "@/features/service-orders/types"
import { formatCents } from "@/lib/money"
import { toast } from "sonner"

export type ItemRow = OrderItemInput & {
  key: string
  unitCostCents?: number | null
  partCode?: string | null
}

let seq = 0
const newKey = () => `row-${++seq}`

export function emptyItem(type: OrderItemInput["type"]): ItemRow {
  return {
    key: newKey(),
    type,
    description: "",
    partId: null,
    quantity: 1,
    unitPriceCents: 0,
    discountCents: 0,
  }
}

export function validateItems(items: OrderItemInput[], requirePart = false): string | null {
  for (const [i, it] of items.entries()) {
    if (requirePart && it.type === "PECA" && !it.partId)
      return `Item ${i + 1}: escolha a peça do cadastro (ou cadastre uma nova).`
    if (!it.description.trim()) return `Item ${i + 1}: informe a descrição.`
    if (!(it.quantity > 0)) return `Item ${i + 1}: a quantidade precisa ser maior que zero.`
    if (it.unitPriceCents < 0) return `Item ${i + 1}: valor inválido.`
  }
  return null
}

export interface PartPickerProps {
  row: ItemRow
  disabled: boolean
  onPick: (patch: Partial<ItemRow>) => void
}

export function ItemsEditor({
  order,
  showCosts,
  PartPicker,
}: {
  order: ServiceOrder
  showCosts: boolean
  /** Seleção de peça do cadastro (M4). Sem ele, a peça é descrita em texto. */
  PartPicker?: (props: PartPickerProps) => React.ReactNode
}) {
  const editable = itemsEditable(order.status)
  const [rows, setRows] = useState<ItemRow[]>(() =>
    order.items.map((it) => ({ ...it, key: it.id ?? newKey() })),
  )
  const [discount, setDiscount] = useState<number | null>(order.discountCents)
  const [dirty, setDirty] = useState(false)
  const save = useOrderMutation(order.id, () =>
    ordersApi.saveItems(
      order.id,
      order.version,
      rows.map(({ key: _k, unitCostCents: _c, partCode: _p, ...it }) => it),
      discount ?? 0,
    ),
  )
  const totals = computeTotals(rows, discount ?? 0)

  function patch(key: string, p: Partial<ItemRow>) {
    setRows((rs) => rs.map((r) => (r.key === key ? { ...r, ...p } : r)))
    setDirty(true)
  }

  return (
    <div className="grid gap-3">
      {editable && itemsAffectStock(order.status) ? (
        <Alert>
          <AlertTriangle />
          <AlertDescription>
            OS já aprovada: adicionar ou remover peças ajusta o estoque na hora. Confirme acréscimos
            com o cliente.
          </AlertDescription>
        </Alert>
      ) : null}
      <div className="bg-card rounded-lg border">
        <Table aria-label="Serviços e peças">
          <TableHeader>
            <TableRow>
              <TableHead className="w-24">Tipo</TableHead>
              <TableHead>Descrição</TableHead>
              <TableHead className="w-24 text-right">Qtd.</TableHead>
              <TableHead className="w-36 text-right">Valor unit.</TableHead>
              <TableHead className="w-32 text-right">Desconto</TableHead>
              {showCosts ? <TableHead className="w-28 text-right">Custo unit.</TableHead> : null}
              <TableHead className="w-32 text-right">Total</TableHead>
              {editable ? <TableHead className="w-10" /> : null}
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.length === 0 ? (
              <TableRow>
                <TableCell colSpan={8} className="text-muted-foreground py-6 text-center">
                  Nenhum serviço ou peça lançado.
                </TableCell>
              </TableRow>
            ) : null}
            {rows.map((r, i) => (
              <TableRow key={r.key}>
                <TableCell>
                  <span className="inline-flex items-center gap-1 text-xs">
                    {r.type === "SERVICO" ? (
                      <Wrench className="size-3.5" />
                    ) : (
                      <Package className="size-3.5" />
                    )}
                    {r.type === "SERVICO" ? "Serviço" : "Peça"}
                  </span>
                </TableCell>
                <TableCell>
                  {r.type === "PECA" && PartPicker ? (
                    <PartPicker row={r} disabled={!editable} onPick={(p) => patch(r.key, p)} />
                  ) : (
                    <Input
                      aria-label={`Descrição do item ${i + 1}`}
                      value={r.description}
                      disabled={!editable}
                      onChange={(e) => patch(r.key, { description: e.target.value })}
                    />
                  )}
                </TableCell>
                <TableCell>
                  <QuantityInput
                    aria-label={`Quantidade do item ${i + 1}`}
                    disabled={!editable}
                    value={r.quantity}
                    onValueChange={(n) => patch(r.key, { quantity: n })}
                  />
                </TableCell>
                <TableCell>
                  <MoneyInput
                    aria-label={`Valor unitário do item ${i + 1}`}
                    disabled={!editable}
                    value={r.unitPriceCents}
                    onValueChange={(v) => patch(r.key, { unitPriceCents: v ?? 0 })}
                  />
                </TableCell>
                <TableCell>
                  <MoneyInput
                    aria-label={`Desconto do item ${i + 1}`}
                    disabled={!editable}
                    value={r.discountCents}
                    onValueChange={(v) => patch(r.key, { discountCents: v ?? 0 })}
                  />
                </TableCell>
                {showCosts ? (
                  <TableCell className="text-muted-foreground text-right tabular-nums">
                    {r.type === "PECA" ? formatCents(r.unitCostCents ?? null) : "—"}
                  </TableCell>
                ) : null}
                <TableCell className="text-right font-medium tabular-nums">
                  {formatCents(itemTotal(r))}
                </TableCell>
                {editable ? (
                  <TableCell>
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label={`Remover item ${i + 1}`}
                      onClick={() => {
                        setRows((rs) => rs.filter((x) => x.key !== r.key))
                        setDirty(true)
                      }}
                    >
                      <Trash2 />
                    </Button>
                  </TableCell>
                ) : null}
              </TableRow>
            ))}
          </TableBody>
          <TableFooter>
            <TableRow>
              <TableCell colSpan={showCosts ? 6 : 5} className="text-right">
                Serviços
              </TableCell>
              <TableCell className="text-right tabular-nums" data-testid="total-servicos">
                {formatCents(totals.servicesCents)}
              </TableCell>
              {editable ? <TableCell /> : null}
            </TableRow>
            <TableRow>
              <TableCell colSpan={showCosts ? 6 : 5} className="text-right">
                Peças
              </TableCell>
              <TableCell className="text-right tabular-nums" data-testid="total-pecas">
                {formatCents(totals.partsCents)}
              </TableCell>
              {editable ? <TableCell /> : null}
            </TableRow>
            <TableRow>
              <TableCell colSpan={showCosts ? 6 : 5} className="text-right">
                Desconto na OS
              </TableCell>
              <TableCell>
                <MoneyInput
                  aria-label="Desconto na OS"
                  disabled={!editable}
                  value={discount}
                  onValueChange={(v) => {
                    setDiscount(v)
                    setDirty(true)
                  }}
                />
              </TableCell>
              {editable ? <TableCell /> : null}
            </TableRow>
            <TableRow>
              <TableCell colSpan={showCosts ? 6 : 5} className="text-right font-semibold">
                Total da OS
              </TableCell>
              <TableCell
                className="text-right text-base font-semibold tabular-nums"
                data-testid="total-geral"
              >
                {formatCents(totals.totalCents)}
              </TableCell>
              {editable ? <TableCell /> : null}
            </TableRow>
          </TableFooter>
        </Table>
      </div>
      {editable ? (
        <div className="flex flex-wrap gap-2">
          <Button
            variant="outline"
            onClick={() => {
              setRows((rs) => [...rs, emptyItem("SERVICO")])
              setDirty(true)
            }}
          >
            <Plus /> Adicionar serviço
          </Button>
          <Button
            variant="outline"
            onClick={() => {
              setRows((rs) => [...rs, emptyItem("PECA")])
              setDirty(true)
            }}
          >
            <Plus /> Adicionar peça
          </Button>
          <div className="flex-1" />
          <Button
            disabled={!dirty || save.isPending}
            onClick={() => {
              const err = validateItems(rows, !!PartPicker)
              if (err) return toast.error(err)
              save.mutate(undefined, {
                onSuccess: () => {
                  setDirty(false)
                  toast.success("Itens salvos.")
                },
              })
            }}
          >
            Salvar itens
          </Button>
        </div>
      ) : null}
    </div>
  )
}
