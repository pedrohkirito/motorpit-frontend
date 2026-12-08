"use client"

import { useState } from "react"
import { toast } from "sonner"
import { Download, FileCode, Mail, XCircle } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Field } from "@/components/domain/field"
import { fiscalApi } from "@/features/fiscal/api"
import { useFiscalMutation } from "@/features/fiscal/hooks"
import { DOC_TYPE_LABELS, isValidJustification, type FiscalDocument } from "@/features/fiscal/types"
import { useCan } from "@/features/auth/hooks"
import { PERMISSIONS } from "@/lib/permissions"
import { newIdempotencyKey } from "@/lib/api/client"

/** PDF, XML, reenvio por e-mail e cancelamento com justificativa. */
export function DocumentActions({ doc }: { doc: FiscalDocument }) {
  const can = useCan()
  const [cancelling, setCancelling] = useState(false)
  const [mailing, setMailing] = useState(false)
  if (doc.status !== "AUTORIZADA" && doc.status !== "CANCELADA") return null
  return (
    <div className="flex flex-wrap gap-2">
      {doc.pdfUrl ? (
        <Button variant="outline" size="sm" asChild>
          <a href={doc.pdfUrl} target="_blank" rel="noreferrer">
            <Download /> PDF
          </a>
        </Button>
      ) : null}
      {doc.xmlUrl ? (
        <Button variant="outline" size="sm" asChild>
          <a href={doc.xmlUrl} target="_blank" rel="noreferrer">
            <FileCode /> XML
          </a>
        </Button>
      ) : null}
      {doc.status === "AUTORIZADA" ? (
        <>
          <Button variant="outline" size="sm" onClick={() => setMailing(true)}>
            <Mail /> Enviar por e-mail
          </Button>
          {can(PERMISSIONS.FISCAL_EMITIR) ? (
            <Button
              variant="ghost"
              size="sm"
              className="text-destructive"
              onClick={() => setCancelling(true)}
            >
              <XCircle /> Cancelar nota
            </Button>
          ) : null}
        </>
      ) : null}
      {cancelling ? <CancelDialog doc={doc} onClose={() => setCancelling(false)} /> : null}
      {mailing ? <MailDialog doc={doc} onClose={() => setMailing(false)} /> : null}
    </div>
  )
}

function CancelDialog({ doc, onClose }: { doc: FiscalDocument; onClose: () => void }) {
  const [text, setText] = useState("")
  const [key] = useState(newIdempotencyKey)
  const cancel = useFiscalMutation(() => fiscalApi.cancel(doc.id, text.trim(), key))
  const valid = isValidJustification(text)
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>
            Cancelar {DOC_TYPE_LABELS[doc.type]} nº {doc.number}
          </DialogTitle>
          <DialogDescription>
            O cancelamento é enviado à prefeitura/SEFAZ e não pode ser desfeito.
          </DialogDescription>
        </DialogHeader>
        <Field
          label="Justificativa"
          htmlFor="fc-just"
          hint={`Mínimo de 15 caracteres (${text.trim().length}/15).`}
        >
          <Textarea id="fc-just" rows={3} value={text} onChange={(e) => setText(e.target.value)} />
        </Field>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Voltar
          </Button>
          <Button
            variant="destructive"
            disabled={!valid || cancel.isPending}
            onClick={() =>
              cancel.mutate(undefined, {
                onSuccess: () => {
                  toast.success("Nota cancelada.")
                  onClose()
                },
              })
            }
          >
            Cancelar nota
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function MailDialog({ doc, onClose }: { doc: FiscalDocument; onClose: () => void }) {
  const [email, setEmail] = useState("")
  const send = useFiscalMutation(() => fiscalApi.resendEmail(doc.id, email.trim() || null))
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Enviar nota por e-mail</DialogTitle>
          <DialogDescription>Em branco, vai para o e-mail do cliente cadastrado.</DialogDescription>
        </DialogHeader>
        <Field label="Outro e-mail (opcional)" htmlFor="fm-email">
          <Input
            id="fm-email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </Field>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Voltar
          </Button>
          <Button
            disabled={send.isPending}
            onClick={() =>
              send.mutate(undefined, {
                onSuccess: () => {
                  toast.success("E-mail enviado.")
                  onClose()
                },
              })
            }
          >
            Enviar
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
