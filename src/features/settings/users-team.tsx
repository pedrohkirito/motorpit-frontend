"use client"

import { useState } from "react"
import { useForm, Controller } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { z } from "zod"
import { toast } from "sonner"
import { Plus } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Field } from "@/components/domain/field"
import { DataTable } from "@/components/domain/data-table"
import { ActiveBadge } from "@/components/domain/active-badge"
import { ErrorState } from "@/components/domain/states"
import { settingsApi } from "@/features/settings/api"
import {
  settingsKeys,
  useInvalidatingMutation,
  useTeamMembers,
  useUsers,
} from "@/features/settings/hooks"
import type { TeamMember, User } from "@/features/settings/types"
import { ROLE_LABELS, type Role } from "@/lib/permissions"
import { errorMessage } from "@/lib/api/client"
import { useSession } from "@/features/auth/hooks"

export const userSchema = (creating: boolean) =>
  z.object({
    name: z.string().trim().min(2, "Informe o nome"),
    email: z.email("E-mail inválido"),
    role: z.enum(["ADMIN", "ATENDENTE"]),
    password: creating
      ? z.string().min(8, "Senha inicial com pelo menos 8 caracteres")
      : z.string().optional(),
  })

type UserForm = z.infer<ReturnType<typeof userSchema>>

