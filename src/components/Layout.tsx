import { useEffect, useMemo, useState } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import {
  BarChart3,
  Bell,
  BriefcaseBusiness,
  Building2,
  CalendarCheck2,
  ChevronLeft,
  ChevronRight,
  CircleUserRound,
  ContactRound,
  FileText,
  LayoutDashboard,
  LogOut,
  Mail,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  Settings,
  Users,
  X,
} from 'lucide-react'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Sheet, SheetContent } from '@/components/ui/sheet'
import { BrandMark } from '@/components/BrandMark'
import { GlobalSearch } from '@/components/GlobalSearch'
import { QuickCreate } from '@/components/QuickCreate'
import { useAuth, usePermissions } from '@/contexts/AuthContext'
import { roleLabel } from '@/lib/format'
import pb from '@/lib/pocketbase/client'
import { companiesService } from '@/services/crm'
import { cn } from '@/lib/utils'

interface MenuItem {
  label: string
  to: string
  icon: typeof LayoutDashboard
  soon?: boolean
  restricted?: 'manager' | 'admin'
}
const groups: { label: string; items: MenuItem[] }[] = [
  { label: 'Dashboard', items: [{ label: 'Dashboard', to: '/', icon: LayoutDashboard }] },
  {
    label: 'Comercial',
    items: [
      { label: 'Base de Leads', to: '/leads', icon: Building2 },
      { label: 'Contatos', to: '/contatos', icon: ContactRound },
      { label: 'Prospecção Semanal', to: '/prospeccao-semanal', icon: CalendarCheck2 },
      { label: 'Pipeline de Vendas', to: '/pipeline', icon: BriefcaseBusiness, soon: true },
      { label: 'Atividades e Follow-ups', to: '/atividades', icon: CircleUserRound, soon: true },
      { label: 'Propostas e Orçamentos', to: '/propostas', icon: FileText, soon: true },
    ],
  },
  {
    label: 'Marketing',
    items: [
      { label: 'Campanhas de E-mail', to: '/emails/campanhas', icon: Mail, soon: true },
      { label: 'Templates de E-mail', to: '/emails/templates', icon: FileText, soon: true },
    ],
  },
  {
    label: 'Gestão',
    items: [
      { label: 'Relatórios', to: '/relatorios', icon: BarChart3, soon: true },
      { label: 'Usuários e Permissões', to: '/usuarios', icon: Users, restricted: 'manager' },
      { label: 'Configurações', to: '/configuracoes', icon: Settings, restricted: 'admin' },
    ],
  },
]

