"use client"

import { Controller, useForm } from "react-hook-form"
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
import { customersApi } from "@/features/customers/api"
import { useCustomerMutation } from "@/features/customers/hooks"
import { FUEL_LABELS, type Fuel, type Vehicle, type VehicleInput } from "@/features/customers/types"
import { formatPlate } from "@/lib/format"
import { withMask } from "@/lib/mask"
import { isValidPlate, normalizePlate } from "@/lib/validators"
import { errorMessage } from "@/lib/api/client"

const currentYear = new Date().getFullYear()

export const vehicleSchema = z.object({
  plate: z.string().refine(isValidPlate, "Placa inválida (ABC-1234 ou ABC-1D23)"),
  brand: z.string().trim().min(1, "Informe a marca"),
  model: z.string().trim().min(1, "Informe o modelo"),
  year: z
    .string()
    .refine(
      (v) => !v || (/^\d{4}$/.test(v) && Number(v) >= 1950 && Number(v) <= currentYear + 1),
      "Ano inválido",
    ),
  color: z.string(),
  fuel: z.string(),
  chassis: z.string(),
  mileage: z.string().refine((v) => !v || /^\d+$/.test(v.replace(/\./g, "")), "Km inválido"),
  notes: z.string(),
})

export type VehicleFormValues = z.infer<typeof vehicleSchema>

export function vehicleToForm(v?: Vehicle | null): VehicleFormValues {
  return {
    plate: formatPlate(v?.plate),
    brand: v?.brand ?? "",
    model: v?.model ?? "",
    year: v?.year ? String(v.year) : "",
    color: v?.color ?? "",
    fuel: v?.fuel ?? "",
    chassis: v?.chassis ?? "",
    mileage: v?.mileage != null ? String(v.mileage) : "",
    notes: v?.notes ?? "",
  }
}

export function formToVehicleInput(v: VehicleFormValues, customerId: string): VehicleInput {
  return {
    customerId,
    plate: normalizePlate(v.plate),
    brand: v.brand.trim(),
    model: v.model.trim(),
    year: v.year ? Number(v.year) : null,
    color: v.color || null,
    fuel: (v.fuel || null) as Fuel | null,
    chassis: v.chassis ? v.chassis.toUpperCase() : null,
    mileage: v.mileage ? Number(v.mileage.replace(/\./g, "")) : null,
    notes: v.notes || null,
  }
}

export function VehicleFormDialog({
  vehicle,
  customerId,
  open,
  onOpenChange,
}: {
  vehicle: Vehicle | null
  customerId: string
  open: boolean
  onOpenChange: (o: boolean) => void
}) {
  const form = useForm<VehicleFormValues>({
    resolver: zodResolver(vehicleSchema),
    values: vehicleToForm(vehicle),
  })
  const save = useCustomerMutation((input: VehicleInput) =>
    vehicle ? customersApi.updateVehicle(vehicle.id, input) : customersApi.createVehicle(input),
  )
  const { errors } = form.formState
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{vehicle ? "Editar veículo" : "Novo veículo"}</DialogTitle>
        </DialogHeader>
        <form
          id="vehicle-form"
          noValidate
          className="grid grid-cols-6 gap-3"
          onSubmit={form.handleSubmit((v) =>
            save.mutate(formToVehicleInput(v, vehicle?.customerId ?? customerId), {
              onSuccess: () => {
                toast.success(vehicle ? "Veículo atualizado." : "Veículo cadastrado.")
                onOpenChange(false)
              },
              onError: (e) => toast.error(errorMessage(e)),
            }),
          )}
        >
          <Field
            label="Placa"
            htmlFor="v-plate"
            error={errors.plate?.message}
            className="col-span-2"
          >
            <Input
              id="v-plate"
              className="uppercase"
              {...withMask(form.register("plate"), formatPlate)}
            />
          </Field>
          <Field
            label="Marca"
            htmlFor="v-brand"
            error={errors.brand?.message}
            className="col-span-2"
          >
            <Input id="v-brand" {...form.register("brand")} />
          </Field>
          <Field
            label="Modelo"
            htmlFor="v-model"
            error={errors.model?.message}
            className="col-span-2"
          >
            <Input id="v-model" {...form.register("model")} />
          </Field>
          <Field label="Ano" htmlFor="v-year" error={errors.year?.message} className="col-span-1">
            <Input id="v-year" inputMode="numeric" maxLength={4} {...form.register("year")} />
          </Field>
          <Field label="Cor" htmlFor="v-color" className="col-span-1">
            <Input id="v-color" {...form.register("color")} />
          </Field>
          <Field label="Combustível" htmlFor="v-fuel" className="col-span-2">
            <Controller
              control={form.control}
              name="fuel"
              render={({ field }) => (
                <Select value={field.value} onValueChange={field.onChange}>
                  <SelectTrigger id="v-fuel" className="w-full">
                    <SelectValue placeholder="Selecione" />
                  </SelectTrigger>
                  <SelectContent>
                    {Object.entries(FUEL_LABELS).map(([k, label]) => (
                      <SelectItem key={k} value={k}>
                        {label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            />
          </Field>
          <Field
            label="Km atual"
            htmlFor="v-mileage"
            error={errors.mileage?.message}
            className="col-span-2"
          >
            <Input id="v-mileage" inputMode="numeric" {...form.register("mileage")} />
          </Field>
          <Field label="Chassi (opcional)" htmlFor="v-chassis" className="col-span-3">
            <Input id="v-chassis" className="uppercase" {...form.register("chassis")} />
          </Field>
          <Field label="Observações" htmlFor="v-notes" className="col-span-6">
            <Textarea id="v-notes" rows={2} {...form.register("notes")} />
          </Field>
        </form>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancelar
          </Button>
          <Button type="submit" form="vehicle-form" disabled={save.isPending}>
            Salvar veículo
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
