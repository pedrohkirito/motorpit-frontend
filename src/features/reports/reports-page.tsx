"use client"

import { useState } from "react"
import { Download, Printer } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card, CardContent } from "@/components/ui/card"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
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
import { reportsApi, type ReportName } from "@/features/reports/api"
import { useDueAccounts, useProfit, useRevenue, useTopItems } from "@/features/reports/hooks"
import { marginLabel, type ReportGroup } from "@/features/reports/types"
import { monthRange } from "@/features/finance/cash-flow-page"
import { useCan } from "@/features/auth/hooks"
import { errorMessage, type Query } from "@/lib/api/client"
import { formatDate, formatNumber, todayISO } from "@/lib/format"
import { formatCents } from "@/lib/money"
import { PERMISSIONS } from "@/lib/permissions"
import { cn } from "@/lib/utils"

const Money = ({ v, strong }: { v: number; strong?: boolean }) => (
  <span className={cn("tabular-nums", v < 0 && "text-destructive", strong && "font-semibold")}>
    {formatCents(v)}
  </span>
)

function Summary({ items }: { items: { label: string; value: string }[] }) {
  return (
    <div className="mb-3 grid grid-cols-2 gap-3 lg:grid-cols-4">
      {items.map((i) => (
        <Card key={i.label} size="sm">
          <CardContent className="grid">
            <span className="text-muted-foreground text-xs">{i.label}</span>
            <span className="text-lg font-semibold tabular-nums" data-testid={`sum-${i.label}`}>
              {i.value}
            </span>
          </CardContent>
        </Card>
      ))}
    </div>
  )
}

function CsvButton({
  name,
  query,
  filename,
}: {
  name: ReportName
  query: Query
  filename: string
}) {
  const [busy, setBusy] = useState(false)
  return (
    <Button
      variant="outline"
      size="sm"
      disabled={busy}
      onClick={async () => {
        setBusy(true)
        try {
          await reportsApi.csv(name, query, filename)
        } catch (e) {
          toast.error(errorMessage(e))
        } finally {
          setBusy(false)
        }
      }}
    >
      <Download /> Exportar CSV
    </Button>
  )
}

const periodLabel = (p: string) =>
  p.length === 7 ? `${p.slice(5, 7)}/${p.slice(0, 4)}` : formatDate(p)

function RevenueTab({ from, to }: { from: string; to: string }) {
  const [groupBy, setGroupBy] = useState<ReportGroup>("day")
  const { data, isPending, error } = useRevenue({ from, to, groupBy })
  const t = data?.totals
  return (
    <>
      <div className="mb-3 flex items-end justify-between gap-3 print:hidden">
        <div className="grid gap-1">
          <Label htmlFor="rv-group">Agrupar por</Label>
          <Select value={groupBy} onValueChange={(v) => setGroupBy(v as ReportGroup)}>
            <SelectTrigger id="rv-group" className="w-40">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="day">Dia</SelectItem>
              <SelectItem value="month">Mês</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <CsvButton
          name="revenue"
          query={{ from, to, groupBy }}
          filename={`faturamento-${from}-${to}.csv`}
        />
      </div>
      {error ? <ErrorState error={error} /> : null}
      {t ? (
        <Summary
          items={[
            { label: "Faturamento", value: formatCents(t.totalCents) },
            { label: "Serviços", value: formatCents(t.servicesCents) },
            { label: "Peças", value: formatCents(t.partsCents) },
            { label: "Ticket médio", value: formatCents(t.averageTicketCents) },
          ]}
        />
      ) : null}
      <DataTable
        aria-label="Faturamento por período"
        rows={data?.rows}
        loading={isPending}
        rowKey={(r) => r.period}
        empty="Nenhuma OS entregue no período."
        columns={[
          { key: "p", header: "Período", cell: (r) => periodLabel(r.period) },
          { key: "n", header: "OS entregues", align: "right", cell: (r) => r.orderCount },
          {
            key: "s",
            header: "Serviços",
            align: "right",
            cell: (r) => <Money v={r.servicesCents} />,
          },
          { key: "pc", header: "Peças", align: "right", cell: (r) => <Money v={r.partsCents} /> },
          {
            key: "d",
            header: "Descontos",
            align: "right",
            cell: (r) => <Money v={-r.discountCents} />,
          },
          {
            key: "t",
            header: "Total",
            align: "right",
            cell: (r) => <Money v={r.totalCents} strong />,
          },
        ]}
      />
    </>
  )
}

