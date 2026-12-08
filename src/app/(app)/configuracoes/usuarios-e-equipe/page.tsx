"use client"

import { RequirePermission } from "@/components/domain/require-permission"
import { UsersAndTeam } from "@/features/settings/users-team"
import { PERMISSIONS } from "@/lib/permissions"

export default function UsuariosEquipePage() {
  return (
    <RequirePermission permission={PERMISSIONS.USUARIOS_GERENCIAR}>
      <UsersAndTeam />
    </RequirePermission>
  )
}
