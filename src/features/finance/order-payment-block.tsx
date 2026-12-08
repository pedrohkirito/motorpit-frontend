"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { useAccounts } from "@/features/finance/hooks"
import { AccountSheet } from "@/features/finance/account-sheet"
import { AccountStatusBadge } from "@/features/finance/account-status-badge"
import { SettleDialog } from "@/features/finance/settle-dialog"
import { isSettleable, type Account } from "@/features/finance/types"
import type { ServiceOrder } from "@/features/service-orders/types"
import { formatDate } from "@/lib/format"
import { formatCents } from "@/lib/money"

/** Bloco "Pagamento" da OS: contas a receber geradas na entrega, com baixa direto daqui. */
export function OrderPaymentBlock({ order }: { order: ServiceOrder }) {
  const { data, isPending } = useAccounts(
    "receivables",
    { serviceOrderId: order.id, pageSize: 50 },
    order.status === "ENTREGUE",
  )
  const [settling, setSettling] = useState<Account | null>(null)
  const [viewing, setViewing] = useState<string | null>(null)
  if (order.status !== "ENTREGUE")
    return <p className="text-muted-foreground text-sm">O pagamento é registrado na entrega.</p>
  if (isPending) return <p className="text-muted-foreground text-sm">Carregando...</p>
  const rows = data?.data ?? []
  const open = rows.reduce((s, a) => s + (a.status === "CANCELADA" ? 0 : a.openCents), 0)
  return (
    <div className="grid gap-2">
      <p className="text-sm">
        {order.payment?.paymentMethodName ? (
          <>
            Forma: <strong>{order.payment.paymentMethodName}</strong> ·{" "}
          </>
        ) : null}
        Em aberto: <strong data-testid="order-open">{formatCents(open)}</strong>
      </p>
      <ul aria-label="Parcelas da OS" className="divide-y rounded-md border text-sm">
        {rows.map((a) => (
          <li key={a.id} className="flex items-center justify-between gap-2 p-2">
            <button className="text-left hover:underline" onClick={() => setViewing(a.id)}>
              Parcela {a.installmentNumber}/{a.installmentCount} · {formatCents(a.amountCents)} ·
              vence {formatDate(a.dueDate)}
            </button>
            <span className="flex items-center gap-2">
              <AccountStatusBadge kind="receivables" account={a} />
              {isSettleable(a) ? (
                <Button size="sm" variant="outline" onClick={() => setSettling(a)}>
                  Receber
                </Button>
              ) : null}
            </span>
          </li>
        ))}
      </ul>
      {settling ? (
        <SettleDialog
          kind="receivables"
          account={settling}
          open
          onOpenChange={(o) => !o && setSettling(null)}
        />
      ) : null}
      <AccountSheet kind="receivables" accountId={viewing} onClose={() => setViewing(null)} />
    </div>
  )
}
