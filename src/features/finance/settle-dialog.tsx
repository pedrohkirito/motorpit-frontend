"use client"

import { useState } from "react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
  Dialog,
  DialogContent,
  DialogDescription,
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
import type { Account, AccountKind } from "@/features/finance/types"
import { usePaymentMethods } from "@/features/settings/hooks"
import { newIdempotencyKey } from "@/lib/api/client"
import { todayISO } from "@/lib/format"
import { formatCents } from "@/lib/money"

/** Baixa total ou parcial. A mesma Idempotency-Key vale enquanto o diálogo está aberto. */
export function SettleDialog({
  kind,
  account,
  open,
  onOpenChange,
}: {
  kind: AccountKind
  account: Account
  open: boolean
  onOpenChange: (o: boolean) => void
}) {
  const verb = kind === "receivables" ? "recebimento" : "pagamento"
  const methods = (usePaymentMethods().data?.data ?? []).filter((m) => m.active)
  const [amount, setAmount] = useState<number | null>(account.openCents)
  const [date, setDate] = useState(todayISO())
  const [methodId, setMethodId] = useState(account.paymentMethodId ?? "")
  const [key] = useState(newIdempotencyKey)
  const settle = useFinanceMutation(() =>
    accountsApi(kind).settle(
      account.id,
      { version: account.version, amountCents: amount ?? 0, date, paymentMethodId: methodId },
      key,
    ),
  )
  const tooMuch = (amount ?? 0) > account.openCents
  const invalid = !amount || amount <= 0 || tooMuch || !methodId || !date

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Registrar {verb}</DialogTitle>
          <DialogDescription>
            {account.description} · em aberto {formatCents(account.openCents)}
          </DialogDescription>
        </DialogHeader>
        <div className="grid grid-cols-2 gap-3">
          <Field
            label="Valor"
            htmlFor="st-amount"
            error={tooMuch ? "Maior que o valor em aberto" : undefined}
            hint={
              amount && amount < account.openCents
                ? `Baixa parcial: restam ${formatCents(account.openCents - amount)}`
                : undefined
            }
          >
            <MoneyInput id="st-amount" value={amount} onValueChange={setAmount} />
          </Field>
          <Field label="Data" htmlFor="st-date">
            <Input
              id="st-date"
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
            />
          </Field>
          <Field label="Forma de pagamento" htmlFor="st-method" className="col-span-2">
            <Select value={methodId} onValueChange={setMethodId}>
              <SelectTrigger id="st-method" className="w-full">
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
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Voltar
          </Button>
          <Button
            disabled={invalid || settle.isPending}
            onClick={() =>
              settle.mutate(undefined, {
                onSuccess: () => {
                  toast.success(
                    kind === "receivables" ? "Recebimento registrado." : "Pagamento registrado.",
                  )
                  onOpenChange(false)
                },
              })
            }
          >
            Confirmar {verb}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
