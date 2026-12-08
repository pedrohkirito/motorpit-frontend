"use client"

import { useState } from "react"
import { Controller, useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { z } from "zod"
import { toast } from "sonner"
import { Plus } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Checkbox } from "@/components/ui/checkbox"
import { Label } from "@/components/ui/label"
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Field } from "@/components/domain/field"
import { DataTable } from "@/components/domain/data-table"
import { ActiveBadge } from "@/components/domain/active-badge"
import { ErrorState } from "@/components/domain/states"
import { settingsApi } from "@/features/settings/api"
import { settingsKeys, useInvalidatingMutation, usePaymentMethods } from "@/features/settings/hooks"
import type { PaymentMethod } from "@/features/settings/types"
import { errorMessage } from "@/lib/api/client"

export const paymentMethodSchema = z.object({
  name: z.string().trim().min(2, "Informe o nome"),
  allowsInstallments: z.boolean(),
  settlesImmediately: z.boolean(),
  receivingDays: z.string().refine((v) => v === "" || /^\d+$/.test(v), "Informe um número de dias"),
})
type FormValues = z.infer<typeof paymentMethodSchema>

function PaymentMethodDialog({
  method,
  open,
  onOpenChange,
}: {
  method: PaymentMethod | null
  open: boolean
  onOpenChange: (o: boolean) => void
}) {
  const form = useForm<FormValues>({
    resolver: zodResolver(paymentMethodSchema),
    values: {
      name: method?.name ?? "",
      allowsInstallments: method?.allowsInstallments ?? false,
      settlesImmediately: method?.settlesImmediately ?? false,
      receivingDays: method?.receivingDays != null ? String(method.receivingDays) : "",
    },
  })
  const save = useInvalidatingMutation(
    (v: FormValues) => {
      const input = {
        name: v.name,
        allowsInstallments: v.allowsInstallments,
        settlesImmediately: v.settlesImmediately,
        receivingDays: v.receivingDays === "" ? null : Number(v.receivingDays),
        active: method?.active ?? true,
      }
      return method
        ? settingsApi.updatePaymentMethod(method.id, input)
        : settingsApi.createPaymentMethod(input)
    },
    [settingsKeys.paymentMethods],
  )

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>
            {method ? "Editar forma de pagamento" : "Nova forma de pagamento"}
          </DialogTitle>
        </DialogHeader>
        <form
          id="pm-form"
          className="grid gap-3"
          noValidate
          onSubmit={form.handleSubmit((v) =>
            save.mutate(v, {
              onSuccess: () => {
                toast.success("Forma de pagamento salva.")
                onOpenChange(false)
              },
              onError: (e) => toast.error(errorMessage(e)),
            }),
          )}
        >
          <Field label="Nome" htmlFor="pm-name" error={form.formState.errors.name?.message}>
            <Input id="pm-name" {...form.register("name")} />
          </Field>
          {(["settlesImmediately", "allowsInstallments"] as const).map((name) => (
            <Controller
              key={name}
              control={form.control}
              name={name}
              render={({ field }) => (
                <div className="flex items-center gap-2">
                  <Checkbox
                    id={`pm-${name}`}
                    checked={field.value}
                    onCheckedChange={(c) => field.onChange(c === true)}
                  />
                  <Label htmlFor={`pm-${name}`}>
                    {name === "settlesImmediately"
                      ? "Liquida na hora (dinheiro, Pix, débito): a conta já nasce recebida"
                      : "Permite parcelamento"}
                  </Label>
                </div>
              )}
            />
          ))}
          <Field
            label="Prazo de recebimento (dias, opcional)"
            htmlFor="pm-days"
            error={form.formState.errors.receivingDays?.message}
          >
            <Input id="pm-days" inputMode="numeric" {...form.register("receivingDays")} />
          </Field>
        </form>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancelar
          </Button>
          <Button type="submit" form="pm-form" disabled={save.isPending}>
            Salvar
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

export function PaymentMethods() {
  const { data, isPending, error } = usePaymentMethods()
  const [editing, setEditing] = useState<PaymentMethod | null | undefined>(undefined)
  const toggle = useInvalidatingMutation(
    (m: PaymentMethod) => settingsApi.updatePaymentMethod(m.id, { active: !m.active }),
    [settingsKeys.paymentMethods],
  )
  return (
    <section className="grid gap-3">
      <div className="flex justify-end">
        <Button onClick={() => setEditing(null)}>
          <Plus /> Nova forma de pagamento
        </Button>
      </div>
      {error ? <ErrorState error={error} /> : null}
      <DataTable
        aria-label="Formas de pagamento"
        rows={data?.data}
        loading={isPending}
        rowKey={(m) => m.id}
        columns={[
          { key: "name", header: "Nome", cell: (m) => m.name },
          {
            key: "settles",
            header: "Liquida na hora",
            cell: (m) => (m.settlesImmediately ? "Sim" : "Não"),
          },
          {
            key: "inst",
            header: "Parcelamento",
            cell: (m) => (m.allowsInstallments ? "Sim" : "Não"),
          },
          {
            key: "days",
            header: "Prazo",
            cell: (m) => (m.receivingDays != null ? `${m.receivingDays} dias` : "—"),
          },
          { key: "active", header: "Situação", cell: (m) => <ActiveBadge active={m.active} /> },
          {
            key: "actions",
            header: "",
            align: "right",
            cell: (m) => (
              <div className="flex justify-end gap-1">
                <Button variant="ghost" size="sm" onClick={() => setEditing(m)}>
                  Editar
                </Button>
                <Button variant="ghost" size="sm" onClick={() => toggle.mutate(m)}>
                  {m.active ? "Desativar" : "Ativar"}
                </Button>
              </div>
            ),
          },
        ]}
      />
      <PaymentMethodDialog
        method={editing ?? null}
        open={editing !== undefined}
        onOpenChange={(o) => !o && setEditing(undefined)}
      />
    </section>
  )
}
