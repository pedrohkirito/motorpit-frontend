"use client"

import Link from "next/link"
import { AlertTriangle } from "lucide-react"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { useFiscalSettings } from "@/features/fiscal/hooks"
import { certificateDaysLeft } from "@/features/fiscal/types"
import { useCan } from "@/features/auth/hooks"
import { PERMISSIONS } from "@/lib/permissions"
import { formatDate, todayISO } from "@/lib/format"

/** Aviso de certificado A1 vencendo (30 dias) ou vencido. */
export function CertificateAlert() {
  const can = useCan()
  const allowed = can(PERMISSIONS.FISCAL_CONFIGURAR) || can(PERMISSIONS.FISCAL_EMITIR)
  const { data } = useFiscalSettings(allowed)
  const validUntil = data?.certificate.validUntil ?? null
  const days = certificateDaysLeft(validUntil, todayISO())
  if (days === null || days > 30) return null
  return (
    <Alert variant={days < 0 ? "destructive" : "default"} className="mb-4">
      <AlertTriangle />
      <AlertDescription>
        {days < 0
          ? `O certificado digital venceu em ${formatDate(validUntil)}. Nenhuma nota será autorizada até trocar.`
          : `O certificado digital vence em ${days} dia(s) (${formatDate(validUntil)}).`}{" "}
        {can(PERMISSIONS.FISCAL_CONFIGURAR) ? (
          <Link href="/fiscal/configuracoes/" className="underline">
            Enviar novo certificado
          </Link>
        ) : (
          "Avise o responsável."
        )}
      </AlertDescription>
    </Alert>
  )
}
