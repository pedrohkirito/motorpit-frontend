"use client"

import { useState } from "react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Field } from "@/components/domain/field"
import { MoneyInput } from "@/components/domain/money-input"
import { accountsApi } from "@/features/finance/api"
import { useFinanceMutation } from "@/features/finance/hooks"
import type { AccountInput, AccountKind } from "@/features/finance/types"
import { useCategories, usePaymentMethods } from "@/features/settings/hooks"
import { useSuppliers } from "@/features/purchasing/hooks"
import { newIdempotencyKey } from "@/lib/api/client"
import { addMonthsISO, todayISO } from "@/lib/format"
import { formatCents, splitInstallments } from "@/lib/money"

const NONE = "__none__"

export function buildManualInstallments(totalCents: number, count: number, firstDue: string) {
  return splitInstallments(totalCents, Math.max(1, count)).map((amountCents, i) => ({
    number: i + 1,
    dueDate: addMonthsISO(firstDue, i),
    amountCents,
  }))
}

/** Lançamento manual (despesa fixa, receita avulsa), com parcelas mensais opcionais. */
export function NewAccountDialog({
  kind,
  open,
  onOpenChange,
}: {
  kind: AccountKind
  open: boolean
  onOpenChange: (o: boolean) => void
}) {
  const categories = (useCategories().data?.data ?? []).filter(
    (c) => c.active && c.type === (kind === "receivables" ? "RECEITA" : "DESPESA"),
  )
  const methods = (usePaymentMethods().data?.data ?? []).filter((m) => m.active)
  const suppliers = useSuppliers({ active: true, pageSize: 100 })
  const [description, setDescription] = useState("")
  const [categoryId, setCategoryId] = useState("")
  const [supplierId, setSupplierId] = useState(NONE)
  const [partyName, setPartyName] = useState("")
  const [amount, setAmount] = useState<number | null>(null)
  const [count, setCount] = useState(1)
  const [firstDue, setFirstDue] = useState(todayISO())
  const [methodId, setMethodId] = useState(NONE)
  const [key] = useState(newIdempotencyKey)
  const create = useFinanceMutation((input: AccountInput) => accountsApi(kind).create(input, key))
  const installments = amount ? buildManualInstallments(amount, count, firstDue) : []
  const invalid =
    description.trim().length < 2 || !categoryId || !amount || amount <= 0 || !firstDue

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>
            {kind === "receivables" ? "Nova conta a receber" : "Nova conta a pagar"}
          </DialogTitle>
        </DialogHeader>
        <div className="grid grid-cols-6 gap-3">
          <Field label="Descrição" htmlFor="na-desc" className="col-span-6">
            <Input
              id="na-desc"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </Field>
          <Field label="Categoria" htmlFor="na-cat" className="col-span-3">
            <Select value={categoryId} onValueChange={setCategoryId}>
              <SelectTrigger id="na-cat" className="w-full">
                <SelectValue placeholder="Selecione" />
              </SelectTrigger>
              <SelectContent>
                {categories.map((c) => (
                  <SelectItem key={c.id} value={c.id}>
                    {c.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
          {kind === "payables" ? (
            <Field label="Fornecedor (opcional)" htmlFor="na-sup" className="col-span-3">
              <Select value={supplierId} onValueChange={setSupplierId}>
                <SelectTrigger id="na-sup" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={NONE}>Nenhum (favorecido livre)</SelectItem>
                  {(suppliers.data?.data ?? []).map((s) => (
                    <SelectItem key={s.id} value={s.id}>
                      {s.tradeName ?? s.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
          ) : null}
          {kind === "receivables" || supplierId === NONE ? (
            <Field
              label={
                kind === "receivables" ? "Cliente / pagador (opcional)" : "Favorecido (opcional)"
              }
              htmlFor="na-party"
              className={kind === "receivables" ? "col-span-3" : "col-span-6"}
            >
              <Input
                id="na-party"
                value={partyName}
                onChange={(e) => setPartyName(e.target.value)}
              />
            </Field>
          ) : null}
          <Field label="Valor total" htmlFor="na-amount" className="col-span-2">
            <MoneyInput id="na-amount" value={amount} onValueChange={setAmount} />
          </Field>
          <Field label="Parcelas" htmlFor="na-count" className="col-span-1">
            <Input
              id="na-count"
              type="number"
              min={1}
              max={24}
              value={count}
              onChange={(e) => setCount(Math.min(24, Math.max(1, Number(e.target.value) || 1)))}
            />
          </Field>
          <Field label="1º vencimento" htmlFor="na-due" className="col-span-3">
            <Input
              id="na-due"
              type="date"
              value={firstDue}
              onChange={(e) => setFirstDue(e.target.value)}
            />
          </Field>
          <Field label="Forma prevista (opcional)" htmlFor="na-method" className="col-span-6">
            <Select value={methodId} onValueChange={setMethodId}>
              <SelectTrigger id="na-method" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={NONE}>Não definida</SelectItem>
                {methods.map((m) => (
                  <SelectItem key={m.id} value={m.id}>
                    {m.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
          {count > 1 && installments.length > 0 ? (
            <p className="text-muted-foreground col-span-6 text-sm">
              {installments.length}x de {formatCents(installments[0]!.amountCents)}
              {installments.at(-1)!.amountCents !== installments[0]!.amountCents
                ? ` (última ${formatCents(installments.at(-1)!.amountCents)})`
                : ""}
            </p>
          ) : null}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancelar
          </Button>
          <Button
            disabled={invalid || create.isPending}
            onClick={() =>
              create.mutate(
                {
                  description: description.trim(),
                  categoryId,
                  partyId: kind === "payables" && supplierId !== NONE ? supplierId : null,
                  partyName: partyName.trim() || null,
                  paymentMethodId: methodId === NONE ? null : methodId,
                  installments,
                },
                {
                  onSuccess: () => {
                    toast.success("Conta lançada.")
                    onOpenChange(false)
                  },
                },
              )
            }
          >
            Lançar
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
