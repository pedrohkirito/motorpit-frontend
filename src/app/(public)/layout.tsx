import type { ReactNode } from "react"
import { Wrench } from "lucide-react"

export default function PublicLayout({ children }: { children: ReactNode }) {
  return (
    <main className="bg-muted/40 flex min-h-screen items-center justify-center p-6">
      <div className="w-full max-w-sm">
        <div className="mb-6 flex items-center justify-center gap-2">
          <span className="bg-primary text-primary-foreground flex size-9 items-center justify-center rounded-md">
            <Wrench className="size-5" />
          </span>
          <span className="text-xl font-semibold">MotorPit</span>
        </div>
        {children}
      </div>
    </main>
  )
}
