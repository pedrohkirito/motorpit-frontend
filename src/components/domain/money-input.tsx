"use client"

import { useState, type ComponentProps } from "react"
import { Input } from "@/components/ui/input"
import { centsToInput, parseToCents } from "@/lib/money"
import { cn } from "@/lib/utils"

type Props = Omit<ComponentProps<"input">, "value" | "onChange" | "type"> & {
  value: number | null
  onValueChange: (cents: number | null) => void
}

/** Campo de dinheiro: digita "1.234,56", entrega centavos inteiros. */
export function MoneyInput({ value, onValueChange, className, onBlur, ...rest }: Props) {
  const [text, setText] = useState(centsToInput(value))
  const [lastValue, setLastValue] = useState(value)
  if (value !== lastValue) {
    setLastValue(value)
    const parsed = parseToCents(text)
    // Campo vazio equivale a zero quando o pai normaliza `null` para 0.
    if (parsed !== value && !(parsed === null && value === 0)) setText(centsToInput(value))
  }
  return (
    <div className={cn("relative", className)}>
      <span className="text-muted-foreground pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 text-sm">
        R$
      </span>
      <Input
        {...rest}
        inputMode="decimal"
        className="pl-8 text-right tabular-nums"
        value={text}
        onChange={(e) => {
          setText(e.target.value)
          const cents = parseToCents(e.target.value)
          setLastValue(cents)
          onValueChange(cents)
        }}
        onBlur={(e) => {
          const cents = parseToCents(text)
          setText(centsToInput(cents))
          onBlur?.(e)
        }}
      />
    </div>
  )
}
