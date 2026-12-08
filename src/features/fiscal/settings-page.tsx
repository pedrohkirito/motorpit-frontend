"use client"

import { useState } from "react"
import { toast } from "sonner"
import { CheckCircle2, Upload } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Checkbox } from "@/components/ui/checkbox"
import { Label } from "@/components/ui/label"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { PageHeader } from "@/components/domain/page-header"
import { Field } from "@/components/domain/field"
import { LoadingState, ErrorState } from "@/components/domain/states"
import { fiscalApi } from "@/features/fiscal/api"
import { useFiscalMutation, useFiscalSettings } from "@/features/fiscal/hooks"
import { CertificateAlert } from "@/features/fiscal/certificate-alert"
import {
  REGIME_LABELS,
  type FiscalSettings,
  type FiscalSettingsInput,
  type TaxRegime,
} from "@/features/fiscal/types"
import { formatDate, onlyDigits } from "@/lib/format"

export function settingsToInput(s: FiscalSettings): FiscalSettingsInput {
  const { tokens: _t, certificate: _c, ...rest } = s
  return rest
}

/** Valida o formulário; devolve mensagens por campo. */
export function validateFiscalSettings(v: FiscalSettingsInput): Record<string, string> {
  const e: Record<string, string> = {}
  if (!(v.nfeSeries >= 0)) e.nfeSeries = "Série inválida"
  if (!(v.nfeNextNumber >= 1)) e.nfeNextNumber = "Número inválido"
  if (!(v.nfseNextNumber >= 1)) e.nfseNextNumber = "Número inválido"
  if (v.issRateBp < 0 || v.issRateBp > 500) e.issRateBp = "ISS entre 0% e 5%"
  if (v.accountantEmail && !/^\S+@\S+\.\S+$/.test(v.accountantEmail))
    e.accountantEmail = "E-mail inválido"
  if (v.environment === "PRODUCAO" && v.regime && !v.serviceCode)
    e.serviceCode = "Obrigatório em produção"
  return e
}

/** Lê o arquivo .pfx como base64 (sem o prefixo data:). */
export function fileToBase64(file: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader()
    r.onload = () => resolve(String(r.result).split(",")[1] ?? "")
    r.onerror = () => reject(new Error("Não foi possível ler o arquivo."))
    r.readAsDataURL(file)
  })
}

export function FiscalSettingsPage() {
  const { data, isPending, error } = useFiscalSettings()
  if (isPending) return <LoadingState />
  if (error) return <ErrorState error={error} />
  return <SettingsForm key={JSON.stringify(data)} settings={data} />
}

