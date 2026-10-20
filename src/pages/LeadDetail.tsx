import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'
import {
  AlertTriangle,
  Archive,
  ArrowLeft,
  BriefcaseBusiness,
  CalendarPlus,
  Check,
  CircleGauge,
  ExternalLink,
  Loader2,
  Pencil,
  Plus,
  Save,
  UserRound,
  X,
} from 'lucide-react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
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
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Separator } from '@/components/ui/separator'
import { Textarea } from '@/components/ui/textarea'
import { ContactModal } from '@/components/ContactModal'
import { OpportunityModal } from '@/components/OpportunityModal'
import { CommercialStatusBadge, PriorityBadge, StageBadge } from '@/components/StatusBadges'
import { useAuth, usePermissions } from '@/contexts/AuthContext'
import { useToast } from '@/hooks/use-toast'
import { dateInput, formatCurrency, formatDate, fullDate, priorityLabel } from '@/lib/format'
import { getErrorMessage } from '@/lib/pocketbase/errors'
import {
  companiesService,
  contactsService,
  opportunitiesService,
  scoreService,
  usersService,
} from '@/services/crm'
import type {
  AppUser,
  CommercialStatus,
  Company,
  Contact,
  Opportunity,
  ScoreCriterion,
} from '@/types/crm'
import { cn } from '@/lib/utils'

const commercialStatuses: { value: CommercialStatus; label: string }[] = [
  { value: 'nao_contatado', label: 'Não contatado' },
  { value: 'em_prospeccao', label: 'Em prospecção' },
  { value: 'em_qualificacao', label: 'Em qualificação' },
  { value: 'reuniao_agendada', label: 'Reunião agendada' },
  { value: 'proposta_enviada', label: 'Proposta enviada' },
  { value: 'em_negociacao', label: 'Em negociação' },
  { value: 'cliente', label: 'Cliente' },
  { value: 'sem_interesse', label: 'Sem interesse' },
]

