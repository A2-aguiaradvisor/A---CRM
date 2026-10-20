import { useEffect, useState, type FormEvent } from 'react'
import { Camera, Loader2, MoreHorizontal, Plus, ShieldCheck, UserCog } from 'lucide-react'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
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
import { PageHeader } from '@/components/PageHeader'
import { useAuth, usePermissions } from '@/contexts/AuthContext'
import { useToast } from '@/hooks/use-toast'
import { formatDate, roleLabel } from '@/lib/format'
import pb from '@/lib/pocketbase/client'
import { getErrorMessage } from '@/lib/pocketbase/errors'
import { usersService } from '@/services/crm'
import type { AppUser, UserRole } from '@/types/crm'

export default function UsersPage() {
  const { user, refresh } = useAuth()
  const { isAdmin } = usePermissions()
  const { toast } = useToast()
  const [users, setUsers] = useState<AppUser[]>([])
  const [open, setOpen] = useState(false)
  const [loading, setLoading] = useState(false)
  const [profileName, setProfileName] = useState(user?.name || '')
  const [form, setForm] = useState({
    name: '',
    email: '',
    password: '',
    role: 'vendedor' as UserRole,
  })
  const load = () =>
    usersService
      .all({ sort: 'name' })
      .then(setUsers)
      .catch(() => setUsers([]))
  useEffect(() => {
    void load()
  }, [])
  async function create(event: FormEvent) {
    event.preventDefault()
    setLoading(true)
    try {
      await usersService.create({
        ...form,
        passwordConfirm: form.password,
        active: true,
        emailVisibility: true,
      })
      toast({ title: 'Usuário criado' })
      setOpen(false)
      setForm({ name: '', email: '', password: '', role: 'vendedor' })
      load()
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
  async function updateRole(target: AppUser, role: UserRole) {
    try {
      await usersService.update(target.id, { role })
      toast({ title: 'Perfil atualizado' })
      load()
    } catch (error) {
      toast({
        variant: 'destructive',
        title: 'Falha ao atualizar perfil',
        description: getErrorMessage(error),
      })
    }
  }
  async function toggleActive(target: AppUser) {
    try {
      await usersService.update(target.id, { active: !target.active })
      toast({ title: target.active ? 'Usuário desativado' : 'Usuário ativado' })
      load()
    } catch (error) {
      toast({
        variant: 'destructive',
        title: 'Falha ao atualizar acesso',
        description: getErrorMessage(error),
      })
    }
  }
  async function updateOwnProfile(file?: File) {
    if (!user) return
    const data = new FormData()
    data.set('name', profileName)
    if (file) data.set('avatar', file)
    try {
      await usersService.update(user.id, data)
      await refresh()
      toast({ title: 'Perfil atualizado' })
      load()
    } catch (error) {
      toast({
        variant: 'destructive',
        title: 'Falha ao atualizar perfil',
        description: getErrorMessage(error),
      })
    }
  }
  return (
    <div className="space-y-5">
      <PageHeader
        title="Usuários e Permissões"
        description="Gerencie acessos e perfis da equipe comercial."
        actions={
          isAdmin ? (
            <Button className="bg-[#0E1C35]" onClick={() => setOpen(true)}>
              <Plus className="mr-2 h-4 w-4" />
              Novo usuário
            </Button>
          ) : undefined
        }
      />
      <Card className="border-slate-200 shadow-sm">
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow className="bg-slate-50">
                <TableHead>Nome</TableHead>
                <TableHead>E-mail</TableHead>
                <TableHead>Perfil</TableHead>
                <TableHead>Ativo</TableHead>
                <TableHead>Criado em</TableHead>
                <TableHead />
              </TableRow>
            </TableHeader>
            <TableBody>
              {users.map((item) => {
                const url = item.avatar
                  ? pb.files.getURL(item, item.avatar, { thumb: '100x100' })
                  : ''
                return (
                  <TableRow key={item.id}>
                    <TableCell>
                      <div className="flex items-center gap-3">
                        <Avatar>
                          <AvatarImage src={url} />
                          <AvatarFallback>
                            {(item.name || item.email).slice(0, 2).toUpperCase()}
                          </AvatarFallback>
                        </Avatar>
                        <strong>{item.name || 'Sem nome'}</strong>
                        {item.id === user?.id && <Badge variant="outline">Você</Badge>}
                      </div>
                    </TableCell>
                    <TableCell>{item.email}</TableCell>
                    <TableCell>
                      <Badge className="bg-blue-50 text-blue-700" variant="secondary">
                        {roleLabel(item.role)}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <Badge
                        className={
                          item.active ? 'bg-emerald-50 text-emerald-700' : 'bg-red-50 text-red-700'
                        }
                        variant="secondary"
                      >
                        {item.active ? 'Ativo' : 'Inativo'}
                      </Badge>
                    </TableCell>
                    <TableCell>{formatDate(item.created)}</TableCell>
                    <TableCell>
                      {isAdmin && (
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="icon">
                              <MoreHorizontal className="h-4 w-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuItem onSelect={() => updateRole(item, 'vendedor')}>
                              Definir como Vendedor
                            </DropdownMenuItem>
                            <DropdownMenuItem onSelect={() => updateRole(item, 'gerente')}>
                              Definir como Gerente
                            </DropdownMenuItem>
                            <DropdownMenuItem onSelect={() => updateRole(item, 'admin')}>
                              Definir como Administrador
                            </DropdownMenuItem>
                            <DropdownMenuItem
                              disabled={item.id === user?.id}
                              onSelect={() => toggleActive(item)}
                            >
                              {item.active ? 'Desativar acesso' : 'Ativar acesso'}
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      )}
                    </TableCell>
                  </TableRow>
                )
              })}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
      <Card className="max-w-2xl border-slate-200 shadow-sm">
        <CardContent className="p-6">
          <div className="flex items-center gap-3">
            <UserCog className="h-5 w-5 text-[#0E1C35]" />
            <h2 className="font-heading text-lg font-bold text-[#0E1C35]">Meu perfil</h2>
          </div>
          <div className="mt-5 flex flex-col gap-4 sm:flex-row sm:items-end">
            <div className="flex-1 space-y-2">
              <Label>Nome</Label>
              <Input value={profileName} onChange={(e) => setProfileName(e.target.value)} />
            </div>
            <Button variant="outline" onClick={() => updateOwnProfile()}>
              Salvar nome
            </Button>
            <label className="inline-flex h-10 cursor-pointer items-center justify-center rounded-md border px-4 text-sm font-medium hover:bg-slate-50">
              <Camera className="mr-2 h-4 w-4" />
              Alterar foto
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => e.target.files?.[0] && updateOwnProfile(e.target.files[0])}
              />
            </label>
          </div>
        </CardContent>
      </Card>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Novo usuário</DialogTitle>
            <DialogDescription>
              Crie o acesso inicial da pessoa e defina seu perfil.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={create} className="space-y-4">
            <div className="space-y-2">
              <Label>Nome *</Label>
              <Input
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
              />
            </div>
            <div className="space-y-2">
              <Label>E-mail *</Label>
              <Input
                required
                type="email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
              />
            </div>
            <div className="space-y-2">
              <Label>Senha inicial *</Label>
              <Input
                required
                minLength={8}
                type="password"
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
              />
              <p className="text-xs text-slate-500">Mínimo de 8 caracteres.</p>
            </div>
            <div className="space-y-2">
              <Label>Perfil</Label>
              <Select
                value={form.role}
                onValueChange={(value: UserRole) => setForm({ ...form, role: value })}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="vendedor">Vendedor</SelectItem>
                  <SelectItem value="gerente">Gerente</SelectItem>
                  <SelectItem value="admin">Administrador</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setOpen(false)}>
                Cancelar
              </Button>
              <Button disabled={loading} className="bg-[#0E1C35]">
                {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                <ShieldCheck className="mr-2 h-4 w-4" />
                Criar usuário
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  )
}
