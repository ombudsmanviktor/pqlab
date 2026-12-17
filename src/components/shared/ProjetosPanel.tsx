import { useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  FolderOpen, Plus, Pencil, Trash2, Star, Eye, EyeOff, Archive, ArchiveRestore, ChevronDown, ChevronRight,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog'
import { formatDate, cn } from '@/lib/utils'
import {
  createRegistro, updateRegistro, setHidden, setArchived, removeRegistro, isHiddenIn, isVisibleIn,
} from '@/lib/projetosStore'
import type { ProjetoHidden, ProjetoModulo } from '@/types'

export interface PanelProjeto {
  id: string; name: string; description?: string; starred?: boolean
  archived?: boolean; hidden?: ProjetoHidden; updated_at: string
}

const ACCENTS = {
  indigo: { icon: 'text-indigo-500', btn: 'bg-indigo-600 hover:bg-indigo-700 text-white', hover: 'hover:border-indigo-300', soft: 'hover:text-indigo-600 hover:bg-indigo-50', ring: 'focus:border-indigo-400 focus:ring-indigo-100' },
  orange: { icon: 'text-orange-500', btn: 'bg-orange-500 hover:bg-orange-600 text-white', hover: 'hover:border-orange-300', soft: 'hover:text-orange-600 hover:bg-orange-50', ring: 'focus:border-orange-400 focus:ring-orange-100' },
  amber:  { icon: 'text-amber-500',  btn: 'bg-amber-500 hover:bg-amber-600 text-white',   hover: 'hover:border-amber-300',  soft: 'hover:text-amber-600 hover:bg-amber-50',   ring: 'focus:border-amber-400 focus:ring-amber-100' },
}

interface Props {
  modulo: ProjetoModulo
  accent: keyof typeof ACCENTS
  basePath: string
  projetos: PanelProjeto[]
  renderMeta: (p: PanelProjeto) => ReactNode
}

export function ProjetosPanel({ modulo, accent, basePath, projetos, renderMeta }: Props) {
  const navigate = useNavigate()
  const A = ACCENTS[accent]
  const [dialog, setDialog] = useState<{ mode: 'create' | 'edit'; id?: string } | null>(null)
  const [nameInput, setNameInput] = useState('')
  const [descInput, setDescInput] = useState('')
  const [deleteTarget, setDeleteTarget] = useState<PanelProjeto | null>(null)
  const [showHidden, setShowHidden] = useState(false)
  const [showArchived, setShowArchived] = useState(false)
  const [onlyStarred, setOnlyStarred] = useState(false)

  const sorted = [...projetos].sort((a, b) => b.updated_at.localeCompare(a.updated_at))
  const visiveis = sorted.filter((p) => isVisibleIn(p, modulo) && (!onlyStarred || p.starred))
  const ocultos = sorted.filter((p) => isHiddenIn(p, modulo))
  const arquivados = sorted.filter((p) => p.archived)
  const hasStars = projetos.some((p) => p.starred)

  function confirm() {
    const name = nameInput.trim()
    if (!name) return
    if (dialog?.mode === 'create') {
      const p = createRegistro(name, descInput)
      setDialog(null)
      navigate(`${basePath}/${p.id}`)
    } else if (dialog?.id) {
      updateRegistro(dialog.id, { name, description: descInput.trim() || undefined })
      setDialog(null)
    }
  }

  function card(p: PanelProjeto, kind: 'ativo' | 'oculto' | 'arquivado') {
    const btn = (title: string, onClick: () => void, icon: ReactNode, danger = false) => (
      <button title={title} onClick={(e) => { e.stopPropagation(); onClick() }}
        className={cn('p-1 rounded text-gray-400', danger ? 'hover:text-red-500 hover:bg-red-50' : A.soft)}>{icon}</button>
    )
    return (
      <div key={p.id} onClick={() => navigate(`${basePath}/${p.id}`)}
        className={cn('group cursor-pointer rounded-xl border border-gray-200 bg-white p-4 hover:shadow-sm transition-all', A.hover, kind !== 'ativo' && 'opacity-75')}>
        <div className="flex items-start justify-between gap-2">
          <p className="font-medium text-gray-900 text-sm leading-snug flex items-center gap-1.5 min-w-0">
            {p.starred && <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400 flex-shrink-0" />}
            <span className="truncate">{p.name}</span>
          </p>
          <div className="flex gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity flex-shrink-0">
            {btn(p.starred ? 'Remover dos favoritos' : 'Favoritar', () => updateRegistro(p.id, { starred: !p.starred }), <Star className="w-3.5 h-3.5" />)}
            {btn('Renomear / descrição', () => { setNameInput(p.name); setDescInput(p.description ?? ''); setDialog({ mode: 'edit', id: p.id }) }, <Pencil className="w-3.5 h-3.5" />)}
            {kind === 'ativo' && btn('Ocultar neste módulo', () => setHidden(p.id, modulo, true), <EyeOff className="w-3.5 h-3.5" />)}
            {kind === 'oculto' && btn('Mostrar neste módulo', () => setHidden(p.id, modulo, false), <Eye className="w-3.5 h-3.5" />)}
            {kind === 'arquivado'
              ? btn('Desarquivar (em todos os módulos)', () => setArchived(p.id, false), <ArchiveRestore className="w-3.5 h-3.5" />)
              : btn('Arquivar (em todos os módulos)', () => setArchived(p.id, true), <Archive className="w-3.5 h-3.5" />)}
            {btn('Excluir', () => setDeleteTarget(p), <Trash2 className="w-3.5 h-3.5" />, true)}
          </div>
        </div>
        {p.description && <p className="text-xs text-gray-500 mt-1 line-clamp-2">{p.description.replace(/\[\[([^\]]+)\]\]/g, '$1')}</p>}
        <div className="text-xs text-gray-400 mt-2 flex items-center gap-3 flex-wrap">{renderMeta(p)}</div>
        <p className="text-[10px] text-gray-300 mt-1">Atualizado em {formatDate(p.updated_at.slice(0, 10))}</p>
      </div>
    )
  }

  const section = (label: string, list: PanelProjeto[], open: boolean, toggle: () => void, kind: 'oculto' | 'arquivado', Icon: typeof Eye) =>
    list.length > 0 && (
      <div className="mt-4">
        <button onClick={toggle} className="flex items-center gap-1.5 text-xs font-medium text-gray-500 hover:text-gray-800">
          {open ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
          <Icon className="w-3.5 h-3.5" /> {label} ({list.length})
        </button>
        {open && <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3 mt-2">{list.map((p) => card(p, kind))}</div>}
      </div>
    )

  return (
    <div>
      <div className="flex items-center justify-between mb-3 gap-2 flex-wrap">
        <h2 className="text-sm font-semibold text-gray-700 flex items-center gap-2">
          <FolderOpen className={cn('w-4 h-4', A.icon)} /> Projetos
        </h2>
        <div className="flex items-center gap-2">
          {hasStars && (
            <button onClick={() => setOnlyStarred((v) => !v)}
              className={cn('flex items-center gap-1 text-xs px-2 py-1 rounded-md border', onlyStarred ? 'bg-amber-50 border-amber-300 text-amber-600' : 'border-gray-200 text-gray-500 hover:bg-gray-50')}>
              <Star className={cn('w-3.5 h-3.5', onlyStarred && 'fill-amber-400 text-amber-400')} /> Favoritos
            </button>
          )}
          <Button size="sm" className={cn('gap-1.5', A.btn)} onClick={() => { setNameInput(''); setDescInput(''); setDialog({ mode: 'create' }) }}>
            <Plus className="w-4 h-4" /> Novo projeto
          </Button>
        </div>
      </div>

      {visiveis.length === 0 ? (
        <p className="text-sm text-gray-400 border border-dashed border-gray-200 rounded-xl py-8 text-center">
          {projetos.length === 0 ? 'Nenhum projeto ainda. Crie o primeiro!' : 'Nenhum projeto visível neste módulo.'}
        </p>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">{visiveis.map((p) => card(p, 'ativo'))}</div>
      )}

      {section('Ocultos neste módulo', ocultos, showHidden, () => setShowHidden((o) => !o), 'oculto', EyeOff)}
      {section('Arquivados', arquivados, showArchived, () => setShowArchived((o) => !o), 'arquivado', Archive)}

      <Dialog open={!!dialog} onOpenChange={(o) => { if (!o) setDialog(null) }}>
        <DialogContent>
          <DialogHeader><DialogTitle>{dialog?.mode === 'create' ? 'Novo projeto' : 'Editar projeto'}</DialogTitle></DialogHeader>
          <p className="text-xs text-gray-400 -mt-2">Os projetos são compartilhados entre Diário de Campo, Revisões de Literatura e Listas e Memorandos.</p>
          <input autoFocus placeholder="Nome do projeto…" value={nameInput} onChange={(e) => setNameInput(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter') confirm() }}
            className={cn('w-full border border-gray-200 rounded-lg px-3 py-2 text-sm outline-none focus:ring-1', A.ring)} />
          <textarea placeholder="Descrição (opcional) — aceita [[links]]" value={descInput} onChange={(e) => setDescInput(e.target.value)} rows={3}
            className={cn('w-full border border-gray-200 rounded-lg px-3 py-2 text-sm outline-none focus:ring-1 resize-none', A.ring)} />
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialog(null)}>Cancelar</Button>
            <Button onClick={confirm} disabled={!nameInput.trim()} className={A.btn}>{dialog?.mode === 'create' ? 'Criar' : 'Salvar'}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!deleteTarget} onOpenChange={(o) => { if (!o) setDeleteTarget(null) }}>
        <DialogContent>
          <DialogHeader><DialogTitle>Excluir “{deleteTarget?.name}”?</DialogTitle></DialogHeader>
          <p className="text-sm text-gray-600">
            O projeto será removido de <strong>todos os módulos</strong> e todo o seu conteúdo será apagado:
            entradas do Diário de Campo, leituras, matriz e lacunas, listas e canvas. Esta ação é irreversível.
          </p>
          <p className="text-sm text-gray-500">Para só tirar o projeto do caminho, prefira <strong>Arquivar</strong> ou <strong>Ocultar</strong>.</p>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteTarget(null)}>Cancelar</Button>
            <Button variant="outline" onClick={() => { if (deleteTarget) setArchived(deleteTarget.id, true); setDeleteTarget(null) }}>Arquivar em vez disso</Button>
            <Button variant="destructive" onClick={() => { if (deleteTarget) removeRegistro(deleteTarget.id); setDeleteTarget(null) }}>Excluir</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
