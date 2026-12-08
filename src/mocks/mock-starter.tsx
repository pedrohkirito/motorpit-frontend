"use client"

import { useEffect } from "react"
import { worker } from "@/mocks/browser"

/** Carregado só no navegador (next/dynamic com ssr: false) e só no modo mock. */
export default function MockStarter({ onReady }: { onReady: () => void }) {
  useEffect(() => {
    let active = true
    void worker.start({ onUnhandledFrame: "bypass", quiet: true }).then(() => {
      if (active) onReady()
    })
    return () => {
      active = false
    }
  }, [onReady])
  return null
}
