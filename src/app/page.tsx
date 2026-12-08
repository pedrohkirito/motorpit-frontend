"use client"

import { useEffect } from "react"
import { useRouter } from "next/navigation"

/** A raiz só redireciona para o painel (export estático não tem redirect no servidor). */
export default function RootPage() {
  const router = useRouter()
  useEffect(() => {
    router.replace("/inicio/")
  }, [router])
  return null
}
