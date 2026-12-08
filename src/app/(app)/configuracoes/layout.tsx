"use client"

import type { ReactNode } from "react"
import { PageHeader } from "@/components/domain/page-header"
import { SubNav } from "@/components/domain/sub-nav"
import { RequirePermission } from "@/components/domain/require-permission"
import { PERMISSIONS } from "@/lib/permissions"

const ITEMS = [
  { label: "Dados da oficina", href: "/configuracoes/oficina/" },
  { label: "Usuários e equipe", href: "/configuracoes/usuarios-e-equipe/" },
  { label: "Formas de pagamento", href: "/configuracoes/formas-de-pagamento/" },
  { label: "Categorias financeiras", href: "/configuracoes/categorias/" },
  { label: "Checklist de entrada", href: "/configuracoes/checklist/" },
]

export default function ConfiguracoesLayout({ children }: { children: ReactNode }) {
  return (
    <RequirePermission permission={PERMISSIONS.CONFIG_EDITAR}>
      <PageHeader
        title="Configurações"
        description="Dados da oficina, equipe e cadastros auxiliares"
      />
      <SubNav label="Seções de configurações" items={ITEMS} />
      {children}
    </RequirePermission>
  )
}
