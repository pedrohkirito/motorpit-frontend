"use client"

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { settingsApi } from "@/features/settings/api"

export const settingsKeys = {
  workshop: ["workshop"] as const,
  checklist: ["workshop", "checklist"] as const,
  users: ["users"] as const,
  team: ["team-members"] as const,
  paymentMethods: ["payment-methods"] as const,
  categories: ["financial-categories"] as const,
}

export const useWorkshop = () =>
  useQuery({ queryKey: settingsKeys.workshop, queryFn: settingsApi.workshop })
export const useChecklistTemplate = () =>
  useQuery({ queryKey: settingsKeys.checklist, queryFn: settingsApi.checklistTemplate })
export const useUsers = () => useQuery({ queryKey: settingsKeys.users, queryFn: settingsApi.users })
export const useTeamMembers = () =>
  useQuery({ queryKey: settingsKeys.team, queryFn: settingsApi.teamMembers })
export const usePaymentMethods = () =>
  useQuery({ queryKey: settingsKeys.paymentMethods, queryFn: settingsApi.paymentMethods })
export const useCategories = () =>
  useQuery({ queryKey: settingsKeys.categories, queryFn: settingsApi.categories })

/** Mutação que invalida uma chave ao terminar. */
export function useInvalidatingMutation<TInput, TResult>(
  fn: (input: TInput) => Promise<TResult>,
  keys: readonly (readonly unknown[])[],
) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: fn,
    onSuccess: async () => {
      await Promise.all(keys.map((k) => qc.invalidateQueries({ queryKey: k })))
    },
  })
}
