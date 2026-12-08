import Link from "next/link"

export default function NotFound() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-3 p-8 text-center">
      <h1 className="text-2xl font-semibold">Página não encontrada</h1>
      <p className="text-muted-foreground">O endereço que você abriu não existe no MotorPit.</p>
      <Link href="/inicio/" className="text-primary underline">
        Voltar ao início
      </Link>
    </main>
  )
}
