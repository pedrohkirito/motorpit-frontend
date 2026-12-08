"use client"

import { FiscalSettingsPage } from "@/features/fiscal/settings-page"
import { RequirePermission } from "@/components/domain/require-permission"
import { PERMISSIONS } from "@/lib/permissions"

export default function Page() {
  return (
    <RequirePermission permission={PERMISSIONS.FISCAL_CONFIGURAR}>
      <FiscalSettingsPage />
    </RequirePermission>
  )
}