function ProfitTab({ from, to }: { from: string; to: string }) {
  const [page, setPage] = useState(1)
  const { data, isPending, error } = useProfit({ from, to, page })
  const t = data?.totals
  return (
    <>
      <div className="mb-3 flex justify-between gap-3 print:hidden">
        <p className="text-muted-foreground text-sm">
          Lucro bruto = total da OS − custo das peças (custo médio na data da baixa). Mão de obra
          sem custo nesta versão.
        </p>
        <CsvButton name="profit" query={{ from, to }} filename={`lucro-por-os-${from}-${to}.csv`} />
      </div>
      {error ? <ErrorState error={error} /> : null}
      {t ? (
        <Summary
          items={[
            { label: "Receita", value: formatCents(t.revenueCents) },
            { label: "Custo das peças", value: formatCents(t.partsCostCents) },
            { label: "Lucro bruto", value: formatCents(t.profitCents) },
            { label: "Margem", value: marginLabel(t.marginBp) },
          ]}
        />
      ) : null}
      <DataTable
        aria-label="Lucro por OS"
        rows={data?.data}
        loading={isPending}
        rowKey={(r) => r.serviceOrderId}
        empty="Nenhuma OS entregue no período."
        pagination={
          data
            ? { page: data.page, pageSize: data.pageSize, total: data.total, onPageChange: setPage }
            : undefined
        }
        columns={[
          { key: "n", header: "OS", cell: (r) => `#${r.number}` },
          { key: "d", header: "Entrega", cell: (r) => formatDate(r.deliveredAt) },
          { key: "c", header: "Cliente", cell: (r) => r.customerName },
          {
            key: "r",
            header: "Receita",
            align: "right",
            cell: (r) => <Money v={r.revenueCents} />,
          },
          {
            key: "k",
            header: "Custo peças",
            align: "right",
            cell: (r) => <Money v={r.partsCostCents} />,
          },
          {
            key: "p",
            header: "Lucro bruto",
            align: "right",
            cell: (r) => <Money v={r.profitCents} strong />,
          },
          { key: "m", header: "Margem", align: "right", cell: (r) => marginLabel(r.marginBp) },
        ]}
      />
    </>
  )
}

function TopItemsTab({ from, to }: { from: string; to: string }) {
  const [type, setType] = useState<"PECA" | "SERVICO">("PECA")
  const { data, isPending, error } = useTopItems({ from, to, type })
  return (
    <>
      <div className="mb-3 flex items-end justify-between gap-3 print:hidden">
        <div className="grid gap-1">
          <Label htmlFor="ti-type">Tipo</Label>
          <Select value={type} onValueChange={(v) => setType(v as "PECA" | "SERVICO")}>
            <SelectTrigger id="ti-type" className="w-40">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="PECA">Peças</SelectItem>
              <SelectItem value="SERVICO">Serviços</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <CsvButton
          name="topItems"
          query={{ from, to, type, limit: 10 }}
          filename={`mais-vendidos-${from}-${to}.csv`}
        />
      </div>
      {error ? <ErrorState error={error} /> : null}
      <DataTable
        aria-label="Mais vendidos"
        rows={data?.rows}
        loading={isPending}
        rowKey={(r) => r.key}
        empty="Nada vendido no período."
        columns={[
          { key: "i", header: "#", cell: (r) => (data?.rows.indexOf(r) ?? 0) + 1 },
          { key: "c", header: "Código", cell: (r) => r.code ?? "—" },
          { key: "d", header: "Descrição", cell: (r) => r.description },
          { key: "q", header: "Quantidade", align: "right", cell: (r) => formatNumber(r.quantity) },
          { key: "o", header: "OS", align: "right", cell: (r) => r.orderCount },
          {
            key: "r",
            header: "Receita",
            align: "right",
            cell: (r) => <Money v={r.revenueCents} strong />,
          },
        ]}
      />
    </>
  )
}

