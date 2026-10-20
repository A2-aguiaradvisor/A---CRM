import type { LucideIcon } from 'lucide-react'
import {
  BarChart3,
  BriefcaseBusiness,
  CalendarClock,
  Construction,
  FileSignature,
  Mail,
  ScrollText,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'

const modules: Record<string, { title: string; description: string; icon: LucideIcon }> = {
  pipeline: {
    title: 'Pipeline de Vendas',
    description:
      'Kanban com as etapas Prospecção → Qualificação → Diagnóstico → Definição da Solução → Proposta Enviada → Negociação, além de Ganho e Perdido',
    icon: BriefcaseBusiness,
  },
  activities: {
    title: 'Atividades e Follow-ups',
    description: 'Agenda comercial unificada para tarefas, ligações, reuniões e próximos passos.',
    icon: CalendarClock,
  },
  proposals: {
    title: 'Propostas e Orçamentos',
    description: 'Criação, envio e acompanhamento de propostas consultivas e seus históricos.',
    icon: FileSignature,
  },
  campaigns: {
    title: 'Campanhas de E-mail',
    description:
      'Planejamento de campanhas segmentadas a partir da inteligência da base comercial.',
    icon: Mail,
  },
  templates: {
    title: 'Templates de E-mail',
    description: 'Biblioteca de mensagens reutilizáveis para abordagens e acompanhamentos.',
    icon: ScrollText,
  },
  reports: {
    title: 'Relatórios',
    description:
      'Indicadores gerenciais sobre conversão, produtividade, pipeline e desempenho comercial.',
    icon: BarChart3,
  },
}
export default function ComingSoon({ module }: { module: keyof typeof modules }) {
  const config = modules[module]
  const Icon = config.icon
  return (
    <div className="flex min-h-[calc(100vh-8rem)] items-center justify-center">
      <Card className="w-full max-w-2xl overflow-hidden border-slate-200 text-center shadow-sm">
        <div className="h-2 bg-gradient-to-r from-[#0E1C35] via-[#12244A] to-[#F2C94C]" />
        <CardContent className="px-6 py-16">
          <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-3xl bg-blue-50 text-[#0E1C35]">
            <Icon className="h-9 w-9" />
          </div>
          <h1 className="mt-7 font-heading text-3xl font-bold text-[#0E1C35]">{config.title}</h1>
          <p className="mx-auto mt-4 max-w-xl text-sm leading-relaxed text-slate-500">
            {config.description}
          </p>
          <Button disabled className="mt-8">
            <Construction className="mr-2 h-4 w-4" />
            Em desenvolvimento
          </Button>
          <p className="mt-3 text-xs text-slate-400">
            Estrutura preparada para uma próxima etapa do produto.
          </p>
        </CardContent>
      </Card>
    </div>
  )
}
