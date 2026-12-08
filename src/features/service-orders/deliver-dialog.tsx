"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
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
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { MoneyInput } from "@/components/domain/money-input"
import { usePaymentMethods } from "@/features/settings/hooks"
import { buildInstallments, installmentsMatchTotal } from "@/features/service-orders/payment"
import type { DeliverPayment, InstallmentInput } from "@/features/service-orders/types"
import { addDaysISO, todayISO } from "@/lib/format"
import { formatCents, sumCents } from "@/lib/money"

/** Bloco "Pagamento" da entrega: forma, parcelas e vencimentos (soma = total da OS). */
export function DeliverDialog({
  open,
  onOpenChange,
  totalCents,
  pending,
  onConfirm,
}: {
  open: boolean
  onOpenChange: (o: boolean) => void
  totalCents: number
  pending?: boolean
  onConfirm: (payment: DeliverPayment) => void
}) {
  const { data } = usePaymentMethods()
  const methods = (data?.data ?? []).filter((m) => m.active)
  const today = todayISO()
  const [methodId, setMethodId] = useState("")
  const [count, setCount] = useState(1)
  const [firstDue, setFirstDue] = useState(addDaysISO(today, 30))
  const [installments, setInstallments] = useState<InstallmentInput[]>([])
  const method = methods.find((m) => m.id === methodId)

  function rebuild(mId: string, n: number, due: string) {
    const m = methods.find((x) => x.id === mId)
    if (m) setInstallments(buildInstallments(totalCents, m, n, today, due))
  }

  const sum = sumCents(installments.map((i) => i.amountCents))
  const valid = !!method && installmentsMatchTotal(installments, totalCents)

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>Entregar veículo e registrar pagamento</DialogTitle>
          <DialogDescription>
            Total da OS: <strong>{formatCents(totalCents)}</strong>. O pagamento acontece fora do
            sistema (maquininha, Pix, dinheiro); aqui só fica registrado.
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-3">
          <div className="grid grid-cols-3 gap-3">
            <div className="grid gap-1.5">
              <Label htmlFor="pay-method">Forma de pagamento</Label>
              <Select
                value={methodId}
                onValueChange={(v) => {
                  setMethodId(v)
                  rebuild(v, count, firstDue)
                }}
              >
                <SelectTrigger id="pay-method" className="w-full">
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
            </div>
            {method && !method.settlesImmediately ? (
              <>
                <div className="grid gap-1.5">
                  <Label htmlFor="pay-count">Parcelas</Label>
                  <Input
                    id="pay-count"
                    type="number"
                    min={1}
                    max={24}
                    disabled={!method.allowsInstallments}
                    value={count}
                    onChange={(e) => {
                      const n = Math.min(24, Math.max(1, Number(e.target.value) || 1))
                      setCount(n)
                      rebuild(methodId, n, firstDue)
                    }}
                  />
                </div>
                <div className="grid gap-1.5">
                  <Label htmlFor="pay-due">1º vencimento</Label>
                  <Input
                    id="pay-due"
                    type="date"
                    value={firstDue}
                    onChange={(e) => {
                      setFirstDue(e.target.value)
                      rebuild(methodId, count, e.target.value)
                    }}
                  />
                </div>
              </>
            ) : null}
          </div>
          {method?.settlesImmediately ? (
            <Alert>
              <AlertDescription>
                {method.name} liquida na hora: a conta a receber já nasce como recebida.
              </AlertDescription>
            </Alert>
          ) : null}
          {installments.length > 0 ? (
            <Table aria-label="Parcelas">
              <TableHeader>
                <TableRow>
                  <TableHead>Parcela</TableHead>
                  <TableHead>Vencimento</TableHead>
                  <TableHead className="text-right">Valor</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {installments.map((inst, i) => (
                  <TableRow key={inst.number}>
                    <TableCell>
                      {inst.number}/{installments.length}
                    </TableCell>
                    <TableCell>
                      <Input
                        type="date"
                        aria-label={`Vencimento da parcela ${inst.number}`}
                        value={inst.dueDate}
                        disabled={method?.settlesImmediately}
                        onChange={(e) =>
                          setInstallments((xs) =>
                            xs.map((x, j) => (j === i ? { ...x, dueDate: e.target.value } : x)),
                          )
                        }
                      />
                    </TableCell>
                    <TableCell>
                      <MoneyInput
                        aria-label={`Valor da parcela ${inst.number}`}
                        value={inst.amountCents}
                        onValueChange={(v) =>
                          setInstallments((xs) =>
                            xs.map((x, j) => (j === i ? { ...x, amountCents: v ?? 0 } : x)),
                          )
                        }
                      />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : null}
          {installments.length > 0 && sum !== totalCents ? (
            <p role="alert" className="text-destructive text-sm">
              A soma das parcelas ({formatCents(sum)}) precisa ser igual ao total da OS (
              {formatCents(totalCents)}).
            </p>
          ) : null}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Voltar
          </Button>
          <Button
            disabled={!valid || pending}
            onClick={() => onConfirm({ paymentMethodId: methodId, installments })}
          >
            Confirmar entrega
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
