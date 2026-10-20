import { useEffect, useState, type FormEvent } from 'react'
import { ArrowLeft, Loader2, Save } from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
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
import { PageHeader } from '@/components/PageHeader'
import { useAuth, usePermissions } from '@/contexts/AuthContext'
import { useToast } from '@/hooks/use-toast'
import { maskCnpj } from '@/lib/format'
import { extractFieldErrors, getErrorMessage, type FieldErrors } from '@/lib/pocketbase/errors'
import { companiesService, usersService } from '@/services/crm'
import type { AppUser } from '@/types/crm'

const empty = {
  name: '',
  cnpj: '',
  segment: '',
  annual_revenue: '',
  main_contact_name: '',
  main_contact_role: '',
  phone: '',
  email: '',
  address: '',
  owner: '',
  notes: '',
}

export default function LeadNew() {
  const navigate = useNavigate()
  const { user } = useAuth()
  const { canAssignOwners } = usePermissions()
  const { toast } = useToast()
  const [users, setUsers] = useState<AppUser[]>([])
  const [form, setForm] = useState({ ...empty, owner: user?.id ?? '' })
  const [errors, setErrors] = useState<FieldErrors>({})
  const [generalError, setGeneralError] = useState('')
  const [loading, setLoading] = useState(false)
  useEffect(() => {
    usersService
      .all({ filter: 'active = true', sort: 'name' })
      .then(setUsers)
      .catch(() => setUsers([]))
  }, [])
  function field(name: keyof typeof form, label: string, type = 'text', required = false) {
    return (
      <div className="space-y-2">
        <Label htmlFor={name}>
          {label}
          {required && ' *'}
        </Label>
        <Input
          id={name}
          type={type}
          value={form[name]}
          onChange={(e) =>
            setForm({
              ...form,
              [name]: name === 'cnpj' ? maskCnpj(e.target.value) : e.target.value,
            })
          }
          required={required}
          aria-invalid={!!errors[name]}
        />
        {errors[name] && <p className="text-xs text-red-600">{errors[name]}</p>}
      </div>
    )
  }
  async function submit(event: FormEvent) {
    event.preventDefault()
    setErrors({})
    setGeneralError('')
    setLoading(true)
    try {
      const company = await companiesService.create({
        name: form.name.trim(),
        cnpj: form.cnpj.replace(/\D/g, ''),
        segment: form.segment,
        annual_revenue: form.annual_revenue ? Number(form.annual_revenue) : 0,
        main_contact_name: form.main_contact_name,
        main_contact_role: form.main_contact_role,
        phone: form.phone,
        email: form.email,
        address: form.address,
        owner: canAssignOwners ? form.owner : user?.id,
        notes: form.notes,
        priority: 'nao_avaliada',
        commercial_status: 'nao_contatado',
        archived: false,
      })
      toast({
        title: 'Lead cadastrado',
        description: 'Agora você pode avaliar o score e planejar os próximos passos.',
      })
      navigate(`/leads/${company.id}`)
    } catch (error) {
      setErrors(extractFieldErrors(error))
      setGeneralError(getErrorMessage(error))
    } finally {
      setLoading(false)
    }
  }
  return (
    <div className="space-y-6">
      <PageHeader
        title="Novo Lead"
        description="Cadastre uma nova empresa na base comercial."
        actions={
          <Button variant="outline" asChild>
            <Link to="/leads">
              <ArrowLeft className="mr-2 h-4 w-4" />
              Voltar
            </Link>
          </Button>
        }
      />
      <form onSubmit={submit}>
        <Card className="max-w-5xl border-slate-200 shadow-sm">
          <CardHeader>
            <CardTitle className="font-heading text-lg text-[#0E1C35]">Dados da empresa</CardTitle>
          </CardHeader>
          <CardContent className="space-y-5">
            {generalError && (
              <Alert variant="destructive">
                <AlertDescription>{generalError}</AlertDescription>
              </Alert>
            )}
            <div className="grid gap-5 md:grid-cols-2">
              {field('name', 'Nome da empresa', 'text', true)}
              {field('cnpj', 'CNPJ')}
              {field('segment', 'Segmento')}
              {field('annual_revenue', 'Faturamento anual estimado', 'number')}
              {field('main_contact_name', 'Contato principal')}
              {field('main_contact_role', 'Cargo')}
              {field('phone', 'Telefone', 'tel')}
              {field('email', 'E-mail', 'email')}
              <div className="space-y-2 md:col-span-2">
                <Label>Endereço</Label>
                <Input
                  value={form.address}
                  onChange={(e) => setForm({ ...form, address: e.target.value })}
                />
              </div>
              <div className="space-y-2">
                <Label>Responsável comercial</Label>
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
                <p className="text-xs text-slate-500">
                  {canAssignOwners
                    ? 'Você pode atribuir a qualquer usuário ativo.'
                    : 'O lead será atribuído automaticamente a você.'}
                </p>
              </div>
              <div className="space-y-2 md:col-span-2">
                <Label>Observações</Label>
                <Textarea
                  value={form.notes}
                  onChange={(e) => setForm({ ...form, notes: e.target.value })}
                  rows={5}
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 border-t pt-5">
              <Button type="button" variant="outline" onClick={() => navigate('/leads')}>
                Cancelar
              </Button>
              <Button disabled={loading} className="bg-[#0E1C35]">
                <Save className="mr-2 h-4 w-4" />
                {loading ? 'Salvando...' : 'Salvar Lead'}
                {loading && <Loader2 className="ml-2 h-4 w-4 animate-spin" />}
              </Button>
            </div>
          </CardContent>
        </Card>
      </form>
    </div>
  )
}