function DueTab({ canPayables }: { canPayables: boolean }) {
  const [kind, setKind] = useState<"receivables" | "payables">("receivables")
  const [days, setDays] = useState(30)
  const { data, isPending, error } = useDueAccounts({ kind, days })
  return (
    <>
      <div className="mb-3 flex items-end justify-between gap-3 print:hidden">
        <div className="flex gap-3">
          <div className="grid gap-1">
            <Label htmlFor="da-kind">Contas</Label>
            <Select value={kind} onValueChange={(v) => setKind(v as typeof kind)}>
              <SelectTrigger id="da-kind" className="w-40">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="receivables">A receber</SelectItem>
                {canPayables ? <SelectItem value="payables">A pagar</SelectItem> : null}
              </SelectContent>
            </Select>
          </div>
          <div className="grid gap-1">
            <Label htmlFor="da-days">Próximos</Label>
            <Select value={String(days)} onValueChange={(v) => setDays(Number(v))}>
              <SelectTrigger id="da-days" className="w-32">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {[7, 15, 30, 60, 90].map((d) => (
                  <SelectItem key={d} value={String(d)}>
                    {d} dias
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
        <CsvButton
          name="dueAccounts"
          query={{ kind, days }}
          filename={`contas-${kind}-${todayISO()}.csv`}
        />
      </div>
      {error ? <ErrorState error={error} /> : null}
      {data ? (
        <Summary
          items={[
            { label: "Vencidas", value: formatCents(data.totals.overdueCents) },
            { label: "A vencer", value: formatCents(data.totals.dueCents) },
            { label: "Total em aberto", value: formatCents(data.totals.totalCents) },
          ]}
        />
      ) : null}
      <DataTable
        aria-label="Contas a vencer"
        rows={data?.rows}
        loading={isPending}
        rowKey={(r) => r.id}
        empty="Nenhuma conta em aberto no período."
        columns={[
          {
            key: "v",
            header: "Vencimento",
            cell: (r) => (
              <span className={cn(r.overdue && "text-destructive font-medium")}>
                {formatDate(r.dueDate)}
              </span>
            ),
          },
          { key: "d", header: "Descrição", cell: (r) => r.description },
          {
            key: "p",
            header: kind === "payables" ? "Fornecedor" : "Cliente",
            cell: (r) => r.partyName ?? "—",
          },
          {
            key: "o",
            header: "OS",
            cell: (r) => (r.serviceOrderNumber ? `#${r.serviceOrderNumber}` : "—"),
          },
          {
            key: "a",
            header: "Em aberto",
            align: "right",
            cell: (r) => <Money v={r.openCents} strong />,
          },
        ]}
      />
    </>
  )
}

export function ReportsPage() {
  const can = useCan()
  const initial = monthRange(todayISO())
  const [from, setFrom] = useState(initial.from)
  const [to, setTo] = useState(initial.to)
  const [tab, setTab] = useState("faturamento")
  const canCosts = can(PERMISSIONS.FINANCEIRO_VER_CUSTOS)
  return (
    <>
      <PageHeader
        title="Relatórios"
        description="Faturamento por competência da entrega da OS."
        actions={
          <Button variant="outline" onClick={() => window.print()} className="print:hidden">
            <Printer /> Imprimir
          </Button>
        }
      />
      <Tabs value={tab} onValueChange={setTab}>
        <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
          <TabsList className="print:hidden">
            <TabsTrigger value="faturamento">Faturamento</TabsTrigger>
            {canCosts ? <TabsTrigger value="lucro">Lucro por OS</TabsTrigger> : null}
            <TabsTrigger value="mais-vendidos">Mais vendidos</TabsTrigger>
            <TabsTrigger value="contas">Contas a vencer</TabsTrigger>
          </TabsList>
          {tab !== "contas" ? (
            <div className="flex gap-3">
              <div className="grid gap-1">
                <Label htmlFor="rp-from">De</Label>
                <Input
                  id="rp-from"
                  type="date"
                  value={from}
                  max={to}
                  onChange={(e) => e.target.value && setFrom(e.target.value)}
                />
              </div>
              <div className="grid gap-1">
                <Label htmlFor="rp-to">Até</Label>
                <Input
                  id="rp-to"
                  type="date"
                  value={to}
                  min={from}
                  onChange={(e) => e.target.value && setTo(e.target.value)}
                />
              </div>
            </div>
          ) : null}
        </div>
        <TabsContent value="faturamento">
          <RevenueTab from={from} to={to} />
        </TabsContent>
        {canCosts ? (
          <TabsContent value="lucro">
            <ProfitTab from={from} to={to} />
          </TabsContent>
        ) : null}
        <TabsContent value="mais-vendidos">
          <TopItemsTab from={from} to={to} />
        </TabsContent>
        <TabsContent value="contas">
          <DueTab canPayables={canCosts} />
        </TabsContent>
      </Tabs>
    </>
  )
}
