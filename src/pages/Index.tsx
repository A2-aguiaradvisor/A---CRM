import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  ArrowDownRight,
  ArrowUpRight,
  BriefcaseBusiness,
  Building2,
  CalendarCheck2,
  CircleDollarSign,
  ClockAlert,
  ContactRound,
  Plus,
  Target,
} from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { PriorityBadge } from '@/components/StatusBadges'
import { useAuth } from '@/contexts/AuthContext'
import { formatCurrency, formatDate, formatLongDate, mondayOf } from '@/lib/format'
import pb from '@/lib/pocketbase/client'
import { companiesService, opportunitiesService, weeklyService } from '@/services/crm'
import type { Company, Opportunity, WeeklyProspecting } from '@/types/crm'
import { cn } from '@/lib/utils'

interface Range {
  currentStart: Date
  currentEnd: Date
  previousStart: Date
  previousEnd: Date
}
function getRange(period: string): Range {
  const now = new Date()
  const end = new Date(now)
  end.setHours(23, 59, 59, 999)
  let start = new Date(now)
  if (period === 'week') {
    const monday = mondayOf(now)
    start = new Date(`${monday}T00:00:00`)
  } else if (period === 'month') start = new Date(now.getFullYear(), now.getMonth(), 1)
  else start = new Date(now.getFullYear(), Math.floor(now.getMonth() / 3) * 3, 1)
  const duration = end.getTime() - start.getTime() + 1
  return {
    currentStart: start,
    currentEnd: end,
    previousStart: new Date(start.getTime() - duration),
    previousEnd: new Date(start.getTime() - 1),
  }
}
function inside(date: string, start: Date, end: Date) {
  const value = new Date(date).getTime()
  return value >= start.getTime() && value <= end.getTime()
}
function delta(current: number, previous: number) {
  if (previous === 0) return current > 0 ? 100 : 0
  return Math.round(((current - previous) / previous) * 100)
}

