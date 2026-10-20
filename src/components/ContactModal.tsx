import { useEffect, useState, type FormEvent } from 'react'
import { Loader2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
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
import { contactsService } from '@/services/crm'
import type { Contact } from '@/types/crm'
import { getErrorMessage } from '@/lib/pocketbase/errors'

const empty = {
  name: '',
  role: '',
  email: '',
  phone: '',
  linkedin: '',
  is_primary: false,
  notes: '',
  status: 'ativo' as Contact['status'],
}

export function ContactModal({
  open,
  onOpenChange,
  companyId,
  contact,
  onSaved,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  companyId: string
  contact?: Contact | null
  onSaved?: () => void
}) {
  const [form, setForm] = useState(empty)
  const [loading, setLoading] = useState(false)
  const { toast } = useToast()
  useEffect(() => {
    setForm(
      contact
        ? {
            name: contact.name,
            role: contact.role,
            email: contact.email,
            phone: contact.phone,
            linkedin: contact.linkedin,
            is_primary: contact.is_primary,
            notes: contact.notes,
            status: contact.status,
          }
        : empty,
    )
  }, [contact, open])
  async function submit(event: FormEvent) {
    event.preventDefault()
    setLoading(true)
    try {
      const data = { ...form, company: companyId }
      if (contact) await contactsService.update(contact.id, data)
      else await contactsService.create(data)
      toast({ title: contact ? 'Contato atualizado' : 'Contato adicionado' })
      onOpenChange(false)
      onSaved?.()
    } catch (error) {
      toast({
        variant: 'destructive',
        title: 'Não foi possível salvar',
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
          <DialogTitle>{contact ? 'Editar contato' : 'Novo contato'}</DialogTitle>
          <DialogDescription>
            Registre o vínculo atual com a empresa. Contatos históricos permanecem identificados.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label>Nome *</Label>
              <Input
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                required
              />
            </div>
            <div className="space-y-2">
              <Label>Cargo</Label>
              <Input
                value={form.role}
                onChange={(e) => setForm({ ...form, role: e.target.value })}
              />
            </div>
            <div className="space-y-2">
              <Label>E-mail</Label>
              <Input
                type="email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
              />
            </div>
            <div className="space-y-2">
              <Label>Telefone</Label>
              <Input
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
              />
            </div>
            <div className="space-y-2">
              <Label>LinkedIn</Label>
              <Input
                type="url"
                value={form.linkedin}
                onChange={(e) => setForm({ ...form, linkedin: e.target.value })}
              />
            </div>
            <div className="space-y-2">
              <Label>Status *</Label>
              <Select
                value={form.status}
                onValueChange={(value: Contact['status']) => setForm({ ...form, status: value })}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ativo">Ativo</SelectItem>
                  <SelectItem value="historico">Histórico</SelectItem>
                  <SelectItem value="sem_cargo_atual">Sem cargo atual</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Checkbox
              checked={form.is_primary}
              onCheckedChange={(checked) => setForm({ ...form, is_primary: checked === true })}
              id="primary"
            />
            <Label htmlFor="primary">Marcar como contato principal atual</Label>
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
              {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}Salvar contato
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
