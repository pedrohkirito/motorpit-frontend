"use client"

import { Controller, FormProvider, useForm, useWatch } from "react-hook-form"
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Field } from "@/components/domain/field"
import { AddressFields } from "@/components/domain/address-fields"
import { customersApi } from "@/features/customers/api"
import { useCustomerMutation } from "@/features/customers/hooks"
import type { Customer, CustomerInput } from "@/features/customers/types"
import { formatCpfCnpj, formatPhone, onlyDigits } from "@/lib/format"
import { withMask } from "@/lib/mask"
import { isValidCpfOrCnpj, isValidPhone } from "@/lib/validators"
import { errorMessage } from "@/lib/api/client"

export const customerSchema = z
  .object({
    type: z.enum(["PF", "PJ"]),
    name: z.string().trim().min(2, "Informe o nome"),
    document: z.string(),
    phone: z.string().refine((v) => !onlyDigits(v) || isValidPhone(v), "Telefone inválido"),
    email: z.union([z.literal(""), z.email("E-mail inválido")]),
    birthDate: z.string(),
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
  .superRefine((v, ctx) => {
    const d = onlyDigits(v.document)
    if (!d) return
    const okLength = v.type === "PF" ? d.length === 11 : d.length === 14
    if (!okLength || !isValidCpfOrCnpj(d))
      ctx.addIssue({
        code: "custom",
        path: ["document"],
        message: v.type === "PF" ? "CPF inválido" : "CNPJ inválido",
      })
  })

export type CustomerFormValues = z.infer<typeof customerSchema>

export function customerToForm(c?: Customer | null): CustomerFormValues {
  return {
    type: c?.type ?? "PF",
    name: c?.name ?? "",
    document: formatCpfCnpj(c?.document),
    phone: formatPhone(c?.phone),
    email: c?.email ?? "",
    birthDate: c?.birthDate ?? "",
    notes: c?.notes ?? "",
    address: {
      zipCode: c?.address?.zipCode ?? "",
      street: c?.address?.street ?? "",
      number: c?.address?.number ?? "",
      complement: c?.address?.complement ?? "",
      district: c?.address?.district ?? "",
      city: c?.address?.city ?? "",
      state: c?.address?.state ?? "",
    },
  }
}

export function formToCustomerInput(v: CustomerFormValues): CustomerInput {
  const a = v.address
  const hasAddress = Object.values(a).some((x) => (x ?? "").trim())
  return {
    type: v.type,
    name: v.name.trim(),
    document: onlyDigits(v.document) || null,
    phone: onlyDigits(v.phone) || null,
    email: v.email || null,
    birthDate: v.birthDate || null,
    notes: v.notes || null,
    address: hasAddress
      ? { ...a, zipCode: onlyDigits(a.zipCode), state: a.state.toUpperCase() }
      : null,
  }
}

export function CustomerFormDialog({
  customer,
  open,
  onOpenChange,
  onSaved,
}: {
  customer: Customer | null
  open: boolean
  onOpenChange: (o: boolean) => void
  onSaved?: (c: Customer) => void
}) {
  const form = useForm<CustomerFormValues>({
    resolver: zodResolver(customerSchema),
    values: customerToForm(customer),
  })
  const save = useCustomerMutation((input: CustomerInput) =>
    customer ? customersApi.update(customer.id, input) : customersApi.create(input),
  )
  const { errors } = form.formState
  const type = useWatch({ control: form.control, name: "type" })

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>{customer ? "Editar cliente" : "Novo cliente"}</DialogTitle>
        </DialogHeader>
        <FormProvider {...form}>
          <form
            id="customer-form"
            noValidate
            className="grid max-h-[65vh] gap-3 overflow-y-auto pr-1"
            onSubmit={form.handleSubmit((v) =>
              save.mutate(formToCustomerInput(v), {
                onSuccess: (c) => {
                  toast.success(customer ? "Cliente atualizado." : "Cliente cadastrado.")
                  onOpenChange(false)
                  onSaved?.(c)
                },
                onError: (e) => toast.error(errorMessage(e)),
              }),
            )}
          >
            <div className="grid grid-cols-6 gap-3">
              <Field label="Tipo" htmlFor="c-type" className="col-span-2">
                <Controller
                  control={form.control}
                  name="type"
                  render={({ field }) => (
                    <Select value={field.value} onValueChange={field.onChange}>
                      <SelectTrigger id="c-type" className="w-full">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="PF">Pessoa física</SelectItem>
                        <SelectItem value="PJ">Pessoa jurídica</SelectItem>
                      </SelectContent>
                    </Select>
                  )}
                />
              </Field>
              <Field
                label={type === "PF" ? "Nome" : "Razão social"}
                htmlFor="c-name"
                error={errors.name?.message}
                className="col-span-4"
              >
                <Input id="c-name" {...form.register("name")} />
              </Field>
              <Field
                label={type === "PF" ? "CPF" : "CNPJ"}
                htmlFor="c-document"
                error={errors.document?.message}
                hint="Opcional; obrigatório para emitir nota."
                className="col-span-2"
              >
                <Input
                  id="c-document"
                  inputMode="numeric"
                  {...withMask(form.register("document"), formatCpfCnpj)}
                />
              </Field>
              <Field
                label="Telefone / WhatsApp"
                htmlFor="c-phone"
                error={errors.phone?.message}
                className="col-span-2"
              >
                <Input
                  id="c-phone"
                  inputMode="tel"
                  {...withMask(form.register("phone"), formatPhone)}
                />
              </Field>
              <Field
                label="E-mail"
                htmlFor="c-email"
                error={errors.email?.message}
                className="col-span-2"
              >
                <Input id="c-email" type="email" {...form.register("email")} />
              </Field>
              {type === "PF" ? (
                <Field label="Nascimento" htmlFor="c-birth" className="col-span-2">
                  <Input id="c-birth" type="date" {...form.register("birthDate")} />
                </Field>
              ) : null}
            </div>
            <div>
              <h3 className="mb-2 text-sm font-medium">Endereço (necessário para nota fiscal)</h3>
              <AddressFields<CustomerFormValues> />
            </div>
            <Field label="Observações" htmlFor="c-notes">
              <Textarea id="c-notes" rows={2} {...form.register("notes")} />
            </Field>
          </form>
        </FormProvider>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancelar
          </Button>
          <Button type="submit" form="customer-form" disabled={save.isPending}>
            Salvar cliente
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
