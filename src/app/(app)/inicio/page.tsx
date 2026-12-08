import { PageHeader } from "@/components/domain/page-header"

export default function InicioPage() {
  return (
    <>
      <PageHeader title="Início" description="Resumo da oficina" />
      <p className="text-muted-foreground text-sm">
        O painel com os números da oficina chega no marco de relatórios.
      </p>
    </>
  )
}