function UserDialog({
  user,
  open,
  onOpenChange,
}: {
  user: User | null
  open: boolean
  onOpenChange: (o: boolean) => void
}) {
  const creating = !user
  const form = useForm<UserForm>({
    resolver: zodResolver(userSchema(creating)),
    values: {
      name: user?.name ?? "",
      email: user?.email ?? "",
      role: user?.role ?? "ATENDENTE",
      password: "",
    },
  })
  const keys = [settingsKeys.users]
  const create = useInvalidatingMutation(settingsApi.createUser, keys)
  const update = useInvalidatingMutation(
    (v: UserForm) => settingsApi.updateUser(user!.id, { name: v.name, role: v.role }),
    keys,
  )
  const { errors } = form.formState

  function onSubmit(v: UserForm) {
    const done = {
      onSuccess: () => {
        toast.success(creating ? "Usuário criado." : "Usuário atualizado.")
        onOpenChange(false)
      },
      onError: (e: unknown) => toast.error(errorMessage(e)),
    }
    if (creating)
      create.mutate(
        { name: v.name, email: v.email, role: v.role, password: v.password ?? "" },
        done,
      )
    else update.mutate(v, done)
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{creating ? "Novo usuário" : "Editar usuário"}</DialogTitle>
        </DialogHeader>
        <form
          id="user-form"
          onSubmit={form.handleSubmit(onSubmit)}
          className="grid gap-3"
          noValidate
        >
          <Field label="Nome" htmlFor="user-name" error={errors.name?.message}>
            <Input id="user-name" {...form.register("name")} />
          </Field>
          <Field label="E-mail (login)" htmlFor="user-email" error={errors.email?.message}>
            <Input id="user-email" type="email" disabled={!creating} {...form.register("email")} />
          </Field>
          <Field label="Perfil" htmlFor="user-role">
            <Controller
              control={form.control}
              name="role"
              render={({ field }) => (
                <Select value={field.value} onValueChange={(v) => field.onChange(v as Role)}>
                  <SelectTrigger id="user-role" className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="ATENDENTE">Atendente</SelectItem>
                    <SelectItem value="ADMIN">Administrador</SelectItem>
                  </SelectContent>
                </Select>
              )}
            />
          </Field>
          {creating ? (
            <Field
              label="Senha inicial"
              htmlFor="user-password"
              error={errors.password?.message}
              hint="A pessoa pode trocar depois em “Alterar senha”."
            >
              <Input
                id="user-password"
                type="password"
                autoComplete="new-password"
                {...form.register("password")}
              />
            </Field>
          ) : null}
        </form>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancelar
          </Button>
          <Button type="submit" form="user-form" disabled={create.isPending || update.isPending}>
            Salvar
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

const memberSchema = z.object({
  name: z.string().trim().min(2, "Informe o nome"),
  role: z.string().trim().min(2, "Informe a função"),
})
type MemberForm = z.infer<typeof memberSchema>

function MemberDialog({
  member,
  open,
  onOpenChange,
}: {
  member: TeamMember | null
  open: boolean
  onOpenChange: (o: boolean) => void
}) {
  const form = useForm<MemberForm>({
    resolver: zodResolver(memberSchema),
    values: { name: member?.name ?? "", role: member?.role ?? "Mecânico" },
  })
  const keys = [settingsKeys.team]
  const save = useInvalidatingMutation(
    (v: MemberForm) =>
      member ? settingsApi.updateTeamMember(member.id, v) : settingsApi.createTeamMember(v),
    keys,
  )
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{member ? "Editar membro da equipe" : "Novo membro da equipe"}</DialogTitle>
        </DialogHeader>
        <form
          id="member-form"
          className="grid gap-3"
          noValidate
          onSubmit={form.handleSubmit((v) =>
            save.mutate(v, {
              onSuccess: () => {
                toast.success("Equipe atualizada.")
                onOpenChange(false)
              },
              onError: (e) => toast.error(errorMessage(e)),
            }),
          )}
        >
          <Field label="Nome" htmlFor="member-name" error={form.formState.errors.name?.message}>
            <Input id="member-name" {...form.register("name")} />
          </Field>
          <Field label="Função" htmlFor="member-role" error={form.formState.errors.role?.message}>
            <Input id="member-role" {...form.register("role")} />
          </Field>
        </form>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancelar
          </Button>
          <Button type="submit" form="member-form" disabled={save.isPending}>
            Salvar
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

export function UsersAndTeam() {
  const users = useUsers()
  const team = useTeamMembers()
  const { data: session } = useSession()
  const [editingUser, setEditingUser] = useState<User | null | undefined>(undefined)
  const [editingMember, setEditingMember] = useState<TeamMember | null | undefined>(undefined)
  const toggleUser = useInvalidatingMutation(
    (u: User) => (u.active ? settingsApi.deactivateUser(u.id) : settingsApi.activateUser(u.id)),
    [settingsKeys.users],
  )
  const toggleMember = useInvalidatingMutation(
    (m: TeamMember) => settingsApi.updateTeamMember(m.id, { active: !m.active }),
    [settingsKeys.team],
  )
  const onErr = { onError: (e: unknown) => toast.error(errorMessage(e)) }

  return (
    <div className="grid gap-8">
      <section>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-semibold">Usuários (com acesso ao sistema)</h2>
          <Button onClick={() => setEditingUser(null)}>
            <Plus /> Novo usuário
          </Button>
        </div>
        {users.error ? <ErrorState error={users.error} /> : null}
        <DataTable
          aria-label="Usuários"
          rows={users.data?.data}
          loading={users.isPending}
          rowKey={(u) => u.id}
          columns={[
            { key: "name", header: "Nome", cell: (u) => u.name },
            { key: "email", header: "E-mail", cell: (u) => u.email },
            { key: "role", header: "Perfil", cell: (u) => ROLE_LABELS[u.role] },
            { key: "active", header: "Situação", cell: (u) => <ActiveBadge active={u.active} /> },
            {
              key: "actions",
              header: "",
              align: "right",
              cell: (u) => (
                <div className="flex justify-end gap-1">
                  <Button variant="ghost" size="sm" onClick={() => setEditingUser(u)}>
                    Editar
                  </Button>
                  {u.id !== session?.user.id ? (
                    <Button variant="ghost" size="sm" onClick={() => toggleUser.mutate(u, onErr)}>
                      {u.active ? "Desativar" : "Ativar"}
                    </Button>
                  ) : null}
                </div>
              ),
            },
          ]}
        />
      </section>
      <section>
        <div className="mb-3 flex items-center justify-between">
          <div>
            <h2 className="font-semibold">Equipe sem acesso (mecânicos)</h2>
            <p className="text-muted-foreground text-sm">Aparecem como responsáveis nas OS.</p>
          </div>
          <Button variant="outline" onClick={() => setEditingMember(null)}>
            <Plus /> Novo membro da equipe
          </Button>
        </div>
        {team.error ? <ErrorState error={team.error} /> : null}
        <DataTable
          aria-label="Equipe"
          rows={team.data?.data}
          loading={team.isPending}
          rowKey={(m) => m.id}
          columns={[
            { key: "name", header: "Nome", cell: (m) => m.name },
            { key: "role", header: "Função", cell: (m) => m.role },
            {
              key: "access",
              header: "Perfil",
              cell: () => <span className="text-muted-foreground">Sem acesso</span>,
            },
            { key: "active", header: "Situação", cell: (m) => <ActiveBadge active={m.active} /> },
            {
              key: "actions",
              header: "",
              align: "right",
              cell: (m) => (
                <div className="flex justify-end gap-1">
                  <Button variant="ghost" size="sm" onClick={() => setEditingMember(m)}>
                    Editar
                  </Button>
                  <Button variant="ghost" size="sm" onClick={() => toggleMember.mutate(m, onErr)}>
                    {m.active ? "Desativar" : "Ativar"}
                  </Button>
                </div>
              ),
            },
          ]}
        />
      </section>
      <UserDialog
        user={editingUser ?? null}
        open={editingUser !== undefined}
        onOpenChange={(o) => !o && setEditingUser(undefined)}
      />
      <MemberDialog
        member={editingMember ?? null}
        open={editingMember !== undefined}
        onOpenChange={(o) => !o && setEditingMember(undefined)}
      />
    </div>
  )
}
