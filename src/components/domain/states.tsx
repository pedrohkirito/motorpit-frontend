import type { ReactNode } from "react"
import { AlertCircle, Loader2, Lock } from "lucide-react"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { errorMessage } from "@/lib/api/client"

export function LoadingState({ label = "Carregando..." }: { label?: string }) {
  return (
    <div className="text-muted-foreground flex items-center gap-2 py-10 text-sm" role="status">
      <Loader2 className="size-4 animate-spin" /> {label}
    </div>
  )
}

export function ErrorState({
  error,
  title = "Não foi possível carregar",
}: {
  error: unknown
  title?: string
}) {
  return (
    <Alert variant="destructive">
      <AlertCircle />
      <AlertTitle>{title}</AlertTitle>
      <AlertDescription>{errorMessage(error)}</AlertDescription>
    </Alert>
  )
}

export function ForbiddenState({ children }: { children?: ReactNode }) {
  return (
    <Alert>
      <Lock />
      <AlertTitle>Sem permissão</AlertTitle>
      <AlertDescription>
        {children ?? "Esta área é exclusiva do Administrador da oficina."}
      </AlertDescription>
    </Alert>
  )
}
