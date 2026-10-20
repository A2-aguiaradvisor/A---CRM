import { useEffect, useState, type FormEvent } from 'react'
import { Loader2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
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
import { Textarea } from '@/components/ui/textarea'
import { useToast } from '@/hooks/use-toast'
import { useAuth, usePermissions } from '@/contexts/AuthContext'
import { opportunitiesService, usersService } from '@/services/crm'
import type { AppUser, Opportunity, OpportunityStage } from '@/types/crm'
import { getErrorMessage } from '@/lib/pocketbase/errors'

const empty = {
  title: '',
  service_interest: '',
  estimated_value: '',
  revenue_type: 'projeto_pontual',
  stage: 'prospeccao' as OpportunityStage,
  owner: '',
  probability: '10',
  close_date: '',
  next_step: '',
  notes: '',
}

export function OpportunityModal({
  open,
  onOpenChange,
  companyId,
  onSaved,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  companyId: string
  onSaved?: () => void
}) {
  const { user } = useAuth()
  const { canAssignOwners } = usePermissions()
  const { toast } = useToast()
  const [users, setUsers] = useState<AppUser[]>([])
  const [form, setForm] = useState(empty)
  const [loading, setLoading] = useState(false)
  useEffect(() => {
    if (open) {
      setForm({ ...empty, owner: user?.id ?? '' })
      usersService
        .all({ sort: 'name', filter: 'active = true' })
        .then(setUsers)
        .catch(() => setUsers([]))
    }
  }, [open, user?.id])
  async function submit(event: FormEvent) {
    event.preventDefault()
    setLoading(true)
    try {
      await opportunitiesService.create({
        company: companyId,
        title: form.title,
        service_interest: form.service_interest,
        estimated_value: form.estimated_value ? Number(form.estimated_value) : 0,
        revenue_type: form.revenue_type as Opportunity['revenue_type'],
        stage: form.stage,
        owner: canAssignOwners ? form.owner : user?.id,
        probability: Number(form.probability) || 0,
        close_date: form.close_date ? `${form.close_date} 00:00:00.000Z` : '',
        next_step: form.next_step,
        notes: form.notes,
      })
      toast({
        title: 'Oportunidade criada',
        description: 'Ela já aparece nos indicadores e na ficha da empresa.',
      })
      onOpenChange(false)
      onSaved?.()
    } catch (error) {
      toast({
        variant: 'destructive',
        title: 'Não foi possível criar',
        description: getErrorMessage(error),
      })
    } finally {
      setLoading(false)
    }
  }
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl">
        <DialogHeader>
          <DialogTitle>Nova oportunidade</DialogTitle>
          <DialogDescription>
            Crie uma oportunidade comercial vinculada a esta empresa.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-4">
          <div className="space-y-2">
            <Label>Título *</Label>
            <Input
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              required
              placeholder="Ex.: Diagnóstico de FP&A"
            />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label>Valor estimado</Label>
              <Input
                type="number"
                min="0"
                value={form.estimated_value}
                onChange={(e) => setForm({ ...form, estimated_value: e.target.value })}
              />
            </div>
            <div className="space-y-2">
              <Label>Etapa</Label>
              <Select
                value={form.stage}
                onValueChange={(value: OpportunityStage) => setForm({ ...form, stage: value })}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="prospeccao">Prospecção</SelectItem>
                  <SelectItem value="qualificacao">Qualificação</SelectItem>
                  <SelectItem value="diagnostico">Diagnóstico</SelectItem>
                  <SelectItem value="definicao_solucao">Definição da solução</SelectItem>
                  <SelectItem value="proposta_enviada">Proposta enviada</SelectItem>
                  <SelectItem value="negociacao">Negociação</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Tipo de receita</Label>
              <Select
                value={form.revenue_type}
                onValueChange={(value) => setForm({ ...form, revenue_type: value })}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="projeto_pontual">Projeto pontual</SelectItem>
                  <SelectItem value="retainer_mensal">Retainer mensal</SelectItem>
                  <SelectItem value="controladoria_terceirizada">
                    Controladoria terceirizada
                  </SelectItem>
                  <SelectItem value="projeto_hibrido">Projeto híbrido</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Probabilidade (%)</Label>
              <Input
                type="number"
                min="0"
                max="100"
                value={form.probability}
                onChange={(e) => setForm({ ...form, probability: e.target.value })}
              />
            </div>
            <div className="space-y-2">
              <Label>Previsão de fechamento</Label>
              <Input
                type="date"
                value={form.close_date}
                onChange={(e) => setForm({ ...form, close_date: e.target.value })}
              />
            </div>
            <div className="space-y-2">
              <Label>Responsável</Label>
              <Select
                value={form.owner}
                onValueChange={(value) => setForm({ ...form, owner: value })}
                disabled={!canAssignOwners}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Selecione" />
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
          </div>
          <div className="space-y-2">
            <Label>Serviço de interesse</Label>
            <Input
              value={form.service_interest}
              onChange={(e) => setForm({ ...form, service_interest: e.target.value })}
            />
          </div>
          <div className="space-y-2">
            <Label>Próximo passo</Label>
            <Input
              value={form.next_step}
              onChange={(e) => setForm({ ...form, next_step: e.target.value })}
            />
          </div>
          <div className="space-y-2">
            <Label>Observações</Label>
            <Textarea
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
            />
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancelar
            </Button>
            <Button disabled={loading} className="bg-[#0E1C35]">
              {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}Criar oportunidade
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
