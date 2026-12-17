import { useState } from 'react'
import { NavLink, useLocation, useNavigate } from 'react-router-dom'
import {
  BookOpen, Bookmark, FileText, CalendarDays, List, CheckSquare,
  LogOut, X, GraduationCap, Network, ClipboardCheck, Kanban, Sun, Moon, BookOpenCheck,
  PanelLeftClose, PanelLeftOpen, ChevronDown, ChevronRight,
} from 'lucide-react'
import { useAuth } from '@/contexts/AuthContext'
import { useDarkMode } from '@/contexts/DarkModeContext'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { cn } from '@/lib/utils'
import { useLitProjetos } from '@/pages/revisoes-literatura/store'
import { useListaProjetos } from '@/pages/listas/store'
import { useDiarioProjetos } from '@/pages/diario/store'
import { isVisibleIn, recentes } from '@/lib/projetosStore'
import type { ProjetoModulo } from '@/types'

const navItems = [
  { to: '/diario',      label: 'Diário de Campo',     icon: BookOpen,       color: 'text-amber-600',  bg: 'bg-amber-50',  activeBg: 'bg-amber-100' },
  { to: '/revisoes-literatura', label: 'Revisões de Literatura', icon: BookOpenCheck, color: 'text-indigo-600', bg: 'bg-indigo-50', activeBg: 'bg-indigo-100' },
  { to: '/listas',      label: 'Listas e Memorandos', icon: List,           color: 'text-orange-600', bg: 'bg-orange-50', activeBg: 'bg-orange-100' },
  { to: '/tarefas',     label: 'Tarefas',              icon: CheckSquare,    color: 'text-pink-600',   bg: 'bg-pink-50',   activeBg: 'bg-pink-100' },
  { to: '/bookmarks',   label: 'Favoritos',            icon: Bookmark,       color: 'text-blue-600',   bg: 'bg-blue-50',   activeBg: 'bg-blue-100' },
  { to: '/fichamentos', label: 'Fichamentos',           icon: FileText,       color: 'text-green-600',  bg: 'bg-green-50',  activeBg: 'bg-green-100' },
  { to: '/revisoes',    label: 'Arguições e Pareceres', icon: ClipboardCheck, color: 'text-teal-600',   bg: 'bg-teal-50',   activeBg: 'bg-teal-100' },
  { to: '/planos',      label: 'Planos',                icon: CalendarDays,   color: 'text-purple-600', bg: 'bg-purple-50', activeBg: 'bg-purple-100' },
  { to: '/submissoes',  label: 'Submissões',            icon: Kanban,         color: 'text-sky-600',    bg: 'bg-sky-50',    activeBg: 'bg-sky-100' },
]

const SUBMENUS: Record<string, { modulo: ProjetoModulo; active: string }> = {
  '/diario': { modulo: 'diario', active: 'bg-amber-50 text-amber-700' },
  '/revisoes-literatura': { modulo: 'literatura', active: 'bg-indigo-50 text-indigo-700' },
  '/listas': { modulo: 'listas', active: 'bg-orange-50 text-orange-700' },
}

/** Carrega os três módulos já na abertura do app, para que o registro de projetos fique completo. */
function useProjetosModulo(modulo: ProjetoModulo) {
  const lit = useLitProjetos()
  const listas = useListaProjetos()
  const diario = useDiarioProjetos()
  const src = modulo === 'literatura' ? lit : modulo === 'listas' ? listas : diario
  return { projetos: src.projetos as { id: string; name: string; updated_at: string; archived?: boolean; hidden?: Record<string, boolean | undefined> }[], loading: src.loading }
}

function ProjetosSubmenu({ to, onNavigate }: { to: string; onNavigate?: () => void }) {
  const { modulo, active } = SUBMENUS[to]
  const { projetos, loading } = useProjetosModulo(modulo)
  const lista = recentes(projetos.filter((p) => isVisibleIn(p, modulo)), 3)
  const linkCls = ({ isActive }: { isActive: boolean }) => cn(
    'block truncate rounded-md px-2 py-1.5 text-xs transition-colors',
    isActive ? `${active} font-medium` : 'text-gray-500 hover:bg-gray-50 hover:text-gray-800',
  )
  return (
    <div className="ml-[1.6rem] mt-0.5 mb-1 pl-3 border-l border-gray-200 space-y-0.5">
      {loading && <p className="px-2 py-1.5 text-xs text-gray-300">Carregando…</p>}
      {lista.map((p) => (
        <NavLink key={p.id} to={`${to}/${p.id}`} onClick={onNavigate} className={linkCls} title={p.name}>{p.name}</NavLink>
      ))}
      <NavLink to={to} end onClick={onNavigate} className={linkCls}>Ver mais projetos</NavLink>
    </div>
  )
}

