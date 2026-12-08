"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { useFiscalDocuments, useFiscalSettings } from "@/features/fiscal/hooks"
import { PreviewDialog } from "@/features/fiscal/preview-dialog"
import { FiscalStatusBadge } from "@/features/fiscal/fiscal-status-badge"
import { DocumentActions } from "@/features/fiscal/document-actions"
import { ACTIVE_STATUSES, DOC_TYPE_LABELS, type FiscalDocType } from "@/features/fiscal/types"
import type { ServiceOrder } from "@/features/service-orders/types"
import { useCan } from "@/features/auth/hooks"
import { PERMISSIONS } from "@/lib/permissions"
import { formatDateTime } from "@/lib/format"
import { formatCents } from "@/lib/money"

/** Bloco "Notas fiscais" na OS: NF-e das peças e NFS-e dos serviços. */
export function OrderFiscalBlock({ order }: { order: ServiceOrder }) {
  const can = useCan()
  const canEmit = can(PERMISSIONS.FISCAL_EMITIR)
  const settings = useFiscalSettings(canEmit)
  const { data } = useFiscalDocuments({ serviceOrderId: order.id, pageSize: 50 })
  const [previewing, setPreviewing] = useState<FiscalDocType | null>(null)
  const docs = data?.data ?? []
  const allowed =
    order.status === "ENTREGUE" ||
    (order.status === "PRONTO" && !!settings.data?.allowBeforeDelivery)
  const amount = (t: FiscalDocType) =>
    t === "NFE" ? order.totals.partsCents : order.totals.servicesCents

  return (
    <div className="grid gap-3">
      {(["NFE", "NFSE"] as const).map((type) => {
        const ofType = docs.filter((d) => d.type === type)
        const active = ofType.find((d) => ACTIVE_STATUSES.includes(d.status))
        return (
          <div key={type} className="rounded-md border p-3" data-testid={`fiscal-${type}`}>
            <div className="mb-2 flex items-center justify-between">
              <span className="font-medium">
                {DOC_TYPE_LABELS[type]} · {formatCents(amount(type))}
              </span>
              {!active && canEmit && amount(type) > 0 ? (
                <Button size="sm" disabled={!allowed} onClick={() => setPreviewing(type)}>
                  Pré-visualizar e emitir
                </Button>
              ) : null}
            </div>
            {amount(type) === 0 ? (
              <p className="text-muted-foreground text-sm">
                Sem {type === "NFE" ? "peças" : "serviços"} nesta OS.
              </p>
            ) : !allowed && !active ? (
              <p className="text-muted-foreground text-sm">Emitida após a entrega do veículo.</p>
            ) : null}
            <ul className="grid gap-2 text-sm">
              {ofType.map((d) => (
                <li key={d.id} className="grid gap-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <FiscalStatusBadge status={d.status} />
                    {d.number ? <span>nº {d.number}</span> : null}
                    <span className="text-muted-foreground">{formatDateTime(d.createdAt)}</span>
                  </div>
                  {d.rejectionReason ? (
                    <p className="text-destructive">Motivo: {d.rejectionReason}</p>
                  ) : null}
                  {d.cancelReason ? (
                    <p className="text-muted-foreground">Cancelada: {d.cancelReason}</p>
                  ) : null}
                  <DocumentActions doc={d} />
                </li>
              ))}
            </ul>
          </div>
        )
      })}
      {previewing ? (
        <PreviewDialog orderId={order.id} type={previewing} onClose={() => setPreviewing(null)} />
      ) : null}
    </div>
  )
}
