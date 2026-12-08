"use client"

import { CashFlowPage } from "@/features/finance/cash-flow-page"
import { RequirePermission } from "@/components/domain/require-permission"
import { PERMISSIONS } from "@/lib/permissions"

export default function Page() {
  return (
    <RequirePermission permission={PERMISSIONS.FINANCEIRO_VER_CUSTOS}>
      <CashFlowPage />
    </RequirePermission>
  )
}
