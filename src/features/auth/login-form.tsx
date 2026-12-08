"use client"

import Link from "next/link"
import { useRouter, useSearchParams } from "next/navigation"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { z } from "zod"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Field } from "@/components/domain/field"
import { safeNext, useLogin } from "@/features/auth/hooks"
import { errorMessage } from "@/lib/api/client"

export const loginSchema = z.object({
  email: z.email("Informe um e-mail válido"),
  password: z.string().min(1, "Informe a senha"),
})

type FormValues = z.infer<typeof loginSchema>

export function LoginForm() {
  const router = useRouter()
  const params = useSearchParams()
  const login = useLogin()
  const form = useForm<FormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: "", password: "" },
  })
  const { errors } = form.formState

  function onSubmit(values: FormValues) {
    login.mutate(values, { onSuccess: () => router.replace(safeNext(params.get("next"))) })
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Entrar</CardTitle>
      </CardHeader>
      <CardContent>
        <form onSubmit={form.handleSubmit(onSubmit)} className="grid gap-4" noValidate>
          {login.error ? (
            <Alert variant="destructive">
              <AlertDescription>{errorMessage(login.error)}</AlertDescription>
            </Alert>
          ) : null}
          <Field label="E-mail" htmlFor="email" error={errors.email?.message}>
            <Input
              id="email"
              type="email"
              autoComplete="username"
              autoFocus
              {...form.register("email")}
            />
          </Field>
          <Field label="Senha" htmlFor="password" error={errors.password?.message}>
            <Input
              id="password"
              type="password"
              autoComplete="current-password"
              {...form.register("password")}
            />
          </Field>
          <Button type="submit" disabled={login.isPending} className="w-full">
            {login.isPending ? "Entrando..." : "Entrar"}
          </Button>
          <Link
            href="/esqueci-senha/"
            className="text-muted-foreground text-center text-sm hover:underline"
          >
            Esqueci minha senha
          </Link>
        </form>
      </CardContent>
    </Card>
  )
}
