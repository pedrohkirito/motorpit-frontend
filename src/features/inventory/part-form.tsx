"use client"

import { Controller, useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { z } from "zod"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Field } from "@/components/domain/field"
import { MoneyInput } from "@/components/domain/money-input"
import { parseQuantity } from "@/components/domain/quantity-input"
import { partsApi } from "@/features/inventory/api"
import { usePartMutation } from "@/features/inventory/hooks"
import {
  ORIGIN_LABELS,
  UNIT_LABELS,
  type Part,
  type PartInput,
  type PartUnit,
} from "@/features/inventory/types"
import { useCan } from "@/features/auth/hooks"
import { PERMISSIONS } from "@/lib/permissions"
import { errorMessage } from "@/lib/api/client"
import { onlyDigits } from "@/lib/format"

const digits = (len: number[], msg: string) =>
  z.string().refine((v) => !v || len.includes(onlyDigits(v).length), msg)

export const partSchema = z.object({
  code: z.string().trim().min(1, "Informe o código"),
  description: z.string().trim().min(2, "Informe a descrição"),
  brand: z.string(),
  manufacturerCode: z.string(),
  unit: z.enum(Object.keys(UNIT_LABELS) as [PartUnit, ...PartUnit[]]),
  category: z.string(),
  costCents: z.number().int().min(0).nullable(),
  priceCents: z.number({ message: "Informe o preço" }).int().min(0, "Preço inválido"),
  minStock: z.string().refine((v) => !v || parseQuantity(v) >= 0, "Inválido"),
  location: z.string(),
  ncm: digits([8], "NCM tem 8 dígitos"),
  cfop: digits([4], "CFOP tem 4 dígitos"),
  origin: z.string(),
  cest: digits([7], "CEST tem 7 dígitos"),
  ean: digits([8, 12, 13, 14], "EAN inválido"),
})

export type PartFormValues = z.infer<typeof partSchema>

export function partToForm(p?: Part | null, defaults?: Partial<Part>): PartFormValues {
  const s = (v: string | null | undefined) => v ?? ""
  const src = { ...defaults, ...p }
  return {
    code: s(src.code),
    description: s(src.description),
    brand: s(src.brand),
    manufacturerCode: s(src.manufacturerCode),
    unit: src.unit ?? "UN",
    category: s(src.category),
    costCents: src.costCents ?? null,
    priceCents: src.priceCents ?? 0,
    minStock: src.minStock != null ? String(src.minStock).replace(".", ",") : "",
    location: s(src.location),
    ncm: s(src.ncm),
    cfop: s(src.cfop),
    origin: src.origin ?? "0",
    cest: s(src.cest),
    ean: s(src.ean),
  }
}

export function formToPartInput(v: PartFormValues, includeCost: boolean): PartInput {
  const n = (x: string) => x.trim() || null
  return {
    code: v.code.trim(),
    description: v.description.trim(),
    brand: n(v.brand),
    manufacturerCode: n(v.manufacturerCode),
    unit: v.unit,
    category: n(v.category),
    priceCents: v.priceCents,
    minStock: v.minStock ? parseQuantity(v.minStock) : null,
    location: n(v.location),
    ncm: onlyDigits(v.ncm) || null,
    cfop: onlyDigits(v.cfop) || null,
    origin: v.origin || null,
    cest: onlyDigits(v.cest) || null,
    ean: onlyDigits(v.ean) || null,
    ...(includeCost ? { costCents: v.costCents } : {}),
  }
}

