"use client"

import { useState } from "react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Field } from "@/components/domain/field"
import { QuantityInput } from "@/components/domain/quantity-input"
import { partsApi } from "@/features/inventory/api"
import { usePartMutation } from "@/features/inventory/hooks"
import type { Part } from "@/features/inventory/types"
import { errorMessage, newIdempotencyKey } from "@/lib/api/client"
import { formatNumber } from "@/lib/format"

/** Ajuste manual de saldo (inventário, perda, devolução) com motivo obrigatório. */
export function AdjustDialog({
  part,
  open,
  onOpenChange,
}: {
  part: Part
  open: boolean
  onOpenChange: (o: boolean) => void
}) {
  const [direction, setDirection] = useState<"in" | "out">("in")
  const [quantity, setQuantity] = useState(1)
  const [reason, setReason] = useState("")
  const [key] = useState(newIdempotencyKey)
  const adjust = usePartMutation((delta: number) =>
    partsApi.adjust(part.id, { quantity: delta, reason: reason.trim() }, key),
  )
  const delta = direction === "in" ? quantity : -quantity
  const invalid = !(quantity > 0) || reason.trim().length < 3

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Ajustar saldo</DialogTitle>
          <DialogDescription>
            {part.code} · {part.description}. Saldo atual: {formatNumber(part.balance)} {part.unit}.
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-3">
          <div role="radiogroup" aria-label="Tipo de ajuste" className="flex gap-6">
            {(
              [
                ["in", "Entrada"],
                ["out", "Saída"],
              ] as const
            ).map(([v, l]) => (
              <label key={v} className="flex items-center gap-2 text-sm">
                <input
                  type="radio"
                  name="adj-direction"
                  value={v}
                  checked={direction === v}
                  onChange={() => setDirection(v)}
                  className="accent-primary"
                />
                {l}
              </label>
            ))}
          </div>
          <Field label="Quantidade" htmlFor="adj-qty">
            <QuantityInput id="adj-qty" value={quantity} onValueChange={setQuantity} />
          </Field>
          <Field
            label="Motivo"
            htmlFor="adj-reason"
            hint="Ex.: contagem de inventário, perda, avaria."
          >
            <Textarea
              id="adj-reason"
              rows={2}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
            />
          </Field>
          <p className="text-muted-foreground text-sm">
            Novo saldo: <strong>{formatNumber(part.balance + delta)}</strong> {part.unit}
          </p>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancelar
          </Button>
          <Button
            disabled={invalid || adjust.isPending}
            onClick={() =>
              adjust.mutate(delta, {
                onSuccess: () => {
                  toast.success("Saldo ajustado.")
                  onOpenChange(false)
                },
                onError: (e) => toast.error(errorMessage(e)),
              })
            }
          >
            Confirmar ajuste
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
