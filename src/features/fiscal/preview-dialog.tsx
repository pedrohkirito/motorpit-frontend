"use client"

import { useState } from "react"
import { toast } from "sonner"
import { AlertTriangle } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Alert, AlertDescription } from "@/components/ui/alert"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  Table,
  TableBody,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { LoadingState, ErrorState } from "@/components/domain/states"
import { fiscalApi } from "@/features/fiscal/api"
import { useFiscalMutation, useFiscalPreview } from "@/features/fiscal/hooks"
import { DOC_TYPE_LABELS, type FiscalDocType } from "@/features/fiscal/types"
import { newIdempotencyKey } from "@/lib/api/client"
import { formatCpfCnpj, formatNumber } from "@/lib/format"
import { formatCents } from "@/lib/money"

/** Espelho da nota: confere dados e pendências antes de emitir. */
export function PreviewDialog({
  orderId,
  type,
  onClose,
}: {
  orderId: string
  type: FiscalDocType
  onClose: () => void
}) {
  const { data: p, isPending, error } = useFiscalPreview(orderId, type, true)
  const [key] = useState(newIdempotencyKey)
  const emit = useFiscalMutation(() => fiscalApi.emit(orderId, type, key))
  const blocked = !p || p.problems.length > 0

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>Pré-visualizar {DOC_TYPE_LABELS[type]}</DialogTitle>
          <DialogDescription>
            {p?.environment === "HOMOLOGACAO"
              ? "Ambiente de homologação: a nota não tem valor fiscal."
              : "Ambiente de produção: a nota terá valor fiscal."}
          </DialogDescription>
        </DialogHeader>
        {isPending ? <LoadingState /> : null}
        {error ? <ErrorState error={error} /> : null}
        {p ? (
          <div className="grid max-h-[60vh] gap-3 overflow-y-auto text-sm">
            {p.problems.length ? (
              <Alert variant="destructive">
                <AlertTriangle />
                <AlertDescription>
                  <p className="font-medium">Corrija antes de emitir:</p>
                  <ul aria-label="Pendências" className="list-disc pl-4">
                    {p.problems.map((x) => (
                      <li key={x.field + x.message}>{x.message}</li>
                    ))}
                  </ul>
                </AlertDescription>
              </Alert>
            ) : null}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <div className="text-muted-foreground text-xs">Emitente</div>
                <div>{p.issuer.name}</div>
                <div>{formatCpfCnpj(p.issuer.cnpj) || "—"}</div>
              </div>
              <div>
                <div className="text-muted-foreground text-xs">Destinatário</div>
                <div>{p.recipient.name}</div>
                <div>{formatCpfCnpj(p.recipient.document) || "Sem CPF/CNPJ"}</div>
                <div className="text-muted-foreground">{p.recipient.address ?? "Sem endereço"}</div>
              </div>
            </div>
            <Table aria-label="Itens da nota">
              <TableHeader>
                <TableRow>
                  <TableHead>Descrição</TableHead>
                  <TableHead>{type === "NFE" ? "NCM / CFOP" : "Código"}</TableHead>
                  <TableHead className="text-right">Qtd.</TableHead>
                  <TableHead className="text-right">Unitário</TableHead>
                  <TableHead className="text-right">Total</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {p.items.map((i, idx) => (
                  <TableRow key={idx}>
                    <TableCell>{i.description}</TableCell>
                    <TableCell className="font-mono text-xs">
                      {type === "NFE"
                        ? `${i.ncm ?? "—"} / ${i.cfop ?? "—"}`
                        : (p.serviceCode ?? "—")}
                    </TableCell>
                    <TableCell className="text-right">{formatNumber(i.quantity)}</TableCell>
                    <TableCell className="text-right">{formatCents(i.unitPriceCents)}</TableCell>
                    <TableCell className="text-right">{formatCents(i.totalCents)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
              <TableFooter>
                <TableRow>
                  <TableCell colSpan={4} className="text-right font-semibold">
                    Total da nota
                  </TableCell>
                  <TableCell className="text-right font-semibold" data-testid="preview-total">
                    {formatCents(p.totalCents)}
                  </TableCell>
                </TableRow>
              </TableFooter>
            </Table>
            {p.taxes.issCents != null ? (
              <p className="text-muted-foreground">ISS estimado: {formatCents(p.taxes.issCents)}</p>
            ) : null}
          </div>
        ) : null}
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Voltar
          </Button>
          <Button
            disabled={blocked || emit.isPending}
            onClick={() =>
              emit.mutate(undefined, {
                onSuccess: () => {
                  toast.success("Nota enviada. Acompanhe o status na OS.")
                  onClose()
                },
              })
            }
          >
            Emitir {type === "NFE" ? "NF-e" : "NFS-e"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
