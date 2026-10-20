import { ArrowLeft, Compass } from 'lucide-react'
import { Link } from 'react-router-dom'
import { Button } from '@/components/ui/button'

export default function NotFound() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-[#F8FAFC] p-6 text-center">
      <div>
        <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-3xl bg-blue-50 text-[#0E1C35]">
          <Compass className="h-9 w-9" />
        </div>
        <p className="mt-6 font-heading text-6xl font-extrabold text-[#0E1C35]">404</p>
        <h1 className="mt-3 font-heading text-2xl font-bold text-[#0E1C35]">
          Página não encontrada
        </h1>
        <p className="mt-2 text-sm text-slate-500">
          O endereço informado não existe no A² Sales Intelligence.
        </p>
        <Button asChild className="mt-6 bg-[#0E1C35]">
          <Link to="/">
            <ArrowLeft className="mr-2 h-4 w-4" />
            Voltar ao Dashboard
          </Link>
        </Button>
      </div>
    </main>
  )
}
