"use client"

import { useState } from "react"
import { useRouter, useSearchParams } from "next/navigation"
import { toast } from "sonner"
import { Plus } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { PageHeader } from "@/components/domain/page-header"
import { Field } from "@/components/domain/field"
import { CustomerPicker } from "@/features/customers/customer-picker"
import { CustomerFormDialog } from "@/features/customers/customer-form"
import { VehicleFormDialog } from "@/features/customers/vehicle-form"
import { useCustomer, useCustomerVehicles } from "@/features/customers/hooks"
import { MechanicSelect } from "@/features/service-orders/mechanic-select"
import { ordersApi } from "@/features/service-orders/api"
import { formatNumber, formatPlate } from "@/lib/format"
import { errorMessage } from "@/lib/api/client"
import { useMutation } from "@tanstack/react-query"

export function NewOrder() {
  const params = useSearchParams()
  const router = useRouter()
  const [customerId, setCustomerId] = useState(params.get("customerId") ?? "")
  const [vehicleId, setVehicleId] = useState(params.get("vehicleId") ?? "")
  const [mileage, setMileage] = useState("")
  const [complaint, setComplaint] = useState("")
  const [expected, setExpected] = useState("")
  const [mechanicId, setMechanicId] = useState<string | null>(null)
  const [newCustomer, setNewCustomer] = useState(false)
  const [newVehicle, setNewVehicle] = useState(false)
  const customer = useCustomer(customerId)
  const vehicles = useCustomerVehicles(customerId)
  const vehicleList = vehicles.data?.data ?? []
  const vehicle = vehicleList.find((v) => v.id === vehicleId)
  const create = useMutation({ mutationFn: ordersApi.create })
  const mileageInvalid = mileage !== "" && !/^\d+$/.test(mileage)
  const lowerKm = vehicle?.mileage != null && mileage !== "" && Number(mileage) < vehicle.mileage

  function submit() {
    create.mutate(
      {
        customerId,
        vehicleId,
        mileage: mileage ? Number(mileage) : null,
        complaint: complaint.trim() || null,
        expectedDeliveryAt: expected || null,
        mechanicId,
      },
      {
        onSuccess: (o) => {
          toast.success(`OS #${o.number} aberta como Orçamento.`)
          router.push(`/ordens/detalhe/?id=${o.id}`)
        },
        onError: (e) => toast.error(errorMessage(e)),
      },
    )
  }

  return (
    <>
      <PageHeader title="Nova OS" description="A OS nasce como Orçamento" />
      <div className="grid max-w-4xl gap-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle>1. Cliente</CardTitle>
            <Button variant="ghost" size="sm" onClick={() => setNewCustomer(true)}>
              <Plus /> Novo cliente
            </Button>
          </CardHeader>
          <CardContent>
            {customerId && customer.data ? (
              <div className="flex items-center justify-between">
                <div>
                  <div className="font-medium">{customer.data.name}</div>
                  <div className="text-muted-foreground text-xs">
                    {customer.data.vehicleCount} veículo(s)
                  </div>
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setCustomerId("")
                    setVehicleId("")
                  }}
                >
                  Trocar cliente
                </Button>
              </div>
            ) : (
              <CustomerPicker onSelect={(c) => (setCustomerId(c.id), setVehicleId(""))} />
            )}
          </CardContent>
        </Card>
        {customerId ? (
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle>2. Veículo</CardTitle>
              <Button variant="ghost" size="sm" onClick={() => setNewVehicle(true)}>
                <Plus /> Novo veículo
              </Button>
            </CardHeader>
            <CardContent>
              {vehicleList.length === 0 ? (
                <p className="text-muted-foreground text-sm">
                  Este cliente ainda não tem veículo. Cadastre um.
                </p>
              ) : (
                <Select value={vehicleId} onValueChange={setVehicleId}>
                  <SelectTrigger aria-label="Veículo" className="w-full">
                    <SelectValue placeholder="Selecione o veículo" />
                  </SelectTrigger>
                  <SelectContent>
                    {vehicleList.map((v) => (
                      <SelectItem key={v.id} value={v.id}>
                        {formatPlate(v.plate)} · {v.brand} {v.model} {v.year ?? ""}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            </CardContent>
          </Card>
        ) : null}
        {vehicleId ? (
          <Card>
            <CardHeader>
              <CardTitle>3. Entrada</CardTitle>
            </CardHeader>
            <CardContent className="grid grid-cols-3 gap-3">
              <Field
                label="Km de entrada"
                htmlFor="n-km"
                error={mileageInvalid ? "Informe só números" : undefined}
                hint={
                  lowerKm
                    ? `Menor que o km atual do veículo (${formatNumber(vehicle?.mileage)}).`
                    : vehicle?.mileage != null
                      ? `Último km: ${formatNumber(vehicle.mileage)}`
                      : undefined
                }
              >
                <Input
                  id="n-km"
                  inputMode="numeric"
                  value={mileage}
                  onChange={(e) => setMileage(e.target.value)}
                />
              </Field>
              <Field label="Previsão de entrega" htmlFor="n-exp">
                <Input
                  id="n-exp"
                  type="date"
                  value={expected}
                  onChange={(e) => setExpected(e.target.value)}
                />
              </Field>
              <Field label="Mecânico responsável" htmlFor="n-mech">
                <MechanicSelect id="n-mech" value={mechanicId} onChange={setMechanicId} />
              </Field>
              <Field label="Relato do cliente" htmlFor="n-complaint" className="col-span-3">
                <Textarea
                  id="n-complaint"
                  rows={3}
                  value={complaint}
                  onChange={(e) => setComplaint(e.target.value)}
                />
              </Field>
              <div className="col-span-3">
                <Button disabled={mileageInvalid || create.isPending} onClick={submit}>
                  Abrir OS
                </Button>
              </div>
            </CardContent>
          </Card>
        ) : null}
      </div>
      <CustomerFormDialog
        customer={null}
        open={newCustomer}
        onOpenChange={setNewCustomer}
        onSaved={(c) => (setCustomerId(c.id), setVehicleId(""))}
      />
      {customerId ? (
        <VehicleFormDialog
          vehicle={null}
          customerId={customerId}
          open={newVehicle}
          onOpenChange={setNewVehicle}
        />
      ) : null}
    </>
  )
}
