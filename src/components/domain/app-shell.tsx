"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import type { ReactNode } from "react"
import { Wrench } from "lucide-react"
import { cn } from "@/lib/utils"
import { NAVIGATION, isActive, type NavGroup } from "@/lib/navigation"

interface AppShellProps {
  children: ReactNode
  /** Filtra itens do menu (ex.: por permissão do perfil). */
  canSee?: (permission: string) => boolean
  header?: ReactNode
  companyName?: string
}

export function visibleNavigation(
  groups: NavGroup[],
  canSee: (permission: string) => boolean,
): NavGroup[] {
  return groups
    .map((g) => ({ ...g, items: g.items.filter((i) => !i.permission || canSee(i.permission)) }))
    .filter((g) => g.items.length > 0)
}

export function AppShell({ children, canSee = () => true, header, companyName }: AppShellProps) {
  const pathname = usePathname() ?? "/"
  const groups = visibleNavigation(NAVIGATION, canSee)
  return (
    <div className="flex min-h-screen">
      <aside className="no-print bg-sidebar text-sidebar-foreground sticky top-0 flex h-screen w-60 shrink-0 flex-col">
        <div className="flex h-14 items-center gap-2 px-4">
          <span className="bg-sidebar-primary flex size-8 items-center justify-center rounded-md text-white">
            <Wrench className="size-4" />
          </span>
          <div className="leading-tight">
            <div className="font-semibold">MotorPit</div>
            {companyName ? <div className="text-xs opacity-70">{companyName}</div> : null}
          </div>
        </div>
        <nav aria-label="Menu principal" className="flex-1 overflow-y-auto px-2 py-2">
          {groups.map((group, gi) => (
            <div key={group.label ?? gi} className="mb-3">
              {group.label ? (
                <div className="px-2 pb-1 text-[11px] font-medium tracking-wide uppercase opacity-60">
                  {group.label}
                </div>
              ) : null}
              <ul className="space-y-0.5">
                {group.items.map((item) => {
                  const active = isActive(pathname, item.href)
                  const Icon = item.icon
                  return (
                    <li key={item.href}>
                      <Link
                        href={item.href}
                        aria-current={active ? "page" : undefined}
                        className={cn(
                          "flex items-center gap-2 rounded-md px-2 py-1.5 text-sm transition-colors",
                          active
                            ? "bg-sidebar-accent text-sidebar-accent-foreground font-medium"
                            : "hover:bg-sidebar-accent/60",
                        )}
                      >
                        <Icon className="size-4" />
                        {item.label}
                      </Link>
                    </li>
                  )
                })}
              </ul>
            </div>
          ))}
        </nav>
      </aside>
      <div className="flex min-w-0 flex-1 flex-col">
        {header ? (
          <header className="no-print bg-background sticky top-0 z-10 flex h-14 items-center gap-3 border-b px-6">
            {header}
          </header>
        ) : null}
        <main className="flex-1 px-6 py-5">{children}</main>
      </div>
    </div>
  )
}
