import { Badge } from "@/components/ui/badge"
import { cn } from "@/lib/utils"

export type OrderStatus =
  "ORCAMENTO" | "APROVADO" | "EM_EXECUCAO" | "PRONTO" | "ENTREGUE" | "RECUSADO" | "CANCELADO"

export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  ORCAMENTO: "Orçamento",
  APROVADO: "Aprovado",
  EM_EXECUCAO: "Em execução",
  PRONTO: "Pronto",
  ENTREGUE: "Entregue",
  RECUSADO: "Recusado",
  CANCELADO: "Cancelado",
}

const COLORS: Record<OrderStatus, string> = {
  ORCAMENTO: "bg-slate-100 text-slate-800 border-slate-200",
  APROVADO: "bg-blue-100 text-blue-800 border-blue-200",
  EM_EXECUCAO: "bg-amber-100 text-amber-900 border-amber-200",
  PRONTO: "bg-emerald-100 text-emerald-800 border-emerald-200",
  ENTREGUE: "bg-zinc-200 text-zinc-800 border-zinc-300",
  RECUSADO: "bg-rose-100 text-rose-800 border-rose-200",
  CANCELADO: "bg-rose-50 text-rose-700 border-rose-200 line-through",
}

export function StatusBadge({ status, className }: { status: string; className?: string }) {
  const s = status as OrderStatus
  return (
    <Badge variant="outline" className={cn(COLORS[s], className)}>
      {ORDER_STATUS_LABELS[s] ?? status}
    </Badge>
  )
}
