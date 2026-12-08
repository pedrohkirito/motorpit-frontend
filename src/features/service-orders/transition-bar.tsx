"use client"

import { useState } from "react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { ReasonDialog } from "@/components/domain/reason-dialog"
import { ordersApi } from "@/features/service-orders/api"
import { useOrderMutation } from "@/features/service-orders/hooks"
import { availableTransitions, type Transition } from "@/features/service-orders/status"
import type { DeliverPayment, ServiceOrder } from "@/features/service-orders/types"
import { DeliverDialog } from "@/features/service-orders/deliver-dialog"
import { useCan } from "@/features/auth/hooks"
import { newIdempotencyKey } from "@/lib/api/client"
import { ORDER_STATUS_LABELS } from "@/components/domain/status-badge"

export function TransitionBar({ order }: { order: ServiceOrder }) {
  const can = useCan()
  const [pending, setPending] = useState<Transition | null>(null)
  // Mesma chave enquanto o diálogo está aberto: repetir o clique não duplica efeitos.
  const [key, setKey] = useState(newIdempotencyKey)
  const run = useOrderMutation(
    order.id,
    (p: { t: Transition; reason?: string; payment?: DeliverPayment }) =>
      ordersApi.transition(
        order.id,
        p.t.action,
        { version: order.version, reason: p.reason, payment: p.payment },
        key,
      ),
  )

  function execute(t: Transition, extra: { reason?: string; payment?: DeliverPayment } = {}) {
    run.mutate(
      { t, ...extra },
      {
        onSuccess: () => {
          toast.success(`OS #${order.number}: ${ORDER_STATUS_LABELS[t.to]}.`)
          setPending(null)
          setKey(newIdempotencyKey())
        },
      },
    )
  }

  const transitions = availableTransitions(order.status, can)
  if (transitions.length === 0) return null

  return (
    <>
      {transitions.map((t) => (
        <Button
          key={t.action}
          variant={t.variant ?? "default"}
          disabled={run.isPending}
          onClick={() => {
            if (t.action === "approve" && order.items.length === 0) {
              toast.error("Lance pelo menos um serviço ou peça antes de aprovar.")
              return
            }
            if (t.needsReason || t.action === "deliver") setPending(t)
            else execute(t)
          }}
        >
          {t.label}
        </Button>
      ))}
      {pending?.needsReason ? (
        <ReasonDialog
          open
          onOpenChange={(o) => !o && setPending(null)}
          title={
            pending.action === "reject"
              ? `Recusar orçamento #${order.number}`
              : `Cancelar OS #${order.number}`
          }
          description={
            pending.action === "cancel" && order.status !== "ORCAMENTO"
              ? "As peças baixadas voltam ao estoque e as contas em aberto da OS são canceladas."
              : undefined
          }
          confirmLabel={pending.action === "reject" ? "Recusar" : "Cancelar OS"}
          destructive={pending.action === "cancel"}
          pending={run.isPending}
          onConfirm={(reason) => execute(pending, { reason })}
        />
      ) : null}
      {pending?.action === "deliver" ? (
        <DeliverDialog
          open
          onOpenChange={(o) => !o && setPending(null)}
          totalCents={order.totals.totalCents}
          pending={run.isPending}
          onConfirm={(payment) => execute(pending, { payment })}
        />
      ) : null}
    </>
  )
}
