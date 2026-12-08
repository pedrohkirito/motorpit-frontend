"use client"

import { useState } from "react"
import Link from "next/link"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"
import { InfoList } from "@/components/domain/info-list"
import { ReasonDialog } from "@/components/domain/reason-dialog"
import { LoadingState, ErrorState } from "@/components/domain/states"
import { accountsApi } from "@/features/finance/api"
import { useAccount, useFinanceMutation } from "@/features/finance/hooks"
import { SettleDialog } from "@/features/finance/settle-dialog"
import { AccountStatusBadge } from "@/features/finance/account-status-badge"
import {
  isSettleable,
  type Account,
  type AccountKind,
  type Settlement,
} from "@/features/finance/types"
import { useCan } from "@/features/auth/hooks"
import { PERMISSIONS } from "@/lib/permissions"
import { newIdempotencyKey } from "@/lib/api/client"
import { formatDate, formatDateTime } from "@/lib/format"
import { formatCents } from "@/lib/money"
import { cn } from "@/lib/utils"

export function AccountSheet({
  kind,
  accountId,
  onClose,
}: {
  kind: AccountKind
  accountId: string | null
  onClose: () => void
}) {
  return (
    <Sheet open={!!accountId} onOpenChange={(o) => !o && onClose()}>
      <SheetContent className="w-full overflow-y-auto sm:max-w-xl">
        {accountId ? <AccountSheetBody kind={kind} id={accountId} /> : null}
      </SheetContent>
    </Sheet>
  )
}

function AccountSheetBody({ kind, id }: { kind: AccountKind; id: string }) {
  const { data: a, isPending, error } = useAccount(kind, id)
  if (isPending) return <LoadingState />
  if (error) return <ErrorState error={error} />
  return <AccountView key={a.version} kind={kind} account={a} />
}

