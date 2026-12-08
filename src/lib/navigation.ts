import type { LucideIcon } from "lucide-react"
import {
  ArrowDownCircle,
  ArrowUpCircle,
  ClipboardList,
  FileText,
  BarChart3,
  Landmark,
  Home,
  LineChart,
  Package,
  Settings,
  ShoppingCart,
  Truck,
  Users,
} from "lucide-react"

export interface NavItem {
  label: string
  href: string
  icon: LucideIcon
  /** Permissão necessária para ver o item (a regra de verdade é a da API). */
  permission?: string
}

export interface NavGroup {
  label?: string
  items: NavItem[]
}

/** Menu principal. Cada marco do roadmap acrescenta seus itens. */
export const NAVIGATION: NavGroup[] = [
  { items: [{ label: "Início", href: "/inicio/", icon: Home }] },
  {
    label: "Atendimento",
    items: [
      { label: "Ordens de serviço", href: "/ordens/", icon: ClipboardList },
      { label: "Clientes e veículos", href: "/clientes/", icon: Users },
    ],
  },
  {
    label: "Estoque e compras",
    items: [
      { label: "Estoque", href: "/estoque/", icon: Package },
      { label: "Compras", href: "/compras/", icon: ShoppingCart },
      { label: "Fornecedores", href: "/fornecedores/", icon: Truck },
    ],
  },
  {
    label: "Financeiro",
    items: [
      { label: "Contas a receber", href: "/financeiro/receber/", icon: ArrowDownCircle },
      {
        label: "Contas a pagar",
        href: "/financeiro/pagar/",
        icon: ArrowUpCircle,
        permission: "financeiro.ver_custos",
      },
      {
        label: "Fluxo de caixa",
        href: "/financeiro/fluxo-de-caixa/",
        icon: LineChart,
        permission: "financeiro.ver_custos",
      },
    ],
  },
  {
    label: "Relatórios",
    items: [
      { label: "Relatórios", href: "/relatorios/", icon: BarChart3, permission: "relatorios.ver" },
    ],
  },
  {
    label: "Fiscal",
    items: [
      { label: "Notas fiscais", href: "/fiscal/notas/", icon: FileText },
      {
        label: "Configuração fiscal",
        href: "/fiscal/configuracoes/",
        icon: Landmark,
        permission: "fiscal.configurar",
      },
    ],
  },
  {
    label: "Administração",
    items: [
      {
        label: "Configurações",
        href: "/configuracoes/",
        icon: Settings,
        permission: "config.editar",
      },
    ],
  },
]

export function isActive(pathname: string, href: string): boolean {
  const norm = (p: string) => (p.endsWith("/") ? p : `${p}/`)
  const path = norm(pathname)
  const target = norm(href)
  return path === target || path.startsWith(target)
}