export function PartFormDialog({
  part,
  open,
  onOpenChange,
  onSaved,
  defaults,
}: {
  part: Part | null
  open: boolean
  onOpenChange: (o: boolean) => void
  onSaved?: (p: Part) => void
  defaults?: Partial<Part>
}) {
  const can = useCan()
  const showCost = can(PERMISSIONS.FINANCEIRO_VER_CUSTOS)
  const form = useForm<PartFormValues>({
    resolver: zodResolver(partSchema),
    values: partToForm(part, defaults),
  })
  const save = usePartMutation((input: PartInput) =>
    part ? partsApi.update(part.id, input) : partsApi.create(input),
  )
  const { errors } = form.formState
  const text = (name: keyof PartFormValues, label: string, cls = "col-span-2", hint?: string) => (
    <Field
      label={label}
      htmlFor={`p-${name}`}
      error={errors[name]?.message}
      hint={hint}
      className={cls}
    >
      <Input id={`p-${name}`} {...form.register(name)} />
    </Field>
  )

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>{part ? "Editar peça" : "Nova peça"}</DialogTitle>
        </DialogHeader>
        <form
          id="part-form"
          noValidate
          className="grid max-h-[65vh] gap-4 overflow-y-auto pr-1"
          onSubmit={form.handleSubmit((v) =>
            save.mutate(formToPartInput(v, showCost), {
              onSuccess: (p) => {
                toast.success(part ? "Peça atualizada." : "Peça cadastrada.")
                onOpenChange(false)
                onSaved?.(p)
              },
              onError: (e) => toast.error(errorMessage(e)),
            }),
          )}
        >
          <div className="grid grid-cols-6 gap-3">
            {text("code", "Código interno", "col-span-2")}
            {text("description", "Descrição", "col-span-4")}
            {text("brand", "Marca")}
            {text("manufacturerCode", "Código do fabricante")}
            <Field label="Unidade" htmlFor="p-unit" className="col-span-2">
              <Controller
                control={form.control}
                name="unit"
                render={({ field }) => (
                  <Select value={field.value} onValueChange={field.onChange}>
                    <SelectTrigger id="p-unit" className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {Object.entries(UNIT_LABELS).map(([k, l]) => (
                        <SelectItem key={k} value={k}>
                          {l}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
            </Field>
            {text("category", "Categoria")}
            {showCost ? (
              <Field
                label="Custo (último)"
                htmlFor="p-cost"
                className="col-span-2"
                hint="Atualizado a cada compra."
              >
                <Controller
                  control={form.control}
                  name="costCents"
                  render={({ field }) => (
                    <MoneyInput id="p-cost" value={field.value} onValueChange={field.onChange} />
                  )}
                />
              </Field>
            ) : null}
            <Field
              label="Preço de venda"
              htmlFor="p-price"
              error={errors.priceCents?.message}
              className="col-span-2"
            >
              <Controller
                control={form.control}
                name="priceCents"
                render={({ field }) => (
                  <MoneyInput
                    id="p-price"
                    value={field.value}
                    onValueChange={(v) => field.onChange(v ?? 0)}
                  />
                )}
              />
            </Field>
            {text(
              "minStock",
              "Estoque mínimo",
              "col-span-2",
              "Opcional; avisa quando chegar nele.",
            )}
            {text("location", "Localização")}
          </div>
          <fieldset className="grid grid-cols-6 gap-3 rounded-md border p-3">
            <legend className="px-1 text-sm font-medium">Dados fiscais (para NF-e)</legend>
            {text("ncm", "NCM")}
            {text("cfop", "CFOP")}
            <Field label="Origem" htmlFor="p-origin" className="col-span-2">
              <Controller
                control={form.control}
                name="origin"
                render={({ field }) => (
                  <Select value={field.value} onValueChange={field.onChange}>
                    <SelectTrigger id="p-origin" className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {Object.entries(ORIGIN_LABELS).map(([k, l]) => (
                        <SelectItem key={k} value={k}>
                          {l}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
            </Field>
            {text("cest", "CEST", "col-span-3")}
            {text("ean", "EAN (código de barras)", "col-span-3")}
          </fieldset>
        </form>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancelar
          </Button>
          <Button type="submit" form="part-form" disabled={save.isPending}>
            Salvar peça
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
