import { useEffect, useRef, useState } from 'react'
import {
  DragDropContext, Droppable, Draggable,
  type DropResult, type DraggableProvidedDragHandleProps,
} from '@hello-pangea/dnd'
import {
  GripVertical, Star, Pencil, StickyNote, Paperclip, ExternalLink, X, Loader2,
  FolderPlus, Folder, ChevronDown, ChevronRight, Trash2, Search, Library, Check,
  FileText, Globe, BookOpen,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog'
import { InlineMarkdownField } from '@/components/shared/MarkdownEditor'
import { cn } from '@/lib/utils'
import { PRIORITY_CONFIG, nextPriority, formatAPA, externalLink, fetchMeta } from '@/lib/referencias'
import type { LitLeitura, LitPasta, LitProjeto } from '@/types'
import type { AttachFile, ProjetoUpdate } from '../Projeto'

type Filtro = 'todas' | 'a-ler' | 'lidas' | 'estrela'
const NONE = '__none__'

const FILTROS: { id: Filtro; label: string }[] = [
  { id: 'todas', label: 'Todas' },
  { id: 'a-ler', label: 'A ler' },
  { id: 'lidas', label: 'Lidas' },
  { id: 'estrela', label: 'Com estrela' },
]

function matches(l: LitLeitura, f: Filtro) {
  if (f === 'a-ler') return !l.lido
  if (f === 'lidas') return !!l.lido
  if (f === 'estrela') return !!l.starred
  return true
}

const COLLAPSED_KEY = 'pqlab:revisoesliteratura:pastas-collapsed'

function readCollapsed(): Set<string> {
  try { return new Set(JSON.parse(localStorage.getItem(COLLAPSED_KEY) ?? '[]')) }
  catch { return new Set() }
}

export function LeiturasTab({ projeto, update, attachFile, onGoToSearch }: {
  projeto: LitProjeto
  update: ProjetoUpdate
  attachFile: AttachFile
  onGoToSearch: () => void
}) {
  const [filtro, setFiltro] = useState<Filtro>('todas')
  const [noteOpen, setNoteOpen] = useState<string | null>(null)
  const [editing, setEditing] = useState<LitLeitura | null>(null)
  const [uploading, setUploading] = useState<string | null>(null)
  const [collapsed, setCollapsed] = useState<Set<string>>(readCollapsed)
  const [pastaDialog, setPastaDialog] = useState<{ id?: string; name: string } | null>(null)
  const [deletePasta, setDeletePasta] = useState<LitPasta | null>(null)

  useEffect(() => {
    try { localStorage.setItem(COLLAPSED_KEY, JSON.stringify([...collapsed])) } catch { /* ignore */ }
  }, [collapsed])

  const pastas = [...projeto.pastas].sort((a, b) => a.order - b.order)
  const pastaIds = new Set(pastas.map((p) => p.id))
  const groupOf = (l: LitLeitura) => (l.pastaId && pastaIds.has(l.pastaId) ? l.pastaId : NONE)
  const groups: { id: string; pasta?: LitPasta }[] = [{ id: NONE }, ...pastas.map((p) => ({ id: p.id, pasta: p }))]
  const sorted = [...projeto.leituras].sort((a, b) => a.order - b.order)
  const dragEnabled = filtro === 'todas'

  function updateLeitura(id: string, patch: Partial<LitLeitura>) {
    update((p) => ({ ...p, leituras: p.leituras.map((l) => (l.id === id ? { ...l, ...patch } : l)) }))
  }

  function deleteLeitura(id: string) {
    update((p) => ({
      ...p,
      leituras: p.leituras.filter((l) => l.id !== id),
      lacunas: p.lacunas.map((g) => ({ ...g, refIds: g.refIds.filter((r) => r !== id) })),
    }))
  }

  function handleDragEnd(r: DropResult) {
    const { source, destination } = r
    if (!destination) return
    if (source.droppableId === destination.droppableId && source.index === destination.index) return
    const byGroup = new Map<string, LitLeitura[]>(groups.map((g) => [g.id, sorted.filter((l) => groupOf(l) === g.id)]))
    const [moved] = byGroup.get(source.droppableId)!.splice(source.index, 1)
    const dest = destination.droppableId
    byGroup.get(dest)!.splice(destination.index, 0, { ...moved, pastaId: dest === NONE ? undefined : dest })
    const flat = groups.flatMap((g) => byGroup.get(g.id)!).map((l, i) => ({ ...l, order: i }))
    update((p) => ({ ...p, leituras: flat }))
  }

  async function handleAttach(id: string, file: File) {
    setUploading(id)
    const anexo = await attachFile(file)
    setUploading(null)
    if (anexo) updateLeitura(id, { attachment: anexo })
  }

  function savePasta() {
    if (!pastaDialog) return
    const name = pastaDialog.name.trim() || 'Nova pasta'
    if (pastaDialog.id) {
      update((p) => ({ ...p, pastas: p.pastas.map((f) => (f.id === pastaDialog.id ? { ...f, name } : f)) }))
    } else {
      update((p) => ({ ...p, pastas: [...p.pastas, { id: crypto.randomUUID(), name, order: p.pastas.length }] }))
    }
    setPastaDialog(null)
  }

  function confirmDeletePasta(pasta: LitPasta) {
    update((p) => ({
      ...p,
      pastas: p.pastas.filter((f) => f.id !== pasta.id),
      leituras: p.leituras.map((l) => (l.pastaId === pasta.id ? { ...l, pastaId: undefined } : l)),
    }))
    setDeletePasta(null)
  }

  const toggleCollapsed = (id: string) => setCollapsed((prev) => {
    const s = new Set(prev); if (s.has(id)) s.delete(id); else s.add(id); return s
  })

  return (
    <div className="max-w-5xl">
      <div className="flex flex-wrap items-center gap-2 mb-4">
        <div className="flex items-center gap-0.5 bg-gray-100 rounded-lg p-0.5">
          {FILTROS.map((f) => (
            <button key={f.id} onClick={() => setFiltro(f.id)}
              className={cn('px-2.5 py-1 rounded-md text-xs font-medium transition-colors',
                filtro === f.id ? 'bg-white text-indigo-700 shadow-sm' : 'text-gray-500 hover:text-gray-700')}>
              {f.label}
            </button>
          ))}
        </div>
        <div className="flex-1" />
        <Button variant="outline" size="sm" className="gap-1.5" onClick={() => setPastaDialog({ name: '' })}>
          <FolderPlus className="w-4 h-4" /> Nova pasta
        </Button>
        <Button size="sm" className="gap-1.5 bg-indigo-600 hover:bg-indigo-700 text-white" onClick={onGoToSearch}>
          <Search className="w-4 h-4" /> Adicionar leituras
        </Button>
      </div>

      {projeto.leituras.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-16 gap-3 rounded-xl border border-dashed border-gray-200">
          <Library className="w-6 h-6 text-indigo-300" />
          <p className="text-sm text-gray-500">Nenhuma leitura neste projeto.</p>
          <Button variant="outline" size="sm" onClick={onGoToSearch} className="gap-1.5 border-indigo-200 text-indigo-600">
            <Search className="w-4 h-4" /> Buscar referências
          </Button>
        </div>
      ) : (
        <DragDropContext onDragEnd={handleDragEnd}>
          <div className="space-y-3">
            {groups.map(({ id, pasta }) => {
              const items = sorted.filter((l) => groupOf(l) === id)
              const visible = items.filter((l) => matches(l, filtro))
              if (!pasta && items.length === 0 && pastas.length > 0) {
                return (
                  <Droppable key={id} droppableId={id} isDropDisabled={!dragEnabled}>
                    {(prov, snap) => (
                      <div ref={prov.innerRef} {...prov.droppableProps}
                        className={cn('rounded-lg border border-dashed text-xs text-gray-400 px-3 py-2',
                          snap.isDraggingOver ? 'border-indigo-300 bg-indigo-50/50' : 'border-gray-200')}>
                        Arraste aqui para tirar da pasta
                        <div className="hidden">{prov.placeholder}</div>
                      </div>
                    )}
                  </Droppable>
                )
              }
              const isCollapsed = collapsed.has(id)
              return (
                <div key={id} className={cn('rounded-xl border bg-white', pasta ? 'border-gray-200' : 'border-gray-100')}>
                  {pasta && (
                    <div className="group/pasta flex items-center gap-2 px-3 py-2 border-b border-gray-100">
                      <button onClick={() => toggleCollapsed(id)} className="flex items-center gap-1.5 flex-1 min-w-0 text-left">
                        {isCollapsed ? <ChevronRight className="w-3.5 h-3.5 text-gray-400" /> : <ChevronDown className="w-3.5 h-3.5 text-gray-400" />}
                        <Folder className="w-4 h-4 text-indigo-400 flex-shrink-0" />
                        <span className="text-sm font-medium text-gray-800 truncate">{pasta.name}</span>
                        <span className="text-[11px] text-gray-400 tabular-nums">{items.length}</span>
                      </button>
                      <div className="flex gap-0.5 opacity-0 group-hover/pasta:opacity-100 transition-opacity">
                        <button title="Renomear pasta" onClick={() => setPastaDialog({ id: pasta.id, name: pasta.name })}
                          className="p-1 rounded text-gray-400 hover:text-indigo-600 hover:bg-indigo-50"><Pencil className="w-3.5 h-3.5" /></button>
                        <button title="Excluir pasta" onClick={() => setDeletePasta(pasta)}
                          className="p-1 rounded text-gray-400 hover:text-red-500 hover:bg-red-50"><Trash2 className="w-3.5 h-3.5" /></button>
                      </div>
                    </div>
                  )}
                  {!isCollapsed && (
                    <Droppable droppableId={id} isDropDisabled={!dragEnabled}>
                      {(prov, snap) => (
                        <div ref={prov.innerRef} {...prov.droppableProps}
                          className={cn('min-h-[2.25rem] py-0.5', snap.isDraggingOver && 'bg-indigo-50/40 rounded-b-xl')}>
                          {(dragEnabled ? items : visible).map((l, idx) => (
                            <Draggable key={l.id} draggableId={l.id} index={idx} isDragDisabled={!dragEnabled}>
                              {(drag, dsnap) => (
                                <div ref={drag.innerRef} {...drag.draggableProps}>
                                  <LeituraRow
                                    leitura={l}
                                    dragHandleProps={drag.dragHandleProps}
                                    isDragging={dsnap.isDragging}
                                    dragEnabled={dragEnabled}
                                    noteOpen={noteOpen === l.id}
                                    uploading={uploading === l.id}
                                    onToggleNote={() => setNoteOpen((p) => (p === l.id ? null : l.id))}
                                    onEdit={() => setEditing(l)}
                                    onUpdate={(patch) => updateLeitura(l.id, patch)}
                                    onDelete={() => deleteLeitura(l.id)}
                                    onAttach={(f) => handleAttach(l.id, f)}
                                  />
                                </div>
                              )}
                            </Draggable>
                          ))}
                          {prov.placeholder}
                          {visible.length === 0 && (
                            <p className="text-xs text-gray-300 px-4 py-2">
                              {items.length === 0 ? 'Pasta vazia — arraste leituras para cá' : 'Nenhuma leitura neste filtro'}
                            </p>
                          )}
                        </div>
                      )}
                    </Droppable>
                  )}
                </div>
              )
            })}
          </div>
        </DragDropContext>
      )}

      <EditDialog leitura={editing} onClose={() => setEditing(null)}
        onSave={(patch) => { if (editing) updateLeitura(editing.id, patch); setEditing(null) }} />

      <Dialog open={!!pastaDialog} onOpenChange={(o) => { if (!o) setPastaDialog(null) }}>
        <DialogContent>
          <DialogHeader><DialogTitle>{pastaDialog?.id ? 'Renomear pasta' : 'Nova pasta'}</DialogTitle></DialogHeader>
          <input autoFocus value={pastaDialog?.name ?? ''} placeholder="Nome da pasta…"
            onChange={(e) => setPastaDialog((d) => (d ? { ...d, name: e.target.value } : d))}
            onKeyDown={(e) => { if (e.key === 'Enter') savePasta() }}
            className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm outline-none focus:border-indigo-400 focus:ring-1 focus:ring-indigo-100" />
          <DialogFooter>
            <Button variant="outline" onClick={() => setPastaDialog(null)}>Cancelar</Button>
            <Button onClick={savePasta} className="bg-indigo-600 hover:bg-indigo-700 text-white">Salvar</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!deletePasta} onOpenChange={(o) => { if (!o) setDeletePasta(null) }}>
        <DialogContent>
          <DialogHeader><DialogTitle>Excluir pasta “{deletePasta?.name}”?</DialogTitle></DialogHeader>
          <p className="text-sm text-gray-600">As leituras da pasta não serão apagadas; elas voltam para fora de pastas.</p>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeletePasta(null)}>Cancelar</Button>
            <Button variant="destructive" onClick={() => deletePasta && confirmDeletePasta(deletePasta)}>Excluir pasta</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}

