"use client"

import { useState } from "react"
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
import { Field } from "@/components/domain/field"
import { MechanicSelect } from "@/features/service-orders/mechanic-select"
import { ordersApi } from "@/features/service-orders/api"
import { useOrderMutation } from "@/features/service-orders/hooks"
import type { ServiceOrder, UpdateOrderInput } from "@/features/service-orders/types"

export function HeaderDialog({
  order,
  open,
  onOpenChange,
}: {
  order: ServiceOrder
  open: boolean
  onOpenChange: (o: boolean) => void
}) {
  const [mileage, setMileage] = useState(order.mileage != null ? String(order.mileage) : "")
  const [mechanicId, setMechanicId] = useState(order.mechanicId)
  const [expected, setExpected] = useState(order.expectedDeliveryAt ?? "")
  const save = useOrderMutation(order.id, (v: UpdateOrderInput) =>
    ordersApi.update(order.id, order.version, v),
  )
  const mileageInvalid = mileage !== "" && !/^\d+$/.test(mileage)
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Dados da OS #{order.number}</DialogTitle>
        </DialogHeader>
        <div className="grid gap-3">
          <Field
            label="Km de entrada"
            htmlFor="h-km"
            error={mileageInvalid ? "Informe só números" : undefined}
          >
            <Input
              id="h-km"
              inputMode="numeric"
              value={mileage}
              onChange={(e) => setMileage(e.target.value)}
            />
          </Field>
          <Field label="Mecânico responsável" htmlFor="h-mech">
            <MechanicSelect id="h-mech" value={mechanicId} onChange={setMechanicId} />
          </Field>
          <Field label="Previsão de entrega" htmlFor="h-exp">
            <Input
              id="h-exp"
              type="date"
              value={expected}
              onChange={(e) => setExpected(e.target.value)}
            />
          </Field>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancelar
          </Button>
          <Button
            disabled={mileageInvalid || save.isPending}
            onClick={() =>
              save.mutate(
                {
                  mileage: mileage ? Number(mileage) : null,
                  mechanicId,
                  expectedDeliveryAt: expected || null,
                },
                {
                  onSuccess: () => {
                    toast.success("OS atualizada.")
                    onOpenChange(false)
                  },
                },
              )
            }
          >
            Salvar
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
