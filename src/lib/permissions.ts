/**
 * Permissões nomeadas (plano técnico 3.7). A API é quem decide; aqui é só para
 * esconder menus e botões. Se a sessão trouxer `permissions`, ela prevalece.
 */
export const PERMISSIONS = {
  OS_CANCELAR: "os.cancelar",
  FINANCEIRO_VER_CUSTOS: "financeiro.ver_custos",
  RELATORIOS_VER: "relatorios.ver",
  CONFIG_EDITAR: "config.editar",
  USUARIOS_GERENCIAR: "usuarios.gerenciar",
  FINANCEIRO_ESTORNAR: "financeiro.estornar",
  ESTOQUE_AJUSTAR: "estoque.ajustar",
  FISCAL_EMITIR: "fiscal.emitir",
  FISCAL_CONFIGURAR: "fiscal.configurar",
} as const

export type Permission = (typeof PERMISSIONS)[keyof typeof PERMISSIONS]
export type Role = "ADMIN" | "ATENDENTE"

export const ROLE_LABELS: Record<Role, string> = {
  ADMIN: "Administrador",
  ATENDENTE: "Atendente",
}

export const ROLE_PERMISSIONS: Record<Role, readonly Permission[]> = {
  ADMIN: Object.values(PERMISSIONS),
  ATENDENTE: [],
}

export function permissionsFor(role: Role, fromApi?: readonly string[] | null): readonly string[] {
  return fromApi && fromApi.length > 0 ? fromApi : ROLE_PERMISSIONS[role]
}

export function hasPermission(
  session: { role: Role; permissions?: readonly string[] | null } | null | undefined,
  permission: string,
): boolean {
  if (!session) return false
  return permissionsFor(session.role, session.permissions).includes(permission)
}
