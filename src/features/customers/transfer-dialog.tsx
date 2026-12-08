"use client"

import { useState } from "react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { CustomerPicker } from "@/features/customers/customer-picker"
import { customersApi } from "@/features/customers/api"
import { useCustomerMutation } from "@/features/customers/hooks"
import type { Customer, Vehicle } from "@/features/customers/types"
import { formatPlate } from "@/lib/format"
import { errorMessage } from "@/lib/api/client"

export function TransferDialog({
  vehicle,
  open,
  onOpenChange,
}: {
  vehicle: Vehicle
  open: boolean
  onOpenChange: (o: boolean) => void
}) {
  const [target, setTarget] = useState<Customer | null>(null)
  const transfer = useCustomerMutation((customerId: string) =>
    customersApi.transferVehicle(vehicle.id, customerId),
  )
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Transferir veículo {formatPlate(vehicle.plate)}</DialogTitle>
          <DialogDescription>
            Dono atual: {vehicle.customerName}. O histórico de OS continua ligado ao veículo.
          </DialogDescription>
        </DialogHeader>
        <CustomerPicker
          onSelect={setTarget}
          excludeId={vehicle.customerId}
          selectedId={target?.id}
        />
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancelar
          </Button>
          <Button
            disabled={!target || transfer.isPending}
            onClick={() =>
              target &&
              transfer.mutate(target.id, {
                onSuccess: () => {
                  toast.success(`Veículo transferido para ${target.name}.`)
                  onOpenChange(false)
                },
                onError: (e) => toast.error(errorMessage(e)),
              })
            }
          >
            {target ? `Transferir para ${target.name}` : "Escolha o novo dono"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
