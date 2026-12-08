"use client"

import { useState } from "react"
import Link from "next/link"
import { Pencil, SlidersHorizontal } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { PageHeader } from "@/components/domain/page-header"
import { InfoList } from "@/components/domain/info-list"
import { DataTable } from "@/components/domain/data-table"
import { ActiveBadge } from "@/components/domain/active-badge"
import { LoadingState, ErrorState } from "@/components/domain/states"
import { usePart, usePartMovements, usePartMutation } from "@/features/inventory/hooks"
import { partsApi } from "@/features/inventory/api"
import { PartFormDialog } from "@/features/inventory/part-form"
import { AdjustDialog } from "@/features/inventory/adjust-dialog"
import { StockBalance } from "@/features/inventory/stock-badge"
import { MOVEMENT_LABELS, ORIGIN_LABELS, UNIT_LABELS } from "@/features/inventory/types"
import { useCan } from "@/features/auth/hooks"
import { PERMISSIONS } from "@/lib/permissions"
import { formatDateTime, formatNumber } from "@/lib/format"
import { formatCents } from "@/lib/money"
import { useIdParam } from "@/lib/use-id-param"
import { cn } from "@/lib/utils"

function originHref(o: { type: string; id: string | null }) {
  if (!o.id) return null
  if (o.type === "OS") return `/ordens/detalhe/?id=${o.id}`
  if (o.type === "COMPRA") return `/compras/detalhe/?id=${o.id}`
  return null
}

export function PartDetail() {
  const id = useIdParam()
  const can = useCan()
  const showCost = can(PERMISSIONS.FINANCEIRO_VER_CUSTOS)
  const { data: p, isPending, error } = usePart(id)
  const [page, setPage] = useState(1)
  const movements = usePartMovements(id, page)
  const [editing, setEditing] = useState(false)
  const [adjusting, setAdjusting] = useState(false)
  const toggle = usePartMutation((active: boolean) => partsApi.update(id, { active }))

  if (!id) return <ErrorState error={new Error("Peça não informada.")} />
  if (isPending) return <LoadingState />
  if (error) return <ErrorState error={error} />

  return (
    <>
      <PageHeader
        title={
          <span>
            <span className="font-mono">{p.code}</span> · {p.description}
          </span>
        }
        description={<ActiveBadge active={p.active} />}
        actions={
          <>
            <Button variant="outline" onClick={() => setEditing(true)}>
              <Pencil /> Editar
            </Button>
            <Button variant="outline" onClick={() => toggle.mutate(!p.active)}>
              {p.active ? "Inativar" : "Reativar"}
            </Button>
            {can(PERMISSIONS.ESTOQUE_AJUSTAR) ? (
              <Button onClick={() => setAdjusting(true)}>
                <SlidersHorizontal /> Ajustar saldo
              </Button>
            ) : null}
          </>
        }
      />
      <div className="mb-4 grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Dados da peça</CardTitle>
          </CardHeader>
          <CardContent>
            <InfoList
              items={[
                { label: "Saldo", value: <StockBalance part={p} /> },
                { label: "Estoque mínimo", value: formatNumber(p.minStock) },
                { label: "Unidade", value: UNIT_LABELS[p.unit] },
                { label: "Preço de venda", value: formatCents(p.priceCents) },
                ...(showCost
                  ? [{ label: "Custo (último)", value: formatCents(p.costCents ?? null) }]
                  : []),
                { label: "Marca", value: p.brand },
                { label: "Código do fabricante", value: p.manufacturerCode },
                { label: "Categoria", value: p.category },
                { label: "Localização", value: p.location },
              ]}
            />
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Dados fiscais</CardTitle>
          </CardHeader>
          <CardContent>
            <InfoList
              columns={2}
              items={[
                { label: "NCM", value: p.ncm },
                { label: "CFOP", value: p.cfop },
                { label: "Origem", value: p.origin ? ORIGIN_LABELS[p.origin] : null },
                { label: "CEST", value: p.cest },
                { label: "EAN", value: p.ean },
              ]}
            />
            {!p.ncm ? (
              <p className="mt-3 text-xs text-amber-700">Sem NCM: a peça não poderá ir em NF-e.</p>
            ) : null}
          </CardContent>
        </Card>
      </div>
      <h2 className="mb-2 font-medium">Movimentações</h2>
      <DataTable
        aria-label="Movimentações"
        rows={movements.data?.data}
        loading={movements.isPending}
        rowKey={(m) => m.id}
        empty="Nenhuma movimentação ainda."
        pagination={
          movements.data
            ? {
                page: movements.data.page,
                pageSize: movements.data.pageSize,
                total: movements.data.total,
                onPageChange: setPage,
              }
            : undefined
        }
        columns={[
          { key: "at", header: "Data", cell: (m) => formatDateTime(m.at) },
          { key: "type", header: "Tipo", cell: (m) => MOVEMENT_LABELS[m.type] },
          {
            key: "origin",
            header: "Origem",
            cell: (m) => {
              const href = originHref(m.origin)
              return href ? (
                <Link className="text-primary hover:underline" href={href}>
                  {m.origin.label}
                </Link>
              ) : (
                m.origin.label
              )
            },
          },
          {
            key: "qty",
            header: "Quantidade",
            align: "right",
            cell: (m) => (
              <span
                className={cn(
                  "tabular-nums",
                  m.quantity < 0 ? "text-destructive" : "text-emerald-700",
                )}
              >
                {m.quantity > 0 ? "+" : ""}
                {formatNumber(m.quantity)}
              </span>
            ),
          },
          {
            key: "bal",
            header: "Saldo após",
            align: "right",
            cell: (m) => formatNumber(m.balanceAfter),
          },
          { key: "reason", header: "Motivo", cell: (m) => m.reason ?? "—" },
          { key: "user", header: "Usuário", cell: (m) => m.userName },
        ]}
      />
      <PartFormDialog part={p} open={editing} onOpenChange={setEditing} />
      {adjusting ? <AdjustDialog part={p} open onOpenChange={setAdjusting} /> : null}
    </>
  )
}
