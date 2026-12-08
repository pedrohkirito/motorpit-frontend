"use client"

import { StatusBadge } from "@/components/domain/status-badge"
import { LoadingState, ErrorState } from "@/components/domain/states"
import { useOrderEvents } from "@/features/service-orders/hooks"
import { formatDateTime } from "@/lib/format"

export function HistoryTab({ orderId }: { orderId: string }) {
  const { data, isPending, error } = useOrderEvents(orderId)
  if (isPending) return <LoadingState />
  if (error) return <ErrorState error={error} />
  return (
    <ol className="grid gap-2" aria-label="Histórico da OS">
      {data.map((e) => (
        <li
          key={e.id}
          className="flex flex-wrap items-center gap-2 rounded-md border px-3 py-2 text-sm"
        >
          <span className="text-muted-foreground w-36 tabular-nums">{formatDateTime(e.at)}</span>
          {e.from ? (
            <>
              <StatusBadge status={e.from} /> →
            </>
          ) : null}
          <StatusBadge status={e.to} />
          <span>por {e.userName}</span>
          {e.reason ? <span className="text-muted-foreground">· Motivo: {e.reason}</span> : null}
        </li>
      ))}
    </ol>
  )
}
