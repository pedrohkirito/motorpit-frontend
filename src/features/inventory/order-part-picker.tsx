"use client"

import type { PartPickerProps } from "@/features/service-orders/items-editor"
import { PartSearch } from "@/features/inventory/part-search"

/** Peça do cadastro dentro da OS: preenche descrição e preço de venda. */
export function OrderPartPicker({ row, disabled, onPick }: PartPickerProps) {
  return (
    <PartSearch
      label="Peça"
      disabled={disabled}
      selected={row.partId ? { code: row.partCode ?? null, description: row.description } : null}
      onSelect={(p) =>
        onPick({
          partId: p.id,
          partCode: p.code,
          description: p.description,
          unitPriceCents: p.priceCents,
          unitCostCents: p.costCents ?? null,
        })
      }
    />
  )
}
