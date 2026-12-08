"use client"

import { Printer } from "lucide-react"
import { Button } from "@/components/ui/button"
import { LoadingState, ErrorState } from "@/components/domain/states"
import { ORDER_STATUS_LABELS } from "@/components/domain/status-badge"
import { usePrintData } from "@/features/service-orders/hooks"
import { formatAddress } from "@/lib/address"
import { formatCpfCnpj, formatDate, formatNumber, formatPhone, formatPlate } from "@/lib/format"
import { formatCents } from "@/lib/money"
import { useIdParam } from "@/lib/use-id-param"

/** Impressão A4 do orçamento/OS (o navegador imprime ou salva em PDF). */
export function PrintView() {
  const id = useIdParam()
  const { data, isPending, error } = usePrintData(id)
  if (isPending) return <LoadingState />
  if (error) return <ErrorState error={error} />
  const { order: o, workshop: w } = data
  const isQuote = o.status === "ORCAMENTO"
  const services = o.items.filter((i) => i.type === "SERVICO")
  const parts = o.items.filter((i) => i.type === "PECA")

  const itemsTable = (title: string, rows: typeof o.items) =>
    rows.length === 0 ? null : (
      <table className="mb-3 w-full border-collapse text-xs">
        <thead>
          <tr className="border-b border-black/60 text-left">
            <th className="py-1">{title}</th>
            <th className="w-14 py-1 text-right">Qtd.</th>
            <th className="w-24 py-1 text-right">Unitário</th>
            <th className="w-20 py-1 text-right">Desconto</th>
            <th className="w-24 py-1 text-right">Total</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((i, idx) => (
            <tr key={i.id ?? idx} className="border-b border-black/10">
              <td className="py-1">{i.description}</td>
              <td className="py-1 text-right">{formatNumber(i.quantity)}</td>
              <td className="py-1 text-right">{formatCents(i.unitPriceCents)}</td>
              <td className="py-1 text-right">
                {i.discountCents ? formatCents(i.discountCents) : "—"}
              </td>
              <td className="py-1 text-right">{formatCents(i.totalCents)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    )

  return (
    <div className="mx-auto max-w-[210mm] bg-white p-6 text-black print:p-0">
      <div className="no-print mb-4 flex justify-end">
        <Button onClick={() => window.print()}>
          <Printer /> Imprimir / Salvar PDF
        </Button>
      </div>
      <header className="mb-4 flex items-start justify-between border-b-2 border-black pb-3">
        <div className="flex items-center gap-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {w.logoUrl ? <img src={w.logoUrl} alt="Logo" className="h-14 w-auto" /> : null}
          <div className="text-xs">
            <div className="text-base font-bold">{w.name}</div>
            {w.cnpj ? <div>CNPJ {formatCpfCnpj(w.cnpj)}</div> : null}
            <div>{formatAddress(w.address)}</div>
            <div>{[formatPhone(w.phone), w.email].filter(Boolean).join(" · ")}</div>
          </div>
        </div>
        <div className="text-right">
          <div className="text-lg font-bold">
            {isQuote ? "Orçamento" : "Ordem de serviço"} nº {o.number}
          </div>
          <div className="text-xs">Emitido em {formatDate(new Date())}</div>
          <div className="text-xs">Situação: {ORDER_STATUS_LABELS[o.status]}</div>
        </div>
      </header>
      <section className="mb-3 grid grid-cols-2 gap-4 text-xs">
        <div>
          <div className="font-semibold">Cliente</div>
          <div>{o.customerName}</div>
          {o.customerDocument ? <div>CPF/CNPJ {formatCpfCnpj(o.customerDocument)}</div> : null}
          {o.customerPhone ? <div>{formatPhone(o.customerPhone)}</div> : null}
        </div>
        <div>
          <div className="font-semibold">Veículo</div>
          <div>
            {formatPlate(o.plate)} · {o.vehicleDescription}
          </div>
          <div>Km de entrada: {formatNumber(o.mileage)}</div>
          {o.mechanicName ? <div>Mecânico: {o.mechanicName}</div> : null}
        </div>
      </section>
      {o.complaint ? (
        <p className="mb-3 text-xs">
          <span className="font-semibold">Relato do cliente:</span> {o.complaint}
        </p>
      ) : null}
      {o.diagnosis ? (
        <p className="mb-3 text-xs">
          <span className="font-semibold">Diagnóstico:</span> {o.diagnosis}
        </p>
      ) : null}
      {itemsTable("Serviços (mão de obra)", services)}
      {itemsTable("Peças", parts)}
      <section className="mb-4 ml-auto w-64 text-xs">
        <div className="flex justify-between">
          <span>Serviços</span>
          <span>{formatCents(o.totals.servicesCents)}</span>
        </div>
        <div className="flex justify-between">
          <span>Peças</span>
          <span>{formatCents(o.totals.partsCents)}</span>
        </div>
        <div className="flex justify-between">
          <span>Descontos</span>
          <span>{formatCents(o.totals.discountCents)}</span>
        </div>
        <div className="mt-1 flex justify-between border-t border-black pt-1 text-sm font-bold">
          <span>Total</span>
          <span>{formatCents(o.totals.totalCents)}</span>
        </div>
      </section>
      {o.customerNotes ? (
        <p className="mb-3 text-xs">
          <span className="font-semibold">Observações:</span> {o.customerNotes}
        </p>
      ) : null}
      {isQuote && o.quoteValidUntil ? (
        <p className="mb-6 text-xs">Orçamento válido até {formatDate(o.quoteValidUntil)}.</p>
      ) : null}
      <footer className="mt-12 grid grid-cols-2 gap-10 text-center text-xs">
        <div className="border-t border-black pt-1">Assinatura do cliente</div>
        <div className="border-t border-black pt-1">{w.name}</div>
      </footer>
    </div>
  )
}