export default function Index() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const [period, setPeriod] = useState('week')
  const [companies, setCompanies] = useState<Company[]>([])
  const [opportunities, setOpportunities] = useState<Opportunity[]>([])
  const [weekly, setWeekly] = useState<WeeklyProspecting[]>([])
  const [loading, setLoading] = useState(true)
  const load = useCallback(async () => {
    setLoading(true)
    try {
      const [companyRows, opportunityRows, weeklyRows] = await Promise.all([
        companiesService.all({
          filter: 'archived = false',
          sort: '-score',
          expand: 'owner',
          requestKey: null,
        }),
        opportunitiesService.all({ sort: '-created', requestKey: null }),
        weeklyService.all({ sort: '-created', requestKey: null }),
      ])
      setCompanies(companyRows)
      setOpportunities(opportunityRows)
      setWeekly(weeklyRows)
    } catch {
      setCompanies([])
      setOpportunities([])
      setWeekly([])
    } finally {
      setLoading(false)
    }
  }, [])
  useEffect(() => {
    load()
  }, [load])
  useEffect(() => {
    const collections = ['companies', 'opportunities', 'weekly_prospecting']
    collections.forEach((collection) => {
      void pb.collection(collection).subscribe('*', load)
    })
    return () => {
      collections.forEach((collection) => {
        void pb.collection(collection).unsubscribe('*')
      })
    }
  }, [load])
  const metrics = useMemo(() => {
    const range = getRange(period)
    const openStages = new Set([
      'prospeccao',
      'qualificacao',
      'diagnostico',
      'definicao_solucao',
      'proposta_enviada',
      'negociacao',
    ])
    const currentCompanies = companies.filter((x) =>
      inside(x.created, range.currentStart, range.currentEnd),
    ).length
    const previousCompanies = companies.filter((x) =>
      inside(x.created, range.previousStart, range.previousEnd),
    ).length
    const currentProspecting =
      companies.filter(
        (x) =>
          x.commercial_status === 'em_prospeccao' &&
          inside(x.updated, range.currentStart, range.currentEnd),
      ).length +
      weekly.filter(
        (x) =>
          ['planejado', 'reagendado', 'nao_respondeu'].includes(x.approach_status) &&
          inside(x.created, range.currentStart, range.currentEnd),
      ).length
    const previousProspecting = companies.filter(
      (x) =>
        x.commercial_status === 'em_prospeccao' &&
        inside(x.updated, range.previousStart, range.previousEnd),
    ).length
    const currentContacts = weekly.filter(
      (x) =>
        ['contatado', 'convertido'].includes(x.approach_status) &&
        inside(x.updated, range.currentStart, range.currentEnd),
    ).length
    const previousContacts = weekly.filter(
      (x) =>
        ['contatado', 'convertido'].includes(x.approach_status) &&
        inside(x.updated, range.previousStart, range.previousEnd),
    ).length
    const currentOpen = opportunities.filter(
      (x) => openStages.has(x.stage) && inside(x.created, range.currentStart, range.currentEnd),
    ).length
    const previousOpen = opportunities.filter(
      (x) => openStages.has(x.stage) && inside(x.created, range.previousStart, range.previousEnd),
    ).length
    const currentWon = opportunities.filter(
      (x) =>
        x.stage === 'ganho' &&
        inside(x.stage_changed_at || x.updated, range.currentStart, range.currentEnd),
    ).length
    const previousWon = opportunities.filter(
      (x) =>
        x.stage === 'ganho' &&
        inside(x.stage_changed_at || x.updated, range.previousStart, range.previousEnd),
    ).length
    const pipeline = opportunities
      .filter((x) => openStages.has(x.stage))
      .reduce((sum, x) => sum + (x.estimated_value || 0), 0)
    const today = new Date().toISOString().slice(0, 10)
    const overdue = companies.filter(
      (x) => x.next_followup_date && x.next_followup_date.slice(0, 10) < today,
    ).length
    return {
      currentCompanies,
      pipeline,
      overdue,
      cards: [
        {
          label: 'Leads na base',
          value: companies.length,
          comparison: delta(currentCompanies, previousCompanies),
          icon: Building2,
          color: 'bg-blue-50 text-blue-700',
        },
        {
          label: 'Em prospecção',
          value: currentProspecting,
          comparison: delta(currentProspecting, previousProspecting),
          icon: Target,
          color: 'bg-amber-50 text-amber-700',
        },
        {
          label: 'Contatos na semana',
          value: currentContacts,
          comparison: delta(currentContacts, previousContacts),
          icon: ContactRound,
          color: 'bg-emerald-50 text-emerald-700',
        },
        {
          label: 'Oportunidades abertas',
          value: currentOpen,
          comparison: delta(currentOpen, previousOpen),
          icon: BriefcaseBusiness,
          color: 'bg-violet-50 text-violet-700',
        },
        {
          label: 'Negócios ganhos',
          value: currentWon,
          comparison: delta(currentWon, previousWon),
          icon: CircleDollarSign,
          color: 'bg-teal-50 text-teal-700',
        },
      ],
    }
  }, [companies, opportunities, period, weekly])
  const priorities = companies
    .filter((x) => x.owner === user?.id)
    .sort((a, b) => (b.score || 0) - (a.score || 0))
    .slice(0, 5)
  const firstName = user?.name?.split(' ')[0] || 'Vinícius'
  return (
    <div className="space-y-5">
      <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
        <div>
          <h1 className="font-heading text-2xl font-bold text-[#0E1C35] md:text-3xl">
            Olá, {firstName}! 👋
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Aqui está o resumo das suas oportunidades de hoje.
          </p>
        </div>
        <div className="flex flex-col items-start gap-2 sm:flex-row sm:items-center">
          <p className="text-sm font-medium text-slate-500">{formatLongDate()}</p>
          <Select value={period} onValueChange={setPeriod}>
            <SelectTrigger className="w-44 bg-white">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="week">Esta semana</SelectItem>
              <SelectItem value="month">Este mês</SelectItem>
              <SelectItem value="quarter">Este trimestre</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>
      {companies.length === 0 && !loading ? (
        <Card className="border-dashed py-12 text-center">
          <CardContent>
            <Building2 className="mx-auto mb-4 h-12 w-12 text-slate-300" />
            <h2 className="font-heading text-xl font-bold text-[#0E1C35]">
              Cadastre seu primeiro lead ou importe a planilha (em breve)
            </h2>
            <p className="mt-2 text-sm text-slate-500">
              Comece estruturando sua base comercial e avaliando o potencial das empresas.
            </p>
            <Button asChild className="mt-5 bg-[#0E1C35]">
              <Link to="/leads/novo">
                <Plus className="mr-2 h-4 w-4" />
                Novo Lead
              </Link>
            </Button>
          </CardContent>
        </Card>
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
            {metrics.cards.map((card) => {
              const Icon = card.icon
              const positive = card.comparison >= 0
              return (
                <Card key={card.label} className="border-slate-200 shadow-sm">
                  <CardContent className="p-4">
                    <div className="flex items-start justify-between">
                      <div className={cn('rounded-xl p-2.5', card.color)}>
                        <Icon className="h-5 w-5" />
                      </div>
                      {card.value > 0 ? (
                        <span
                          className={cn(
                            'flex items-center gap-0.5 rounded-full px-2 py-1 text-[10px] font-semibold',
                            positive ? 'bg-emerald-50 text-emerald-700' : 'bg-red-50 text-red-700',
                          )}
                        >
                          {positive ? (
                            <ArrowUpRight className="h-3 w-3" />
                          ) : (
                            <ArrowDownRight className="h-3 w-3" />
                          )}
                          {Math.abs(card.comparison)}%
                        </span>
                      ) : null}
                    </div>
                    <p className="mt-4 font-heading text-2xl font-bold text-[#0E1C35]">
                      {loading ? '—' : card.value.toLocaleString('pt-BR')}
                    </p>
                    <p className="mt-1 text-xs font-medium text-slate-600">{card.label}</p>
                    <p className="mt-1 text-[10px] text-slate-400">
                      {card.value === 0 ? 'sem dados no período' : 'comparado ao período anterior'}
                    </p>
                  </CardContent>
                </Card>
              )
            })}
          </div>
          <Card className="overflow-hidden border-slate-200 shadow-sm">
            <CardContent className="grid gap-0 p-0 md:grid-cols-2">
              <div className="flex items-center gap-4 p-5">
                <div className="rounded-xl bg-blue-50 p-3 text-blue-700">
                  <CircleDollarSign className="h-6 w-6" />
                </div>
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Pipeline financeiro
                  </p>
                  <p className="font-heading text-2xl font-bold text-[#0E1C35]">
                    {formatCurrency(metrics.pipeline)}
                  </p>
                  <p className="text-xs text-slate-400">Soma das oportunidades abertas</p>
                </div>
              </div>
              <button
                onClick={() => navigate('/leads?filter=overdue')}
                className={cn(
                  'flex items-center gap-4 border-t p-5 text-left transition hover:bg-slate-50 md:border-l md:border-t-0',
                  metrics.overdue > 0 && 'bg-red-50/70 hover:bg-red-50',
                )}
              >
                <div
                  className={cn(
                    'rounded-xl p-3',
                    metrics.overdue > 0 ? 'bg-red-100 text-red-700' : 'bg-slate-100 text-slate-500',
                  )}
                >
                  <ClockAlert className="h-6 w-6" />
                </div>
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Follow-ups vencidos
                  </p>
                  <p
                    className={cn(
                      'font-heading text-2xl font-bold',
                      metrics.overdue > 0 ? 'text-red-700' : 'text-[#0E1C35]',
                    )}
                  >
                    {metrics.overdue}
                  </p>
                  <p className="text-xs text-slate-400">Clique para revisar pendências</p>
                </div>
              </button>
            </CardContent>
          </Card>
          <div className="grid gap-5 lg:grid-cols-[minmax(0,1.5fr)_minmax(320px,0.65fr)]">
            <Card className="border-slate-200 shadow-sm">
              <CardHeader className="flex-row items-center justify-between">
                <div>
                  <CardTitle className="font-heading text-lg text-[#0E1C35]">
                    Visão comercial
                  </CardTitle>
                  <p className="mt-1 text-xs text-slate-500">
                    Distribuição atual da base por status
                  </p>
                </div>
                <Button variant="ghost" size="sm" asChild>
                  <Link to="/leads">Ver base completa</Link>
                </Button>
              </CardHeader>
              <CardContent>
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {[
                    { status: 'nao_contatado', label: 'Não contatados', color: 'bg-slate-400' },
                    { status: 'em_prospeccao', label: 'Em prospecção', color: 'bg-blue-500' },
                    { status: 'em_qualificacao', label: 'Em qualificação', color: 'bg-amber-500' },
                    { status: 'reuniao_agendada', label: 'Reuniões', color: 'bg-emerald-500' },
                    { status: 'proposta_enviada', label: 'Propostas', color: 'bg-violet-500' },
                    { status: 'em_negociacao', label: 'Negociação', color: 'bg-indigo-500' },
                  ].map((item) => {
                    const amount = companies.filter(
                      (x) => x.commercial_status === item.status,
                    ).length
                    const percent = companies.length
                      ? Math.round((amount / companies.length) * 100)
                      : 0
                    return (
                      <div key={item.status} className="rounded-xl border p-4">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-medium text-slate-600">{item.label}</span>
                          <strong className="font-heading text-xl text-[#0E1C35]">{amount}</strong>
                        </div>
                        <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-slate-100">
                          <div
                            className={cn('h-full rounded-full', item.color)}
                            style={{ width: `${percent}%` }}
                          />
                        </div>
                        <p className="mt-2 text-[10px] text-slate-400">{percent}% da base</p>
                      </div>
                    )
                  })}
                </div>
              </CardContent>
            </Card>
            <Card className="border-slate-200 shadow-sm">
              <CardHeader>
                <CardTitle className="font-heading text-lg text-[#0E1C35]">
                  Minhas Prioridades
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                {priorities.length === 0 ? (
                  <p className="rounded-lg border border-dashed p-6 text-center text-sm text-slate-500">
                    Nenhuma prioridade atribuída a você.
                  </p>
                ) : (
                  priorities.map((company) => (
                    <Link
                      key={company.id}
                      to={`/leads/${company.id}`}
                      className="block rounded-xl border p-3 transition hover:border-blue-200 hover:bg-blue-50/40"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <p className="font-semibold text-[#0E1C35]">{company.name}</p>
                        <PriorityBadge value={company.priority} />
                      </div>
                      <p className="mt-2 truncate text-xs text-slate-600">
                        {company.next_step || 'Próximo passo não definido'}
                      </p>
                      <p className="mt-1 flex items-center gap-1 text-[10px] text-slate-400">
                        <CalendarCheck2 className="h-3 w-3" />
                        {formatDate(company.next_followup_date)}
                      </p>
                    </Link>
                  ))
                )}
              </CardContent>
            </Card>
          </div>
        </>
      )}
    </div>
  )
}
