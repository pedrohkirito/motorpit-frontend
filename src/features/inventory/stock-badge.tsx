import { Badge } from "@/components/ui/badge"
import { stockState, type Part } from "@/features/inventory/types"
import { formatNumber } from "@/lib/format"
import { cn } from "@/lib/utils"

/** Saldo com destaque: negativo (compra não lançada) em vermelho, baixo em âmbar. */
export function StockBalance({ part }: { part: Pick<Part, "balance" | "minStock" | "unit"> }) {
  const state = stockState(part)
  return (
    <span className="inline-flex items-center gap-2">
      <span
        className={cn(
          "tabular-nums",
          state === "negative" && "text-destructive font-semibold",
          state === "low" && "font-semibold text-amber-700",
        )}
      >
        {formatNumber(part.balance)} {part.unit}
      </span>
      {state === "negative" ? <Badge variant="destructive">Negativo</Badge> : null}
      {state === "low" ? (
        <Badge variant="outline" className="border-amber-500 text-amber-700">
          Baixo
        </Badge>
      ) : null}
    </span>
  )
}
