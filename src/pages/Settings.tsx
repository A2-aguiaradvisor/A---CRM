import { useCallback, useEffect, useMemo, useState } from 'react'
import { Construction, Loader2, Save, SlidersHorizontal } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { Textarea } from '@/components/ui/textarea'
import { PageHeader } from '@/components/PageHeader'
import { useToast } from '@/hooks/use-toast'
import { getErrorMessage } from '@/lib/pocketbase/errors'
import { companiesService, scoreService } from '@/services/crm'
import type { Company, ScoreCriterion, ScoreSettings } from '@/types/crm'

function priority(score: number, high: number, medium: number) {
  return score >= high ? 'alta' : score >= medium ? 'media' : 'baixa'
}
export default function SettingsPage() {
  const { toast } = useToast()
  const [settings, setSettings] = useState<ScoreSettings | null>(null)
  const [criteria, setCriteria] = useState<ScoreCriterion[]>([])
  const [companies, setCompanies] = useState<Company[]>([])
  const [form, setForm] = useState({ high: 75, medium: 50, low: 20 })
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const load = useCallback(async () => {
    setLoading(true)
    try {
      const [s, c, rows] = await Promise.all([
        scoreService.settings(),
        scoreService.criteria({ sort: 'order' }),
        companiesService.all({ filter: 'archived = false' }),
      ])
      setSettings(s)
      setCriteria(c)
      setCompanies(rows)
      setForm({ high: s.high_threshold, medium: s.medium_threshold, low: s.low_threshold })
    } catch (error) {
      toast({
        variant: 'destructive',
        title: 'Erro ao carregar configurações',
        description: getErrorMessage(error),
      })
    } finally {
      setLoading(false)
    }
  }, [toast])
  useEffect(() => {
    load()
  }, [load])
  const changed = useMemo(
    () =>
      !settings
        ? 0
        : companies.filter(
            (x) =>
              x.score &&
              priority(x.score, settings.high_threshold, settings.medium_threshold) !==
                priority(x.score, form.high, form.medium),
          ).length,
    [companies, form, settings],
  )
  async function apply() {
    if (!settings) return
    if (!(form.high > form.medium && form.medium > form.low && form.low >= 0)) {
      toast({
        variant: 'destructive',
        title: 'Limites inválidos',
        description: 'Use valores decrescentes: Alta > Média > Baixa.',
      })
      return
    }
    setSaving(true)
    try {
      await scoreService.updateSettings(settings.id, {
        high_threshold: form.high,
        medium_threshold: form.medium,
        low_threshold: form.low,
      })
      await Promise.all(
        companies
          .filter((x) => x.fit_service && x.pain_signal && x.decision_access && x.recent_activity)
          .map((x) => companiesService.update(x.id, { fit_service: x.fit_service })),
      )
      toast({
        title: 'Regras aplicadas',
        description: 'Os leads avaliados foram reclassificados pelo backend.',
      })
      load()
    } catch (error) {
      toast({
        variant: 'destructive',
        title: 'Não foi possível aplicar',
        description: getErrorMessage(error),
      })
    } finally {
      setSaving(false)
    }
  }
  async function updateCriterion(item: ScoreCriterion, patch: Partial<ScoreCriterion>) {
    try {
      await scoreService.updateCriterion(item.id, patch)
      toast({ title: 'Critério atualizado' })
      load()
    } catch (error) {
      toast({
        variant: 'destructive',
        title: 'Falha ao atualizar critério',
        description: getErrorMessage(error),
      })
    }
  }
  if (loading)
    return (
      <div className="flex min-h-[50vh] items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin" />
      </div>
    )
  return (
    <div className="space-y-5">
      <PageHeader
        title="Configurações"
        description="Ajuste as regras comerciais administradas pelo CRM."
      />
      <Card className="border-slate-200 shadow-sm">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 font-heading text-lg text-[#0E1C35]">
            <SlidersHorizontal className="h-5 w-5" />
            Regras de Score
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="space-y-2">
              <Label>Prioridade Alta a partir de</Label>
              <Input
                type="number"
                min="0"
                max="100"
                value={form.high}
                onChange={(e) => setForm({ ...form, high: Number(e.target.value) })}
              />
            </div>
            <div className="space-y-2">
              <Label>Prioridade Média a partir de</Label>
              <Input
                type="number"
                min="0"
                max="100"
                value={form.medium}
                onChange={(e) => setForm({ ...form, medium: Number(e.target.value) })}
              />
            </div>
            <div className="space-y-2">
              <Label>Prioridade Baixa a partir de</Label>
              <Input
                type="number"
                min="0"
                max="100"
                value={form.low}
                onChange={(e) => setForm({ ...form, low: Number(e.target.value) })}
              />
            </div>
          </div>
          <div className="mt-5 flex flex-col justify-between gap-4 rounded-xl bg-slate-50 p-4 sm:flex-row sm:items-center">
            <div>
              <p className="font-semibold text-slate-800">Preview da reclassificação</p>
              <p className="text-sm text-slate-500">
                <strong className="text-[#0E1C35]">{changed} lead(s)</strong> mudarão de prioridade
                com estes limites.
              </p>
            </div>
            <Button onClick={apply} disabled={saving} className="bg-[#0E1C35]">
              <Save className="mr-2 h-4 w-4" />
              {saving ? 'Aplicando...' : 'Aplicar e reclassificar'}
            </Button>
          </div>
        </CardContent>
      </Card>
      <Card className="border-slate-200 shadow-sm">
        <CardHeader>
          <CardTitle className="font-heading text-lg text-[#0E1C35]">Critérios de Score</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {criteria.map((item) => (
            <CriterionCard key={item.id} item={item} onSave={updateCriterion} />
          ))}
        </CardContent>
      </Card>
      <div className="grid gap-4 md:grid-cols-2">
        <Card className="border-dashed">
          <CardContent className="flex items-center gap-4 p-6">
            <Construction className="h-9 w-9 text-slate-300" />
            <div>
              <h3 className="font-heading font-bold text-[#0E1C35]">Etapas comerciais</h3>
              <p className="text-sm text-slate-500">Personalização disponível em breve.</p>
            </div>
            <Badge className="ml-auto" variant="secondary">
              em breve
            </Badge>
          </CardContent>
        </Card>
        <Card className="border-dashed">
          <CardContent className="flex items-center gap-4 p-6">
            <Construction className="h-9 w-9 text-slate-300" />
            <div>
              <h3 className="font-heading font-bold text-[#0E1C35]">Integrações</h3>
              <p className="text-sm text-slate-500">Conectores externos em uma próxima etapa.</p>
            </div>
            <Badge className="ml-auto" variant="secondary">
              em breve
            </Badge>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
function CriterionCard({
  item,
  onSave,
}: {
  item: ScoreCriterion
  onSave: (item: ScoreCriterion, patch: Partial<ScoreCriterion>) => void
}) {
  const [label, setLabel] = useState(item.label)
  const [description, setDescription] = useState(item.description)
  useEffect(() => {
    setLabel(item.label)
    setDescription(item.description)
  }, [item])
  return (
    <div className="grid gap-3 rounded-xl border p-4 md:grid-cols-[1fr_1.6fr_auto_auto] md:items-end">
      <div className="space-y-2">
        <Label>Rótulo</Label>
        <Input value={label} onChange={(e) => setLabel(e.target.value)} />
      </div>
      <div className="space-y-2">
        <Label>Descrição</Label>
        <Textarea
          className="min-h-10"
          rows={1}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
        />
      </div>
      <div className="flex items-center gap-2 pb-2">
        <Switch checked={item.active} onCheckedChange={(active) => onSave(item, { active })} />
        <span className="text-xs">Ativo</span>
      </div>
      <Button variant="outline" onClick={() => onSave(item, { label, description })}>
        Salvar
      </Button>
    </div>
  )
}
