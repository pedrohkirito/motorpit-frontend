"use client"

import Link from "next/link"
import { AlertTriangle, ArrowRight, Package } from "lucide-react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { PageHeader } from "@/components/domain/page-header"
import { ErrorState, LoadingState } from "@/components/domain/states"
import { ORDER_STATUS_LABELS, StatusBadge } from "@/components/domain/status-badge"
import { useDashboard } from "@/features/reports/hooks"
import type { DueSummary } from "@/features/reports/types"
import { formatDate, formatPlate } from "@/lib/format"
import { formatCents } from "@/lib/money"
import { cn } from "@/lib/utils"

function Kpi({
  label,
  value,
  hint,
  href,
}: {
  label: string
  value: string
  hint?: string
  href?: string
}) {
  const body = (
    <Card className={cn("h-full", href && "hover:border-primary transition-colors")}>
      <CardContent className="grid gap-1">
        <span className="text-muted-foreground text-sm">{label}</span>
        <span className="text-2xl font-semibold tabular-nums">{value}</span>
        {hint ? <span className="text-muted-foreground text-xs">{hint}</span> : null}
      </CardContent>
    </Card>
  )
  return href ? <Link href={href}>{body}</Link> : body
}

const dueHint = (d: DueSummary) =>
  d.overdueCount
    ? `${d.overdueCount} vencida(s): ${formatCents(d.overdueCents)}`
    : `${d.count} conta(s)`

export function Dashboard() {
  const { data, isPending, error } = useDashboard()
  if (isPending) return <LoadingState />
  if (error) return <ErrorState error={error} />
  const active = data.ordersByStatus.filter(
    (s) => !["ENTREGUE", "RECUSADO", "CANCELADO"].includes(s.status),
  )
  return (
    <>
      <PageHeader title="Início" description={`Resumo da oficina em ${formatDate(data.today)}`} />
      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {data.month ? (
          <>
            <Kpi
              label="Faturamento do mês"
              value={formatCents(data.month.revenueCents)}
              hint={`${data.month.deliveredCount} OS entregue(s)`}
              href="/relatorios/"
            />
            <Kpi label="Ticket médio" value={formatCents(data.month.averageTicketCents)} />
          </>
        ) : null}
        <Kpi
          label="A receber (7 dias)"
          value={formatCents(data.receivables.totalCents)}
          hint={dueHint(data.receivables)}
          href="/financeiro/receber/"
        />
        {data.payables ? (
          <Kpi
            label="A pagar (7 dias)"
            value={formatCents(data.payables.totalCents)}
            hint={dueHint(data.payables)}
            href="/financeiro/pagar/"
          />
        ) : null}
      </div>
      <div className="grid gap-4 lg:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle>OS em andamento</CardTitle>
          </CardHeader>
          <CardContent>
            <ul aria-label="OS por status" className="grid gap-2">
              {active.map((s) => (
                <li key={s.status}>
                  <Link
                    href="/ordens/"
                    className="hover:bg-muted flex items-center justify-between rounded-md px-2 py-1"
                  >
                    <StatusBadge status={s.status} />
                    <span
                      className="font-semibold tabular-nums"
                      aria-label={ORDER_STATUS_LABELS[s.status]}
                    >
                      {s.count}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Prontas para retirada</CardTitle>
          </CardHeader>
          <CardContent>
            {data.readyForPickup.length ? (
              <ul className="grid gap-2 text-sm">
                {data.readyForPickup.map((o) => (
                  <li key={o.id}>
                    <Link
                      className="hover:text-primary flex justify-between"
                      href={`/ordens/detalhe/?id=${o.id}`}
                    >
                      <span>
                        #{o.number} · {o.customerName}
                      </span>
                      <span className="text-muted-foreground">{formatPlate(o.plate)}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-muted-foreground text-sm">
                Nenhuma OS pronta aguardando o cliente.
              </p>
            )}
            {data.lowStockCount ? (
              <Link
                href="/estoque/"
                className="mt-4 flex items-center gap-2 text-sm text-amber-700 hover:underline"
              >
                <Package className="size-4" /> {data.lowStockCount} peça(s) com estoque baixo
              </Link>
            ) : null}
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Contas dos próximos dias</CardTitle>
          </CardHeader>
          <CardContent>
            {data.upcoming.length ? (
              <ul aria-label="Contas dos próximos dias" className="grid gap-2 text-sm">
                {data.upcoming.map((a) => {
                  const overdue = a.dueDate < data.today
                  return (
                    <li key={a.id} className="flex items-start justify-between gap-2">
                      <span className="grid">
                        <span>
                          {a.kind === "receivables" ? "Receber" : "Pagar"} · {a.description}
                        </span>
                        <span
                          className={cn(
                            "text-xs",
                            overdue ? "text-destructive" : "text-muted-foreground",
                          )}
                        >
                          {overdue ? <AlertTriangle className="mr-1 inline size-3" /> : null}
                          {formatDate(a.dueDate)}
                          {a.partyName ? ` · ${a.partyName}` : ""}
                        </span>
                      </span>
                      <span className="tabular-nums">{formatCents(a.openCents)}</span>
                    </li>
                  )
                })}
              </ul>
            ) : (
              <p className="text-muted-foreground text-sm">Nada vencendo nos próximos 7 dias.</p>
            )}
            <Link
              href="/financeiro/receber/"
              className="text-primary mt-4 flex items-center gap-1 text-sm hover:underline"
            >
              Ver financeiro <ArrowRight className="size-3" />
            </Link>
          </CardContent>
        </Card>
      </div>
    </>
  )
}
