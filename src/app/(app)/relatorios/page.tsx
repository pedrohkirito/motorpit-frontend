"use client"

import { ReportsPage } from "@/features/reports/reports-page"
import { RequirePermission } from "@/components/domain/require-permission"
import { PERMISSIONS } from "@/lib/permissions"

export default function Page() {
  return (
    <RequirePermission permission={PERMISSIONS.RELATORIOS_VER}>
      <ReportsPage />
    </RequirePermission>
  )
}
