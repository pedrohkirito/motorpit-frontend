"use client"

import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { customersApi, type CustomerFilters } from "@/features/customers/api"
import { useEffect, useState } from "react"

export const customerKeys = {
  all: ["customers"] as const,
  list: (f: CustomerFilters) => ["customers", "list", f] as const,
  detail: (id: string) => ["customers", "detail", id] as const,
  history: (id: string) => ["customers", "history", id] as const,
  vehicles: (customerId: string) => ["vehicles", "byCustomer", customerId] as const,
  vehicle: (id: string) => ["vehicles", "detail", id] as const,
  vehicleHistory: (id: string) => ["vehicles", "history", id] as const,
  search: (q: string) => ["search", q] as const,
}

export const useCustomers = (f: CustomerFilters) =>
  useQuery({
    queryKey: customerKeys.list(f),
    queryFn: () => customersApi.list(f),
    placeholderData: keepPreviousData,
  })
export const useCustomer = (id: string) =>
  useQuery({
    queryKey: customerKeys.detail(id),
    queryFn: () => customersApi.get(id),
    enabled: !!id,
  })
export const useCustomerHistory = (id: string) =>
  useQuery({
    queryKey: customerKeys.history(id),
    queryFn: () => customersApi.history(id),
    enabled: !!id,
  })
export const useCustomerVehicles = (customerId: string) =>
  useQuery({
    queryKey: customerKeys.vehicles(customerId),
    queryFn: () => customersApi.vehicles({ customerId }),
    enabled: !!customerId,
  })
export const useVehicle = (id: string) =>
  useQuery({
    queryKey: customerKeys.vehicle(id),
    queryFn: () => customersApi.vehicle(id),
    enabled: !!id,
  })
export const useVehicleHistory = (id: string) =>
  useQuery({
    queryKey: customerKeys.vehicleHistory(id),
    queryFn: () => customersApi.vehicleHistory(id),
    enabled: !!id,
  })

export function useGlobalSearch(q: string) {
  const term = q.trim()
  return useQuery({
    queryKey: customerKeys.search(term),
    queryFn: () => customersApi.search(term),
    enabled: term.length >= 2,
    placeholderData: keepPreviousData,
  })
}

/** Invalida clientes, veículos e busca depois de qualquer alteração. */
export function useCustomerMutation<TInput, TResult>(fn: (input: TInput) => Promise<TResult>) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: fn,
    onSuccess: async () => {
      await Promise.all(
        [["customers"], ["vehicles"], ["search"]].map((k) => qc.invalidateQueries({ queryKey: k })),
      )
    },
  })
}

export function useDebounced<T>(value: T, ms = 300): T {
  const [v, setV] = useState(value)
  useEffect(() => {
    const t = setTimeout(() => setV(value), ms)
    return () => clearTimeout(t)
  }, [value, ms])
  return v
}
