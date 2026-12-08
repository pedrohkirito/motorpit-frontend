"use client"

import { AccountsPage } from "@/features/finance/accounts-page"
import { RequirePermission } from "@/components/domain/require-permission"
import { PERMISSIONS } from "@/lib/permissions"

export default function Page() {
  return (
    <RequirePermission permission={PERMISSIONS.FINANCEIRO_VER_CUSTOS}>
      <AccountsPage kind="payables" />
    </RequirePermission>
  )
}
