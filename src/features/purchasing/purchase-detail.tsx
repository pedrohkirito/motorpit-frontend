"use client"

import Link from "next/link"
import { Card, CardContent } from "@/components/ui/card"
import { PageHeader } from "@/components/domain/page-header"
import { InfoList } from "@/components/domain/info-list"
import { DataTable } from "@/components/domain/data-table"
import { LoadingState, ErrorState } from "@/components/domain/states"
import { usePurchase } from "@/features/purchasing/hooks"
import { formatDate, formatDateTime, formatNumber } from "@/lib/format"
import { formatCents } from "@/lib/money"
import { useIdParam } from "@/lib/use-id-param"

export function PurchaseDetail() {
  const id = useIdParam()
  const { data: p, isPending, error } = usePurchase(id)
  if (!id) return <ErrorState error={new Error("Compra não informada.")} />
  if (isPending) return <LoadingState />
  if (error) return <ErrorState error={error} />
  return (
    <>
      <PageHeader
        title={`Compra ${p.invoiceNumber ? `NF ${p.invoiceNumber}` : formatDate(p.date)}`}
        description={`Lançada em ${formatDateTime(p.createdAt)} por ${p.userName}`}
      />
      <Card className="mb-4">
        <CardContent>
          <InfoList
            columns={4}
            items={[
              {
                label: "Fornecedor",
                value: (
                  <Link
                    className="text-primary hover:underline"
                    href={`/fornecedores/detalhe/?id=${p.supplierId}`}
                  >
                    {p.supplierName}
                  </Link>
                ),
              },
              { label: "Data", value: formatDate(p.date) },
              { label: "Nº da nota", value: p.invoiceNumber },
              {
                label: "OS",
                value: p.serviceOrderId ? (
                  <Link
                    className="text-primary hover:underline"
                    href={`/ordens/detalhe/?id=${p.serviceOrderId}`}
                  >
                    #{p.serviceOrderNumber}
                  </Link>
                ) : null,
              },
              {
                label: "Chave NF-e",
                value: p.accessKey ? (
                  <span className="font-mono text-xs break-all">{p.accessKey}</span>
                ) : null,
              },
              { label: "Total", value: <strong>{formatCents(p.totalCents)}</strong> },
              {
                label: "Pagamento",
                value: p.payment
                  ? `${p.payment.paymentMethodName} · ${p.payment.installments.length}x`
                  : null,
              },
              { label: "Observações", value: p.notes },
            ]}
          />
        </CardContent>
      </Card>
      <DataTable
        aria-label="Itens da compra"
        rows={p.items}
        loading={false}
        rowKey={(i) => i.partId}
        columns={[
          {
            key: "part",
            header: "Peça",
            cell: (i) => (
              <Link
                className="text-primary hover:underline"
                href={`/estoque/detalhe/?id=${i.partId}`}
              >
                <span className="font-mono">{i.partCode}</span> · {i.description}
              </Link>
            ),
          },
          { key: "qty", header: "Qtd.", align: "right", cell: (i) => formatNumber(i.quantity) },
          {
            key: "cost",
            header: "Custo unitário",
            align: "right",
            cell: (i) => formatCents(i.unitCostCents),
          },
          { key: "total", header: "Total", align: "right", cell: (i) => formatCents(i.totalCents) },
        ]}
      />
      {p.payment ? (
        <div className="mt-4">
          <h2 className="mb-2 font-medium">Parcelas</h2>
          <ul className="text-sm">
            {p.payment.installments.map((i) => (
              <li key={i.number}>
                {i.number}/{p.payment!.installments.length}: {formatCents(i.amountCents)} · vence{" "}
                {formatDate(i.dueDate)}
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </>
  )
}
