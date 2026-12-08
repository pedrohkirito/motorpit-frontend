"use client"

import { useState } from "react"
import { toast } from "sonner"
import { Plus } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { DataTable } from "@/components/domain/data-table"
import { ActiveBadge } from "@/components/domain/active-badge"
import { ErrorState } from "@/components/domain/states"
import { settingsApi } from "@/features/settings/api"
import { settingsKeys, useCategories, useInvalidatingMutation } from "@/features/settings/hooks"
import type { CategoryType, FinancialCategory } from "@/features/settings/types"
import { errorMessage } from "@/lib/api/client"

export const CATEGORY_TYPE_LABELS: Record<CategoryType, string> = {
  RECEITA: "Receita",
  DESPESA: "Despesa",
}

export function Categories() {
  const { data, isPending, error } = useCategories()
  const [name, setName] = useState("")
  const [type, setType] = useState<CategoryType>("DESPESA")
  const keys = [settingsKeys.categories]
  const create = useInvalidatingMutation(settingsApi.createCategory, keys)
  const toggle = useInvalidatingMutation(
    (c: FinancialCategory) => settingsApi.updateCategory(c.id, { active: !c.active }),
    keys,
  )

  return (
    <section className="grid gap-3">
      <form
        className="flex flex-wrap items-end gap-2"
        onSubmit={(e) => {
          e.preventDefault()
          if (name.trim().length < 2) return toast.error("Informe o nome da categoria.")
          create.mutate(
            { name: name.trim(), type, active: true },
            { onSuccess: () => setName(""), onError: (err) => toast.error(errorMessage(err)) },
          )
        }}
      >
        <Input
          aria-label="Nome da categoria"
          placeholder="Nova categoria"
          value={name}
          onChange={(e) => setName(e.target.value)}
          className="w-64"
        />
        <Select value={type} onValueChange={(v) => setType(v as CategoryType)}>
          <SelectTrigger aria-label="Tipo da categoria" className="w-36">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="RECEITA">Receita</SelectItem>
            <SelectItem value="DESPESA">Despesa</SelectItem>
          </SelectContent>
        </Select>
        <Button type="submit" disabled={create.isPending}>
          <Plus /> Adicionar
        </Button>
      </form>
      {error ? <ErrorState error={error} /> : null}
      <DataTable
        aria-label="Categorias financeiras"
        rows={data?.data}
        loading={isPending}
        rowKey={(c) => c.id}
        columns={[
          { key: "name", header: "Nome", cell: (c) => c.name },
          { key: "type", header: "Tipo", cell: (c) => CATEGORY_TYPE_LABELS[c.type] },
          { key: "active", header: "Situação", cell: (c) => <ActiveBadge active={c.active} /> },
          {
            key: "actions",
            header: "",
            align: "right",
            cell: (c) => (
              <Button variant="ghost" size="sm" onClick={() => toggle.mutate(c)}>
                {c.active ? "Desativar" : "Ativar"}
              </Button>
            ),
          },
        ]}
      />
    </section>
  )
}