function SettingsForm({ settings }: { settings: FiscalSettings }) {
  const [v, setV] = useState<FiscalSettingsInput>(settingsToInput(settings))
  const [certFile, setCertFile] = useState<File | null>(null)
  const [certPassword, setCertPassword] = useState("")
  const [submitted, setSubmitted] = useState(false)
  const save = useFiscalMutation((input: FiscalSettingsInput) => fiscalApi.saveSettings(input))
  const upload = useFiscalMutation(async () =>
    fiscalApi.uploadCertificate({
      fileBase64: await fileToBase64(certFile!),
      password: certPassword,
    }),
  )
  const errors = submitted ? validateFiscalSettings(v) : {}
  const set = <K extends keyof FiscalSettingsInput>(k: K, value: FiscalSettingsInput[K]) =>
    setV((s) => ({ ...s, [k]: value }))
  const num = (
    k: "nfeSeries" | "nfeNextNumber" | "nfseSeries" | "nfseNextNumber",
    label: string,
  ) => (
    <Field label={label} htmlFor={`fs-${k}`} error={errors[k]}>
      <Input
        id={`fs-${k}`}
        inputMode="numeric"
        value={String(v[k])}
        onChange={(e) => set(k, Number(onlyDigits(e.target.value) || 0))}
      />
    </Field>
  )
  const text = (
    k: "stateRegistration" | "municipalRegistration" | "cnae" | "serviceCode" | "accountantEmail",
    label: string,
    hint?: string,
  ) => (
    <Field label={label} htmlFor={`fs-${k}`} error={errors[k]} hint={hint}>
      <Input id={`fs-${k}`} value={v[k] ?? ""} onChange={(e) => set(k, e.target.value || null)} />
    </Field>
  )

  return (
    <>
      <PageHeader
        title="Configuração fiscal"
        description="Dados para emitir NF-e e NFS-e pela Focus NFe. Confira com o contador."
      />
      <CertificateAlert />
      <div className="grid max-w-4xl gap-4">
        <Card>
          <CardHeader>
            <CardTitle>1. Dados da empresa</CardTitle>
          </CardHeader>
          <CardContent className="grid grid-cols-3 gap-3">
            <Field label="Regime tributário" htmlFor="fs-regime">
              <Select value={v.regime} onValueChange={(x) => set("regime", x as TaxRegime)}>
                <SelectTrigger id="fs-regime" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {Object.entries(REGIME_LABELS).map(([k, l]) => (
                    <SelectItem key={k} value={k}>
                      {l}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
            {text("stateRegistration", "Inscrição estadual")}
            {text("municipalRegistration", "Inscrição municipal")}
            {text("cnae", "CNAE principal")}
            {text("accountantEmail", "E-mail do contador", "Recebe cópia das notas.")}
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>2. Numeração e serviços</CardTitle>
          </CardHeader>
          <CardContent className="grid grid-cols-4 gap-3">
            {num("nfeSeries", "Série da NF-e")}
            {num("nfeNextNumber", "Próximo nº NF-e")}
            {num("nfseSeries", "Série da NFS-e")}
            {num("nfseNextNumber", "Próximo nº NFS-e")}
            {text("serviceCode", "Código do serviço (LC 116)", "Ex.: 14.01")}
            <Field label="Alíquota de ISS (%)" htmlFor="fs-iss" error={errors.issRateBp}>
              <Input
                id="fs-iss"
                inputMode="decimal"
                value={String(v.issRateBp / 100).replace(".", ",")}
                onChange={(e) =>
                  set("issRateBp", Math.round(Number(e.target.value.replace(",", ".")) * 100) || 0)
                }
              />
            </Field>
            <Field label="NFS-e" htmlFor="fs-mode" className="col-span-2">
              <Select
                value={v.nfseMode}
                onValueChange={(x) => set("nfseMode", x as FiscalSettings["nfseMode"])}
              >
                <SelectTrigger id="fs-mode" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="MUNICIPAL">Padrão da prefeitura</SelectItem>
                  <SelectItem value="NACIONAL">NFS-e Nacional</SelectItem>
                </SelectContent>
              </Select>
            </Field>
            <div className="col-span-4 flex items-center gap-2">
              <Checkbox
                id="fs-before"
                checked={v.allowBeforeDelivery}
                onCheckedChange={(c) => set("allowBeforeDelivery", c === true)}
              />
              <Label htmlFor="fs-before">
                Permitir emitir com a OS em &quot;Pronto&quot; (antes da entrega)
              </Label>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>3. Ambiente e tokens da Focus NFe</CardTitle>
          </CardHeader>
          <CardContent className="grid grid-cols-3 gap-3">
            <Field label="Ambiente" htmlFor="fs-env">
              <Select
                value={v.environment}
                onValueChange={(x) => set("environment", x as FiscalSettings["environment"])}
              >
                <SelectTrigger id="fs-env" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="HOMOLOGACAO">Homologação (testes)</SelectItem>
                  <SelectItem value="PRODUCAO">Produção</SelectItem>
                </SelectContent>
              </Select>
            </Field>
            {(["Homologacao", "Producao"] as const).map((env) => {
              const k = `token${env}` as const
              const configured = settings.tokens[env === "Homologacao" ? "homologacao" : "producao"]
              return (
                <Field
                  key={env}
                  label={`Token de ${env === "Homologacao" ? "homologação" : "produção"}`}
                  htmlFor={`fs-${k}`}
                  hint={configured ? "Configurado. Preencha só para trocar." : "Não configurado."}
                >
                  <Input
                    id={`fs-${k}`}
                    type="password"
                    autoComplete="off"
                    value={v[k] ?? ""}
                    onChange={(e) => set(k, e.target.value || undefined)}
                  />
                </Field>
              )
            })}
            <div className="col-span-3">
              <Button
                disabled={save.isPending}
                onClick={() => {
                  setSubmitted(true)
                  if (Object.keys(validateFiscalSettings(v)).length) return
                  save.mutate(v, { onSuccess: () => toast.success("Configuração fiscal salva.") })
                }}
              >
                Salvar configuração
              </Button>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>4. Certificado digital A1</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-3">
            {settings.certificate.validUntil ? (
              <p className="flex items-center gap-2 text-sm">
                <CheckCircle2 className="size-4 text-emerald-600" />
                {settings.certificate.subject} · válido até{" "}
                <strong>{formatDate(settings.certificate.validUntil)}</strong>
              </p>
            ) : (
              <p className="text-muted-foreground text-sm">Nenhum certificado enviado.</p>
            )}
            <div className="grid grid-cols-3 items-end gap-3">
              <Field label="Arquivo .pfx / .p12" htmlFor="fs-cert" className="col-span-1">
                <Input
                  id="fs-cert"
                  type="file"
                  accept=".pfx,.p12,application/x-pkcs12"
                  onChange={(e) => setCertFile(e.target.files?.[0] ?? null)}
                />
              </Field>
              <Field label="Senha do certificado" htmlFor="fs-cert-pass">
                <Input
                  id="fs-cert-pass"
                  type="password"
                  autoComplete="off"
                  value={certPassword}
                  onChange={(e) => setCertPassword(e.target.value)}
                />
              </Field>
              <Button
                variant="outline"
                disabled={!certFile || !certPassword || upload.isPending}
                onClick={() =>
                  upload.mutate(undefined, {
                    onSuccess: () => {
                      toast.success("Certificado enviado à Focus NFe.")
                      setCertPassword("")
                    },
                  })
                }
              >
                <Upload /> Enviar certificado
              </Button>
            </div>
            <p className="text-muted-foreground text-xs">
              O certificado e a senha vão direto para a Focus NFe; o MotorPit guarda só a validade.
            </p>
          </CardContent>
        </Card>
      </div>
    </>
  )
}
