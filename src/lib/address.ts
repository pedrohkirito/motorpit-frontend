import type { Address } from "@/features/settings/types"
import { formatCep } from "@/lib/format"

export function formatAddress(a: Address | null | undefined): string {
  if (!a || !a.street) return ""
  const line1 =
    [a.street, a.number].filter(Boolean).join(", ") + (a.complement ? ` - ${a.complement}` : "")
  const line2 = [a.district, [a.city, a.state].filter(Boolean).join("/")].filter(Boolean).join(", ")
  return [line1, line2, a.zipCode ? `CEP ${formatCep(a.zipCode)}` : ""].filter(Boolean).join(" · ")
}
