import { Badge } from "@/components/ui/badge"
import {
  ACCOUNT_STATUS_LABELS,
  normalizeStatus,
  type Account,
  type AccountKind,
} from "@/features/finance/types"

export function AccountStatusBadge({
  kind,
  account,
}: {
  kind: AccountKind
  account: Pick<Account, "status" | "overdue">
}) {
  const s = normalizeStatus(account.status)
  if (account.overdue && (s === "ABERTA" || s === "PARCIAL"))
    return <Badge variant="destructive">Vencida{s === "PARCIAL" ? " (parcial)" : ""}</Badge>
  const cls = {
    ABERTA: "border-sky-500 text-sky-700",
    PARCIAL: "border-amber-500 text-amber-700",
    PAGA: "border-emerald-600 text-emerald-700",
    CANCELADA: "text-muted-foreground",
  }[s]
  return (
    <Badge variant="outline" className={cls}>
      {ACCOUNT_STATUS_LABELS[kind][s]}
    </Badge>
  )
}