export default function LeadDetail() {
  const { id = '' } = useParams()
  const navigate = useNavigate()
  const { user } = useAuth()
  const { canAssignOwners } = usePermissions()
  const { toast } = useToast()
  const [company, setCompany] = useState<Company | null>(null)
  const [form, setForm] = useState<Partial<Company>>({})
  const [criteria, setCriteria] = useState<ScoreCriterion[]>([])
  const [contacts, setContacts] = useState<Contact[]>([])
  const [opportunities, setOpportunities] = useState<Opportunity[]>([])
  const [users, setUsers] = useState<AppUser[]>([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [contactModal, setContactModal] = useState(false)
  const [editingContact, setEditingContact] = useState<Contact | null>(null)
  const [opportunityModal, setOpportunityModal] = useState(false)
  const [followupModal, setFollowupModal] = useState(false)
  const [followup, setFollowup] = useState({ next_step: '', next_followup_date: '' })
  const [archiveOpen, setArchiveOpen] = useState(false)
  const load = useCallback(async () => {
    setLoading(true)
    try {
      const [record, scoreCriteria, contactRows, opportunityRows, userRows] = await Promise.all([
        companiesService.one(id, { expand: 'owner,duplicate_of' }),
        scoreService.criteria({ sort: 'order' }),
        contactsService.all({ filter: `company = '${id}'`, sort: '-is_primary,name' }),
        opportunitiesService.all({
          filter: `company = '${id}'`,
          sort: '-created',
          expand: 'owner',
        }),
        usersService.all({ filter: 'active = true', sort: 'name' }),
      ])
      setCompany(record)
      setForm(record)
      setCriteria(scoreCriteria)
      setContacts(contactRows)
      setOpportunities(opportunityRows)
      setUsers(userRows)
      setFollowup({
        next_step: record.next_step,
        next_followup_date: dateInput(record.next_followup_date),
      })
    } catch (error) {
      toast({
        variant: 'destructive',
        title: 'Não foi possível abrir a empresa',
        description: getErrorMessage(error),
      })
      navigate('/leads')
    } finally {
      setLoading(false)
    }
  }, [id, navigate, toast])
  useEffect(() => {
    load()
  }, [load])
  const scoreColor = !company?.score
    ? '#94A3B8'
    : company.score >= 75
      ? '#16A34A'
      : company.score >= 50
        ? '#D97706'
        : '#DC2626'
  const scoreFields = useMemo(
    () => new Set(['fit_service', 'pain_signal', 'decision_access', 'recent_activity']),
    [],
  )
  function setValue(key: keyof Company, value: unknown) {
    setForm((current) => ({ ...current, [key]: value }))
  }
  async function save() {
    if (!company) return
    setSaving(true)
    const oldPriority = company.priority
    try {
      const payload = {
        name: form.name,
        segment: form.segment,
        fit_service: form.fit_service || null,
        pain_signal: form.pain_signal || null,
        decision_access: form.decision_access || null,
        recent_activity: form.recent_activity || null,
        commercial_status: form.commercial_status,
        next_step: form.next_step,
        next_followup_date: form.next_followup_date
          ? fullDate(dateInput(form.next_followup_date))
          : '',
        owner: canAssignOwners ? form.owner : user?.id,
        erp: form.erp,
        regulator: form.regulator,
        bdo_structure: form.bdo_structure,
        partners: form.partners,
        linkedin: form.linkedin,
        commercial_signals: form.commercial_signals,
        proposal_history: form.proposal_history,
        notes: form.notes,
      } as Partial<Company>
      const updated = await companiesService.update(company.id, payload)
      toast({
        title: 'Empresa atualizada',
        description:
          updated.priority !== oldPriority
            ? `O novo score classificou a prioridade como ${priorityLabel(updated.priority)}.`
            : 'As informações foram salvas com sucesso.',
      })
      await load()
    } catch (error) {
      toast({
        variant: 'destructive',
        title: 'Não foi possível salvar',
        description: getErrorMessage(error),
      })
    } finally {
      setSaving(false)
    }
  }
  async function saveFollowup(event: FormEvent) {
    event.preventDefault()
    if (!company) return
    try {
      await companiesService.update(company.id, {
        next_step: followup.next_step,
        next_followup_date: followup.next_followup_date
          ? fullDate(followup.next_followup_date)
          : '',
        commercial_status:
          company.commercial_status === 'nao_contatado'
            ? 'em_prospeccao'
            : company.commercial_status,
      })
      toast({ title: 'Follow-up registrado' })
      setFollowupModal(false)
      load()
    } catch (error) {
      toast({
        variant: 'destructive',
        title: 'Falha ao registrar follow-up',
        description: getErrorMessage(error),
      })
    }
  }
  async function clearDuplicate() {
    if (!company) return
    try {
      await companiesService.update(company.id, { possible_duplicate: false, duplicate_of: '' })
      toast({ title: 'Marcado como não duplicado' })
      load()
    } catch (error) {
      toast({
        variant: 'destructive',
        title: 'Não foi possível atualizar',
        description: getErrorMessage(error),
      })
    }
  }
  async function archive() {
    if (!company) return
    try {
      await companiesService.update(company.id, { archived: true, commercial_status: 'arquivado' })
      toast({ title: 'Empresa arquivada', description: 'O histórico foi preservado.' })
      navigate('/leads')
    } catch (error) {
      toast({
        variant: 'destructive',
        title: 'Não foi possível arquivar',
        description: getErrorMessage(error),
      })
    }
  }
  if (loading)
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <Loader2 className="h-7 w-7 animate-spin text-[#0E1C35]" />
      </div>
    )
  if (!company) return null
  return (
    <div className="space-y-5">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
        <div>
          <Button variant="ghost" size="sm" className="mb-2 -ml-3 text-slate-500" asChild>
            <Link to="/leads">
              <ArrowLeft className="mr-2 h-4 w-4" />
              Base de Leads
            </Link>
          </Button>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="font-heading text-2xl font-bold text-[#0E1C35] md:text-3xl">
              {company.name}
            </h1>
            <PriorityBadge value={company.priority} />
            <CommercialStatusBadge value={company.commercial_status} />
          </div>
          <p className="mt-1 text-sm text-slate-500">
            {company.segment || 'Segmento não informado'} · {company.cnpj || 'CNPJ não informado'}
          </p>
        </div>
        <Button onClick={save} disabled={saving} className="bg-[#0E1C35]">
          <Save className="mr-2 h-4 w-4" />
          {saving ? 'Salvando...' : 'Salvar alterações'}
        </Button>
      </div>
      {company.possible_duplicate && (
        <Alert className="border-amber-300 bg-amber-50 text-amber-900">
          <AlertTriangle className="h-4 w-4" />
          <AlertTitle>Possível duplicidade — revisar antes de mesclar</AlertTitle>
          <AlertDescription className="mt-1 flex flex-wrap items-center justify-between gap-3">
            <span>
              {company.expand?.duplicate_of
                ? `Empresa semelhante: ${company.expand.duplicate_of.name}.`
                : 'Encontramos um nome semelhante na base.'}{' '}
              A mesclagem automática não é realizada nesta etapa.
            </span>
            <Button
              variant="outline"
              size="sm"
              onClick={clearDuplicate}
              className="border-amber-300 bg-white"
            >
              <Check className="mr-2 h-4 w-4" />
              Não é duplicata
            </Button>
          </AlertDescription>
        </Alert>
      )}
      <div className="grid gap-5 xl:grid-cols-[minmax(0,1.5fr)_minmax(360px,0.75fr)]">
        <div className="space-y-5">
          <Card className="border-slate-200 shadow-sm">
            <CardHeader className="flex-row items-center justify-between">
              <CardTitle className="font-heading text-lg text-[#0E1C35]">Score Comercial</CardTitle>
              <div
                className="relative flex h-24 w-24 items-center justify-center rounded-full"
                style={{
                  background: `conic-gradient(${scoreColor} ${(company.score || 0) * 3.6}deg, #E2E8F0 0deg)`,
                }}
              >
                <div className="flex h-[76px] w-[76px] flex-col items-center justify-center rounded-full bg-white">
                  <strong className="font-heading text-2xl text-[#0E1C35]">
                    {company.score || '—'}
                  </strong>
                  <span className="text-[10px] text-slate-500">de 100</span>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              <div className="grid gap-4 sm:grid-cols-2">
                {criteria.map((criterion) => (
                  <div key={criterion.id} className="rounded-xl border border-slate-200 p-4">
                    <div className="mb-3">
                      <p className="font-semibold text-slate-800">{criterion.label}</p>
                      <p className="text-xs text-slate-500">{criterion.description}</p>
                    </div>
                    <Select
                      value={form[criterion.code] ? String(form[criterion.code]) : 'empty'}
                      onValueChange={(value) =>
                        setValue(criterion.code, value === 'empty' ? 0 : Number(value))
                      }
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="empty">— Não avaliado</SelectItem>
                        {[1, 2, 3, 4, 5].map((value) => (
                          <SelectItem key={value} value={String(value)}>
                            {value} —{' '}
                            {value === 1
                              ? 'Muito baixo'
                              : value === 2
                                ? 'Baixo'
                                : value === 3
                                  ? 'Médio'
                                  : value === 4
                                    ? 'Alto'
                                    : 'Muito alto'}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                ))}
              </div>
              <p className="mt-4 flex items-center gap-2 text-xs text-slate-500">
                <CircleGauge className="h-4 w-4" />O score é calculado somente quando os quatro
                critérios estão preenchidos.
              </p>
            </CardContent>
          </Card>
          <Card className="border-slate-200 shadow-sm">
            <CardHeader>
              <CardTitle className="font-heading text-lg text-[#0E1C35]">
                Dados comerciais
              </CardTitle>
            </CardHeader>
            <CardContent className="grid gap-5 md:grid-cols-2">
              <div className="space-y-2">
                <Label>Status comercial</Label>
                <Select
                  value={form.commercial_status}
                  onValueChange={(value: CommercialStatus) => setValue('commercial_status', value)}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {commercialStatuses.map((item) => (
                      <SelectItem key={item.value} value={item.value}>
                        {item.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Responsável</Label>
                <Select
                  value={form.owner}
                  onValueChange={(value) => setValue('owner', value)}
                  disabled={!canAssignOwners}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Não atribuído" />
                  </SelectTrigger>
                  <SelectContent>
                    {users.map((item) => (
                      <SelectItem key={item.id} value={item.id}>
                        {item.name || item.email}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2 md:col-span-2">
                <Label>Próximo passo</Label>
                <Input
                  value={form.next_step || ''}
                  onChange={(e) => setValue('next_step', e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label>Próximo follow-up</Label>
                <Input
                  type="date"
                  value={dateInput(form.next_followup_date)}
                  onChange={(e) => setValue('next_followup_date', e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label>Observações</Label>
                <Textarea
                  value={form.notes || ''}
                  onChange={(e) => setValue('notes', e.target.value)}
                  rows={3}
                />
              </div>
            </CardContent>
          </Card>
          <Card className="border-slate-200 shadow-sm">
            <CardHeader>
              <CardTitle className="font-heading text-lg text-[#0E1C35]">
                Informações complementares
              </CardTitle>
            </CardHeader>
            <CardContent className="grid gap-5 md:grid-cols-2">
              {(
                [
                  ['erp', 'ERP'],
                  ['regulator', 'Órgão regulador'],
                  ['bdo_structure', 'Estrutura BDO'],
                  ['partners', 'Sócios'],
                  ['linkedin', 'LinkedIn'],
                  ['commercial_signals', 'Sinais comerciais'],
                  ['proposal_history', 'Histórico de propostas'],
                ] as [string, string][]
              ).map(([rawKey, label]) => {
                const key = rawKey as keyof Company
                return (
                  <div
                    key={key}
                    className={cn(
                      'space-y-2',
                      [
                        'bdo_structure',
                        'partners',
                        'commercial_signals',
                        'proposal_history',
                      ].includes(rawKey) && 'md:col-span-2',
                    )}
                  >
                    <Label>{label}</Label>
                    {[
                      'bdo_structure',
                      'partners',
                      'commercial_signals',
                      'proposal_history',
                    ].includes(rawKey) ? (
                      <Textarea
                        rows={3}
                        value={String(form[key] || '')}
                        onChange={(e) => setValue(key, e.target.value)}
                      />
                    ) : (
                      <Input
                        type={key === 'linkedin' ? 'url' : 'text'}
                        value={String(form[key] || '')}
                        onChange={(e) => setValue(key, e.target.value)}
                      />
                    )}
                  </div>
                )
              })}
            </CardContent>
          </Card>
        </div>
        <aside className="space-y-5">
          <Card className="border-slate-200 shadow-sm">
            <CardHeader className="flex-row items-center justify-between">
              <CardTitle className="font-heading text-lg text-[#0E1C35]">Contatos</CardTitle>
              <Button
                size="sm"
                variant="outline"
                onClick={() => {
                  setEditingContact(null)
                  setContactModal(true)
                }}
              >
                <Plus className="mr-1 h-4 w-4" />
                Adicionar
              </Button>
            </CardHeader>
            <CardContent className="space-y-3">
              {contacts.length === 0 ? (
                <div className="rounded-lg border border-dashed p-6 text-center text-sm text-slate-500">
                  <UserRound className="mx-auto mb-2 h-7 w-7 text-slate-300" />
                  Nenhum contato vinculado.
                </div>
              ) : (
                contacts.map((contact) => (
                  <button
                    key={contact.id}
                    onClick={() => {
                      setEditingContact(contact)
                      setContactModal(true)
                    }}
                    className="w-full rounded-xl border p-3 text-left transition hover:bg-slate-50"
                  >
                    <div className="flex items-start justify-between">
                      <div>
                        <p className="font-semibold text-slate-800">{contact.name}</p>
                        <p className="text-xs text-slate-500">
                          {contact.role || 'Cargo não informado'}
                        </p>
                      </div>
                      <Pencil className="h-3.5 w-3.5 text-slate-400" />
                    </div>
                    <div className="mt-2 flex flex-wrap gap-1">
                      {contact.is_primary && (
                        <Badge className="bg-blue-100 text-blue-700 hover:bg-blue-100">
                          Principal
                        </Badge>
                      )}
                      {contact.status === 'historico' && (
                        <Badge variant="secondary">Histórico</Badge>
                      )}
                      {contact.status === 'sem_cargo_atual' && (
                        <Badge variant="secondary">Sem cargo atual</Badge>
                      )}
                    </div>
                    <p className="mt-2 text-xs text-slate-500">
                      {contact.email || contact.phone || 'Sem dados de contato'}
                    </p>
                  </button>
                ))
              )}
            </CardContent>
          </Card>
          <Card className="border-slate-200 shadow-sm">
            <CardHeader className="flex-row items-center justify-between">
              <CardTitle className="font-heading text-lg text-[#0E1C35]">Oportunidades</CardTitle>
              <Button size="sm" variant="outline" onClick={() => setOpportunityModal(true)}>
                <Plus className="mr-1 h-4 w-4" />
                Criar
              </Button>
            </CardHeader>
            <CardContent className="space-y-3">
              {opportunities.length === 0 ? (
                <div className="rounded-lg border border-dashed p-6 text-center text-sm text-slate-500">
                  <BriefcaseBusiness className="mx-auto mb-2 h-7 w-7 text-slate-300" />
                  Nenhuma oportunidade aberta.
                </div>
              ) : (
                opportunities.map((opportunity) => (
                  <div key={opportunity.id} className="rounded-xl border p-3">
                    <div className="flex items-start justify-between gap-2">
                      <p className="font-semibold text-slate-800">{opportunity.title}</p>
                      <StageBadge value={opportunity.stage} />
                    </div>
                    <p className="mt-2 font-heading text-lg font-bold text-[#0E1C35]">
                      {formatCurrency(opportunity.estimated_value)}
                    </p>
                    <p className="text-xs text-slate-500">
                      {opportunity.expand?.owner?.name || 'Sem responsável'}
                    </p>
                  </div>
                ))
              )}
            </CardContent>
          </Card>
          <Card className="border-slate-200 shadow-sm">
            <CardHeader>
              <CardTitle className="font-heading text-lg text-[#0E1C35]">Ações rápidas</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-2">
              <Button
                variant="outline"
                className="justify-start"
                onClick={() => setFollowupModal(true)}
              >
                <CalendarPlus className="mr-2 h-4 w-4" />
                Registrar follow-up
              </Button>
              <Button
                variant="outline"
                className="justify-start"
                onClick={() => setOpportunityModal(true)}
              >
                <BriefcaseBusiness className="mr-2 h-4 w-4" />
                Criar oportunidade
              </Button>
              <Separator className="my-1" />
              <Button
                variant="ghost"
                className="justify-start text-red-600 hover:bg-red-50 hover:text-red-700"
                onClick={() => setArchiveOpen(true)}
              >
                <Archive className="mr-2 h-4 w-4" />
                Arquivar empresa
              </Button>
            </CardContent>
          </Card>
          <Card className="border-slate-200 bg-slate-50/70 shadow-none">
            <CardContent className="pt-5 text-xs text-slate-500">
              <p>Cadastrado em {formatDate(company.created)}</p>
              <p>Última atualização em {formatDate(company.updated)}</p>
              {company.linkedin && (
                <a
                  href={company.linkedin}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-2 flex items-center gap-1 text-blue-700 hover:underline"
                >
                  Abrir LinkedIn <ExternalLink className="h-3 w-3" />
                </a>
              )}
            </CardContent>
          </Card>
        </aside>
      </div>
      <ContactModal
        open={contactModal}
        onOpenChange={setContactModal}
        companyId={company.id}
        contact={editingContact}
        onSaved={load}
      />
      <OpportunityModal
        open={opportunityModal}
        onOpenChange={setOpportunityModal}
        companyId={company.id}
        onSaved={load}
      />
      <Dialog open={followupModal} onOpenChange={setFollowupModal}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Registrar follow-up</DialogTitle>
          </DialogHeader>
          <form onSubmit={saveFollowup} className="space-y-4">
            <div className="space-y-2">
              <Label>Próximo passo *</Label>
              <Input
                value={followup.next_step}
                onChange={(e) => setFollowup({ ...followup, next_step: e.target.value })}
                required
              />
            </div>
            <div className="space-y-2">
              <Label>Data do próximo follow-up *</Label>
              <Input
                type="date"
                value={followup.next_followup_date}
                onChange={(e) => setFollowup({ ...followup, next_followup_date: e.target.value })}
                required
              />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setFollowupModal(false)}>
                Cancelar
              </Button>
              <Button className="bg-[#0E1C35]">Registrar</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
      <AlertDialog open={archiveOpen} onOpenChange={setArchiveOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Arquivar {company.name}?</AlertDialogTitle>
            <AlertDialogDescription>
              A empresa sairá da base ativa, mas seus contatos, oportunidades e histórico
              permanecerão preservados.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={archive} className="bg-red-600">
              Arquivar
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
