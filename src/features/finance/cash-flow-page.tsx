"use client"

import { useState } from "react"
import { Card, CardContent } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { PageHeader } from "@/components/domain/page-header"
import { DataTable } from "@/components/domain/data-table"
import { ErrorState } from "@/components/domain/states"
import { useCashFlow } from "@/features/finance/hooks"
import type { CashFlowGroup, CashFlowRow } from "@/features/finance/types"
import { addDaysISO, addMonthsISO, formatDate, todayISO } from "@/lib/format"
import { formatCents } from "@/lib/money"
import { cn } from "@/lib/utils"

const MONTHS = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"]

export function periodLabel(period: string, g: CashFlowGroup): string {
  if (g === "month") {
    const [y, m] = period.split("-")
    return `${MONTHS[Number(m) - 1]}/${y}`
  }
  if (g === "week") return `Semana de ${formatDate(period)}`
  return formatDate(period)
}

export function monthRange(today: string): { from: string; to: string } {
  const from = `${today.slice(0, 7)}-01`
  return { from, to: addDaysISO(addMonthsISO(from, 1), -1) }
}

const Money = ({ v, cls }: { v: number; cls?: string }) => (
  <span className={cn("tabular-nums", v < 0 && "text-destructive", cls)}>{formatCents(v)}</span>
)

export function CashFlowPage() {
  const initial = monthRange(todayISO())
  const [from, setFrom] = useState(initial.from)
  const [to, setTo] = useState(initial.to)
  const [groupBy, setGroupBy] = useState<CashFlowGroup>("day")
  const { data, isPending, error } = useCashFlow(from, to, groupBy)
  const last = data?.rows.at(-1)

  return (
    <>
      <PageHeader
        title="Fluxo de caixa"
        description="Realizado (baixas) e previsto (contas em aberto pelo vencimento)"
      />
      <div className="mb-4 flex flex-wrap items-end gap-3">
        <div className="grid gap-1">
          <Label htmlFor="cf-from">De</Label>
          <Input id="cf-from" type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
        </div>
        <div className="grid gap-1">
          <Label htmlFor="cf-to">Até</Label>
          <Input id="cf-to" type="date" value={to} onChange={(e) => setTo(e.target.value)} />
        </div>
        <div className="grid gap-1">
          <Label htmlFor="cf-group">Agrupar por</Label>
          <Select value={groupBy} onValueChange={(v) => setGroupBy(v as CashFlowGroup)}>
            <SelectTrigger id="cf-group" className="w-36">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="day">Dia</SelectItem>
              <SelectItem value="week">Semana</SelectItem>
              <SelectItem value="month">Mês</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>
      {error ? <ErrorState error={error} /> : null}
      {data ? (
        <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-5">
          {[
            ["Saldo inicial", data.openingBalanceCents],
            ["Entradas realizadas", data.totals.realizedInCents],
            ["Saídas realizadas", -data.totals.realizedOutCents],
            ["Saldo realizado", last?.realizedBalanceCents ?? data.openingBalanceCents],
            ["Saldo projetado", last?.projectedBalanceCents ?? data.openingBalanceCents],
          ].map(([label, v]) => (
            <Card key={label as string} className="py-3">
              <CardContent>
                <div className="text-muted-foreground text-xs">{label}</div>
                <div className="text-lg font-semibold" data-testid={`cf-${label}`}>
                  <Money v={v as number} />
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      ) : null}
      <DataTable<CashFlowRow>
        aria-label="Fluxo de caixa"
        rows={data?.rows.filter(
          (r) => r.realizedInCents || r.realizedOutCents || r.expectedInCents || r.expectedOutCents,
        )}
        loading={isPending}
        rowKey={(r) => r.period}
        empty="Sem movimento no período."
        columns={[
          { key: "p", header: "Período", cell: (r) => periodLabel(r.period, groupBy) },
          {
            key: "ri",
            header: "Entradas",
            align: "right",
            cell: (r) => <Money v={r.realizedInCents} cls="text-emerald-700" />,
          },
          {
            key: "ro",
            header: "Saídas",
            align: "right",
            cell: (r) => <Money v={-r.realizedOutCents} />,
          },
          {
            key: "rb",
            header: "Saldo realizado",
            align: "right",
            cell: (r) => <Money v={r.realizedBalanceCents} cls="font-medium" />,
          },
          {
            key: "ei",
            header: "A receber",
            align: "right",
            cell: (r) => <Money v={r.expectedInCents} cls="text-muted-foreground" />,
          },
          {
            key: "eo",
            header: "A pagar",
            align: "right",
            cell: (r) => <Money v={-r.expectedOutCents} cls="text-muted-foreground" />,
          },
          {
            key: "pb",
            header: "Saldo projetado",
            align: "right",
            cell: (r) => <Money v={r.projectedBalanceCents} cls="font-medium" />,
          },
        ]}
      />
    </>
  )
}
