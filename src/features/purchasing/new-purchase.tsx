"use client"

import { useState } from "react"
import { useRouter, useSearchParams } from "next/navigation"
import { toast } from "sonner"
import { Plus, Trash2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  Table,
  TableBody,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { PageHeader } from "@/components/domain/page-header"
import { Field } from "@/components/domain/field"
import { MoneyInput } from "@/components/domain/money-input"
import { QuantityInput } from "@/components/domain/quantity-input"
import { PartSearch } from "@/features/inventory/part-search"
import { useSuppliers, usePurchasingMutation } from "@/features/purchasing/hooks"
import { purchasesApi } from "@/features/purchasing/api"
import { SupplierFormDialog } from "@/features/purchasing/supplier-form"
import type { PurchaseInput } from "@/features/purchasing/types"
import { useOrders } from "@/features/service-orders/hooks"
import { OPEN_STATUSES } from "@/features/service-orders/status"
import { buildInstallments } from "@/features/service-orders/payment"
import { usePaymentMethods } from "@/features/settings/hooks"
import { errorMessage, newIdempotencyKey } from "@/lib/api/client"
import { addDaysISO, formatDate, formatPlate, onlyDigits, todayISO } from "@/lib/format"
import { formatCents, multiplyCents, sumCents } from "@/lib/money"

interface Row {
  key: number
  partId: string | null
  partCode: string | null
  description: string
  quantity: number
  unitCostCents: number
}

let seq = 0
const emptyRow = (): Row => ({
  key: ++seq,
  partId: null,
  partCode: null,
  description: "",
  quantity: 1,
  unitCostCents: 0,
})

const NONE = "__none__"

export function validatePurchase(input: {
  supplierId: string
  rows: Pick<Row, "partId" | "quantity" | "unitCostCents">[]
  accessKey: string
}): string | null {
  if (!input.supplierId) return "Escolha o fornecedor."
  if (input.rows.length === 0) return "Inclua ao menos um item."
  for (const [i, r] of input.rows.entries()) {
    if (!r.partId) return `Item ${i + 1}: escolha a peça.`
    if (!(r.quantity > 0)) return `Item ${i + 1}: a quantidade precisa ser maior que zero.`
    if (r.unitCostCents < 0) return `Item ${i + 1}: custo inválido.`
  }
  const key = onlyDigits(input.accessKey)
  if (key && key.length !== 44) return "A chave da NF-e tem 44 dígitos."
  return null
}

export function NewPurchase() {
  const params = useSearchParams()
  const router = useRouter()
  const today = todayISO()
  const [supplierId, setSupplierId] = useState(params.get("supplierId") ?? "")
  const [orderId, setOrderId] = useState(params.get("osId") ?? NONE)
  const [date, setDate] = useState(today)
  const [invoiceNumber, setInvoiceNumber] = useState("")
  const [accessKey, setAccessKey] = useState("")
  const [notes, setNotes] = useState("")
  const [rows, setRows] = useState<Row[]>(() => [emptyRow()])
  const [methodId, setMethodId] = useState("")
  const [count, setCount] = useState(1)
  const [firstDue, setFirstDue] = useState(addDaysISO(today, 28))
  const [creatingSupplier, setCreatingSupplier] = useState(false)
  const [key] = useState(newIdempotencyKey)

  const suppliers = useSuppliers({ active: true, pageSize: 100 })
  const orders = useOrders({ status: OPEN_STATUSES, pageSize: 100 })
  const methods = (usePaymentMethods().data?.data ?? []).filter((m) => m.active)
  const method = methods.find((m) => m.id === methodId)
  const total = sumCents(rows.map((r) => multiplyCents(r.unitCostCents, r.quantity)))
  const installments = method ? buildInstallments(total, method, count, date, firstDue) : []
  const save = usePurchasingMutation((input: PurchaseInput) => purchasesApi.create(input, key))

  const patch = (k: number, p: Partial<Row>) =>
    setRows((rs) => rs.map((r) => (r.key === k ? { ...r, ...p } : r)))

  function submit() {
    const err = validatePurchase({ supplierId, rows, accessKey })
    if (err) return toast.error(err)
    if (!method) return toast.error("Escolha a forma de pagamento.")
    save.mutate(
      {
        supplierId,
        date,
        invoiceNumber: invoiceNumber.trim() || null,
        accessKey: onlyDigits(accessKey) || null,
        serviceOrderId: orderId === NONE ? null : orderId,
        items: rows.map((r) => ({
          partId: r.partId!,
          quantity: r.quantity,
          unitCostCents: r.unitCostCents,
        })),
        payment: { paymentMethodId: method.id, installments },
        notes: notes.trim() || null,
      },
      {
        onSuccess: (p) => {
          toast.success("Compra lançada: saldo e custo atualizados.")
          router.push(`/compras/detalhe/?id=${p.id}`)
        },
        onError: (e) => toast.error(errorMessage(e)),
      },
    )
  }

  return (
    <>
      <PageHeader title="Nova compra" description="Entrada de mercadoria do fornecedor" />
      <div className="grid max-w-5xl gap-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle>Nota do fornecedor</CardTitle>
            <Button variant="ghost" size="sm" onClick={() => setCreatingSupplier(true)}>
              <Plus /> Novo fornecedor
            </Button>
          </CardHeader>
          <CardContent className="grid grid-cols-6 gap-3">
            <Field label="Fornecedor" htmlFor="pur-supplier" className="col-span-3">
              <Select value={supplierId} onValueChange={setSupplierId}>
                <SelectTrigger id="pur-supplier" className="w-full">
                  <SelectValue placeholder="Selecione" />
                </SelectTrigger>
                <SelectContent>
                  {(suppliers.data?.data ?? []).map((s) => (
                    <SelectItem key={s.id} value={s.id}>
                      {s.tradeName ?? s.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
            <Field label="Data" htmlFor="pur-date">
              <Input
                id="pur-date"
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
              />
            </Field>
            <Field label="Nº da nota" htmlFor="pur-nf" className="col-span-2">
              <Input
                id="pur-nf"
                value={invoiceNumber}
                onChange={(e) => setInvoiceNumber(e.target.value)}
              />
            </Field>
            <Field label="Chave da NF-e (opcional)" htmlFor="pur-key" className="col-span-3">
              <Input
                id="pur-key"
                inputMode="numeric"
                value={accessKey}
                onChange={(e) => setAccessKey(onlyDigits(e.target.value).slice(0, 44))}
              />
            </Field>
            <Field
              label="OS relacionada (opcional)"
              htmlFor="pur-os"
              hint="O custo das peças desta compra passa a valer no lucro da OS."
              className="col-span-3"
            >
              <Select value={orderId} onValueChange={setOrderId}>
                <SelectTrigger id="pur-os" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={NONE}>Nenhuma</SelectItem>
                  {(orders.data?.data ?? []).map((o) => (
                    <SelectItem key={o.id} value={o.id}>
                      #{o.number} · {formatPlate(o.plate)} · {o.customerName}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Itens</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-3">
            <Table aria-label="Itens da compra">
              <TableHeader>
                <TableRow>
                  <TableHead>Peça</TableHead>
                  <TableHead className="w-28">Qtd.</TableHead>
                  <TableHead className="w-36">Custo unitário</TableHead>
                  <TableHead className="w-32 text-right">Total</TableHead>
                  <TableHead className="w-10" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((r, i) => (
                  <TableRow key={r.key}>
                    <TableCell>
                      <PartSearch
                        label={`Peça do item ${i + 1}`}
                        selected={
                          r.partId ? { code: r.partCode, description: r.description } : null
                        }
                        onSelect={(p) =>
                          patch(r.key, {
                            partId: p.id,
                            partCode: p.code,
                            description: p.description,
                            unitCostCents: r.unitCostCents || (p.costCents ?? 0),
                          })
                        }
                      />
                    </TableCell>
                    <TableCell>
                      <QuantityInput
                        aria-label={`Quantidade do item ${i + 1}`}
                        value={r.quantity}
                        onValueChange={(n) => patch(r.key, { quantity: n })}
                      />
                    </TableCell>
                    <TableCell>
                      <MoneyInput
                        aria-label={`Custo do item ${i + 1}`}
                        value={r.unitCostCents}
                        onValueChange={(v) => patch(r.key, { unitCostCents: v ?? 0 })}
                      />
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {formatCents(multiplyCents(r.unitCostCents, r.quantity))}
                    </TableCell>
                    <TableCell>
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        aria-label={`Remover item ${i + 1}`}
                        onClick={() => setRows((rs) => rs.filter((x) => x.key !== r.key))}
                      >
                        <Trash2 />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
              <TableFooter>
                <TableRow>
                  <TableCell colSpan={3} className="text-right font-semibold">
                    Total da compra
                  </TableCell>
                  <TableCell
                    className="text-right font-semibold tabular-nums"
                    data-testid="purchase-total"
                  >
                    {formatCents(total)}
                  </TableCell>
                  <TableCell />
                </TableRow>
              </TableFooter>
            </Table>
            <div>
              <Button variant="outline" onClick={() => setRows((rs) => [...rs, emptyRow()])}>
                <Plus /> Adicionar item
              </Button>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Pagamento ao fornecedor</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-3">
            <div className="grid grid-cols-3 gap-3">
              <Field label="Forma de pagamento" htmlFor="pur-method">
                <Select value={methodId} onValueChange={setMethodId}>
                  <SelectTrigger id="pur-method" className="w-full">
                    <SelectValue placeholder="Selecione" />
                  </SelectTrigger>
                  <SelectContent>
                    {methods.map((m) => (
                      <SelectItem key={m.id} value={m.id}>
                        {m.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
              {method && !method.settlesImmediately ? (
                <>
                  <Field label="Parcelas" htmlFor="pur-count">
                    <Input
                      id="pur-count"
                      type="number"
                      min={1}
                      max={24}
                      disabled={!method.allowsInstallments}
                      value={count}
                      onChange={(e) =>
                        setCount(Math.min(24, Math.max(1, Number(e.target.value) || 1)))
                      }
                    />
                  </Field>
                  <Field label="1º vencimento" htmlFor="pur-due">
                    <Input
                      id="pur-due"
                      type="date"
                      value={firstDue}
                      onChange={(e) => setFirstDue(e.target.value)}
                    />
                  </Field>
                </>
              ) : null}
            </div>
            {installments.length > 0 && total > 0 ? (
              <ul aria-label="Parcelas a pagar" className="text-sm">
                {installments.map((i) => (
                  <li key={i.number}>
                    {i.number}/{installments.length}: {formatCents(i.amountCents)} · vence{" "}
                    {formatDate(i.dueDate)}
                    {method?.settlesImmediately ? " (paga na hora)" : ""}
                  </li>
                ))}
              </ul>
            ) : null}
            <Field label="Observações" htmlFor="pur-notes">
              <Textarea
                id="pur-notes"
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />
            </Field>
            <div>
              <Button disabled={save.isPending} onClick={submit}>
                Lançar compra
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
      <SupplierFormDialog
        supplier={null}
        open={creatingSupplier}
        onOpenChange={setCreatingSupplier}
        onSaved={(s) => setSupplierId(s.id)}
      />
    </>
  )
}
