import { Badge } from "@/components/ui/badge"

export function ActiveBadge({ active }: { active: boolean }) {
  return active ? (
    <Badge variant="secondary">Ativo</Badge>
  ) : (
    <Badge variant="outline">Inativo</Badge>
  )
}
