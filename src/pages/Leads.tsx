import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  Archive,
  ArrowDownUp,
  Building2,
  ChevronLeft,
  ChevronRight,
  Download,
  Eye,
  Filter,
  MoreHorizontal,
  Pencil,
  Plus,
  Search,
  Upload,
  Users,
} from 'lucide-react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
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
import { Card, CardContent } from '@/components/ui/card'
import { Checkbox } from '@/components/ui/checkbox'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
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
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { PageHeader } from '@/components/PageHeader'
import { CommercialStatusBadge, PriorityBadge } from '@/components/StatusBadges'
import { useAuth, usePermissions } from '@/contexts/AuthContext'
import { useToast } from '@/hooks/use-toast'
import pb from '@/lib/pocketbase/client'
import { escapeFilter, formatCurrency, priorityLabel } from '@/lib/format'
import { getErrorMessage } from '@/lib/pocketbase/errors'
import { companiesService, usersService } from '@/services/crm'
import type { AppUser, CommercialStatus, Company, Priority } from '@/types/crm'
import { cn } from '@/lib/utils'
import { ImportManager } from '@/components/import/ImportManager'

const priorities: Priority[] = ['alta', 'media', 'baixa', 'nao_avaliada']
const statuses: { value: CommercialStatus; label: string }[] = [
  { value: 'nao_contatado', label: 'Não contatado' },
  { value: 'em_prospeccao', label: 'Em prospecção' },
  { value: 'em_qualificacao', label: 'Em qualificação' },
  { value: 'reuniao_agendada', label: 'Reunião agendada' },
  { value: 'proposta_enviada', label: 'Proposta enviada' },
  { value: 'em_negociacao', label: 'Em negociação' },
  { value: 'cliente', label: 'Cliente' },
  { value: 'sem_interesse', label: 'Sem interesse' },
]

