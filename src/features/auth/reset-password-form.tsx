"use client"

import Link from "next/link"
import { useState } from "react"
import { useSearchParams } from "next/navigation"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { z } from "zod"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Field } from "@/components/domain/field"
import { authApi } from "@/features/auth/api"
import { errorMessage } from "@/lib/api/client"

export const resetSchema = z
  .object({
    password: z.string().min(8, "A senha precisa ter pelo menos 8 caracteres"),
    confirm: z.string(),
  })
  .refine((v) => v.password === v.confirm, { path: ["confirm"], message: "As senhas não conferem" })

export function ResetPasswordForm() {
  const token = useSearchParams().get("token") ?? ""
  const [done, setDone] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const form = useForm<z.infer<typeof resetSchema>>({
    resolver: zodResolver(resetSchema),
    defaultValues: { password: "", confirm: "" },
  })
  const { errors } = form.formState

  async function onSubmit(values: z.infer<typeof resetSchema>) {
    setError(null)
    try {
      await authApi.resetPassword(token, values.password)
      setDone(true)
    } catch (err) {
      setError(errorMessage(err))
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Criar nova senha</CardTitle>
      </CardHeader>
      <CardContent className="grid gap-4">
        {!token ? (
          <Alert variant="destructive">
            <AlertDescription>
              Link inválido. Peça um novo em “Esqueci minha senha”.
            </AlertDescription>
          </Alert>
        ) : done ? (
          <Alert>
            <AlertDescription>
              Senha alterada. Você já pode entrar com a nova senha.
            </AlertDescription>
          </Alert>
        ) : (
          <form onSubmit={form.handleSubmit(onSubmit)} className="grid gap-4" noValidate>
            {error ? (
              <Alert variant="destructive">
                <AlertDescription>{error}</AlertDescription>
              </Alert>
            ) : null}
            <Field label="Nova senha" htmlFor="password" error={errors.password?.message}>
              <Input
                id="password"
                type="password"
                autoComplete="new-password"
                {...form.register("password")}
              />
            </Field>
            <Field label="Confirmar senha" htmlFor="confirm" error={errors.confirm?.message}>
              <Input
                id="confirm"
                type="password"
                autoComplete="new-password"
                {...form.register("confirm")}
              />
            </Field>
            <Button type="submit" disabled={form.formState.isSubmitting}>
              Salvar nova senha
            </Button>
          </form>
        )}
        <Link href="/login/" className="text-muted-foreground text-center text-sm hover:underline">
          Ir para o login
        </Link>
      </CardContent>
    </Card>
  )
}