// ─── Linha de leitura ─────────────────────────────────────────────────────

function Thumb({ l }: { l: LitLeitura }) {
  const isPdf = !!l.attachment
  const Icon = isPdf ? FileText : l.doi ? BookOpen : l.url ? Globe : Library
  const tone = isPdf ? 'bg-rose-50 text-rose-400' : l.doi ? 'bg-indigo-50 text-indigo-400' : 'bg-gray-50 text-gray-400'
  const label = isPdf ? 'PDF anexado' : l.doi ? 'Artigo com DOI' : l.url ? 'Link externo' : 'Referência'
  return (
    <div title={label} className={cn('hidden sm:flex w-8 h-10 rounded-md flex-shrink-0 items-center justify-center mt-0.5', tone, l.lido && 'opacity-50')}>
      <Icon className="w-4 h-4" strokeWidth={1.75} />
    </div>
  )
}

function LeituraRow({
  leitura: l, dragHandleProps, isDragging, dragEnabled, noteOpen, uploading,
  onToggleNote, onEdit, onUpdate, onDelete, onAttach,
}: {
  leitura: LitLeitura
  dragHandleProps?: DraggableProvidedDragHandleProps | null
  isDragging: boolean
  dragEnabled: boolean
  noteOpen: boolean
  uploading: boolean
  onToggleNote: () => void
  onEdit: () => void
  onUpdate: (patch: Partial<LitLeitura>) => void
  onDelete: () => void
  onAttach: (f: File) => void
}) {
  const fileRef = useRef<HTMLInputElement>(null)
  const pcfg = PRIORITY_CONFIG[l.priority]
  const link = externalLink(l)

  return (
    <div className={cn('group/item border-b border-gray-50 last:border-0', isDragging && 'bg-indigo-50 rounded-md shadow-sm', noteOpen && 'bg-indigo-50/20')}>
      <div className="flex items-start gap-2.5 px-3 py-3.5">
        <div {...(dragHandleProps ?? {})}
          className={cn('flex-shrink-0 mt-0.5', dragEnabled ? 'opacity-0 group-hover/item:opacity-40 hover:!opacity-70 cursor-grab' : 'opacity-0 pointer-events-none')}>
          <GripVertical className="w-3.5 h-3.5 text-gray-400" />
        </div>
        <button
          onClick={() => onUpdate({ lido: !l.lido })}
          title={l.lido ? 'Lido — marcar como a ler' : 'A ler — marcar como lido'}
          className={cn('mt-0.5 w-4 h-4 rounded border flex items-center justify-center flex-shrink-0 transition-colors',
            l.lido ? 'bg-emerald-500 border-emerald-500 text-white' : 'border-gray-300 hover:border-emerald-400')}>
          {l.lido && <Check className="w-3 h-3" strokeWidth={3} />}
        </button>
        <button onClick={() => onUpdate({ starred: !l.starred })} title={l.starred ? 'Remover estrela' : 'Marcar como importante'}
          className="mt-0.5 flex-shrink-0">
          <Star className={cn('w-4 h-4 transition-colors', l.starred ? 'fill-amber-400 text-amber-400' : 'text-gray-300 hover:text-amber-400')} />
        </button>
        <button onClick={() => onUpdate({ priority: nextPriority(l.priority) })} title="Clique para alterar prioridade"
          className={cn('text-[10px] font-semibold px-1.5 py-0.5 rounded-full flex-shrink-0 mt-px', pcfg.className)}>
          {pcfg.label}
        </button>
        <Thumb l={l} />
        <div className="flex-1 min-w-0">
          <p className={cn('text-xs leading-relaxed', l.lido ? 'text-gray-400' : 'text-gray-700')}>
            {formatAPA(l)}
          </p>
          {!noteOpen && l.description && (
            <p onClick={onToggleNote} className="text-[10px] text-gray-400 mt-0.5 line-clamp-1 cursor-pointer italic">
              {l.description.replace(/[#*_`[\]]/g, '').slice(0, 140)}
            </p>
          )}
        </div>
        <div className="flex items-center gap-0.5 flex-shrink-0 opacity-0 group-hover/item:opacity-100 transition-opacity">
          <button onClick={onToggleNote} title="Anotação"
            className={cn('p-1 rounded transition-colors', noteOpen ? 'text-indigo-500 bg-indigo-100' : 'text-gray-300 hover:text-indigo-500 hover:bg-indigo-100')}>
            <StickyNote className="w-3.5 h-3.5" />
          </button>
          <button onClick={onEdit} title="Editar metadados"
            className="p-1 rounded text-gray-300 hover:text-indigo-500 hover:bg-indigo-100">
            <Pencil className="w-3.5 h-3.5" />
          </button>
          {l.attachment?.url ? (
            <a href={l.attachment.url} target="_blank" rel="noreferrer" title={`Abrir ${l.attachment.name}`}
              className="p-1 rounded text-gray-300 hover:text-indigo-500 hover:bg-indigo-100"><Paperclip className="w-3.5 h-3.5" /></a>
          ) : (
            <button onClick={() => fileRef.current?.click()} disabled={uploading} title="Anexar PDF"
              className="p-1 rounded text-gray-300 hover:text-indigo-500 hover:bg-indigo-100 disabled:opacity-30">
              {uploading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Paperclip className="w-3.5 h-3.5" />}
            </button>
          )}
          {link && !l.attachment && (
            <a href={link} target="_blank" rel="noreferrer" title="Abrir link"
              className="p-1 rounded text-gray-300 hover:text-indigo-500 hover:bg-indigo-100"><ExternalLink className="w-3.5 h-3.5" /></a>
          )}
          <button onClick={onDelete} title="Remover"
            className="p-1 rounded text-gray-300 hover:text-red-400 hover:bg-red-50"><X className="w-3.5 h-3.5" /></button>
        </div>
      </div>
      {noteOpen && (
        <div className="px-4 pb-3 pt-1 ml-14 border-t border-indigo-100/40">
          <InlineMarkdownField value={l.description ?? ''} onChange={(v) => onUpdate({ description: v || undefined })}
            placeholder="Adicione anotações sobre esta leitura…" className="text-xs min-h-[2.5rem]" />
        </div>
      )}
      <input ref={fileRef} type="file" accept="application/pdf,.pdf" className="hidden"
        onChange={(e) => { const f = e.target.files?.[0]; if (f) onAttach(f); e.target.value = '' }} />
    </div>
  )
}

// ─── Diálogo de edição de metadados ───────────────────────────────────────

type Draft = {
  title: string; authors: string; year: string; journal: string; volume: string
  issue: string; pages: string; doi: string; url: string
}

function toDraft(l: LitLeitura): Draft {
  return {
    title: l.title ?? '', authors: l.authors.join('; '), year: l.year?.toString() ?? '',
    journal: l.journal ?? '', volume: l.volume ?? '', issue: l.issue ?? '',
    pages: l.pages ?? '', doi: l.doi ?? '', url: l.url ?? '',
  }
}

function EditDialog({ leitura, onClose, onSave }: {
  leitura: LitLeitura | null
  onClose: () => void
  onSave: (patch: Partial<LitLeitura>) => void
}) {
  const [d, setD] = useState<Draft | null>(null)
  const [importing, setImporting] = useState(false)
  const [removeAttachment, setRemoveAttachment] = useState(false)

  useEffect(() => {
    setD(leitura ? toDraft(leitura) : null)
    setRemoveAttachment(false)
  }, [leitura])

  if (!leitura || !d) return null
  const set = (k: keyof Draft) => (e: React.ChangeEvent<HTMLInputElement>) => setD({ ...d, [k]: e.target.value })

  async function importMeta() {
    const target = d!.doi.trim() || d!.url.trim()
    if (!target) return
    setImporting(true)
    const m = await fetchMeta(target)
    setImporting(false)
    setD((cur) => cur && {
      ...cur,
      title: m.title ?? cur.title,
      authors: m.authors?.length ? m.authors.join('; ') : cur.authors,
      year: m.year?.toString() ?? cur.year,
      journal: m.journal ?? cur.journal,
      volume: m.volume ?? cur.volume,
      issue: m.issue ?? cur.issue,
      pages: m.pages ?? cur.pages,
      doi: m.doi ?? cur.doi,
      url: m.url ?? cur.url,
    })
  }

  function save() {
    onSave({
      title: d!.title.trim(),
      authors: d!.authors.split(';').map((s) => s.trim()).filter(Boolean),
      year: d!.year ? (Number(d!.year) || undefined) : undefined,
      journal: d!.journal || undefined, volume: d!.volume || undefined,
      issue: d!.issue || undefined, pages: d!.pages || undefined,
      doi: d!.doi || undefined, url: d!.url || undefined,
      ...(removeAttachment ? { attachment: undefined } : {}),
    })
  }

  const field = (label: string, k: keyof Draft, placeholder?: string) => (
    <label className="flex flex-col gap-1">
      <span className="text-[10px] uppercase tracking-wide text-gray-400 font-medium">{label}</span>
      <input value={d[k]} onChange={set(k)} placeholder={placeholder}
        className="border border-gray-200 rounded-md px-2 py-1.5 text-sm outline-none focus:border-indigo-400 focus:ring-1 focus:ring-indigo-100" />
    </label>
  )

  return (
    <Dialog open onOpenChange={(o) => { if (!o) onClose() }}>
      <DialogContent className="max-w-xl">
        <DialogHeader><DialogTitle>Editar metadados</DialogTitle></DialogHeader>
        <div className="space-y-3">
          {field('Título', 'title')}
          {field('Autores (separados por ponto e vírgula)', 'authors', 'Sobrenome, N.; Sobrenome, N.')}
          <div className="grid grid-cols-3 gap-3">
            {field('Ano', 'year', '2024')}
            {field('Volume', 'volume')}
            {field('Número', 'issue')}
          </div>
          <div className="grid grid-cols-2 gap-3">
            {field('Periódico / Livro', 'journal')}
            {field('Páginas', 'pages', '45–67')}
          </div>
          <div className="grid grid-cols-2 gap-3">
            {field('DOI', 'doi', '10.xxxx/…')}
            {field('URL', 'url', 'https://…')}
          </div>
          <div className="flex items-center justify-between">
            <button onClick={importMeta} disabled={importing || (!d.doi && !d.url)}
              className="flex items-center gap-1.5 text-xs font-medium text-indigo-600 hover:text-indigo-800 disabled:opacity-40">
              {importing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Library className="w-3.5 h-3.5" />}
              Importar metadados do DOI/URL
            </button>
            {leitura.attachment && !removeAttachment && (
              <span className="flex items-center gap-1.5 text-xs text-gray-500">
                <Paperclip className="w-3 h-3" />
                <span className="truncate max-w-[12rem]">{leitura.attachment.name}</span>
                <button onClick={() => setRemoveAttachment(true)} title="Remover anexo" className="hover:text-red-500">
                  <X className="w-3 h-3" />
                </button>
              </span>
            )}
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancelar</Button>
          <Button onClick={save} className="bg-indigo-600 hover:bg-indigo-700 text-white">Salvar</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
