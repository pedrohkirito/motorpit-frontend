"use client"

import { FormProvider, useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { z } from "zod"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Field } from "@/components/domain/field"
import { AddressFields } from "@/components/domain/address-fields"
import { suppliersApi } from "@/features/purchasing/api"
import { usePurchasingMutation } from "@/features/purchasing/hooks"
import type { Supplier, SupplierInput } from "@/features/purchasing/types"
import { formatCpfCnpj, formatPhone, onlyDigits } from "@/lib/format"
import { withMask } from "@/lib/mask"
import { isValidCpfOrCnpj, isValidPhone } from "@/lib/validators"
import { errorMessage } from "@/lib/api/client"

export const supplierSchema = z.object({
  name: z.string().trim().min(2, "Informe a razão social ou nome"),
  tradeName: z.string(),
  document: z
    .string()
    .refine((v) => !onlyDigits(v) || isValidCpfOrCnpj(onlyDigits(v)), "CPF/CNPJ inválido"),
  contactName: z.string(),
  phone: z.string().refine((v) => !onlyDigits(v) || isValidPhone(v), "Telefone inválido"),
  email: z.union([z.literal(""), z.email("E-mail inválido")]),
  paymentTerms: z.string(),
  notes: z.string(),
  address: z.object({
    zipCode: z.string(),
    street: z.string(),
    number: z.string(),
    complement: z.string().optional(),
    district: z.string(),
    city: z.string(),
    state: z.string(),
  }),
})

export type SupplierFormValues = z.infer<typeof supplierSchema>

export function supplierToForm(s?: Supplier | null): SupplierFormValues {
  const a = s?.address
  return {
    name: s?.name ?? "",
    tradeName: s?.tradeName ?? "",
    document: formatCpfCnpj(s?.document),
    contactName: s?.contactName ?? "",
    phone: formatPhone(s?.phone),
    email: s?.email ?? "",
    paymentTerms: s?.paymentTerms ?? "",
    notes: s?.notes ?? "",
    address: {
      zipCode: a?.zipCode ?? "",
      street: a?.street ?? "",
      number: a?.number ?? "",
      complement: a?.complement ?? "",
      district: a?.district ?? "",
      city: a?.city ?? "",
      state: a?.state ?? "",
    },
  }
}

export function formToSupplierInput(v: SupplierFormValues): SupplierInput {
  const n = (x: string) => x.trim() || null
  const a = v.address
  const hasAddress = Object.values(a).some((x) => (x ?? "").trim())
  return {
    name: v.name.trim(),
    tradeName: n(v.tradeName),
    document: onlyDigits(v.document) || null,
    contactName: n(v.contactName),
    phone: onlyDigits(v.phone) || null,
    email: v.email || null,
    paymentTerms: n(v.paymentTerms),
    notes: n(v.notes),
    address: hasAddress
      ? { ...a, zipCode: onlyDigits(a.zipCode), state: a.state.toUpperCase() }
      : null,
  }
}

export function SupplierFormDialog({
  supplier,
  open,
  onOpenChange,
  onSaved,
}: {
  supplier: Supplier | null
  open: boolean
  onOpenChange: (o: boolean) => void
  onSaved?: (s: Supplier) => void
}) {
  const form = useForm<SupplierFormValues>({
    resolver: zodResolver(supplierSchema),
    values: supplierToForm(supplier),
  })
  const save = usePurchasingMutation((input: SupplierInput) =>
    supplier ? suppliersApi.update(supplier.id, input) : suppliersApi.create(input),
  )
  const { errors } = form.formState

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>{supplier ? "Editar fornecedor" : "Novo fornecedor"}</DialogTitle>
        </DialogHeader>
        <FormProvider {...form}>
          <form
            id="supplier-form"
            noValidate
            className="grid max-h-[65vh] gap-3 overflow-y-auto pr-1"
            onSubmit={form.handleSubmit((v) =>
              save.mutate(formToSupplierInput(v), {
                onSuccess: (s) => {
                  toast.success(supplier ? "Fornecedor atualizado." : "Fornecedor cadastrado.")
                  onOpenChange(false)
                  onSaved?.(s)
                },
                onError: (e) => toast.error(errorMessage(e)),
              }),
            )}
          >
            <div className="grid grid-cols-6 gap-3">
              <Field
                label="Razão social / nome"
                htmlFor="s-name"
                error={errors.name?.message}
                className="col-span-4"
              >
                <Input id="s-name" {...form.register("name")} />
              </Field>
              <Field label="Nome fantasia" htmlFor="s-trade" className="col-span-2">
                <Input id="s-trade" {...form.register("tradeName")} />
              </Field>
              <Field
                label="CNPJ / CPF"
                htmlFor="s-document"
                error={errors.document?.message}
                className="col-span-2"
              >
                <Input
                  id="s-document"
                  inputMode="numeric"
                  {...withMask(form.register("document"), formatCpfCnpj)}
                />
              </Field>
              <Field label="Contato" htmlFor="s-contact" className="col-span-2">
                <Input id="s-contact" {...form.register("contactName")} />
              </Field>
              <Field
                label="Telefone / WhatsApp"
                htmlFor="s-phone"
                error={errors.phone?.message}
                className="col-span-2"
              >
                <Input
                  id="s-phone"
                  inputMode="tel"
                  {...withMask(form.register("phone"), formatPhone)}
                />
              </Field>
              <Field
                label="E-mail"
                htmlFor="s-email"
                error={errors.email?.message}
                className="col-span-3"
              >
                <Input id="s-email" type="email" {...form.register("email")} />
              </Field>
              <Field
                label="Condições de pagamento"
                htmlFor="s-terms"
                hint="Ex.: 28 dias no boleto"
                className="col-span-3"
              >
                <Input id="s-terms" {...form.register("paymentTerms")} />
              </Field>
            </div>
            <AddressFields<SupplierFormValues> />
            <Field label="Observações" htmlFor="s-notes">
              <Textarea id="s-notes" rows={2} {...form.register("notes")} />
            </Field>
          </form>
        </FormProvider>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancelar
          </Button>
          <Button type="submit" form="supplier-form" disabled={save.isPending}>
            Salvar fornecedor
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
