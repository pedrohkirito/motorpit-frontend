"use client"

import { useState, type ComponentProps } from "react"
import { Input } from "@/components/ui/input"

export function parseQuantity(text: string): number {
  const n = Number(text.replace(/\./g, "").replace(",", "."))
  return Number.isFinite(n) ? n : 0
}

const fmt = (n: number) => String(n).replace(".", ",")

/** Quantidade decimal pt-BR (ex.: 1,5 litro). */
export function QuantityInput({
  value,
  onValueChange,
  ...rest
}: Omit<ComponentProps<"input">, "value" | "onChange"> & {
  value: number
  onValueChange: (n: number) => void
}) {
  const [text, setText] = useState(fmt(value))
  const [last, setLast] = useState(value)
  if (value !== last) {
    setLast(value)
    if (parseQuantity(text) !== value) setText(fmt(value))
  }
  return (
    <Input
      {...rest}
      inputMode="decimal"
      className="text-right tabular-nums"
      value={text}
      onChange={(e) => {
        setText(e.target.value)
        const n = parseQuantity(e.target.value)
        setLast(n)
        onValueChange(n)
      }}
    />
  )
}
