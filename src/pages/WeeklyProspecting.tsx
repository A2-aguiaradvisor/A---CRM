import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'
import {
  CalendarDays,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  CirclePlus,
  Clock3,
  Loader2,
  MoreHorizontal,
  RefreshCw,
  Sparkles,
  Target,
  Trophy,
  UserRoundCheck,
} from 'lucide-react'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { Textarea } from '@/components/ui/textarea'
import { ApproachBadge, PriorityBadge } from '@/components/StatusBadges'
import { PageHeader } from '@/components/PageHeader'
import { useAuth, usePermissions } from '@/contexts/AuthContext'
import { useToast } from '@/hooks/use-toast'
import { dateInput, formatDate, fullDate, mondayOf } from '@/lib/format'
import { getErrorMessage } from '@/lib/pocketbase/errors'
import {
  companiesService,
  goalsService,
  opportunitiesService,
  usersService,
  weeklyService,
} from '@/services/crm'
import type { AppUser, Company, WeeklyGoal, WeeklyProspecting } from '@/types/crm'

function shiftWeek(week: string, days: number) {
  const date = new Date(`${week}T00:00:00Z`)
  date.setUTCDate(date.getUTCDate() + days)
  return date.toISOString().slice(0, 10)
}
function weekLabel(week: string) {
  return `Semana de ${new Date(`${week}T00:00:00Z`).toLocaleDateString('pt-BR', { timeZone: 'UTC' })}`
}

