"use client"

import { useState } from "react"
import { toast } from "sonner"
import { ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { LoadingState, ErrorState } from "@/components/domain/states"
import { settingsApi } from "@/features/settings/api"
import {
  settingsKeys,
  useChecklistTemplate,
  useInvalidatingMutation,
} from "@/features/settings/hooks"
import { errorMessage } from "@/lib/api/client"

export function moveItem<T>(list: T[], index: number, delta: number): T[] {
  const target = index + delta
  if (target < 0 || target >= list.length) return list
  const copy = [...list]
  const [item] = copy.splice(index, 1)
  copy.splice(target, 0, item as T)
  return copy
}

export function ChecklistEditor() {
  const { data, isPending, error } = useChecklistTemplate()
  if (isPending) return <LoadingState />
  if (error) return <ErrorState error={error} />
  return <ChecklistEditorInner initial={data.items} />
}

function ChecklistEditorInner({ initial }: { initial: { id?: string; label: string }[] }) {
  const [items, setItems] = useState(initial)
  const [newLabel, setNewLabel] = useState("")
  const save = useInvalidatingMutation(settingsApi.saveChecklistTemplate, [settingsKeys.checklist])

  return (
    <section className="grid max-w-2xl gap-3">
      <p className="text-muted-foreground text-sm">
        Itens conferidos na entrada do veículo (OK / com avaria / não verificado). Cada OS nova
        copia esta lista.
      </p>
      <ul className="grid gap-2" aria-label="Itens do checklist">
        {items.map((item, i) => (
          <li key={item.id ?? `new-${i}`} className="flex items-center gap-2">
            <Input
              aria-label={`Item ${i + 1}`}
              value={item.label}
              onChange={(e) =>
                setItems(items.map((it, j) => (j === i ? { ...it, label: e.target.value } : it)))
              }
            />
            <Button
              variant="ghost"
              size="icon"
              aria-label="Subir"
              onClick={() => setItems(moveItem(items, i, -1))}
            >
              <ArrowUp />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              aria-label="Descer"
              onClick={() => setItems(moveItem(items, i, 1))}
            >
              <ArrowDown />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              aria-label="Remover"
              onClick={() => setItems(items.filter((_, j) => j !== i))}
            >
              <Trash2 />
            </Button>
          </li>
        ))}
      </ul>
      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault()
          if (!newLabel.trim()) return
          setItems([...items, { label: newLabel.trim() }])
          setNewLabel("")
        }}
      >
        <Input
          aria-label="Novo item"
          placeholder="Ex.: Estepe"
          value={newLabel}
          onChange={(e) => setNewLabel(e.target.value)}
        />
        <Button type="submit" variant="outline">
          <Plus /> Adicionar
        </Button>
      </form>
      <div>
        <Button
          onClick={() =>
            save.mutate(
              { items: items.filter((i) => i.label.trim()) },
              {
                onSuccess: () => toast.success("Checklist salvo."),
                onError: (e) => toast.error(errorMessage(e)),
              },
            )
          }
          disabled={save.isPending}
        >
          Salvar checklist
        </Button>
      </div>
    </section>
  )
}
