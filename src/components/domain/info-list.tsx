import type { ReactNode } from "react"

/** Lista de rótulo/valor para fichas (cliente, veículo, OS). */
export function InfoList({
  items,
  columns = 3,
}: {
  items: { label: string; value: ReactNode }[]
  columns?: 2 | 3 | 4
}) {
  const cols = { 2: "sm:grid-cols-2", 3: "sm:grid-cols-3", 4: "sm:grid-cols-4" }[columns]
  return (
    <dl className={`grid grid-cols-1 gap-x-6 gap-y-3 ${cols}`}>
      {items.map((i) => (
        <div key={i.label}>
          <dt className="text-muted-foreground text-xs">{i.label}</dt>
          <dd className="text-sm">{i.value || "—"}</dd>
        </div>
      ))}
    </dl>
  )
}
