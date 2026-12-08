"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { cn } from "@/lib/utils"
import { isActive } from "@/lib/navigation"

export function SubNav({
  items,
  label,
}: {
  items: { label: string; href: string }[]
  label: string
}) {
  const pathname = usePathname() ?? "/"
  return (
    <nav aria-label={label} className="mb-5 flex flex-wrap gap-1 border-b">
      {items.map((i) => {
        const active = isActive(pathname, i.href)
        return (
          <Link
            key={i.href}
            href={i.href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "-mb-px border-b-2 px-3 py-2 text-sm",
              active
                ? "border-primary text-foreground font-medium"
                : "text-muted-foreground border-transparent hover:text-foreground",
            )}
          >
            {i.label}
          </Link>
        )
      })}
    </nav>
  )
}