function SidebarContent({ onClose, onCollapse }: { onClose?: () => void; onCollapse?: () => void }) {
  const { user, signOut, isDemoMode } = useAuth()
  const { isDark, toggle } = useDarkMode()
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const [closed, setClosed] = useState<Record<string, boolean>>({})
  // mantém os três módulos carregados desde o início
  useProjetosModulo('diario'); useProjetosModulo('listas')

  const displayName = user?.displayName ?? user?.email ?? 'Usuário'
  const email = user?.email ?? ''
  const avatarUrl = user?.photoURL ?? ''
  const initials = displayName.split(' ').map((n: string) => n[0]).join('').slice(0, 2).toUpperCase()

  const handleLogout = async () => {
    await signOut()
    navigate('/login')
  }

  return (
    <div className="flex flex-col h-full w-full bg-white border-r border-gray-200 sidebar-panel">
      {/* Header */}
      <div className="flex items-center justify-between px-5 py-5 border-b border-gray-100">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-green-500 flex items-center justify-center">
            <GraduationCap className="w-4 h-4 text-white" />
          </div>
          <div>
            <div className="text-sm font-bold text-gray-900">pqLAB</div>
            <div className="text-xs text-gray-400">coLAB/UFF</div>
          </div>
        </div>
        {onClose ? (
          <button onClick={onClose} className="p-1 hover:bg-gray-100 rounded-md text-gray-500">
            <X className="w-4 h-4" />
          </button>
        ) : onCollapse ? (
          <button onClick={onCollapse} title="Recolher sidebar"
            className="p-1 hover:bg-gray-100 rounded-md text-gray-400 hover:text-gray-600 transition-colors">
            <PanelLeftClose className="w-4 h-4" />
          </button>
        ) : null}
      </div>

      {/* Demo badge */}
      {isDemoMode && (
        <div className="mx-4 mt-3 px-3 py-1.5 bg-amber-50 border border-amber-200 rounded-lg">
          <p className="text-xs text-amber-700 font-medium">Modo Demonstração</p>
          <p className="text-xs text-amber-600">Configure o GitHub para persistência</p>
        </div>
      )}

      {/* Nav */}
      <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
        {navItems.map(({ to, label, icon: Icon, color, activeBg }) => (
          <div key={to}>
          <NavLink
            key={to}
            to={to}
            onClick={onClose}
            className={({ isActive }) =>
              cn(
                'flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors',
                isActive
                  ? cn(activeBg, color)
                  : 'text-gray-600 hover:bg-gray-50 hover:text-gray-900'
              )
            }
          >
            {({ isActive }) => (
              <>
                <div className={cn('w-7 h-7 rounded-md flex items-center justify-center flex-shrink-0', isActive ? 'bg-white/70' : 'bg-gray-100')}>
                  <Icon className={cn('w-4 h-4', isActive ? color : 'text-gray-500')} />
                </div>
                <span className="truncate flex-1">{label}</span>
                {to in SUBMENUS && isActive && (
                  <span role="button" title={closed[to] ? 'Mostrar projetos' : 'Recolher projetos'}
                    onClick={(e) => { e.preventDefault(); e.stopPropagation(); setClosed((c) => ({ ...c, [to]: !c[to] })) }}
                    className="p-0.5 rounded hover:bg-white/70">
                    {closed[to] ? <ChevronRight className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                  </span>
                )}
              </>
            )}
          </NavLink>
          {to in SUBMENUS && (pathname === to || pathname.startsWith(`${to}/`)) && !closed[to] && <ProjetosSubmenu to={to} onNavigate={onClose} />}
          </div>
        ))}

        {/* Separator */}
        <div className="pt-2 pb-1">
          <div className="h-px bg-gray-100 mx-2" />
        </div>

        {/* Mapa de Conhecimento */}
        <NavLink
          to="/mapa"
          onClick={onClose}
          className={({ isActive }) =>
            cn(
              'flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors',
              isActive
                ? 'bg-indigo-100 text-indigo-600'
                : 'text-gray-600 hover:bg-gray-50 hover:text-gray-900'
            )
          }
        >
          {({ isActive }) => (
            <>
              <div className={cn('w-7 h-7 rounded-md flex items-center justify-center flex-shrink-0', isActive ? 'bg-white/70' : 'bg-gray-100')}>
                <Network className={cn('w-4 h-4', isActive ? 'text-indigo-600' : 'text-gray-500')} />
              </div>
              <span className="truncate">Visualização em Mapa</span>
            </>
          )}
        </NavLink>
      </nav>

      {/* Footer */}
      <div className="px-3 py-3 border-t border-gray-100 space-y-1">
        {/* Dark mode toggle */}
        <button
          onClick={toggle}
          className="w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium text-gray-600 hover:bg-gray-50 hover:text-gray-900 transition-colors"
        >
          <div className="w-7 h-7 rounded-md bg-gray-100 flex items-center justify-center flex-shrink-0">
            {isDark ? <Sun className="w-4 h-4 text-gray-500" /> : <Moon className="w-4 h-4 text-gray-500" />}
          </div>
          <span>{isDark ? 'Light mode' : 'Dark mode'}</span>
        </button>

        {/* User area */}
        <div className="flex items-center gap-3 px-2 py-2 rounded-lg">
          <Avatar className="h-8 w-8 flex-shrink-0">
            {avatarUrl && <AvatarImage src={avatarUrl} alt={displayName} />}
            <AvatarFallback className="text-xs">{initials}</AvatarFallback>
          </Avatar>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-medium text-gray-900 truncate">{displayName}</p>
            <p className="text-xs text-gray-400 truncate">{email}</p>
          </div>
          <button onClick={handleLogout} title="Sair"
            className="p-1.5 hover:bg-gray-100 rounded-md text-gray-400 hover:text-gray-600 transition-colors">
            <LogOut className="w-4 h-4" />
          </button>
        </div>

        {/* Version badge → changelog */}
        <NavLink
          to="/changelog"
          onClick={onClose}
          className="flex justify-center"
        >
          <span className="text-[10px] text-gray-300 hover:text-gray-500 transition-colors cursor-pointer">
            v0.15β
          </span>
        </NavLink>
      </div>
    </div>
  )
}

export function Sidebar({ mobileOpen, onMobileClose, desktopCollapsed, onDesktopToggle }: {
  mobileOpen: boolean
  onMobileClose: () => void
  desktopCollapsed?: boolean
  onDesktopToggle?: () => void
}) {
  return (
    <>
      {/* Desktop sidebar */}
      <div className={cn(
        'hidden lg:flex flex-shrink-0 h-screen sticky top-0 transition-all duration-200 overflow-hidden',
        desktopCollapsed ? 'w-14' : 'w-64',
      )}>
        {desktopCollapsed ? (
          <div className="flex flex-col items-center w-full h-full bg-white border-r border-gray-200 py-4 gap-3">
            <div className="w-8 h-8 rounded-lg bg-green-500 flex items-center justify-center flex-shrink-0">
              <GraduationCap className="w-4 h-4 text-white" />
            </div>
            <button
              onClick={onDesktopToggle}
              title="Expandir sidebar"
              className="p-1.5 hover:bg-gray-100 rounded-md text-gray-400 hover:text-gray-600 transition-colors"
            >
              <PanelLeftOpen className="w-4 h-4" />
            </button>
          </div>
        ) : (
          <SidebarContent onCollapse={onDesktopToggle} />
        )}
      </div>

      {/* Mobile drawer */}
      {mobileOpen && (
        <>
          <div className="lg:hidden fixed inset-0 z-40 bg-black/40" onClick={onMobileClose} />
          <div className="lg:hidden fixed inset-y-0 left-0 z-50 w-64">
            <SidebarContent onClose={onMobileClose} />
          </div>
        </>
      )}
    </>
  )
}
