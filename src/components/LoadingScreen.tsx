import { Loader2 } from 'lucide-react'
import { BrandMark } from '@/components/BrandMark'

export function LoadingScreen() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-5 bg-slate-50">
      <BrandMark />
      <Loader2 className="h-6 w-6 animate-spin text-[#0E1C35]" />
      <span className="text-sm text-slate-500">Carregando seu ambiente comercial...</span>
    </div>
  )
}
