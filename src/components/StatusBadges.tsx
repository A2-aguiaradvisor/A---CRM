import { Flag } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { cn } from '@/lib/utils'
import { priorityLabel } from '@/lib/format'
import type { ApproachStatus, CommercialStatus, OpportunityStage, Priority } from '@/types/crm'

const priorityStyles: Record<Priority, string> = {
  alta: 'border-red-200 bg-red-50 text-red-700',
  media: 'border-amber-200 bg-amber-50 text-amber-700',
  baixa: 'border-emerald-200 bg-emerald-50 text-emerald-700',
  nao_avaliada: 'border-slate-200 bg-slate-50 text-slate-500',
}

export function PriorityBadge({ value, className }: { value: Priority; className?: string }) {
  return (
    <Badge
      variant="outline"
      className={cn('gap-1 whitespace-nowrap font-semibold', priorityStyles[value], className)}
    >
      <Flag className="h-3 w-3 fill-current" /> {priorityLabel(value)}
    </Badge>
  )
}

const statusLabels: Record<CommercialStatus, string> = {
  nao_contatado: 'Não contatado',
  em_prospeccao: 'Em prospecção',
  em_qualificacao: 'Em qualificação',
  reuniao_agendada: 'Reunião agendada',
  proposta_enviada: 'Proposta enviada',
  em_negociacao: 'Em negociação',
  cliente: 'Cliente',
  arquivado: 'Arquivado',
  sem_interesse: 'Sem interesse',
}

export function CommercialStatusBadge({ value }: { value: CommercialStatus }) {
  const color =
    value === 'cliente'
      ? 'bg-emerald-50 text-emerald-700'
      : value === 'sem_interesse' || value === 'arquivado'
        ? 'bg-slate-100 text-slate-600'
        : value === 'proposta_enviada' || value === 'em_negociacao'
          ? 'bg-violet-50 text-violet-700'
          : 'bg-blue-50 text-blue-700'
  return (
    <Badge variant="secondary" className={cn('whitespace-nowrap font-medium', color)}>
      {statusLabels[value]}
    </Badge>
  )
}

const stageLabels: Record<OpportunityStage, string> = {
  prospeccao: 'Prospecção',
  qualificacao: 'Qualificação',
  diagnostico: 'Diagnóstico',
  definicao_solucao: 'Definição da solução',
  proposta_enviada: 'Proposta enviada',
  negociacao: 'Negociação',
  ganho: 'Ganho',
  perdido: 'Perdido',
}
export function StageBadge({ value }: { value: OpportunityStage }) {
  return (
    <Badge
      className={cn(
        'font-medium',
        value === 'ganho'
          ? 'bg-emerald-100 text-emerald-700'
          : value === 'perdido'
            ? 'bg-red-100 text-red-700'
            : 'bg-indigo-100 text-indigo-700',
      )}
      variant="secondary"
    >
      {stageLabels[value]}
    </Badge>
  )
}

const approachLabels: Record<ApproachStatus, string> = {
  planejado: 'Planejado',
  contatado: 'Contatado',
  reagendado: 'Reagendado',
  nao_respondeu: 'Não respondeu',
  convertido: 'Convertido',
}
export function ApproachBadge({ value }: { value: ApproachStatus }) {
  return (
    <Badge
      variant="secondary"
      className={cn(
        value === 'convertido'
          ? 'bg-emerald-100 text-emerald-700'
          : value === 'nao_respondeu'
            ? 'bg-red-100 text-red-700'
            : value === 'contatado'
              ? 'bg-blue-100 text-blue-700'
              : 'bg-amber-100 text-amber-700',
      )}
    >
      {approachLabels[value]}
    </Badge>
  )
}