export default function Layout() {
  const [collapsed, setCollapsed] = useState(
    () => localStorage.getItem('a2-sidebar') === 'collapsed',
  )
  const [mobileOpen, setMobileOpen] = useState(false)
  const [overdue, setOverdue] = useState(0)
  const { user, logout } = useAuth()
  const permissions = usePermissions()
  const navigate = useNavigate()
  const location = useLocation()
  const avatarUrl = user?.avatar ? pb.files.getURL(user, user.avatar, { thumb: '100x100' }) : ''

  useEffect(() => {
    localStorage.setItem('a2-sidebar', collapsed ? 'collapsed' : 'expanded')
  }, [collapsed])
  useEffect(() => {
    setMobileOpen(false)
  }, [location.pathname])
  useEffect(() => {
    const today = new Date().toISOString().slice(0, 10)
    companiesService
      .all({
        filter: `archived = false && next_followup_date != '' && next_followup_date < '${today} 00:00:00.000Z'`,
        fields: 'id',
      })
      .then((items) => setOverdue(items.length))
      .catch(() => setOverdue(0))
  }, [location.pathname])

  const allowedGroups = useMemo(
    () =>
      groups.map((group) => ({
        ...group,
        items: group.items.filter(
          (item) =>
            !item.restricted ||
            (item.restricted === 'admin' ? permissions.isAdmin : permissions.canManageUsers),
        ),
      })),
    [permissions],
  )

  function signOut() {
    logout()
    navigate('/login')
  }

  const SidebarContent = ({ mobile = false }: { mobile?: boolean }) => (
    <div className="flex h-full flex-col overflow-hidden">
      <div
        className={cn(
          'flex h-16 shrink-0 items-center border-b border-white/10 px-4',
          collapsed && !mobile ? 'justify-center' : 'justify-between',
        )}
      >
        <Link to="/">
          <BrandMark compact={collapsed && !mobile} light />
        </Link>
        {mobile && (
          <button
            onClick={() => setMobileOpen(false)}
            className="rounded-md p-2 text-slate-300 hover:bg-white/10 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        )}
      </div>
      <nav className="a2-scrollbar flex-1 space-y-5 overflow-y-auto px-2 py-4">
        {allowedGroups.map((group) => (
          <div key={group.label}>
            {(!collapsed || mobile) && (
              <p className="mb-1.5 px-3 text-[10px] font-semibold uppercase tracking-[0.15em] text-slate-500">
                {group.label}
              </p>
            )}
            <div className="space-y-1">
              {group.items.map((item) => {
                const Icon = item.icon
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.to === '/'}
                    title={collapsed && !mobile ? item.label : undefined}
                    className={({ isActive }) =>
                      cn(
                        'relative flex h-10 items-center rounded-md text-[13px] font-medium text-slate-300 transition-colors hover:bg-white/5 hover:text-white',
                        collapsed && !mobile ? 'justify-center px-2' : 'gap-3 px-3',
                        isActive &&
                          'bg-[#12244A] text-white before:absolute before:-left-2 before:top-1 before:h-8 before:w-[3px] before:rounded-r before:bg-[#F2C94C]',
                      )
                    }
                  >
                    <Icon className="h-[18px] w-[18px] shrink-0" />
                    {(!collapsed || mobile) && (
                      <>
                        <span className="min-w-0 flex-1 truncate">{item.label}</span>
                        {item.soon && (
                          <Badge className="h-5 border-white/10 bg-white/10 px-1.5 text-[9px] text-slate-300 hover:bg-white/10">
                            breve
                          </Badge>
                        )}
                      </>
                    )}
                  </NavLink>
                )
              })}
            </div>
          </div>
        ))}
      </nav>
      {!mobile && (
        <button
          onClick={() => setCollapsed(!collapsed)}
          className={cn(
            'flex h-12 items-center border-t border-white/10 px-4 text-xs font-medium text-slate-400 transition hover:bg-white/5 hover:text-white',
            collapsed ? 'justify-center' : 'gap-3',
          )}
        >
          {collapsed ? (
            <PanelLeftOpen className="h-4 w-4" />
          ) : (
            <>
              <PanelLeftClose className="h-4 w-4" />
              Recolher menu
            </>
          )}
        </button>
      )}
    </div>
  )

  return (
    <div className="min-h-screen bg-[#F8FAFC]">
      <aside
        className={cn(
          'fixed inset-y-0 left-0 z-40 hidden bg-[#0E1C35] transition-[width] duration-[250ms] ease-out lg:block',
          collapsed ? 'w-[72px]' : 'w-64',
        )}
      >
        <SidebarContent />
      </aside>
      <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
        <SheetContent side="left" className="w-72 border-0 bg-[#0E1C35] p-0 [&>button]:hidden">
          <SidebarContent mobile />
        </SheetContent>
      </Sheet>

      <header
        className={cn(
          'fixed inset-x-0 top-0 z-30 flex h-16 items-center gap-3 border-b border-slate-200 bg-white px-4 transition-[padding] duration-[250ms] ease-out lg:px-5',
          collapsed ? 'lg:pl-[92px]' : 'lg:pl-[276px]',
        )}
      >
        <Button
          variant="ghost"
          size="icon"
          className="shrink-0 lg:hidden"
          onClick={() => setMobileOpen(true)}
        >
          <Menu className="h-5 w-5" />
          <span className="sr-only">Abrir menu</span>
        </Button>
        <GlobalSearch />
        <div className="ml-auto flex shrink-0 items-center gap-1.5 sm:gap-2">
          <QuickCreate />
          <Button
            variant="ghost"
            size="icon"
            className="relative"
            onClick={() => navigate('/leads?filter=overdue')}
            title="Follow-ups vencidos"
          >
            <Bell className="h-5 w-5 text-slate-600" />
            {overdue > 0 && (
              <span className="absolute right-1.5 top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-500 px-1 text-[9px] font-bold text-white">
                {overdue > 9 ? '9+' : overdue}
              </span>
            )}
          </Button>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button className="flex items-center gap-2 rounded-lg p-1.5 text-left hover:bg-slate-50">
                <Avatar className="h-8 w-8">
                  <AvatarImage src={avatarUrl} />
                  <AvatarFallback className="bg-[#12244A] text-xs font-bold text-white">
                    {user?.name?.slice(0, 2).toUpperCase() || 'A²'}
                  </AvatarFallback>
                </Avatar>
                <div className="hidden max-w-32 lg:block">
                  <p className="truncate text-xs font-semibold text-slate-800">
                    {user?.name || user?.email}
                  </p>
                  <p className="text-[10px] text-slate-500">{roleLabel(user?.role)}</p>
                </div>
                <ChevronRight className="hidden h-3 w-3 text-slate-400 lg:block" />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56">
              <DropdownMenuLabel>
                <p className="truncate text-sm">{user?.name}</p>
                <p className="truncate text-xs font-normal text-slate-500">{user?.email}</p>
              </DropdownMenuLabel>
              <DropdownMenuSeparator />
              <DropdownMenuItem asChild>
                <Link to="/usuarios">
                  <CircleUserRound className="mr-2 h-4 w-4" />
                  Meu perfil
                </Link>
              </DropdownMenuItem>
              <DropdownMenuItem onClick={signOut} className="text-red-600">
                <LogOut className="mr-2 h-4 w-4" />
                Sair
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </header>

      <main
        className={cn(
          'min-h-screen pt-16 transition-[padding] duration-[250ms] ease-out',
          collapsed ? 'lg:pl-[72px]' : 'lg:pl-64',
        )}
      >
        <div className="mx-auto min-h-[calc(100vh-4rem)] max-w-[1800px] p-4 sm:p-6">
          <Outlet />
        </div>
      </main>
    </div>
  )
}
