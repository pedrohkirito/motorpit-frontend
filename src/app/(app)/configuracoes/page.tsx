"use client"

import { useEffect } from "react"
import { useRouter } from "next/navigation"

export default function ConfiguracoesIndex() {
  const router = useRouter()
  useEffect(() => router.replace("/configuracoes/oficina/"), [router])
  return null
}