export function AccountView({ kind, account: a }: { kind: AccountKind; account: Account }) {
  const can = useCan()
  const canReverse = can(PERMISSIONS.FINANCEIRO_ESTORNAR)
  const [settling, setSettling] = useState(false)
  const [reversing, setReversing] = useState<Settlement | null>(null)
  const [cancelling, setCancelling] = useState(false)
  const [dueDate, setDueDate] = useState(a.dueDate)
  const [reverseKey, setReverseKey] = useState(newIdempotencyKey)
  const api = accountsApi(kind)
  const reverse = useFinanceMutation((p: { s: Settlement; reason: string }) =>
    api.reverse(a.id, p.s.id, { version: a.version, reason: p.reason }, reverseKey),
  )
  const cancel = useFinanceMutation((reason: string) =>
    api.cancel(a.id, { version: a.version, reason }),
  )
  const update = useFinanceMutation((d: string) =>
    api.update(a.id, { version: a.version, dueDate: d }),
  )
  const open = isSettleable(a)
  const party = kind === "receivables" ? "Cliente" : "Fornecedor / favorecido"
  const hasActiveSettlements = a.settlements.some((s) => !s.reversed)

  return (
    <>
      <SheetHeader>
        <SheetTitle className="flex items-center gap-2">
          {a.description} <AccountStatusBadge kind={kind} account={a} />
        </SheetTitle>
        <SheetDescription>
          Parcela {a.installmentNumber}/{a.installmentCount} · {formatCents(a.amountCents)}
        </SheetDescription>
      </SheetHeader>
      <div className="grid gap-5 px-4 pb-6">
        <InfoList
          columns={2}
          items={[
            { label: party, value: a.partyName },
            { label: "Categoria", value: a.categoryName },
            { label: "Vencimento", value: formatDate(a.dueDate) },
            { label: "Forma prevista", value: a.paymentMethodName },
            {
              label: kind === "receivables" ? "Recebido" : "Pago",
              value: formatCents(a.paidCents),
            },
            { label: "Em aberto", value: <strong>{formatCents(a.openCents)}</strong> },
            {
              label: "Origem",
              value: a.serviceOrderId ? (
                <Link
                  className="text-primary hover:underline"
                  href={`/ordens/detalhe/?id=${a.serviceOrderId}`}
                >
                  OS #{a.serviceOrderNumber}
                </Link>
              ) : a.purchaseId ? (
                <Link
                  className="text-primary hover:underline"
                  href={`/compras/detalhe/?id=${a.purchaseId}`}
                >
                  Compra
                </Link>
              ) : (
                "Lançamento manual"
              ),
            },
            { label: "Motivo do cancelamento", value: a.cancelReason },
          ]}
        />
        {open ? (
          <div className="flex flex-wrap items-end gap-2">
            <Button onClick={() => setSettling(true)}>
              {kind === "receivables" ? "Registrar recebimento" : "Registrar pagamento"}
            </Button>
            <div className="grid gap-1">
              <label htmlFor="acc-due" className="text-muted-foreground text-xs">
                Novo vencimento
              </label>
              <div className="flex gap-1">
                <Input
                  id="acc-due"
                  type="date"
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                  className="w-40"
                />
                <Button
                  variant="outline"
                  disabled={dueDate === a.dueDate || !dueDate || update.isPending}
                  onClick={() =>
                    update.mutate(dueDate, {
                      onSuccess: () => toast.success("Vencimento alterado."),
                    })
                  }
                >
                  Alterar
                </Button>
              </div>
            </div>
            {canReverse && !hasActiveSettlements ? (
              <Button
                variant="ghost"
                className="text-destructive"
                onClick={() => setCancelling(true)}
              >
                Cancelar conta
              </Button>
            ) : null}
          </div>
        ) : null}
        <section>
          <h3 className="mb-2 text-sm font-medium">Baixas</h3>
          {a.settlements.length === 0 ? (
            <p className="text-muted-foreground text-sm">Nenhuma baixa ainda.</p>
          ) : (
            <ul aria-label="Baixas" className="divide-y rounded-md border text-sm">
              {a.settlements.map((s) => (
                <li key={s.id} className="flex items-center justify-between gap-2 p-2">
                  <div className={cn(s.reversed && "text-muted-foreground line-through")}>
                    {formatCents(s.amountCents)} · {formatDate(s.date)} · {s.paymentMethodName}
                    <div className="text-muted-foreground text-xs no-underline">
                      por {s.userName} em {formatDateTime(s.createdAt)}
                    </div>
                  </div>
                  {s.reversed ? (
                    <span className="text-muted-foreground text-xs">
                      Estornada por {s.reversedByName}: {s.reverseReason}
                    </span>
                  ) : canReverse ? (
                    <Button variant="outline" size="sm" onClick={() => setReversing(s)}>
                      Estornar
                    </Button>
                  ) : null}
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
      {settling ? <SettleDialog kind={kind} account={a} open onOpenChange={setSettling} /> : null}
      {reversing ? (
        <ReasonDialog
          open
          onOpenChange={(o) => !o && setReversing(null)}
          title="Estornar baixa"
          description={`${formatCents(reversing.amountCents)} em ${formatDate(reversing.date)}. A conta volta a ficar em aberto.`}
          confirmLabel="Estornar"
          destructive
          pending={reverse.isPending}
          onConfirm={(reason) =>
            reverse.mutate(
              { s: reversing, reason },
              {
                onSuccess: () => {
                  toast.success("Baixa estornada.")
                  setReversing(null)
                  setReverseKey(newIdempotencyKey())
                },
              },
            )
          }
        />
      ) : null}
      {cancelling ? (
        <ReasonDialog
          open
          onOpenChange={setCancelling}
          title="Cancelar conta"
          confirmLabel="Cancelar conta"
          destructive
          pending={cancel.isPending}
          onConfirm={(reason) =>
            cancel.mutate(reason, {
              onSuccess: () => {
                toast.success("Conta cancelada.")
                setCancelling(false)
              },
            })
          }
        />
      ) : null}
    </>
  )
}
