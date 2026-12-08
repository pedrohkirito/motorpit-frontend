import { Loader2 } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { FISCAL_STATUS_LABELS, type FiscalStatus } from "@/features/fiscal/types"

const CLS: Record<FiscalStatus, string> = {
  PROCESSANDO: "border-sky-500 text-sky-700",
  AUTORIZADA: "border-emerald-600 text-emerald-700",
  REJEITADA: "border-red-500 text-red-700",
  ERRO: "border-red-500 text-red-700",
  CANCELADA: "text-muted-foreground",
}

export function FiscalStatusBadge({ status }: { status: FiscalStatus }) {
  return (
    <Badge variant="outline" className={CLS[status]}>
      {status === "PROCESSANDO" ? <Loader2 className="size-3 animate-spin" /> : null}
      {FISCAL_STATUS_LABELS[status]}
    </Badge>
  )
}
