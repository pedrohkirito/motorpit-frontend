"use client"

import { useFormContext, type FieldValues, type Path } from "react-hook-form"
import { Input } from "@/components/ui/input"
import { Field } from "@/components/domain/field"
import { formatCep } from "@/lib/format"
import { lookupCep } from "@/lib/cep"
import { withMask } from "@/lib/mask"

/** Campos de endereço (com busca de CEP) dentro de um <FormProvider>. Prefixo padrão: `address`. */
export function AddressFields<T extends FieldValues>({
  prefix = "address",
  withCityCode = false,
}: {
  prefix?: string
  /** Mostra (e preenche pelo CEP) o código IBGE do município — só na oficina. */
  withCityCode?: boolean
}) {
  const { register, setValue, getValues } = useFormContext<T>()
  const p = (name: string) => `${prefix}.${name}` as Path<T>
  const id = (name: string) => `${prefix}-${name}`

  async function onCepBlur() {
    const cep = String(getValues(p("zipCode")) ?? "")
    const found = await lookupCep(cep)
    if (!found) return
    const opts = { shouldDirty: true }
    if (found.street) setValue(p("street"), found.street as never, opts)
    if (found.district) setValue(p("district"), found.district as never, opts)
    if (found.city) setValue(p("city"), found.city as never, opts)
    if (found.state) setValue(p("state"), found.state as never, opts)
    if (withCityCode && found.cityCode) setValue(p("cityCode"), found.cityCode as never, opts)
  }

  const cep = withMask(register(p("zipCode")), formatCep)
  return (
    <div className="grid grid-cols-6 gap-3">
      <Field label="CEP" htmlFor={id("zipCode")} className="col-span-2">
        <Input
          id={id("zipCode")}
          inputMode="numeric"
          {...cep}
          onBlur={(e) => {
            void cep.onBlur(e)
            void onCepBlur()
          }}
        />
      </Field>
      <Field label="Rua" htmlFor={id("street")} className="col-span-4">
        <Input id={id("street")} {...register(p("street"))} />
      </Field>
      <Field label="Número" htmlFor={id("number")} className="col-span-1">
        <Input id={id("number")} {...register(p("number"))} />
      </Field>
      <Field label="Complemento" htmlFor={id("complement")} className="col-span-2">
        <Input id={id("complement")} {...register(p("complement"))} />
      </Field>
      <Field label="Bairro" htmlFor={id("district")} className="col-span-3">
        <Input id={id("district")} {...register(p("district"))} />
      </Field>
      <Field label="Cidade" htmlFor={id("city")} className="col-span-4">
        <Input id={id("city")} {...register(p("city"))} />
      </Field>
      <Field label="UF" htmlFor={id("state")} className="col-span-2">
        <Input id={id("state")} maxLength={2} {...register(p("state"))} />
      </Field>
      {withCityCode ? (
        <Field
          label="Código IBGE do município"
          htmlFor={id("cityCode")}
          className="col-span-2"
          hint="Preenchido pelo CEP; exigido na NFS-e."
        >
          <Input
            id={id("cityCode")}
            inputMode="numeric"
            maxLength={7}
            {...register(p("cityCode"))}
          />
        </Field>
      ) : null}
    </div>
  )
}
