import { useState } from 'react'
import { DragDropContext, Droppable, Draggable, type DropResult } from '@hello-pangea/dnd'
import {
  List, Plus, Edit2, GripVertical, X, ChevronDown, ChevronUp, FolderPlus, Network,
  Download, ListOrdered, FileText, FileSpreadsheet, FileDown, FileType2,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Popover, PopoverTrigger, PopoverContent } from '@/components/ui/popover'
import { MarkdownRenderer } from '@/components/shared/MarkdownEditor'
import { cn } from '@/lib/utils'
import type { ListaGrupo, ListaProjeto, ListaSimpleItem } from '@/types'
import { ItemDetailDialog, ListaMindMap } from '../shared'
import { exportListaDocx, exportListaMarkdown, exportListaPDF, exportListaXLS } from '../listaExport'

type Update = (fn: (p: ListaProjeto) => ListaProjeto) => void
const NONE = '__none__'

export function ListaTab({ projeto, update }: { projeto: ListaProjeto; update: Update }) {
  const { grupos, items } = projeto.lista
  const [quickAdd, setQuickAdd] = useState('')
  const [newGrupo, setNewGrupo] = useState('')
  const [detailOpen, setDetailOpen] = useState(false)
  const [editingItem, setEditingItem] = useState<ListaSimpleItem | undefined>()
  const [expanded, setExpanded] = useState<Set<string>>(new Set())
  const [view, setView] = useState<'items' | 'map'>('items')
  const [exportOpen, setExportOpen] = useState(false)

  const setLista = (fn: (l: ListaProjeto['lista']) => ListaProjeto['lista']) =>
    update((p) => ({ ...p, lista: fn(p.lista) }))

  const sortedGrupos = [...grupos].sort((a, b) => a.order - b.order)
  const groupIds = new Set(sortedGrupos.map((g) => g.id))
  const groupOf = (i: ListaSimpleItem) => (i.grupoId && groupIds.has(i.grupoId) ? i.grupoId : NONE)
  const ordered = [...items].sort((a, b) => a.order - b.order)
  const columns: { id: string; grupo?: ListaGrupo }[] = [{ id: NONE }, ...sortedGrupos.map((g) => ({ id: g.id, grupo: g }))]

  const toggleExpand = (id: string) => setExpanded((prev) => {
    const n = new Set(prev); if (n.has(id)) n.delete(id); else n.add(id); return n
  })

  function handleDragEnd(r: DropResult) {
    const { source, destination } = r
    if (!destination) return
    if (source.droppableId === destination.droppableId && source.index === destination.index) return
    const by = new Map(columns.map((c) => [c.id, ordered.filter((i) => groupOf(i) === c.id)]))
    const [moved] = by.get(source.droppableId)!.splice(source.index, 1)
    const dest = destination.droppableId
    by.get(dest)!.splice(destination.index, 0, {
      ...moved, grupoId: dest === NONE ? undefined : dest, updated_at: new Date().toISOString(),
    })
    const flat = columns.flatMap((c) => by.get(c.id)!).map((i, idx) => ({ ...i, order: idx }))
    setLista((l) => ({ ...l, items: flat }))
  }

  function handleQuickAdd() {
    const t = quickAdd.trim()
    if (!t) return
    const now = new Date().toISOString()
    setLista((l) => ({ ...l, items: [...l.items, { id: crypto.randomUUID(), title: t, order: l.items.length, created_at: now, updated_at: now }] }))
    setQuickAdd('')
  }

  function addGrupo() {
    const t = newGrupo.trim()
    if (!t) return
    setLista((l) => ({ ...l, grupos: [...l.grupos, { id: crypto.randomUUID(), title: t, order: l.grupos.length }] }))
    setNewGrupo('')
  }

  function removeGrupo(id: string) {
    setLista((l) => ({
      ...l,
      grupos: l.grupos.filter((g) => g.id !== id),
      items: l.items.map((i) => (i.grupoId === id ? { ...i, grupoId: undefined } : i)),
    }))
  }

  const renameGrupo = (id: string, title: string) =>
    setLista((l) => ({ ...l, grupos: l.grupos.map((g) => (g.id === id ? { ...g, title } : g)) }))

  const patchItem = (id: string, patch: Partial<ListaSimpleItem>) =>
    setLista((l) => ({ ...l, items: l.items.map((i) => (i.id === id ? { ...i, ...patch, updated_at: new Date().toISOString() } : i)) }))

  function handleItemSave(item: ListaSimpleItem) {
    setLista((l) => {
      const idx = l.items.findIndex((x) => x.id === item.id)
      if (idx >= 0) { const next = [...l.items]; next[idx] = item; return { ...l, items: next } }
      return { ...l, items: [...l.items, { ...item, order: l.items.length }] }
    })
  }

  const exporters = [
    { label: 'Word (.docx)', icon: FileType2, run: () => exportListaDocx(projeto) },
    { label: 'PDF', icon: FileDown, run: () => exportListaPDF(projeto) },
    { label: 'Excel (.xlsx)', icon: FileSpreadsheet, run: () => exportListaXLS(projeto) },
    { label: 'Markdown (.md)', icon: FileText, run: () => exportListaMarkdown(projeto) },
  ]

  function renderItem(item: ListaSimpleItem, index: number) {
    const isOpen = expanded.has(item.id)
    const numbered = !!projeto.lista.numbered
    return (
      <Draggable key={item.id} draggableId={item.id} index={index}>
        {(provided, snap) => (
          <div ref={provided.innerRef} {...provided.draggableProps}
            className={cn('group/row bg-white transition-colors hover:bg-orange-50/40', snap.isDragging && 'shadow-lg rounded-lg ring-1 ring-orange-300')}>
            <div className="flex items-center gap-3 px-3 py-3">
              <span {...provided.dragHandleProps} title="Arrastar para reordenar" className="cursor-grab active:cursor-grabbing text-gray-300 group-hover/row:text-gray-400 shrink-0">
                <GripVertical className="w-4 h-4" />
              </span>
              {numbered
                ? <span className="w-7 text-right text-sm font-semibold tabular-nums text-orange-500 shrink-0">{index + 1}.</span>
                : <span className="w-1.5 h-1.5 rounded-full bg-orange-300 shrink-0" />}
              <input value={item.title}
                onChange={(e) => patchItem(item.id, { title: e.target.value })}
                className="flex-1 min-w-0 text-[15px] text-gray-800 bg-transparent focus:outline-none" placeholder="Título do item" />
              <div className="flex items-center gap-0.5 shrink-0">
                {item.description && (
                  <button onClick={() => toggleExpand(item.id)} className="p-1.5 text-gray-400 hover:text-gray-600 rounded-md">
                    {isOpen ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                  </button>
                )}
                <button onClick={() => { setEditingItem(item); setDetailOpen(true) }} title="Editar" className="p-1.5 text-gray-300 group-hover/row:text-gray-400 hover:!text-green-600 rounded-md">
                  <Edit2 className="w-4 h-4" />
                </button>
                <button onClick={() => setLista((l) => ({ ...l, items: l.items.filter((x) => x.id !== item.id) }))} title="Excluir"
                  className="p-1.5 text-gray-300 group-hover/row:text-gray-400 hover:!text-red-500 rounded-md">
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
            {isOpen && item.description && (
              <div className="pl-[4.25rem] pr-4 pb-3 -mt-1">
                <MarkdownRenderer content={item.description} className="text-sm text-gray-600" />
              </div>
            )}
          </div>
        )}
      </Draggable>
    )
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3 flex-wrap">
        <p className="text-sm text-gray-500 flex-1">{items.length} item{items.length !== 1 ? 's' : ''}</p>
        <div className="flex border border-orange-200 rounded-md overflow-hidden bg-white/70">
          <button onClick={() => setView('items')}
            className={cn('px-2.5 py-1.5 text-xs font-medium transition-colors', view === 'items' ? 'bg-orange-500 text-white' : 'text-orange-600 hover:bg-orange-50')}>
            Itens
          </button>
          <button onClick={() => setView('map')}
            className={cn('px-2.5 py-1.5 text-xs font-medium flex items-center gap-1 transition-colors', view === 'map' ? 'bg-orange-500 text-white' : 'text-orange-600 hover:bg-orange-50')}>
            <Network className="w-3.5 h-3.5" /> Mapa
          </button>
        </div>
        <button onClick={() => setLista((l) => ({ ...l, numbered: !l.numbered }))} title="Numerar itens (a numeração acompanha a ordem)"
          className={cn('flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border text-xs font-medium transition-colors', projeto.lista.numbered ? 'bg-orange-500 border-orange-500 text-white' : 'border-gray-200 text-gray-500 hover:bg-gray-50')}>
          <ListOrdered className="w-4 h-4" /> Numerada
        </button>
        <Popover open={exportOpen} onOpenChange={setExportOpen}>
          <PopoverTrigger asChild>
            <Button variant="outline" size="sm" className="gap-1.5" disabled={items.length === 0}>
              <Download className="w-4 h-4" /> Exportar
            </Button>
          </PopoverTrigger>
          <PopoverContent align="end" className="w-48 p-1">
            {exporters.map(({ label, icon: Icon, run }) => (
              <button key={label} onClick={() => { setExportOpen(false); run() }}
                className="w-full flex items-center gap-2 px-2.5 py-2 text-sm text-gray-700 rounded-md hover:bg-gray-50">
                <Icon className="w-4 h-4 text-gray-400" /> {label}
              </button>
            ))}
          </PopoverContent>
        </Popover>
      </div>

      {view === 'map' ? (
        <ListaMindMap lista={{ title: projeto.name, items }} onItemClick={(i) => { setEditingItem(i); setDetailOpen(true) }} />
      ) : (
        <>
          <div className="flex gap-2">
            <Input value={quickAdd} onChange={(e) => setQuickAdd(e.target.value)} placeholder="Adicionar item... (Enter para criar)"
              onKeyDown={(e) => { if (e.key === 'Enter') handleQuickAdd() }} className="flex-1" />
            <Button size="sm" onClick={handleQuickAdd} disabled={!quickAdd.trim()} variant="outline"><Plus className="w-4 h-4" /></Button>
            <Button size="sm" variant="outline" onClick={() => { setEditingItem(undefined); setDetailOpen(true) }} title="Novo item com notas">
              <Edit2 className="w-4 h-4" />
            </Button>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <FolderPlus className="w-4 h-4 text-gray-400" />
            {sortedGrupos.map((g) => (
              <div key={g.id} className="flex items-center gap-1 bg-orange-50 border border-orange-200 rounded-lg px-2 py-1">
                <input value={g.title} onChange={(e) => renameGrupo(g.id, e.target.value)} title="Renomear grupo"
                  size={Math.max(4, g.title.length)} className="text-xs text-orange-700 font-medium bg-transparent outline-none" />
                <button onClick={() => removeGrupo(g.id)} className="text-orange-400 hover:text-red-500"><X className="w-3 h-3" /></button>
              </div>
            ))}
            <div className="flex gap-1">
              <Input value={newGrupo} onChange={(e) => setNewGrupo(e.target.value)} placeholder="Novo grupo" className="h-7 text-xs w-28"
                onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addGrupo() } }} />
              <Button size="sm" onClick={addGrupo} disabled={!newGrupo.trim()} className="h-7 text-xs px-2"><Plus className="w-3 h-3" /></Button>
            </div>
          </div>

          <DragDropContext onDragEnd={handleDragEnd}>
            <div className="space-y-3">
              {columns.map(({ id, grupo }) => {
                const colItems = ordered.filter((i) => groupOf(i) === id)
                if (!grupo && colItems.length === 0 && sortedGrupos.length > 0) {
                  return (
                    <Droppable key={id} droppableId={id}>
                      {(prov, snap) => (
                        <div ref={prov.innerRef} {...prov.droppableProps}
                          className={cn('rounded-lg border border-dashed text-xs text-gray-400 px-3 py-2', snap.isDraggingOver ? 'border-orange-300 bg-orange-50/50' : 'border-gray-200')}>
                          Arraste aqui para tirar do grupo
                          <div className="hidden">{prov.placeholder}</div>
                        </div>
                      )}
                    </Droppable>
                  )
                }
                return (
                  <div key={id}>
                    {(grupo || sortedGrupos.length > 0) && (
                      <p className={cn('text-xs font-semibold uppercase tracking-wide px-1 mb-1', grupo ? 'text-orange-600' : 'text-gray-400')}>
                        {grupo ? grupo.title : 'Sem grupo'}
                      </p>
                    )}
                    <Droppable droppableId={id}>
                      {(prov, snap) => (
                        <div ref={prov.innerRef} {...prov.droppableProps}
                          className={cn('min-h-[2.5rem] rounded-xl bg-white border border-gray-100 shadow-sm divide-y divide-gray-100 overflow-hidden', snap.isDraggingOver && 'bg-orange-50/60 border-orange-200')}>
                          {colItems.map((item, idx) => renderItem(item, idx))}
                          {prov.placeholder}
                          {colItems.length === 0 && grupo && (
                            <p className="text-xs text-gray-300 px-4 py-3">Grupo vazio — arraste itens para cá</p>
                          )}
                        </div>
                      )}
                    </Droppable>
                  </div>
                )
              })}
              {items.length === 0 && (
                <div className="text-center py-8 text-gray-400 border-2 border-dashed border-gray-200 rounded-xl">
                  <List className="w-8 h-8 mx-auto mb-2 opacity-30" />
                  <p className="text-sm">Nenhum item. Digite acima e pressione Enter.</p>
                </div>
              )}
            </div>
          </DragDropContext>
        </>
      )}

      <ItemDetailDialog open={detailOpen} onClose={() => { setDetailOpen(false); setEditingItem(undefined) }}
        onSave={handleItemSave} initial={editingItem} grupos={sortedGrupos} />
    </div>
  )
}
