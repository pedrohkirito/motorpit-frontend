"use client"

import Link from "next/link"
import { useState } from "react"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { z } from "zod"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Field } from "@/components/domain/field"
import { authApi } from "@/features/auth/api"
import { errorMessage } from "@/lib/api/client"

const schema = z.object({ email: z.email("Informe um e-mail válido") })

export function ForgotPasswordForm() {
  const [sent, setSent] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const form = useForm<z.infer<typeof schema>>({
    resolver: zodResolver(schema),
    defaultValues: { email: "" },
  })

  async function onSubmit({ email }: z.infer<typeof schema>) {
    setError(null)
    try {
      await authApi.forgotPassword(email)
      setSent(true)
    } catch (err) {
      setError(errorMessage(err))
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Esqueci minha senha</CardTitle>
        <CardDescription>Enviaremos um link para você criar uma nova senha.</CardDescription>
      </CardHeader>
      <CardContent className="grid gap-4">
        {sent ? (
          <Alert>
            <AlertDescription>
              Se este e-mail estiver cadastrado, você vai receber o link em alguns minutos. Confira
              também a caixa de spam.
            </AlertDescription>
          </Alert>
        ) : (
          <form onSubmit={form.handleSubmit(onSubmit)} className="grid gap-4" noValidate>
            {error ? (
              <Alert variant="destructive">
                <AlertDescription>{error}</AlertDescription>
              </Alert>
            ) : null}
            <Field label="E-mail" htmlFor="email" error={form.formState.errors.email?.message}>
              <Input id="email" type="email" autoComplete="username" {...form.register("email")} />
            </Field>
            <Button type="submit" disabled={form.formState.isSubmitting}>
              Enviar link
            </Button>
          </form>
        )}
        <Link href="/login/" className="text-muted-foreground text-center text-sm hover:underline">
          Voltar para o login
        </Link>
      </CardContent>
    </Card>
  )
}
