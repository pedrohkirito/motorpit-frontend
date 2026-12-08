"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { ChevronDown, KeyRound, LogOut } from "lucide-react"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { useLogout, useSession } from "@/features/auth/hooks"
import { ChangePasswordDialog } from "@/features/auth/change-password-dialog"
import { ROLE_LABELS } from "@/lib/permissions"

export function UserMenu() {
  const { data: session } = useSession()
  const logout = useLogout()
  const router = useRouter()
  const [changing, setChanging] = useState(false)
  if (!session) return null

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" aria-label="Menu do usuário" className="gap-2">
            <span className="bg-primary/15 text-primary flex size-7 items-center justify-center rounded-full text-xs font-semibold">
              {session.user.name.slice(0, 1).toUpperCase()}
            </span>
            <span className="text-left leading-tight">
              <span className="block text-sm">{session.user.name}</span>
              <span className="text-muted-foreground block text-[11px]">
                {ROLE_LABELS[session.role]}
              </span>
            </span>
            <ChevronDown className="size-4 opacity-60" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-56">
          <DropdownMenuLabel className="truncate">{session.user.email}</DropdownMenuLabel>
          <DropdownMenuSeparator />
          <DropdownMenuItem onSelect={() => setChanging(true)}>
            <KeyRound /> Alterar senha
          </DropdownMenuItem>
          <DropdownMenuItem
            onSelect={() =>
              logout.mutate(undefined, {
                onSettled: () => router.replace("/login/"),
              })
            }
          >
            <LogOut /> Sair
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <ChangePasswordDialog open={changing} onOpenChange={setChanging} />
    </>
  )
}
