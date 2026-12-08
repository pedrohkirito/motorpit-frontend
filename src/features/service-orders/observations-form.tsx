"use client"

import { useForm } from "react-hook-form"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { Field } from "@/components/domain/field"
import { ordersApi } from "@/features/service-orders/api"
import { useOrderMutation } from "@/features/service-orders/hooks"
import type { ServiceOrder, UpdateOrderInput } from "@/features/service-orders/types"

type Values = { complaint: string; diagnosis: string; customerNotes: string; internalNotes: string }

export function ObservationsForm({ order }: { order: ServiceOrder }) {
  const locked = order.status === "CANCELADO"
  const form = useForm<Values>({
    defaultValues: {
      complaint: order.complaint ?? "",
      diagnosis: order.diagnosis ?? "",
      customerNotes: order.customerNotes ?? "",
      internalNotes: order.internalNotes ?? "",
    },
  })
  const save = useOrderMutation(order.id, (v: UpdateOrderInput) =>
    ordersApi.update(order.id, order.version, v),
  )
  return (
    <form
      className="grid gap-3"
      onSubmit={form.handleSubmit((v) =>
        save.mutate(
          {
            complaint: v.complaint || null,
            diagnosis: v.diagnosis || null,
            customerNotes: v.customerNotes || null,
            internalNotes: v.internalNotes || null,
          },
          { onSuccess: () => toast.success("Observações salvas.") },
        ),
      )}
    >
      <div className="grid gap-3 md:grid-cols-2">
        <Field label="Relato do cliente" htmlFor="complaint">
          <Textarea id="complaint" rows={4} disabled={locked} {...form.register("complaint")} />
        </Field>
        <Field label="Diagnóstico" htmlFor="diagnosis">
          <Textarea id="diagnosis" rows={4} disabled={locked} {...form.register("diagnosis")} />
        </Field>
        <Field label="Observações para o cliente (saem na impressão)" htmlFor="customerNotes">
          <Textarea
            id="customerNotes"
            rows={3}
            disabled={locked}
            {...form.register("customerNotes")}
          />
        </Field>
        <Field label="Observações internas (não impressas)" htmlFor="internalNotes">
          <Textarea
            id="internalNotes"
            rows={3}
            disabled={locked}
            {...form.register("internalNotes")}
          />
        </Field>
      </div>
      {!locked ? (
        <div>
          <Button type="submit" disabled={save.isPending}>
            Salvar observações
          </Button>
        </div>
      ) : null}
    </form>
  )
}
