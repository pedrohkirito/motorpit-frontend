import type { PaymentMethod } from "@/features/settings/types"
import type { InstallmentInput } from "@/features/service-orders/types"
import { addMonthsISO, addDaysISO } from "@/lib/format"
import { splitInstallments, sumCents } from "@/lib/money"

/**
 * Monta as parcelas da entrega: forma que liquida na hora vira 1 parcela com
 * vencimento hoje; a prazo, N parcelas mensais a partir do 1º vencimento.
 * A diferença de centavos fica na última parcela.
 */
export function buildInstallments(
  totalCents: number,
  method: Pick<PaymentMethod, "settlesImmediately" | "allowsInstallments" | "receivingDays">,
  count: number,
  today: string,
  firstDueDate?: string,
): InstallmentInput[] {
  const n = method.settlesImmediately || !method.allowsInstallments ? 1 : Math.max(1, count)
  const first = method.settlesImmediately
    ? today
    : (firstDueDate ?? addDaysISO(today, method.receivingDays ?? 30))
  return splitInstallments(totalCents, n).map((amountCents, i) => ({
    number: i + 1,
    dueDate: addMonthsISO(first, i),
    amountCents,
  }))
}

export function installmentsMatchTotal(
  installments: InstallmentInput[],
  totalCents: number,
): boolean {
  return (
    installments.length > 0 &&
    installments.every((i) => i.amountCents > 0) &&
    sumCents(installments.map((i) => i.amountCents)) === totalCents
  )
}
