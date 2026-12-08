"use client"

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { useTeamMembers } from "@/features/settings/hooks"

export const NO_MECHANIC = "__none__"

export function MechanicSelect({
  id,
  value,
  onChange,
  allowAll,
  disabled,
}: {
  id: string
  value: string | null
  onChange: (v: string | null) => void
  allowAll?: boolean
  disabled?: boolean
}) {
  const { data } = useTeamMembers()
  const members = (data?.data ?? []).filter((m) => m.active || m.id === value)
  return (
    <Select
      value={value ?? NO_MECHANIC}
      onValueChange={(v) => onChange(v === NO_MECHANIC ? null : v)}
      disabled={disabled}
    >
      <SelectTrigger id={id} className="w-full">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value={NO_MECHANIC}>
          {allowAll ? "Todos os mecânicos" : "Sem mecânico"}
        </SelectItem>
        {members.map((m) => (
          <SelectItem key={m.id} value={m.id}>
            {m.name}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}
