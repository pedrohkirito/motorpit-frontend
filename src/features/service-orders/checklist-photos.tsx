"use client"

import { useRef, useState } from "react"
import { toast } from "sonner"
import { Camera, Trash2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { cn } from "@/lib/utils"
import { ordersApi } from "@/features/service-orders/api"
import { useOrderMutation } from "@/features/service-orders/hooks"
import type {
  ChecklistStatus,
  OrderChecklistItem,
  ServiceOrder,
} from "@/features/service-orders/types"
import { compressImage, uploadFile } from "@/features/files/upload"
import { errorMessage } from "@/lib/api/client"

export const CHECKLIST_LABELS: Record<ChecklistStatus, string> = {
  OK: "OK",
  AVARIA: "Com avaria",
  NAO_VERIFICADO: "Não verificado",
}

const STATUS_STYLE: Record<ChecklistStatus, string> = {
  OK: "bg-emerald-600 text-white border-emerald-600",
  AVARIA: "bg-rose-600 text-white border-rose-600",
  NAO_VERIFICADO: "bg-slate-200 text-slate-800 border-slate-300",
}

export function Checklist({ order }: { order: ServiceOrder }) {
  const locked = order.status === "ENTREGUE" || order.status === "CANCELADO"
  const [items, setItems] = useState<OrderChecklistItem[]>(order.checklist)
  const [dirty, setDirty] = useState(false)
  const save = useOrderMutation(order.id, () =>
    ordersApi.saveChecklist(order.id, order.version, items),
  )
  const set = (id: string, p: Partial<OrderChecklistItem>) => {
    setItems((xs) => xs.map((x) => (x.id === id ? { ...x, ...p } : x)))
    setDirty(true)
  }
  return (
    <section className="grid gap-3">
      <h3 className="font-medium">Checklist de entrada</h3>
      <ul className="grid gap-2" aria-label="Checklist de entrada">
        {items.map((it) => (
          <li
            key={it.id}
            className="grid grid-cols-[1fr_auto_1fr] items-center gap-3 rounded-md border px-3 py-2"
          >
            <span className="text-sm">{it.label}</span>
            <div role="radiogroup" aria-label={it.label} className="flex gap-1">
              {(Object.keys(CHECKLIST_LABELS) as ChecklistStatus[]).map((s) => (
                <button
                  key={s}
                  type="button"
                  role="radio"
                  aria-checked={it.status === s}
                  disabled={locked}
                  onClick={() => set(it.id, { status: s })}
                  className={cn(
                    "rounded-md border px-2 py-1 text-xs disabled:opacity-60",
                    it.status === s ? STATUS_STYLE[s] : "bg-background hover:bg-muted",
                  )}
                >
                  {CHECKLIST_LABELS[s]}
                </button>
              ))}
            </div>
            <Input
              aria-label={`Observação: ${it.label}`}
              placeholder="Observação"
              disabled={locked}
              value={it.note ?? ""}
              onChange={(e) => set(it.id, { note: e.target.value || null })}
            />
          </li>
        ))}
      </ul>
      {!locked ? (
        <div>
          <Button
            disabled={!dirty || save.isPending}
            onClick={() =>
              save.mutate(undefined, {
                onSuccess: () => (setDirty(false), toast.success("Checklist salvo.")),
              })
            }
          >
            Salvar checklist
          </Button>
        </div>
      ) : null}
    </section>
  )
}

export function Photos({ order }: { order: ServiceOrder }) {
  const fileRef = useRef<HTMLInputElement>(null)
  const [caption, setCaption] = useState("")
  const [uploading, setUploading] = useState(false)
  const add = useOrderMutation(order.id, (p: { fileKey: string; caption: string | null }) =>
    ordersApi.addPhoto(order.id, p.fileKey, p.caption),
  )
  const remove = useOrderMutation(order.id, (photoId: string) =>
    ordersApi.removePhoto(order.id, photoId),
  )

  async function onFiles(files: FileList | null) {
    if (!files?.length) return
    setUploading(true)
    try {
      for (const file of Array.from(files)) {
        const compressed = await compressImage(file).catch(() => file)
        const fileKey = await uploadFile(compressed, "os_photo", { osId: order.id })
        await add.mutateAsync({ fileKey, caption: caption.trim() || null })
      }
      setCaption("")
      toast.success("Foto anexada.")
    } catch (e) {
      toast.error(errorMessage(e))
    } finally {
      setUploading(false)
      if (fileRef.current) fileRef.current.value = ""
    }
  }

  return (
    <section className="grid gap-3">
      <h3 className="font-medium">Fotos</h3>
      <div className="flex flex-wrap items-center gap-2">
        <Input
          aria-label="Legenda da foto"
          placeholder="Legenda (ex.: risco na porta)"
          className="max-w-xs"
          value={caption}
          onChange={(e) => setCaption(e.target.value)}
        />
        <input
          ref={fileRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          multiple
          aria-label="Anexar fotos"
          className="hidden"
          onChange={(e) => void onFiles(e.target.files)}
        />
        <Button variant="outline" disabled={uploading} onClick={() => fileRef.current?.click()}>
          <Camera /> {uploading ? "Enviando..." : "Anexar fotos"}
        </Button>
      </div>
      {order.photos.length === 0 ? (
        <p className="text-muted-foreground text-sm">Nenhuma foto.</p>
      ) : (
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4" aria-label="Fotos da OS">
          {order.photos.map((p) => (
            <li key={p.id} className="overflow-hidden rounded-md border">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={p.url}
                alt={p.caption ?? "Foto do veículo"}
                className="aspect-video w-full object-cover"
              />
              <div className="flex items-center justify-between gap-2 p-2 text-xs">
                <span className="truncate">{p.caption ?? "Sem legenda"}</span>
                <Button
                  variant="ghost"
                  size="icon-sm"
                  aria-label="Remover foto"
                  onClick={() => remove.mutate(p.id)}
                >
                  <Trash2 />
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
