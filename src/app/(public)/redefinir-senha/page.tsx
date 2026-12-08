import { Suspense } from "react"
import { ResetPasswordForm } from "@/features/auth/reset-password-form"

export const metadata = { title: "Criar nova senha" }

export default function RedefinirSenhaPage() {
  return (
    <Suspense>
      <ResetPasswordForm />
    </Suspense>
  )
}
