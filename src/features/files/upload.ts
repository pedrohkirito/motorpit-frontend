import { apiFetch } from "@/lib/api/client"
import type { PresignInput, PresignResult } from "@/features/settings/types"

export const MAX_UPLOAD_BYTES = 8 * 1024 * 1024
export const ACCEPTED_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"]

/**
 * Upload por URL pré-assinada (plano técnico 3.8): pede a URL à API, faz PUT
 * direto no S3 e devolve o `fileKey` para registrar no recurso.
 */
export async function uploadFile(
  file: Blob,
  purpose: PresignInput["purpose"],
  extra: Partial<PresignInput> = {},
): Promise<string> {
  if (file.size > MAX_UPLOAD_BYTES) throw new Error("Arquivo maior que 8 MB.")
  const contentType = file.type || "application/octet-stream"
  const presign = await apiFetch<PresignResult>("/v1/files/presign", {
    method: "POST",
    body: { purpose, contentType, sizeBytes: file.size, ...extra },
  })
  const res = await fetch(presign.uploadUrl, {
    method: "PUT",
    body: file,
    headers: { "Content-Type": contentType, ...presign.headers },
  })
  if (!res.ok) throw new Error("Falha ao enviar o arquivo. Tente novamente.")
  return presign.fileKey
}

/** Reduz a foto no navegador (lado maior 1600 px) antes de enviar. */
export async function compressImage(file: File): Promise<File> {
  if (!ACCEPTED_IMAGE_TYPES.includes(file.type))
    throw new Error("Use uma imagem JPEG, PNG ou WebP.")
  const { default: imageCompression } = await import("browser-image-compression")
  return imageCompression(file, {
    maxWidthOrHeight: 1600,
    maxSizeMB: 0.6,
    useWebWorker: true,
    fileType: "image/jpeg",
  })
}