export default function WeeklyProspectingPage() {
  const { user } = useAuth()
  const { canGenerateRanking, isManager } = usePermissions()
  const { toast } = useToast()
  const [week, setWeek] = useState(mondayOf())
  const [seller, setSeller] = useState('all')
  const [rows, setRows] = useState<WeeklyProspecting[]>([])
  const [goals, setGoals] = useState<WeeklyGoal[]>([])
  const [users, setUsers] = useState<AppUser[]>([])
  const [companies, setCompanies] = useState<Company[]>([])
  const [loading, setLoading] = useState(true)
  const [contactRow, setContactRow] = useState<WeeklyProspecting | null>(null)
  const [contactForm, setContactForm] = useState({
    contact_result: '',
    next_action: '',
    next_followup_date: '',
  })
  const [rescheduleRow, setRescheduleRow] = useState<WeeklyProspecting | null>(null)
  const [rescheduleDate, setRescheduleDate] = useState('')
  const [addOpen, setAddOpen] = useState(false)
  const [companyId, setCompanyId] = useState('')
  const [plannedDate, setPlannedDate] = useState('')
  const [generateOpen, setGenerateOpen] = useState(false)
  const [generating, setGenerating] = useState(false)
  const [opportunitiesByCompany, setOpportunitiesByCompany] = useState<Set<string>>(new Set())
  const load = useCallback(async () => {
    setLoading(true)
    try {
      const filter = [`week = '${week}'`]
      if (!isManager) filter.push(`seller = '${user?.id}'`)
      else if (seller !== 'all') filter.push(`seller = '${seller}'`)
      const [weeklyRows, goalRows, userRows, companyRows, opportunityRows] = await Promise.all([
        weeklyService.all({
          filter: filter.join(' && '),
          sort: 'position,-score_snapshot',
          expand: 'company,seller',
          requestKey: null,
        }),
        goalsService.all({
          filter: `week = '${week}'`,
          expand: 'seller',
          sort: 'seller',
          requestKey: null,
        }),
        usersService.all({ filter: 'active = true', sort: 'name' }),
        companiesService.all({ filter: 'archived = false', sort: '-score', requestKey: null }),
        opportunitiesService.all({
          filter: `created >= '${week} 00:00:00.000Z'`,
          fields: 'company',
          requestKey: null,
        }),
      ])
      setRows(weeklyRows)
      setGoals(goalRows)
      setUsers(userRows)
      setCompanies(companyRows)
      setOpportunitiesByCompany(new Set(opportunityRows.map((x) => x.company)))
    } catch (error) {
      toast({
        variant: 'destructive',
        title: 'Erro ao carregar a semana',
        description: getErrorMessage(error),
      })
    } finally {
      setLoading(false)
    }
  }, [isManager, seller, toast, user?.id, week])
  useEffect(() => {
    load()
  }, [load])
  const indicators = useMemo(
    () => ({
      planned: rows.filter((x) => x.approach_status === 'planejado').length,
      contacted: rows.filter((x) => ['contatado', 'convertido'].includes(x.approach_status)).length,
      pending: rows.filter((x) =>
        ['planejado', 'reagendado', 'nao_respondeu'].includes(x.approach_status),
      ).length,
      meetings: rows.filter((x) => x.next_action.toLowerCase().includes('reuni')).length,
      generated: rows.filter((x) => opportunitiesByCompany.has(x.company)).length,
    }),
    [opportunitiesByCompany, rows],
  )
  async function generate() {
    setGenerating(true)
    try {
      const result = await weeklyService.generate(week, seller === 'all' ? undefined : [seller])
      toast({
        title: 'Ranking gerado',
        description: `${result.created} empresa(s) adicionada(s); ${result.skipped} já estavam na semana.`,
      })
      setGenerateOpen(false)
      load()
    } catch (error) {
      toast({
        variant: 'destructive',
        title: 'Não foi possível gerar o ranking',
        description: getErrorMessage(error),
      })
    } finally {
      setGenerating(false)
    }
  }
  async function markContact(event: FormEvent) {
    event.preventDefault()
    if (!contactRow) return
    try {
      const today = new Date().toISOString()
      await weeklyService.update(contactRow.id, {
        approach_status: 'contatado',
        last_interaction_date: today,
        contact_result: contactForm.contact_result,
        next_action: contactForm.next_action,
      })
      await companiesService.update(contactRow.company, {
        commercial_status: contactForm.next_action.toLowerCase().includes('reuni')
          ? 'reuniao_agendada'
          : 'em_prospeccao',
        next_step: contactForm.next_action,
        next_followup_date: contactForm.next_followup_date
          ? fullDate(contactForm.next_followup_date)
          : '',
      })
      toast({
        title: 'Contato registrado',
        description: 'A empresa e a prospecção semanal foram atualizadas.',
      })
      setContactRow(null)
      load()
    } catch (error) {
      toast({
        variant: 'destructive',
        title: 'Falha ao registrar contato',
        description: getErrorMessage(error),
      })
    }
  }
  async function convert(row: WeeklyProspecting) {
    try {
      await opportunitiesService.create({
        company: row.company,
        title: `Oportunidade — ${row.expand?.company?.name || 'Empresa'}`,
        service_interest: 'Controladoria estratégica, FP&A e inteligência de dados',
        estimated_value: 0,
        revenue_type: 'projeto_pontual',
        stage: 'prospeccao',
        owner: row.seller,
        probability: 10,
        next_step: row.next_action || row.suggested_next_step,
      })
      await weeklyService.update(row.id, { approach_status: 'convertido' })
      await companiesService.update(row.company, {
        commercial_status: 'em_qualificacao',
        next_step: 'Qualificar oportunidade comercial',
      })
      toast({ title: 'Oportunidade criada' })
      load()
    } catch (error) {
      toast({
        variant: 'destructive',
        title: 'Não foi possível converter',
        description: getErrorMessage(error),
      })
    }
  }
  async function reschedule(event: FormEvent) {
    event.preventDefault()
    if (!rescheduleRow) return
    try {
      await weeklyService.update(rescheduleRow.id, {
        planned_contact_date: fullDate(rescheduleDate),
        approach_status: 'reagendado',
      })
      toast({ title: 'Contato reprogramado' })
      setRescheduleRow(null)
      load()
    } catch (error) {
      toast({
        variant: 'destructive',
        title: 'Falha ao reprogramar',
        description: getErrorMessage(error),
      })
    }
  }
  async function addCompany(event: FormEvent) {
    event.preventDefault()
    const company = companies.find((x) => x.id === companyId)
    if (!company || !user) return
    try {
      await weeklyService.create({
        week,
        position: rows.length + 1,
        company: company.id,
        score_snapshot: company.score,
        priority_snapshot: company.priority,
        main_trigger: company.commercial_signals,
        suggested_next_step: company.next_step,
        seller: isManager && seller !== 'all' ? seller : user.id,
        planned_contact_date: plannedDate ? fullDate(plannedDate) : '',
        approach_status: 'planejado',
      })
      toast({ title: 'Empresa adicionada à semana' })
      setAddOpen(false)
      setCompanyId('')
      load()
    } catch (error) {
      toast({
        variant: 'destructive',
        title: 'Não foi possível adicionar',
        description: getErrorMessage(error),
      })
    }
  }
  async function saveGoal(sellerId: string, contacts: number, meetings: number) {
    const existing = goals.find((x) => x.seller === sellerId)
    try {
      if (existing)
        await goalsService.update(existing.id, {
          target_contacts: contacts,
          target_meetings: meetings,
        })
      else
        await goalsService.create({
          week,
          seller: sellerId,
          target_contacts: contacts,
          target_meetings: meetings,
        })
      toast({ title: 'Meta semanal atualizada' })
      load()
    } catch (error) {
      toast({
        variant: 'destructive',
        title: 'Não foi possível salvar a meta',
        description: getErrorMessage(error),
      })
    }
  }
  async function move(row: WeeklyProspecting, direction: number) {
    const target = rows.find((x) => x.position === row.position + direction)
    if (!target) return
    try {
      await Promise.all([
        weeklyService.update(row.id, { position: target.position }),
        weeklyService.update(target.id, { position: row.position }),
      ])
      load()
    } catch (error) {
      toast({
        variant: 'destructive',
        title: 'Não foi possível reordenar',
        description: getErrorMessage(error),
      })
    }
  }
  return (
    <div className="space-y-5">
      <PageHeader
        title="Prospecção Semanal"
        description="Priorize empresas, organize abordagens e preserve o histórico de cada semana."
        actions={
          <>
            <Button variant="outline" onClick={() => setAddOpen(true)}>
              <CirclePlus className="mr-2 h-4 w-4" />
              Adicionar empresa
            </Button>
            {canGenerateRanking && (
              <Button className="bg-[#0E1C35]" onClick={() => setGenerateOpen(true)}>
                <Sparkles className="mr-2 h-4 w-4" />
                Gerar ranking da semana
              </Button>
            )}
          </>
        }
      />
      <Card className="border-slate-200 shadow-sm">
        <CardContent className="flex flex-col justify-between gap-4 p-4 md:flex-row md:items-center">
          <div className="flex items-center gap-2">
            <Button variant="outline" size="icon" onClick={() => setWeek(shiftWeek(week, -7))}>
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <Popover>
              <PopoverTrigger asChild>
                <Button variant="outline" className="min-w-52 justify-start">
                  <CalendarDays className="mr-2 h-4 w-4" />
                  {weekLabel(week)}
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-64">
                <Label>Escolher segunda-feira</Label>
                <Input
                  className="mt-2"
                  type="date"
                  value={week}
                  onChange={(e) => setWeek(mondayOf(new Date(`${e.target.value}T12:00:00`)))}
                />
              </PopoverContent>
            </Popover>
            <Button variant="outline" size="icon" onClick={() => setWeek(shiftWeek(week, 7))}>
              <ChevronRight className="h-4 w-4" />
            </Button>
            <Button variant="ghost" size="sm" onClick={() => setWeek(mondayOf())}>
              Semana atual
            </Button>
          </div>
          {isManager && (
            <Select value={seller} onValueChange={setSeller}>
              <SelectTrigger className="w-56">
                <SelectValue placeholder="Todos os vendedores" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todos os vendedores</SelectItem>
                {users.map((item) => (
                  <SelectItem key={item.id} value={item.id}>
                    {item.name || item.email}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
        </CardContent>
      </Card>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        {[
          {
            label: 'Planejados para contato',
            value: indicators.planned,
            icon: Target,
            color: 'text-blue-700 bg-blue-50',
          },
          {
            label: 'Contatados',
            value: indicators.contacted,
            icon: CheckCircle2,
            color: 'text-emerald-700 bg-emerald-50',
          },
          {
            label: 'Pendentes',
            value: indicators.pending,
            icon: Clock3,
            color: 'text-amber-700 bg-amber-50',
          },
          {
            label: 'Reuniões agendadas',
            value: indicators.meetings,
            icon: UserRoundCheck,
            color: 'text-violet-700 bg-violet-50',
          },
          {
            label: 'Oportunidades geradas',
            value: indicators.generated,
            icon: Trophy,
            color: 'text-teal-700 bg-teal-50',
          },
        ].map((item) => {
          const Icon = item.icon
          return (
            <Card key={item.label} className="border-slate-200 shadow-sm">
              <CardContent className="p-4">
                <div className={`mb-3 inline-flex rounded-lg p-2 ${item.color}`}>
                  <Icon className="h-4 w-4" />
                </div>
                <p className="font-heading text-2xl font-bold text-[#0E1C35]">{item.value}</p>
                <p className="text-xs text-slate-500">{item.label}</p>
              </CardContent>
            </Card>
          )
        })}
      </div>
      {isManager && (
        <Card className="border-slate-200 shadow-sm">
          <CardHeader>
            <CardTitle className="font-heading text-lg text-[#0E1C35]">
              Metas vs. realizado
            </CardTitle>
          </CardHeader>
          <CardContent className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {users.map((sellerUser) => {
              const goal = goals.find((x) => x.seller === sellerUser.id)
              const realized = rows.filter(
                (x) =>
                  x.seller === sellerUser.id &&
                  ['contatado', 'convertido'].includes(x.approach_status),
              ).length
              return (
                <GoalCard
                  key={sellerUser.id}
                  user={sellerUser}
                  goal={goal}
                  realized={realized}
                  onSave={saveGoal}
                />
              )
            })}
          </CardContent>
        </Card>
      )}
      <Card className="border-slate-200 shadow-sm">
        <CardHeader className="flex-row items-center justify-between">
          <div>
            <CardTitle className="font-heading text-lg text-[#0E1C35]">Ranking da semana</CardTitle>
            <p className="mt-1 text-xs text-slate-500">
              Snapshots de score e prioridade preservam a visão histórica.
            </p>
          </div>
          <Button variant="ghost" size="icon" onClick={load}>
            <RefreshCw className="h-4 w-4" />
          </Button>
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow className="bg-slate-50">
                  <TableHead>Posição</TableHead>
                  <TableHead>Empresa</TableHead>
                  <TableHead>Score</TableHead>
                  <TableHead>Prioridade</TableHead>
                  <TableHead>Principal gatilho</TableHead>
                  <TableHead>Próximo passo sugerido</TableHead>
                  <TableHead>Vendedor</TableHead>
                  <TableHead>Data prevista</TableHead>
                  <TableHead>Status da abordagem</TableHead>
                  <TableHead>Última interação</TableHead>
                  <TableHead>Resultado</TableHead>
                  <TableHead>Próxima ação</TableHead>
                  <TableHead />
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading ? (
                  <TableRow>
                    <TableCell colSpan={13} className="h-40 text-center">
                      <Loader2 className="mx-auto h-5 w-5 animate-spin" />
                    </TableCell>
                  </TableRow>
                ) : rows.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={13} className="h-48 text-center">
                      <Target className="mx-auto mb-3 h-9 w-9 text-slate-300" />
                      <p className="font-medium">Nenhuma empresa planejada para esta semana.</p>
                      <p className="text-sm text-slate-500">
                        Adicione uma empresa ou gere o ranking manualmente.
                      </p>
                    </TableCell>
                  </TableRow>
                ) : (
                  rows.map((row) => (
                    <TableRow key={row.id}>
                      <TableCell>
                        <div className="flex items-center gap-1">
                          <strong className="font-heading text-lg">{row.position}</strong>
                          {isManager && (
                            <div className="flex flex-col">
                              <button
                                onClick={() => move(row, -1)}
                                className="text-[9px] text-slate-400 hover:text-slate-900"
                              >
                                ▲
                              </button>
                              <button
                                onClick={() => move(row, 1)}
                                className="text-[9px] text-slate-400 hover:text-slate-900"
                              >
                                ▼
                              </button>
                            </div>
                          )}
                        </div>
                      </TableCell>
                      <TableCell>
                        <a
                          href={`/leads/${row.company}`}
                          className="font-semibold text-[#0E1C35] hover:underline"
                        >
                          {row.expand?.company?.name || 'Empresa'}
                        </a>
                        <p className="text-[11px] text-slate-400">{row.expand?.company?.segment}</p>
                      </TableCell>
                      <TableCell>
                        <strong>{row.score_snapshot || '—'}</strong>
                      </TableCell>
                      <TableCell>
                        <PriorityBadge value={row.priority_snapshot} />
                      </TableCell>
                      <TableCell className="min-w-52 max-w-64">
                        <p className="line-clamp-2 text-xs">{row.main_trigger || '—'}</p>
                      </TableCell>
                      <TableCell className="min-w-52 max-w-64">
                        <p className="line-clamp-2 text-xs">{row.suggested_next_step || '—'}</p>
                      </TableCell>
                      <TableCell className="whitespace-nowrap">
                        {row.expand?.seller?.name || '—'}
                      </TableCell>
                      <TableCell className="whitespace-nowrap">
                        {formatDate(row.planned_contact_date)}
                      </TableCell>
                      <TableCell>
                        <ApproachBadge value={row.approach_status} />
                      </TableCell>
                      <TableCell className="whitespace-nowrap">
                        {formatDate(row.last_interaction_date)}
                      </TableCell>
                      <TableCell className="min-w-48 max-w-60">
                        <p className="line-clamp-2 text-xs">{row.contact_result || '—'}</p>
                      </TableCell>
                      <TableCell className="min-w-48 max-w-60">
                        <p className="line-clamp-2 text-xs">{row.next_action || '—'}</p>
                      </TableCell>
                      <TableCell>
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="icon">
                              <MoreHorizontal className="h-4 w-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuItem
                              onSelect={() => {
                                setContactRow(row)
                                setContactForm({
                                  contact_result: row.contact_result,
                                  next_action: row.next_action,
                                  next_followup_date: '',
                                })
                              }}
                            >
                              Marcar contato realizado
                            </DropdownMenuItem>
                            <DropdownMenuItem onSelect={() => convert(row)}>
                              Converter em oportunidade
                            </DropdownMenuItem>
                            <DropdownMenuItem
                              onSelect={() => {
                                setRescheduleRow(row)
                                setRescheduleDate(dateInput(row.planned_contact_date))
                              }}
                            >
                              Reprogramar
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>
      <AlertDialog open={generateOpen} onOpenChange={setGenerateOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Gerar ranking para {weekLabel(week).toLowerCase()}?</AlertDialogTitle>
            <AlertDialogDescription>
              As empresas prioritárias serão adicionadas por score. Registros existentes não serão
              duplicados e semanas anteriores permanecerão intactas.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={generate} disabled={generating} className="bg-[#0E1C35]">
              {generating && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}Gerar ranking
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      <Dialog open={!!contactRow} onOpenChange={(open) => !open && setContactRow(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Marcar contato realizado</DialogTitle>
            <DialogDescription>{contactRow?.expand?.company?.name}</DialogDescription>
          </DialogHeader>
          <form onSubmit={markContact} className="space-y-4">
            <div className="space-y-2">
              <Label>Resultado do contato *</Label>
              <Textarea
                required
                value={contactForm.contact_result}
                onChange={(e) => setContactForm({ ...contactForm, contact_result: e.target.value })}
              />
            </div>
            <div className="space-y-2">
              <Label>Próxima ação *</Label>
              <Input
                required
                value={contactForm.next_action}
                onChange={(e) => setContactForm({ ...contactForm, next_action: e.target.value })}
                placeholder="Ex.: Agendar reunião de diagnóstico"
              />
            </div>
            <div className="space-y-2">
              <Label>Reagendar follow-up</Label>
              <Input
                type="date"
                value={contactForm.next_followup_date}
                onChange={(e) =>
                  setContactForm({ ...contactForm, next_followup_date: e.target.value })
                }
              />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setContactRow(null)}>
                Cancelar
              </Button>
              <Button className="bg-[#0E1C35]">Registrar contato</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
      <Dialog open={!!rescheduleRow} onOpenChange={(open) => !open && setRescheduleRow(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Reprogramar contato</DialogTitle>
          </DialogHeader>
          <form onSubmit={reschedule} className="space-y-4">
            <div className="space-y-2">
              <Label>Nova data</Label>
              <Input
                type="date"
                required
                value={rescheduleDate}
                onChange={(e) => setRescheduleDate(e.target.value)}
              />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setRescheduleRow(null)}>
                Cancelar
              </Button>
              <Button className="bg-[#0E1C35]">Reprogramar</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Adicionar empresa à semana</DialogTitle>
            <DialogDescription>
              A empresa será incluída com um snapshot do score e da prioridade atuais.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={addCompany} className="space-y-4">
            <div className="space-y-2">
              <Label>Empresa *</Label>
              <Select value={companyId} onValueChange={setCompanyId}>
                <SelectTrigger>
                  <SelectValue placeholder="Selecione na base" />
                </SelectTrigger>
                <SelectContent>
                  {companies
                    .filter((x) => !rows.some((row) => row.company === x.id))
                    .map((company) => (
                      <SelectItem key={company.id} value={company.id}>
                        {company.name} · Score {company.score || '—'}
                      </SelectItem>
                    ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Data prevista</Label>
              <Input
                type="date"
                value={plannedDate}
                onChange={(e) => setPlannedDate(e.target.value)}
              />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setAddOpen(false)}>
                Cancelar
              </Button>
              <Button disabled={!companyId} className="bg-[#0E1C35]">
                Adicionar
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  )
}

function GoalCard({
  user,
  goal,
  realized,
  onSave,
}: {
  user: AppUser
  goal?: WeeklyGoal
  realized: number
  onSave: (seller: string, contacts: number, meetings: number) => void
}) {
  const [contacts, setContacts] = useState(goal?.target_contacts || 0)
  const [meetings, setMeetings] = useState(goal?.target_meetings || 0)
  useEffect(() => {
    setContacts(goal?.target_contacts || 0)
    setMeetings(goal?.target_meetings || 0)
  }, [goal])
  const percent = contacts ? Math.min(100, Math.round((realized / contacts) * 100)) : 0
  return (
    <div className="rounded-xl border p-4">
      <div className="flex items-center justify-between">
        <p className="font-semibold text-[#0E1C35]">{user.name || user.email}</p>
        <span className="text-xs text-slate-500">
          {realized}/{contacts} contatos
        </span>
      </div>
      <div className="my-3 h-2 rounded-full bg-slate-100">
        <div className="h-full rounded-full bg-[#F2C94C]" style={{ width: `${percent}%` }} />
      </div>
      <div className="flex items-end gap-2">
        <div>
          <Label className="text-[10px]">Meta contatos</Label>
          <Input
            className="h-8 w-24"
            type="number"
            min="0"
            value={contacts}
            onChange={(e) => setContacts(Number(e.target.value))}
          />
        </div>
        <div>
          <Label className="text-[10px]">Meta reuniões</Label>
          <Input
            className="h-8 w-24"
            type="number"
            min="0"
            value={meetings}
            onChange={(e) => setMeetings(Number(e.target.value))}
          />
        </div>
        <Button size="sm" variant="outline" onClick={() => onSave(user.id, contacts, meetings)}>
          Salvar
        </Button>
      </div>
    </div>
  )
}
