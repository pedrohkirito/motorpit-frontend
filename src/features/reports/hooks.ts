"use client"

import { keepPreviousData, useQuery } from "@tanstack/react-query"
import { reportsApi } from "@/features/reports/api"

type Args<K extends keyof typeof reportsApi> = Parameters<(typeof reportsApi)[K]>[0]

export const useDashboard = () =>
  useQuery({ queryKey: ["reports", "dashboard"], queryFn: reportsApi.dashboard })

export const useRevenue = (p: Args<"revenue">) =>
  useQuery({
    queryKey: ["reports", "revenue", p],
    queryFn: () => reportsApi.revenue(p),
    placeholderData: keepPreviousData,
  })

export const useProfit = (p: Args<"profit">, enabled = true) =>
  useQuery({
    queryKey: ["reports", "profit", p],
    queryFn: () => reportsApi.profit(p),
    placeholderData: keepPreviousData,
    enabled,
  })

export const useTopItems = (p: Args<"topItems">) =>
  useQuery({
    queryKey: ["reports", "top", p],
    queryFn: () => reportsApi.topItems(p),
    placeholderData: keepPreviousData,
  })

export const useDueAccounts = (p: Args<"dueAccounts">, enabled = true) =>
  useQuery({
    queryKey: ["reports", "due", p],
    queryFn: () => reportsApi.dueAccounts(p),
    placeholderData: keepPreviousData,
    enabled,
  })
