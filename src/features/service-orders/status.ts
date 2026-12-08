import type { OrderStatus } from "@/features/service-orders/types"
import { PERMISSIONS } from "@/lib/permissions"

export type TransitionAction =
  | "approve"
  | "reject"
  | "start"
  | "ready"
  | "reopen-execution"
  | "deliver"
  | "cancel"
  | "back-to-quote"

export interface Transition {
  action: TransitionAction
  label: string
  to: OrderStatus
  /** Motivo obrigatório (recusa, cancelamento). */
  needsReason?: boolean
  permission?: string
  variant?: "default" | "outline" | "destructive"
}

/** Espelho da tabela 4.2 do plano técnico (a API é quem valida). */
export const TRANSITIONS: Record<OrderStatus, Transition[]> = {
  ORCAMENTO: [
    { action: "approve", label: "Aprovar", to: "APROVADO" },
    { action: "reject", label: "Recusar", to: "RECUSADO", needsReason: true, variant: "outline" },
    {
      action: "cancel",
      label: "Cancelar",
      to: "CANCELADO",
      needsReason: true,
      variant: "destructive",
    },
  ],
  APROVADO: [
    { action: "start", label: "Iniciar execução", to: "EM_EXECUCAO" },
    {
      action: "cancel",
      label: "Cancelar",
      to: "CANCELADO",
      needsReason: true,
      permission: PERMISSIONS.OS_CANCELAR,
      variant: "destructive",
    },
  ],
  EM_EXECUCAO: [
    { action: "ready", label: "Marcar como pronto", to: "PRONTO" },
    {
      action: "cancel",
      label: "Cancelar",
      to: "CANCELADO",
      needsReason: true,
      permission: PERMISSIONS.OS_CANCELAR,
      variant: "destructive",
    },
  ],
  PRONTO: [
    { action: "deliver", label: "Entregar", to: "ENTREGUE" },
    {
      action: "reopen-execution",
      label: "Voltar para execução",
      to: "EM_EXECUCAO",
      variant: "outline",
    },
  ],
  RECUSADO: [
    {
      action: "back-to-quote",
      label: "Voltar para orçamento",
      to: "ORCAMENTO",
      variant: "outline",
    },
  ],
  ENTREGUE: [],
  CANCELADO: [],
}

export function availableTransitions(
  status: OrderStatus,
  can: (p: string) => boolean,
): Transition[] {
  return TRANSITIONS[status].filter((t) => !t.permission || can(t.permission))
}

export function canTransition(from: OrderStatus, to: OrderStatus): boolean {
  return TRANSITIONS[from].some((t) => t.to === to)
}

/** Itens só podem ser alterados até o Pronto (Entregue trava os valores). */
export function itemsEditable(status: OrderStatus): boolean {
  return ["ORCAMENTO", "APROVADO", "EM_EXECUCAO", "PRONTO"].includes(status)
}

/** Depois da aprovação, mudar peças mexe no estoque na hora (aviso na tela). */
export function itemsAffectStock(status: OrderStatus): boolean {
  return ["APROVADO", "EM_EXECUCAO", "PRONTO"].includes(status)
}

export const OPEN_STATUSES: OrderStatus[] = ["ORCAMENTO", "APROVADO", "EM_EXECUCAO", "PRONTO"]
export const IN_SHOP_STATUSES: OrderStatus[] = ["APROVADO", "EM_EXECUCAO", "PRONTO"]