export default function Leads() {
  const { user } = useAuth()
  const { canAssignOwners, isManager } = usePermissions()
  const { toast } = useToast()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const [items, setItems] = useState<Company[]>([])
  const [all, setAll] = useState<Company[]>([])
  const [users, setUsers] = useState<AppUser[]>([])
  const [loading, setLoading] = useState(true)
  const [query, setQuery] = useState('')
  const [debounced, setDebounced] = useState('')
  const [tab, setTab] = useState('all')
  const [priority, setPriority] = useState<Priority | 'all'>('all')
  const [segment, setSegment] = useState('all')
  const [status, setStatus] = useState<CommercialStatus | 'all'>('all')
  const [owner, setOwner] = useState('all')
  const [sort, setSort] = useState('-score')
  const [page, setPage] = useState(1)
  const [perPage, setPerPage] = useState(25)
  const [totalPages, setTotalPages] = useState(1)
  const [totalItems, setTotalItems] = useState(0)
  const [selected, setSelected] = useState<string[]>([])
  const [archiveTarget, setArchiveTarget] = useState<Company | null>(null)
  const [bulkOwner, setBulkOwner] = useState('')
  const [importOpen, setImportOpen] = useState(false)
  useEffect(() => {
    const timer = window.setTimeout(() => setDebounced(query.trim()), 300)
    return () => window.clearTimeout(timer)
  }, [query])
  useEffect(() => {
    if (searchParams.get('filter') === 'overdue') setTab('overdue')
  }, [searchParams])
  useEffect(() => {
    usersService
      .all({ sort: 'name' })
      .then(setUsers)
      .catch(() => setUsers([]))
  }, [])
  const baseFilter = useMemo(() => {
    const filters = ['archived = false']
    if (debounced) {
      const term = escapeFilter(debounced)
      filters.push(`(name ~ '${term}' || cnpj ~ '${term}' || main_contact_name ~ '${term}')`)
    }
    if (priority !== 'all') filters.push(`priority = '${priority}'`)
    if (segment !== 'all') filters.push(`segment = '${escapeFilter(segment)}'`)
    if (status !== 'all') filters.push(`commercial_status = '${status}'`)
    if (owner !== 'all') filters.push(`owner = '${owner}'`)
    if (tab === 'mine') filters.push(`owner = '${user?.id}'`)
    if (tab === 'priority') filters.push("priority = 'alta'")
    if (tab === 'uncontacted') filters.push("commercial_status = 'nao_contatado'")
    if (tab === 'overdue')
      filters.push(
        `next_followup_date != '' && next_followup_date < '${new Date().toISOString().slice(0, 10)} 00:00:00.000Z'`,
      )
    return filters.join(' && ')
  }, [debounced, owner, priority, segment, status, tab, user?.id])
  const load = useCallback(async () => {
    setLoading(true)
    try {
      const [result, counts] = await Promise.all([
        companiesService.list(page, perPage, { filter: baseFilter, sort, expand: 'owner' }),
        companiesService.all({
          filter: 'archived = false',
          expand: 'owner',
          sort: '-score',
          requestKey: null,
        }),
      ])
      setItems(result.items)
      setTotalPages(result.totalPages)
      setTotalItems(result.totalItems)
      setAll(counts)
    } catch (error) {
      toast({
        variant: 'destructive',
        title: 'Erro ao carregar leads',
        description: getErrorMessage(error),
      })
    } finally {
      setLoading(false)
    }
  }, [baseFilter, page, perPage, sort, toast])
  useEffect(() => {
    load()
  }, [load])
  useEffect(() => {
    const unsubscribe = pb
      .collection('companies')
      .subscribe('*', () => load())
      .catch(() => undefined)
    return () => {
      void unsubscribe.then((fn) => fn?.())
    }
  }, [load])
  useEffect(() => {
    setPage(1)
    setSelected([])
  }, [baseFilter, perPage])
  const counts = useMemo(
    () => ({
      all: all.length,
      mine: all.filter((x) => x.owner === user?.id).length,
      priority: all.filter((x) => x.priority === 'alta').length,
      uncontacted: all.filter((x) => x.commercial_status === 'nao_contatado').length,
      alta: all.filter((x) => x.priority === 'alta').length,
      media: all.filter((x) => x.priority === 'media').length,
      baixa: all.filter((x) => x.priority === 'baixa').length,
      nao_avaliada: all.filter((x) => x.priority === 'nao_avaliada').length,
    }),
    [all, user?.id],
  )
  const segments = useMemo(
    () => Array.from(new Set(all.map((x) => x.segment).filter(Boolean))).sort(),
    [all],
  )
  function toggleSort(field: string) {
    setSort((current) => (current === field ? `-${field}` : field))
    setPage(1)
  }
  async function archive() {
    if (!archiveTarget) return
    try {
      await companiesService.update(archiveTarget.id, {
        archived: true,
        commercial_status: 'arquivado',
      })
      toast({ title: 'Lead arquivado', description: 'O histórico comercial foi preservado.' })
      setArchiveTarget(null)
      load()
    } catch (error) {
      toast({
        variant: 'destructive',
        title: 'Não foi possível arquivar',
        description: getErrorMessage(error),
      })
    }
  }
  async function assignBulk() {
    if (!bulkOwner || selected.length === 0) return
    try {
      await Promise.all(selected.map((id) => companiesService.update(id, { owner: bulkOwner })))
      toast({ title: `${selected.length} lead(s) reatribuído(s)` })
      setSelected([])
      setBulkOwner('')
      load()
    } catch (error) {
      toast({
        variant: 'destructive',
        title: 'Falha na atribuição',
        description: getErrorMessage(error),
      })
    }
  }
  function exportCsv() {
    const headers = [
      'Empresa',
      'CNPJ',
      'Segmento',
      'Contato',
      'Telefone',
      'Faturamento',
      'Score',
      'Prioridade',
      'Status',
      'Próximo passo',
      'Responsável',
    ]
    const rows = items.map((x) => [
      x.name,
      x.cnpj,
      x.segment,
      x.main_contact_name,
      x.phone,
      x.annual_revenue,
      x.score,
      priorityLabel(x.priority),
      x.commercial_status,
      x.next_step,
      x.expand?.owner?.name ?? '',
    ])
    const csv = [headers, ...rows]
      .map((row) => row.map((cell) => `"${String(cell ?? '').replace(/"/g, '""')}"`).join(';'))
      .join('\n')
    const blob = new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = 'base-de-leads.csv'
    link.click()
    URL.revokeObjectURL(url)
  }
  return (
    <div className="space-y-5">
      <PageHeader
        title="Base de Leads"
        description="Empresas e relacionamentos comerciais em um só lugar."
        actions={
          <>
            {isManager && (
              <Button variant="outline" onClick={() => setImportOpen(true)}>
                <Upload className="mr-2 h-4 w-4" />
                Importar Planilha
              </Button>
            )}
            <Button variant="outline" onClick={exportCsv}>
              <Download className="mr-2 h-4 w-4" />
              Exportar
            </Button>
            <Button asChild className="bg-[#0E1C35]">
              <Link to="/leads/novo">
                <Plus className="mr-2 h-4 w-4" />
                Novo Lead
              </Link>
            </Button>
          </>
        }
      />
      <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
        {priorities.map((item) => (
          <button
            key={item}
            onClick={() => setPriority(priority === item ? 'all' : item)}
            className={cn(
              'rounded-xl border bg-white px-4 py-3 text-left shadow-sm transition hover:-translate-y-0.5 hover:shadow',
              priority === item && 'ring-2 ring-[#0E1C35]',
            )}
          >
            <span className="text-xs text-slate-500">{priorityLabel(item)}</span>
            <strong className="mt-1 block font-heading text-xl text-[#0E1C35]">
              {counts[item]}
            </strong>
          </button>
        ))}
      </div>
      <Card className="border-slate-200 shadow-sm">
        <CardContent className="p-0">
          <div className="flex flex-col gap-3 border-b p-4 lg:flex-row lg:items-center">
            <div className="relative min-w-64 flex-1">
              <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
              <Input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                className="pl-9"
                placeholder="Buscar por empresa, CNPJ ou contato..."
              />
            </div>
            <Popover>
              <PopoverTrigger asChild>
                <Button variant="outline">
                  <Filter className="mr-2 h-4 w-4" />
                  Filtros
                  {[segment, status, owner].filter((x) => x !== 'all').length > 0 && (
                    <Badge className="ml-2 h-5 bg-[#0E1C35]">
                      {[segment, status, owner].filter((x) => x !== 'all').length}
                    </Badge>
                  )}
                </Button>
              </PopoverTrigger>
              <PopoverContent align="end" className="w-72 space-y-4">
                <div className="space-y-2">
                  <Label>Segmento</Label>
                  <Select value={segment} onValueChange={setSegment}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">Todos</SelectItem>
                      {segments.map((item) => (
                        <SelectItem key={item} value={item}>
                          {item}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>Status</Label>
                  <Select
                    value={status}
                    onValueChange={(value: CommercialStatus | 'all') => setStatus(value)}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">Todos</SelectItem>
                      {statuses.map((item) => (
                        <SelectItem key={item.value} value={item.value}>
                          {item.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>Responsável</Label>
                  <Select value={owner} onValueChange={setOwner}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">Todos</SelectItem>
                      {users.map((item) => (
                        <SelectItem key={item.id} value={item.id}>
                          {item.name || item.email}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <Button
                  variant="ghost"
                  className="w-full"
                  onClick={() => {
                    setSegment('all')
                    setStatus('all')
                    setOwner('all')
                    setPriority('all')
                  }}
                >
                  Limpar filtros
                </Button>
              </PopoverContent>
            </Popover>
          </div>
          <div className="border-b px-4">
            <Tabs value={tab} onValueChange={setTab}>
              <TabsList className="h-12 w-full justify-start gap-2 bg-transparent p-0">
                <TabsTrigger
                  value="all"
                  className="h-12 rounded-none border-b-2 border-transparent data-[state=active]:border-[#0E1C35] data-[state=active]:bg-transparent data-[state=active]:shadow-none"
                >
                  Todos ({counts.all})
                </TabsTrigger>
                <TabsTrigger
                  value="mine"
                  className="h-12 rounded-none border-b-2 border-transparent data-[state=active]:border-[#0E1C35] data-[state=active]:bg-transparent data-[state=active]:shadow-none"
                >
                  Meus leads ({counts.mine})
                </TabsTrigger>
                <TabsTrigger
                  value="priority"
                  className="h-12 rounded-none border-b-2 border-transparent data-[state=active]:border-[#0E1C35] data-[state=active]:bg-transparent data-[state=active]:shadow-none"
                >
                  Prioritários ({counts.priority})
                </TabsTrigger>
                <TabsTrigger
                  value="uncontacted"
                  className="h-12 rounded-none border-b-2 border-transparent data-[state=active]:border-[#0E1C35] data-[state=active]:bg-transparent data-[state=active]:shadow-none"
                >
                  Sem contato ({counts.uncontacted})
                </TabsTrigger>
                {tab === 'overdue' && <TabsTrigger value="overdue">Vencidos</TabsTrigger>}
              </TabsList>
            </Tabs>
          </div>
          {canAssignOwners && selected.length > 0 && (
            <div className="flex flex-wrap items-center gap-3 bg-blue-50 px-4 py-3 text-sm">
              <Users className="h-4 w-4 text-blue-700" />
              <strong>{selected.length} selecionado(s)</strong>
              <Select value={bulkOwner} onValueChange={setBulkOwner}>
                <SelectTrigger className="h-8 w-52 bg-white">
                  <SelectValue placeholder="Atribuir responsável" />
                </SelectTrigger>
                <SelectContent>
                  {users
                    .filter((x) => x.active)
                    .map((item) => (
                      <SelectItem key={item.id} value={item.id}>
                        {item.name || item.email}
                      </SelectItem>
                    ))}
                </SelectContent>
              </Select>
              <Button size="sm" onClick={assignBulk} disabled={!bulkOwner}>
                Aplicar
              </Button>
            </div>
          )}
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow className="bg-slate-50/80">
                  <TableHead className="w-10">
                    <Checkbox
                      checked={items.length > 0 && selected.length === items.length}
                      onCheckedChange={(checked) =>
                        setSelected(checked ? items.map((x) => x.id) : [])
                      }
                    />
                  </TableHead>
                  <TableHead>
                    <button className="flex items-center gap-1" onClick={() => toggleSort('name')}>
                      Empresa <ArrowDownUp className="h-3 w-3" />
                    </button>
                  </TableHead>
                  <TableHead>Segmento</TableHead>
                  <TableHead>Contato</TableHead>
                  <TableHead>Telefone</TableHead>
                  <TableHead>
                    <button
                      className="flex items-center gap-1"
                      onClick={() => toggleSort('annual_revenue')}
                    >
                      Faturamento <ArrowDownUp className="h-3 w-3" />
                    </button>
                  </TableHead>
                  <TableHead>
                    <button className="flex items-center gap-1" onClick={() => toggleSort('score')}>
                      Score <ArrowDownUp className="h-3 w-3" />
                    </button>
                  </TableHead>
                  <TableHead>Prioridade</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>
                    <button
                      className="flex items-center gap-1"
                      onClick={() => toggleSort('next_followup_date')}
                    >
                      Próximo Passo <ArrowDownUp className="h-3 w-3" />
                    </button>
                  </TableHead>
                  <TableHead>Responsável</TableHead>
                  <TableHead className="w-10" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading ? (
                  <TableRow>
                    <TableCell colSpan={12} className="h-40 text-center text-slate-500">
                      Carregando base de leads...
                    </TableCell>
                  </TableRow>
                ) : items.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={12} className="h-48 text-center">
                      <Building2 className="mx-auto mb-3 h-9 w-9 text-slate-300" />
                      <p className="font-medium">Nenhum lead encontrado</p>
                      <p className="text-sm text-slate-500">
                        Ajuste os filtros ou cadastre uma nova empresa.
                      </p>
                    </TableCell>
                  </TableRow>
                ) : (
                  items.map((company) => (
                    <TableRow
                      key={company.id}
                      className="cursor-pointer hover:bg-slate-50"
                      onDoubleClick={() => navigate(`/leads/${company.id}`)}
                    >
                      <TableCell>
                        <Checkbox
                          checked={selected.includes(company.id)}
                          onCheckedChange={(checked) =>
                            setSelected(
                              checked
                                ? [...selected, company.id]
                                : selected.filter((id) => id !== company.id),
                            )
                          }
                        />
                      </TableCell>
                      <TableCell className="min-w-52">
                        <Link
                          to={`/leads/${company.id}`}
                          className="font-semibold text-[#0E1C35] hover:text-blue-700 hover:underline"
                        >
                          {company.name}
                        </Link>
                        {company.possible_duplicate && (
                          <Badge className="ml-2 bg-amber-100 text-[10px] text-amber-800 hover:bg-amber-100">
                            Revisar duplicidade
                          </Badge>
                        )}
                        <p className="text-[11px] text-slate-400">
                          {company.cnpj || 'CNPJ não informado'}
                        </p>
                      </TableCell>
                      <TableCell>{company.segment || '—'}</TableCell>
                      <TableCell>
                        <p className="font-medium">{company.main_contact_name || '—'}</p>
                        <p className="text-[11px] text-slate-400">{company.main_contact_role}</p>
                      </TableCell>
                      <TableCell className="whitespace-nowrap">{company.phone || '—'}</TableCell>
                      <TableCell className="whitespace-nowrap">
                        {company.annual_revenue ? formatCurrency(company.annual_revenue) : '—'}
                      </TableCell>
                      <TableCell>
                        <Badge
                          variant="secondary"
                          className={cn(
                            'font-bold',
                            company.score >= 75
                              ? 'bg-emerald-100 text-emerald-800'
                              : company.score >= 50
                                ? 'bg-amber-100 text-amber-800'
                                : company.score
                                  ? 'bg-red-100 text-red-800'
                                  : 'bg-slate-100 text-slate-500',
                          )}
                        >
                          {company.score || '—'}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <PriorityBadge value={company.priority} />
                      </TableCell>
                      <TableCell>
                        <CommercialStatusBadge value={company.commercial_status} />
                      </TableCell>
                      <TableCell className="max-w-56">
                        <p className="truncate">{company.next_step || '—'}</p>
                        {company.next_followup_date && (
                          <p className="text-[11px] text-slate-400">
                            Follow-up:{' '}
                            {new Date(company.next_followup_date).toLocaleDateString('pt-BR', {
                              timeZone: 'UTC',
                            })}
                          </p>
                        )}
                      </TableCell>
                      <TableCell>{company.expand?.owner?.name || 'Não atribuído'}</TableCell>
                      <TableCell>
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="icon">
                              <MoreHorizontal className="h-4 w-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuItem onSelect={() => navigate(`/leads/${company.id}`)}>
                              <Eye className="mr-2 h-4 w-4" />
                              Ver detalhes
                            </DropdownMenuItem>
                            <DropdownMenuItem
                              onSelect={() => navigate(`/leads/${company.id}?edit=1`)}
                            >
                              <Pencil className="mr-2 h-4 w-4" />
                              Editar
                            </DropdownMenuItem>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem
                              className="text-red-600"
                              onSelect={() => setArchiveTarget(company)}
                            >
                              <Archive className="mr-2 h-4 w-4" />
                              Arquivar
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
          <div className="flex flex-col items-center justify-between gap-3 border-t p-4 text-sm text-slate-500 sm:flex-row">
            <div className="flex items-center gap-2">
              <span>{totalItems} resultado(s)</span>
              <Select value={String(perPage)} onValueChange={(value) => setPerPage(Number(value))}>
                <SelectTrigger className="h-8 w-24">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="25">25 / pág.</SelectItem>
                  <SelectItem value="50">50 / pág.</SelectItem>
                  <SelectItem value="100">100 / pág.</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="icon"
                disabled={page <= 1}
                onClick={() => setPage(page - 1)}
              >
                <ChevronLeft className="h-4 w-4" />
              </Button>
              <span>
                Página {page} de {Math.max(totalPages, 1)}
              </span>
              <Button
                variant="outline"
                size="icon"
                disabled={page >= totalPages}
                onClick={() => setPage(page + 1)}
              >
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>
      <AlertDialog open={!!archiveTarget} onOpenChange={(open) => !open && setArchiveTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Arquivar {archiveTarget?.name}?</AlertDialogTitle>
            <AlertDialogDescription>
              A empresa deixará a base ativa, mas contatos, oportunidades e todo o histórico
              comercial serão preservados.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={archive} className="bg-red-600 hover:bg-red-700">
              Arquivar
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      {isManager && (
        <ImportManager
          open={importOpen}
          onOpenChange={setImportOpen}
          companies={all}
          onImported={load}
          canArchiveSamples={false}
        />
      )}
    </div>
  )
}
