"use client"

import { useRef, useState } from "react"
import { FormProvider, useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { z } from "zod"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Field } from "@/components/domain/field"
import { AddressFields } from "@/components/domain/address-fields"
import { LoadingState, ErrorState } from "@/components/domain/states"
import { settingsApi } from "@/features/settings/api"
import { settingsKeys, useInvalidatingMutation, useWorkshop } from "@/features/settings/hooks"
import type { Workshop } from "@/features/settings/types"
import { compressImage, uploadFile } from "@/features/files/upload"
import { formatCpfCnpj, formatPhone, onlyDigits } from "@/lib/format"
import { withMask } from "@/lib/mask"
import { isValidCnpj } from "@/lib/validators"
import { errorMessage } from "@/lib/api/client"

const addressSchema = z.object({
  zipCode: z.string(),
  street: z.string(),
  number: z.string(),
  complement: z.string().optional(),
  district: z.string(),
  city: z.string(),
  state: z.string(),
  cityCode: z.string().optional(),
})

export const workshopSchema = z.object({
  name: z.string().trim().min(2, "Informe o nome da oficina"),
  legalName: z.string(),
  cnpj: z.string().refine((v) => !onlyDigits(v) || isValidCnpj(v), "CNPJ inválido"),
  phone: z.string(),
  email: z.union([z.literal(""), z.email("E-mail inválido")]),
  address: addressSchema,
  quoteValidityDays: z.coerce.number<string | number>().int().min(1, "Mínimo 1 dia").max(365),
  defaultMarginPercent: z.coerce.number<string | number>().min(0).max(1000),
})

type FormValues = z.input<typeof workshopSchema>
type Parsed = z.output<typeof workshopSchema>

function toForm(w: Workshop): FormValues {
  return {
    name: w.name,
    legalName: w.legalName ?? "",
    cnpj: formatCpfCnpj(w.cnpj),
    phone: formatPhone(w.phone),
    email: w.email ?? "",
    address: {
      zipCode: w.address?.zipCode ?? "",
      street: w.address?.street ?? "",
      number: w.address?.number ?? "",
      complement: w.address?.complement ?? "",
      district: w.address?.district ?? "",
      city: w.address?.city ?? "",
      state: w.address?.state ?? "",
      cityCode: w.address?.cityCode ?? "",
    },
    quoteValidityDays: w.quoteValidityDays,
    defaultMarginPercent: w.defaultMarginPercent,
  }
}

function WorkshopFormInner({ workshop }: { workshop: Workshop }) {
  const form = useForm<FormValues, unknown, Parsed>({
    resolver: zodResolver(workshopSchema),
    defaultValues: toForm(workshop),
  })
  const save = useInvalidatingMutation(settingsApi.updateWorkshop, [settingsKeys.workshop])
  const fileRef = useRef<HTMLInputElement>(null)
  const [uploading, setUploading] = useState(false)
  const { errors } = form.formState

  function onSubmit(v: Parsed) {
    save.mutate(
      {
        name: v.name,
        legalName: v.legalName || null,
        cnpj: onlyDigits(v.cnpj) || null,
        phone: onlyDigits(v.phone) || null,
        email: v.email || null,
        address: {
          ...v.address,
          zipCode: onlyDigits(v.address.zipCode),
          state: v.address.state.toUpperCase(),
          cityCode: onlyDigits(v.address.cityCode ?? "") || null,
        },
        quoteValidityDays: v.quoteValidityDays,
        defaultMarginPercent: v.defaultMarginPercent,
      },
      {
        onSuccess: (w) => {
          form.reset(toForm(w))
          toast.success("Dados da oficina salvos.")
        },
        onError: (e) => toast.error(errorMessage(e)),
      },
    )
  }

  async function onLogo(file: File | undefined) {
    if (!file) return
    setUploading(true)
    try {
      const compressed = await compressImage(file).catch(() => file)
      const fileKey = await uploadFile(compressed, "company_logo")
      await save.mutateAsync({ logoFileKey: fileKey })
      toast.success("Logo atualizada.")
    } catch (e) {
      toast.error(errorMessage(e))
    } finally {
      setUploading(false)
      if (fileRef.current) fileRef.current.value = ""
    }
  }

  return (
    <FormProvider {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="grid max-w-4xl gap-5" noValidate>
        <Card>
          <CardHeader>
            <CardTitle>Dados cadastrais</CardTitle>
          </CardHeader>
          <CardContent className="grid grid-cols-2 gap-3">
            <Field label="Nome da oficina" htmlFor="name" error={errors.name?.message}>
              <Input id="name" {...form.register("name")} />
            </Field>
            <Field label="Razão social" htmlFor="legalName">
              <Input id="legalName" {...form.register("legalName")} />
            </Field>
            <Field label="CNPJ" htmlFor="cnpj" error={errors.cnpj?.message}>
              <Input
                id="cnpj"
                inputMode="numeric"
                {...withMask(form.register("cnpj"), formatCpfCnpj)}
              />
            </Field>
            <Field label="Telefone" htmlFor="phone">
              <Input
                id="phone"
                inputMode="tel"
                {...withMask(form.register("phone"), formatPhone)}
              />
            </Field>
            <Field label="E-mail" htmlFor="email" error={errors.email?.message}>
              <Input id="email" type="email" {...form.register("email")} />
            </Field>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Endereço</CardTitle>
          </CardHeader>
          <CardContent>
            <AddressFields<FormValues> withCityCode />
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Orçamentos e preços</CardTitle>
          </CardHeader>
          <CardContent className="grid grid-cols-2 gap-3">
            <Field
              label="Validade do orçamento (dias)"
              htmlFor="quoteValidityDays"
              error={errors.quoteValidityDays?.message}
            >
              <Input
                id="quoteValidityDays"
                type="number"
                min={1}
                {...form.register("quoteValidityDays")}
              />
            </Field>
            <Field
              label="Margem padrão sobre o custo (%)"
              htmlFor="defaultMarginPercent"
              hint="Usada para sugerir o preço de venda das peças."
              error={errors.defaultMarginPercent?.message}
            >
              <Input
                id="defaultMarginPercent"
                type="number"
                min={0}
                step="0.1"
                {...form.register("defaultMarginPercent")}
              />
            </Field>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Logo (aparece na impressão do orçamento)</CardTitle>
          </CardHeader>
          <CardContent className="flex items-center gap-4">
            {workshop.logoUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={workshop.logoUrl}
                alt="Logo da oficina"
                className="h-16 w-auto rounded border bg-white p-1"
              />
            ) : (
              <span className="text-muted-foreground text-sm">Sem logo.</span>
            )}
            <Input
              ref={fileRef}
              aria-label="Enviar logo"
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="max-w-xs"
              disabled={uploading}
              onChange={(e) => void onLogo(e.target.files?.[0])}
            />
          </CardContent>
        </Card>
        <div>
          <Button type="submit" disabled={save.isPending}>
            Salvar dados da oficina
          </Button>
        </div>
      </form>
    </FormProvider>
  )
}

export function WorkshopForm() {
  const { data, isPending, error } = useWorkshop()
  if (isPending) return <LoadingState />
  if (error) return <ErrorState error={error} />
  return <WorkshopFormInner workshop={data} />
}
