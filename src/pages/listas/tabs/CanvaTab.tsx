import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import {
  MousePointer2, Pencil, Eraser, StickyNote, BoxSelect, Link2, Undo2, ZoomIn, ZoomOut,
  Trash2, Download, Plus, Tag, X, Edit2, LayoutGrid, FileImage, FileDown, FileCode2, Tags,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Popover, PopoverTrigger, PopoverContent } from '@/components/ui/popover'
import { AutoTextarea } from '@/components/shared/AutoTextarea'
import { cn } from '@/lib/utils'
import type { CanvaArea, CanvaDoc, CanvaStroke, ListaProjeto, ListaSimpleItem } from '@/types'
import { CANVA_H, CANVA_W, PALETTE, TICKET_W, paletteOf, tagColor } from '../constants'
import { TicketEditDialog } from '../shared'
import { exportCanvaEPS, exportCanvaPDF, exportCanvaPNG } from '../canvaExport'

type Update = (fn: (p: ListaProjeto) => ListaProjeto) => void
type Tool = 'select' | 'pen' | 'eraser' | 'note' | 'area' | 'link'
type Sel = { kind: 'area' | 'note' | 'link'; id: string } | null
type Pt = [number, number]

const ZOOMS = [0.5, 0.75, 1, 1.25, 1.5, 2]
const uid = () => crypto.randomUUID()

function parsePts(s: string): Pt[] {
  return s.split(' ').filter(Boolean).map((p) => p.split(',').map(Number) as Pt)
}

function pathD(pts: Pt[]): string {
  if (pts.length === 1) return `M${pts[0][0]} ${pts[0][1]} l0.01 0`
  let d = `M${pts[0][0]} ${pts[0][1]}`
  for (let i = 1; i < pts.length - 1; i++) {
    const mx = (pts[i][0] + pts[i + 1][0]) / 2, my = (pts[i][1] + pts[i + 1][1]) / 2
    d += ` Q${pts[i][0]} ${pts[i][1]} ${mx} ${my}`
  }
  const l = pts[pts.length - 1]
  return d + ` L${l[0]} ${l[1]}`
}

function distToSeg(p: Pt, a: Pt, b: Pt): number {
  const dx = b[0] - a[0], dy = b[1] - a[1]
  const len2 = dx * dx + dy * dy
  const t = len2 ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / len2)) : 0
  return Math.hypot(p[0] - (a[0] + t * dx), p[1] - (a[1] + t * dy))
}

function strokeHit(s: CanvaStroke, p: Pt, r: number): boolean {
  const pts = parsePts(s.pts)
  if (pts.length === 1) return Math.hypot(pts[0][0] - p[0], pts[0][1] - p[1]) <= r + s.width
  for (let i = 0; i < pts.length - 1; i++) if (distToSeg(p, pts[i], pts[i + 1]) <= r + s.width / 2) return true
  return false
}

interface Size { w: number; h: number }

function edgePoint(x: number, y: number, w: number, h: number, tx: number, ty: number): Pt {
  const cx = x + w / 2, cy = y + h / 2
  const dx = tx - cx, dy = ty - cy
  if (!dx && !dy) return [cx, cy]
  const k = Math.min((w / 2) / Math.abs(dx || 1e-9), (h / 2) / Math.abs(dy || 1e-9))
  return [cx + dx * k, cy + dy * k]
}

export function CanvaTab({ projeto, update }: { projeto: ListaProjeto; update: Update }) {
  const canva = projeto.canva
  const [tool, setTool] = useState<Tool>('select')
  const [color, setColor] = useState('slate')
  const [penWidth, setPenWidth] = useState(3)
  const [zoom, setZoom] = useState(1)
  const [sel, setSel] = useState<Sel>(null)
  const [linkFrom, setLinkFrom] = useState<string | null>(null)
  const [filterTag, setFilterTag] = useState<string | null>(null)
  const [newTag, setNewTag] = useState('')
  const [exportOpen, setExportOpen] = useState(false)
  const [editing, setEditing] = useState<ListaSimpleItem | null>(null)
  const [focusNote, setFocusNote] = useState<string | null>(null)
  const [drag, setDrag] = useState<Record<string, { x: number; y: number }> | null>(null)
  const [resize, setResize] = useState<{ id: string; w: number; h: number } | null>(null)
  const [draftStroke, setDraftStroke] = useState<Pt[] | null>(null)
  const [draftArea, setDraftArea] = useState<{ x: number; y: number; w: number; h: number } | null>(null)
  const [sizes, setSizes] = useState<Record<string, Size>>({})
  const [historyLen, setHistoryLen] = useState(0)

  const scrollRef = useRef<HTMLDivElement>(null)
  const worldRef = useRef<HTMLDivElement>(null)
  const past = useRef<CanvaDoc[]>([])
  const canvaRef = useRef(canva)
  canvaRef.current = canva
  const gesture = useRef<{
    mx: number; my: number; moving: { id: string; kind: 'item' | 'note' | 'area'; x: number; y: number }[]
    moved: boolean
  } | null>(null)
  const resizeRef = useRef<{ mx: number; my: number; w: number; h: number; moved: boolean } | null>(null)
  const eraseRef = useRef<{ snapshot: CanvaDoc; removed: boolean } | null>(null)

  const setCanva = useCallback((fn: (c: CanvaDoc) => CanvaDoc, history = true) => {
    if (history) { past.current = [...past.current.slice(-39), canvaRef.current]; setHistoryLen(past.current.length) }
    update((p) => ({ ...p, canva: fn(p.canva) }))
  }, [update])

  const undo = useCallback(() => {
    const prev = past.current.pop()
    setHistoryLen(past.current.length)
    if (prev) update((p) => ({ ...p, canva: prev }))
    setSel(null)
  }, [update])

  const toWorld = (e: { clientX: number; clientY: number }): Pt => {
    const r = worldRef.current!.getBoundingClientRect()
    return [(e.clientX - r.left) / zoom, (e.clientY - r.top) / zoom]
  }

  // Tamanhos reais dos nós, para desenhar conectores nas bordas
  useLayoutEffect(() => {
    const root = worldRef.current
    if (!root) return
    const next: Record<string, Size> = {}
    root.querySelectorAll<HTMLElement>('[data-node]').forEach((el) => { next[el.dataset.node!] = { w: el.offsetWidth, h: el.offsetHeight } })
    setSizes((prev) => {
      const k = Object.keys(next)
      return k.length === Object.keys(prev).length && k.every((id) => prev[id]?.w === next[id].w && prev[id]?.h === next[id].h) ? prev : next
    })
  })

  const deleteSelection = useCallback(() => {
    if (!sel) return
    setCanva((c) => {
      if (sel.kind === 'area') return { ...c, areas: c.areas.filter((a) => a.id !== sel.id) }
      if (sel.kind === 'note') return { ...c, notes: c.notes.filter((n) => n.id !== sel.id), links: c.links.filter((l) => l.from !== sel.id && l.to !== sel.id) }
      return { ...c, links: c.links.filter((l) => l.id !== sel.id) }
    })
    setSel(null)
  }, [sel, setCanva])

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const t = e.target as HTMLElement
      if (t.closest('input,textarea,[contenteditable=true],[role=dialog]')) return
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); undo() }
      else if ((e.key === 'Delete' || e.key === 'Backspace') && sel) { e.preventDefault(); deleteSelection() }
      else if (e.key === 'Escape') { setLinkFrom(null); setSel(null); setTool('select') }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [undo, deleteSelection, sel])

  // ─── Posições (com override durante o arrasto) ──────────────────────────
  const posOf = (id: string, x: number, y: number) => drag?.[id] ?? { x, y }

  // ─── Itens ──────────────────────────────────────────────────────────────
  function addTicket() {
    const el = scrollRef.current
    const x = Math.round((el ? el.scrollLeft / zoom : 0) + 60 + Math.random() * 160)
    const y = Math.round((el ? el.scrollTop / zoom : 0) + 60 + Math.random() * 120)
    const now = new Date().toISOString()
    setCanva((c) => ({ ...c, items: [...c.items, { id: uid(), title: 'Novo ticket', order: c.items.length, x, y, created_at: now, updated_at: now }] }))
  }

  const updateItem = (item: ListaSimpleItem) =>
    setCanva((c) => ({ ...c, items: c.items.map((i) => (i.id === item.id ? { ...item, updated_at: new Date().toISOString() } : i)) }))

  const deleteItem = (id: string) =>
    setCanva((c) => ({ ...c, items: c.items.filter((i) => i.id !== id), links: c.links.filter((l) => l.from !== id && l.to !== id) }))

  // ─── Tags ───────────────────────────────────────────────────────────────
  function addTag() {
    const t = newTag.trim()
    if (!t || canva.tags.includes(t)) return
    setCanva((c) => ({ ...c, tags: [...c.tags, t] }))
    setNewTag('')
  }
  function removeTag(tag: string) {
    setCanva((c) => ({ ...c, tags: c.tags.filter((t) => t !== tag), items: c.items.map((i) => ({ ...i, tags: i.tags?.filter((t) => t !== tag) })) }))
    if (filterTag === tag) setFilterTag(null)
  }

  // ─── Arrastar tickets, notas e áreas ────────────────────────────────────
  function boxOf(id: string, x: number, y: number) {
    const s = sizes[id] ?? { w: TICKET_W, h: 80 }
    return { x, y, w: s.w, h: s.h }
  }

  function beginDrag(e: React.PointerEvent<HTMLElement>, kind: 'item' | 'note' | 'area', id: string, x: number, y: number) {
    if ((e.target as HTMLElement).closest('button,input,textarea,[data-nodrag]')) return
    if (tool === 'link' && kind !== 'area') {
      e.stopPropagation()
      if (!linkFrom) setLinkFrom(id)
      else if (linkFrom !== id) {
        if (!canva.links.some((l) => l.from === linkFrom && l.to === id)) setCanva((c) => ({ ...c, links: [...c.links, { id: uid(), from: linkFrom, to: id }] }))
        setLinkFrom(null)
      }
      return
    }
    if (tool !== 'select') return
    e.stopPropagation()
    if (kind !== 'item') setSel({ kind, id }); else setSel(null)
    const moving = [{ id, kind, x, y }]
    if (kind === 'area') {
      const a = canva.areas.find((z) => z.id === id)!
      const inside = (cx: number, cy: number) => cx >= a.x && cx <= a.x + a.w && cy >= a.y && cy <= a.y + a.h
      canva.items.forEach((i) => { const b = boxOf(i.id, i.x ?? 40, i.y ?? 40); if (inside(b.x + b.w / 2, b.y + b.h / 2)) moving.push({ id: i.id, kind: 'item', x: b.x, y: b.y }) })
      canva.notes.forEach((n) => { const b = boxOf(n.id, n.x, n.y); if (inside(b.x + b.w / 2, b.y + b.h / 2)) moving.push({ id: n.id, kind: 'note', x: n.x, y: n.y }) })
    }
    const [mx, my] = toWorld(e)
    gesture.current = { mx, my, moving, moved: false }
    e.currentTarget.setPointerCapture(e.pointerId)
  }

  function moveDrag(e: React.PointerEvent) {
    const g = gesture.current
    if (!g) return
    const [mx, my] = toWorld(e)
    const dx = mx - g.mx, dy = my - g.my
    if (!g.moved && Math.hypot(dx, dy) < 3) return
    g.moved = true
    const next: Record<string, { x: number; y: number }> = {}
    g.moving.forEach((m) => { next[m.id] = { x: Math.max(0, Math.round(m.x + dx)), y: Math.max(0, Math.round(m.y + dy)) } })
    setDrag(next)
  }

  function endDrag() {
    const g = gesture.current
    gesture.current = null
    const final = drag
    setDrag(null)
    if (!g?.moved || !final) return
    setCanva((c) => ({
      ...c,
      items: c.items.map((i) => (final[i.id] ? { ...i, ...final[i.id], updated_at: new Date().toISOString() } : i)),
      notes: c.notes.map((n) => (final[n.id] ? { ...n, ...final[n.id] } : n)),
      areas: c.areas.map((a) => (final[a.id] ? { ...a, ...final[a.id] } : a)),
    }))
  }

  // ─── Redimensionar área ─────────────────────────────────────────────────
  function beginResize(e: React.PointerEvent<HTMLElement>, a: CanvaArea) {
    e.stopPropagation()
    const [mx, my] = toWorld(e)
    resizeRef.current = { mx, my, w: a.w, h: a.h, moved: false }
    setSel({ kind: 'area', id: a.id })
    e.currentTarget.setPointerCapture(e.pointerId)
  }
  function moveResize(e: React.PointerEvent, a: CanvaArea) {
    const r = resizeRef.current
    if (!r) return
    const [mx, my] = toWorld(e)
    r.moved = true
    setResize({ id: a.id, w: Math.max(80, Math.round(r.w + mx - r.mx)), h: Math.max(60, Math.round(r.h + my - r.my)) })
  }
  function endResize() {
    const r = resizeRef.current, final = resize
    resizeRef.current = null; setResize(null)
    if (r?.moved && final) setCanva((c) => ({ ...c, areas: c.areas.map((a) => (a.id === final.id ? { ...a, w: final.w, h: final.h } : a)) }))
  }

  // ─── Ferramentas de desenho (sobreposição) ──────────────────────────────
  const drawing = tool === 'pen' || tool === 'eraser' || tool === 'note' || tool === 'area'
  const startPt = useRef<Pt | null>(null)

  function overlayDown(e: React.PointerEvent<HTMLDivElement>) {
    e.currentTarget.setPointerCapture(e.pointerId)
    const p = toWorld(e)
    startPt.current = p
    if (tool === 'pen') setDraftStroke([p])
    else if (tool === 'area') setDraftArea({ x: p[0], y: p[1], w: 0, h: 0 })
    else if (tool === 'eraser') { eraseRef.current = { snapshot: canva, removed: false }; erase(p) }
    else if (tool === 'note') {
      const id = uid()
      setCanva((c) => ({ ...c, notes: [...c.notes, { id, x: Math.round(p[0]), y: Math.round(p[1]), w: 180, text: '', color: color === 'slate' ? 'amber' : color }] }))
      setFocusNote(id); setSel({ kind: 'note', id }); setTool('select')
      startPt.current = null
    }
  }

  function erase(p: Pt) {
    const hits = canvaRef.current.strokes.filter((s) => strokeHit(s, p, 8 / zoom))
    if (!hits.length) return
    if (eraseRef.current) eraseRef.current.removed = true
    const ids = new Set(hits.map((s) => s.id))
    update((pr) => ({ ...pr, canva: { ...pr.canva, strokes: pr.canva.strokes.filter((s) => !ids.has(s.id)) } }))
  }

  function overlayMove(e: React.PointerEvent<HTMLDivElement>) {
    if (!startPt.current) return
    const p = toWorld(e)
    if (tool === 'pen') setDraftStroke((d) => (d && Math.hypot(p[0] - d[d.length - 1][0], p[1] - d[d.length - 1][1]) > 2 ? [...d, p] : d))
    else if (tool === 'area') {
      const [sx, sy] = startPt.current
      setDraftArea({ x: Math.min(sx, p[0]), y: Math.min(sy, p[1]), w: Math.abs(p[0] - sx), h: Math.abs(p[1] - sy) })
    } else if (tool === 'eraser') erase(p)
  }

  function overlayUp() {
    if (!startPt.current) return
    startPt.current = null
    if (tool === 'pen' && draftStroke && draftStroke.length > 0) {
      const pts = draftStroke.map(([x, y]) => `${Math.round(x)},${Math.round(y)}`).join(' ')
      setCanva((c) => ({ ...c, strokes: [...c.strokes, { id: uid(), pts, color: paletteOf(color).hex, width: penWidth }] }))
    } else if (tool === 'area' && draftArea && draftArea.w > 30 && draftArea.h > 30) {
      const a = draftArea
      setCanva((c) => ({ ...c, areas: [...c.areas, { id: uid(), x: Math.round(a.x), y: Math.round(a.y), w: Math.round(a.w), h: Math.round(a.h), label: 'Grupo', color: color === 'slate' ? 'blue' : color }] }))
      setTool('select')
    } else if (tool === 'eraser' && eraseRef.current) {
      if (eraseRef.current.removed) { past.current = [...past.current.slice(-39), eraseRef.current.snapshot]; setHistoryLen(past.current.length) }
      eraseRef.current = null
    }
    setDraftStroke(null); setDraftArea(null)
  }

  // ─── Render ─────────────────────────────────────────────────────────────
  const visibleItems = filterTag ? canva.items.filter((i) => i.tags?.includes(filterTag)) : canva.items
  const visibleIds = new Set(visibleItems.map((i) => i.id).concat(canva.notes.map((n) => n.id)))

  const tools: { id: Tool; icon: typeof Pencil; label: string }[] = [
    { id: 'select', icon: MousePointer2, label: 'Selecionar e mover' },
    { id: 'pen', icon: Pencil, label: 'Caneta (à mão livre)' },
    { id: 'eraser', icon: Eraser, label: 'Borracha' },
    { id: 'note', icon: StickyNote, label: 'Nota de texto' },
    { id: 'area', icon: BoxSelect, label: 'Área hachurada' },
    { id: 'link', icon: Link2, label: 'Conectar tickets' },
  ]
  const exporters = [
    { label: 'Imagem PNG', icon: FileImage, run: () => exportCanvaPNG(projeto) },
    { label: 'PDF (vetorial)', icon: FileDown, run: () => exportCanvaPDF(projeto) },
    { label: 'EPS (PostScript)', icon: FileCode2, run: () => exportCanvaEPS(projeto) },
  ]
  const empty = canva.items.length + canva.notes.length + canva.areas.length + canva.strokes.length === 0

  function linkCoords(l: { from: string; to: string }) {
    const find = (id: string) => {
      const it = canva.items.find((i) => i.id === id)
      if (it) return posOf(id, it.x ?? 40, it.y ?? 40)
      const n = canva.notes.find((z) => z.id === id)
      return n ? posOf(id, n.x, n.y) : null
    }
    const a = find(l.from), b = find(l.to)
    if (!a || !b) return null
    const sa = sizes[l.from] ?? { w: TICKET_W, h: 80 }, sb = sizes[l.to] ?? { w: TICKET_W, h: 80 }
    const p1 = edgePoint(a.x, a.y, sa.w, sa.h, b.x + sb.w / 2, b.y + sb.h / 2)
    const p2 = edgePoint(b.x, b.y, sb.w, sb.h, a.x + sa.w / 2, a.y + sa.h / 2)
    return { p1, p2 }
  }

  return (
    <div className="space-y-2.5">
      {/* Barra de ferramentas */}
      <div className="flex items-center gap-2 flex-wrap bg-orange-50 border border-orange-200 rounded-xl p-2">
        <div className="flex items-center gap-0.5 bg-white/80 rounded-lg p-0.5 border border-orange-100">
          {tools.map(({ id, icon: Icon, label }) => (
            <button key={id} title={label} onClick={() => { setTool(id); setLinkFrom(null) }}
              className={cn('p-1.5 rounded-md transition-colors', tool === id ? 'bg-orange-500 text-white' : 'text-gray-500 hover:bg-orange-100')}>
              <Icon className="w-4 h-4" />
            </button>
          ))}
        </div>
        <Button size="sm" variant="outline" onClick={addTicket} className="gap-1"><Plus className="w-4 h-4" /> Ticket</Button>

        <div className="flex items-center gap-1 pl-1" title="Cor da caneta, notas e áreas">
          {PALETTE.map((p) => (
            <button key={p.id} onClick={() => setColor(p.id)} style={{ background: p.hex }}
              className={cn('w-4.5 h-4.5 w-[18px] h-[18px] rounded-full transition-transform', color === p.id ? 'ring-2 ring-offset-1 ring-gray-500 scale-110' : 'hover:scale-110')} />
          ))}
        </div>
        {tool === 'pen' && (
          <div className="flex items-center gap-1" title="Espessura">
            {[2, 4, 8].map((w) => (
              <button key={w} onClick={() => setPenWidth(w)}
                className={cn('w-7 h-7 rounded-md flex items-center justify-center', penWidth === w ? 'bg-white ring-1 ring-orange-300' : 'hover:bg-white/70')}>
                <span className="rounded-full bg-gray-700" style={{ width: w + 2, height: w + 2 }} />
              </button>
            ))}
          </div>
        )}

        <div className="flex-1" />
        {sel && (
          <>
            {sel.kind === 'link' && (
              <Button size="sm" variant="outline" onClick={() => {
                const l = canva.links.find((z) => z.id === sel.id)
                const label = window.prompt('Rótulo da conexão (vazio para remover)', l?.label ?? '')
                if (label !== null) setCanva((c) => ({ ...c, links: c.links.map((z) => (z.id === sel.id ? { ...z, label: label.trim() || undefined } : z)) }))
              }}>Rotular</Button>
            )}
            <Button size="sm" variant="outline" onClick={deleteSelection} className="gap-1 text-red-600 border-red-200 hover:bg-red-50">
              <Trash2 className="w-3.5 h-3.5" /> Excluir seleção
            </Button>
          </>
        )}
        <Button size="sm" variant="outline" onClick={undo} disabled={historyLen === 0} title="Desfazer (Ctrl/Cmd+Z)"><Undo2 className="w-4 h-4" /></Button>
        <Button size="sm" variant="outline" disabled={empty} title="Apagar tudo no canva"
          onClick={() => {
            if (!window.confirm('Apagar tudo no canva (tickets, notas, áreas, traços e conexões)? Você poderá desfazer logo em seguida.')) return
            setCanva((c) => ({ ...c, items: [], notes: [], areas: [], strokes: [], links: [] }))
            setSel(null); setLinkFrom(null)
          }} className="gap-1 text-red-600 border-red-200 hover:bg-red-50"><Trash2 className="w-4 h-4" /> Limpar tudo</Button>
        <div className="flex items-center gap-0.5 bg-white/80 rounded-lg border border-orange-100">
          <button className="p-1.5 text-gray-500 hover:text-orange-600 disabled:opacity-30" disabled={zoom <= ZOOMS[0]} title="Reduzir"
            onClick={() => setZoom(ZOOMS[Math.max(0, ZOOMS.indexOf(zoom) - 1)] ?? 1)}><ZoomOut className="w-4 h-4" /></button>
          <button className="text-xs tabular-nums w-10 text-gray-600" onClick={() => setZoom(1)} title="Voltar a 100%">{Math.round(zoom * 100)}%</button>
          <button className="p-1.5 text-gray-500 hover:text-orange-600 disabled:opacity-30" disabled={zoom >= ZOOMS[ZOOMS.length - 1]} title="Ampliar"
            onClick={() => setZoom(ZOOMS[Math.min(ZOOMS.length - 1, ZOOMS.indexOf(zoom) + 1)] ?? 1)}><ZoomIn className="w-4 h-4" /></button>
        </div>
        <Popover open={exportOpen} onOpenChange={setExportOpen}>
          <PopoverTrigger asChild>
            <Button size="sm" variant="outline" className="gap-1.5" disabled={empty}><Download className="w-4 h-4" /> Exportar</Button>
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

      {/* Tags */}
      <div className="flex items-center gap-2 flex-wrap">
        <Tag className="w-4 h-4 text-gray-400 shrink-0" />
        {canva.tags.map((tag, idx) => {
          const c = tagColor(idx)
          return (
            <button key={tag} onClick={() => setFilterTag(filterTag === tag ? null : tag)}
              className={cn('flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium border transition-all', c.bg, c.text, c.border, filterTag === tag && 'ring-2 ring-offset-1 ring-current')}>
              {tag}
              <X className="w-3 h-3 opacity-60" onClick={(e) => { e.stopPropagation(); removeTag(tag) }} />
            </button>
          )
        })}
        <div className="flex gap-1">
          <Input value={newTag} onChange={(e) => setNewTag(e.target.value)} placeholder="Nova tag" className="h-7 text-xs w-24"
            onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addTag() } }} />
          <Button size="sm" onClick={addTag} disabled={!newTag.trim()} className="h-7 px-2"><Plus className="w-3 h-3" /></Button>
        </div>
        {filterTag && <button onClick={() => setFilterTag(null)} className="text-xs text-gray-500 underline">Limpar filtro</button>}
        {tool === 'link' && (
          <span className="text-xs text-indigo-600 ml-auto flex items-center gap-1">
            <Tags className="w-3.5 h-3.5" /> {linkFrom ? 'Clique no ticket de destino' : 'Clique no ticket de origem'} (Esc cancela)
          </span>
        )}
      </div>

      {/* Superfície */}
      <div ref={scrollRef} className="border border-gray-200 rounded-xl overflow-auto bg-[#f8f9fb]"
        style={{ height: 'calc(100vh - 21rem)', minHeight: 420 }}
        onPointerDown={(e) => { if (e.target === e.currentTarget || (e.target as HTMLElement).dataset.world) setSel(null) }}>
        <div style={{ width: CANVA_W * zoom, height: CANVA_H * zoom, position: 'relative' }}>
          <div ref={worldRef} data-world="1"
            style={{ position: 'absolute', left: 0, top: 0, width: CANVA_W, height: CANVA_H, transform: `scale(${zoom})`, transformOrigin: '0 0' }}>
            <svg style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }} width={CANVA_W} height={CANVA_H}>
              <defs><pattern id="dots-p" x="0" y="0" width="24" height="24" patternUnits="userSpaceOnUse"><circle cx="1" cy="1" r="1" fill="#e2e8f0" /></pattern></defs>
              <rect width={CANVA_W} height={CANVA_H} fill="url(#dots-p)" />
            </svg>

            {/* Áreas hachuradas */}
            {canva.areas.map((a) => {
              const col = paletteOf(a.color)
              const p = posOf(a.id, a.x, a.y)
              const w = resize?.id === a.id ? resize.w : a.w, h = resize?.id === a.id ? resize.h : a.h
              const selected = sel?.kind === 'area' && sel.id === a.id
              return (
                <div key={a.id}
                  onPointerDown={(e) => beginDrag(e, 'area', a.id, a.x, a.y)} onPointerMove={moveDrag} onPointerUp={endDrag}
                  style={{
                    position: 'absolute', left: p.x, top: p.y, width: w, height: h, zIndex: 1, touchAction: 'none',
                    border: `1.5px solid ${col.hex}`, borderRadius: 12,
                    background: `repeating-linear-gradient(135deg, ${col.hex}66 0 1px, transparent 1px 11px), ${col.soft}aa`,
                  }}
                  className={cn('group/area', tool === 'select' ? 'cursor-move' : '', selected && 'ring-2 ring-indigo-400 ring-offset-1')}>
                  <input value={a.label} data-nodrag onChange={(e) => setCanva((c) => ({ ...c, areas: c.areas.map((z) => (z.id === a.id ? { ...z, label: e.target.value } : z)) }), false)}
                    placeholder="Nome da área" style={{ color: col.hex }}
                    className="absolute top-1.5 left-2.5 bg-transparent outline-none text-sm font-semibold w-[70%] placeholder:text-gray-300" />
                  <div className="absolute top-1 right-1 flex gap-0.5 opacity-0 group-hover/area:opacity-100 transition-opacity" data-nodrag>
                    <button title="Mudar cor" onClick={() => setCanva((c) => ({ ...c, areas: c.areas.map((z) => (z.id === a.id ? { ...z, color: PALETTE[(PALETTE.findIndex((q) => q.id === z.color) + 1) % PALETTE.length].id } : z)) }))}
                      className="w-4 h-4 rounded-full border border-white shadow" style={{ background: col.hex }} />
                    <button title="Excluir área" onClick={() => { setCanva((c) => ({ ...c, areas: c.areas.filter((z) => z.id !== a.id) })); setSel(null) }}
                      className="p-0.5 rounded bg-white/80 text-gray-400 hover:text-red-500"><X className="w-3 h-3" /></button>
                  </div>
                  <div data-nodrag onPointerDown={(e) => beginResize(e, a)} onPointerMove={(e) => moveResize(e, a)} onPointerUp={endResize}
                    className="absolute bottom-0 right-0 w-4 h-4 cursor-nwse-resize opacity-0 group-hover/area:opacity-100"
                    style={{ background: `linear-gradient(135deg, transparent 50%, ${col.hex} 50%)`, borderBottomRightRadius: 11 }} />
                </div>
              )
            })}

            {/* Conectores */}
            <svg style={{ position: 'absolute', inset: 0, pointerEvents: 'none', zIndex: 2 }} width={CANVA_W} height={CANVA_H}>
              <defs>
                <marker id="arr" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0 L10 5 L0 10 z" fill="#64748b" /></marker>
                <marker id="arr-s" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0 L10 5 L0 10 z" fill="#4f46e5" /></marker>
              </defs>
              {canva.links.filter((l) => visibleIds.has(l.from) && visibleIds.has(l.to)).map((l) => {
                const c = linkCoords(l)
                if (!c) return null
                const selected = sel?.kind === 'link' && sel.id === l.id
                const mx = (c.p1[0] + c.p2[0]) / 2, my = (c.p1[1] + c.p2[1]) / 2
                return (
                  <g key={l.id}>
                    <line x1={c.p1[0]} y1={c.p1[1]} x2={c.p2[0]} y2={c.p2[1]} stroke={selected ? '#4f46e5' : '#64748b'} strokeWidth={selected ? 3 : 2} markerEnd={`url(#${selected ? 'arr-s' : 'arr'})`} />
                    <line x1={c.p1[0]} y1={c.p1[1]} x2={c.p2[0]} y2={c.p2[1]} stroke="transparent" strokeWidth={16}
                      style={{ pointerEvents: tool === 'select' ? 'stroke' : 'none', cursor: 'pointer' }}
                      onPointerDown={(e) => { e.stopPropagation(); setSel({ kind: 'link', id: l.id }) }} />
                    {l.label && (
                      <g transform={`translate(${mx},${my})`} style={{ pointerEvents: 'none' }}>
                        <rect x={-(l.label.length * 3.1 + 7)} y={-9} width={l.label.length * 6.2 + 14} height={18} rx={9} fill="#fff" stroke="#cbd5e1" />
                        <text textAnchor="middle" dominantBaseline="central" fontSize="11" fill="#475569">{l.label}</text>
                      </g>
                    )}
                  </g>
                )
              })}
            </svg>

            {/* Tickets */}
            {visibleItems.map((item) => {
              const p = posOf(item.id, item.x ?? 40, item.y ?? 40)
              const col = item.color ? paletteOf(item.color) : null
              const dragging = !!drag?.[item.id]
              return (
                <div key={item.id} data-node={item.id}
                  onPointerDown={(e) => beginDrag(e, 'item', item.id, item.x ?? 40, item.y ?? 40)} onPointerMove={moveDrag} onPointerUp={endDrag}
                  style={{ position: 'absolute', left: p.x, top: p.y, width: TICKET_W, zIndex: dragging ? 20 : 10, touchAction: 'none', background: col ? col.soft : '#fff', borderColor: col?.hex }}
                  className={cn('rounded-xl border select-none flex flex-col transition-shadow',
                    dragging ? 'shadow-xl' : 'shadow-sm', !col && 'border-gray-200',
                    tool === 'select' && (dragging ? 'cursor-grabbing' : 'cursor-grab'), tool === 'link' && 'cursor-pointer hover:ring-2 hover:ring-indigo-300',
                    linkFrom === item.id && 'ring-2 ring-indigo-500')}>
                  <TicketBody item={item} tags={canva.tags} accent={col?.hex} onEdit={() => setEditing(item)} onDelete={() => deleteItem(item.id)} onUpdate={updateItem} />
                </div>
              )
            })}

            {/* Notas de texto */}
            {canva.notes.map((n) => {
              const col = paletteOf(n.color)
              const p = posOf(n.id, n.x, n.y)
              const selected = sel?.kind === 'note' && sel.id === n.id
              return (
                <div key={n.id} data-node={n.id}
                  onPointerDown={(e) => beginDrag(e, 'note', n.id, n.x, n.y)} onPointerMove={moveDrag} onPointerUp={endDrag}
                  style={{ position: 'absolute', left: p.x, top: p.y, width: n.w, zIndex: 12, touchAction: 'none', background: col.soft, borderColor: col.hex }}
                  className={cn('group/note rounded-sm border shadow-sm', tool === 'select' && 'cursor-grab', tool === 'link' && 'cursor-pointer hover:ring-2 hover:ring-indigo-300', linkFrom === n.id && 'ring-2 ring-indigo-500', selected && 'ring-2 ring-indigo-400')}>
                  <div className="flex justify-end gap-0.5 px-1 pt-0.5 opacity-0 group-hover/note:opacity-100 transition-opacity h-4" data-nodrag>
                    <button title="Mudar cor" onClick={() => setCanva((c) => ({ ...c, notes: c.notes.map((z) => (z.id === n.id ? { ...z, color: PALETTE[(PALETTE.findIndex((q) => q.id === z.color) + 1) % PALETTE.length].id } : z)) }))}
                      className="w-3 h-3 rounded-full border border-white shadow" style={{ background: col.hex }} />
                    <button title="Excluir nota" onClick={() => setCanva((c) => ({ ...c, notes: c.notes.filter((z) => z.id !== n.id), links: c.links.filter((l) => l.from !== n.id && l.to !== n.id) }))}
                      className="text-gray-400 hover:text-red-500"><X className="w-3 h-3" /></button>
                  </div>
                  <NoteText value={n.text} autoFocus={focusNote === n.id} onDone={() => setFocusNote(null)}
                    onChange={(v) => setCanva((c) => ({ ...c, notes: c.notes.map((z) => (z.id === n.id ? { ...z, text: v } : z)) }), false)} />
                </div>
              )
            })}

            {/* Traços à mão livre (por cima de tudo) */}
            <svg style={{ position: 'absolute', inset: 0, pointerEvents: 'none', zIndex: 30 }} width={CANVA_W} height={CANVA_H}>
              {canva.strokes.map((s) => (
                <path key={s.id} d={pathD(parsePts(s.pts))} fill="none" stroke={s.color} strokeWidth={s.width} strokeLinecap="round" strokeLinejoin="round" />
              ))}
              {draftStroke && draftStroke.length > 0 && (
                <path d={pathD(draftStroke)} fill="none" stroke={paletteOf(color).hex} strokeWidth={penWidth} strokeLinecap="round" strokeLinejoin="round" opacity={0.85} />
              )}
              {draftArea && (
                <rect x={draftArea.x} y={draftArea.y} width={draftArea.w} height={draftArea.h} rx={12} fill={paletteOf(color).soft} fillOpacity={0.6}
                  stroke={paletteOf(color).hex} strokeWidth={1.5} strokeDasharray="6 4" />
              )}
            </svg>

            {/* Camada que captura o gesto das ferramentas de desenho */}
            {drawing && (
              <div onPointerDown={overlayDown} onPointerMove={overlayMove} onPointerUp={overlayUp}
                style={{ position: 'absolute', inset: 0, zIndex: 40, touchAction: 'none', cursor: tool === 'pen' ? 'crosshair' : tool === 'eraser' ? 'cell' : 'copy' }} />
            )}

            {empty && (
              <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                <div className="text-center text-gray-400">
                  <LayoutGrid className="w-10 h-10 mx-auto mb-2 opacity-20" />
                  <p className="text-sm">Clique em + Ticket, ou use a caneta, notas e áreas para começar</p>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {editing && (
        <TicketEditDialog open onClose={() => setEditing(null)} item={editing} canvaTags={canva.tags}
          onSave={(item) => { updateItem(item); setEditing(null) }} />
      )}
    </div>
  )
}

function NoteText({ value, onChange, autoFocus, onDone }: { value: string; onChange: (v: string) => void; autoFocus: boolean; onDone: () => void }) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (autoFocus) { ref.current?.querySelector('textarea')?.focus(); onDone() }
  }, [autoFocus]) // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div ref={ref} data-nodrag className="px-1.5 pb-1.5">
      <AutoTextarea value={value} onChange={onChange} placeholder="Escreva uma nota…" className="text-xs text-gray-800 hover:bg-transparent focus:bg-white/60" />
    </div>
  )
}

function TicketBody({ item, tags, accent, onEdit, onDelete, onUpdate }: {
  item: ListaSimpleItem; tags: string[]; accent?: string
  onEdit: () => void; onDelete: () => void; onUpdate: (i: ListaSimpleItem) => void
}) {
  const [pickerOpen, setPickerOpen] = useState(false)
  const assigned = item.tags ?? []
  const available = tags.filter((t) => !assigned.includes(t))
  const preview = item.description ? item.description.replace(/\[\[([^\]]+)\]\]/g, '$1').replace(/[#*_`>]/g, '').trim() : ''

  return (
    <>
      <div className="flex items-start gap-1.5 px-2.5 pt-2.5 pb-2 border-b border-black/5">
        <span className="w-1.5 h-1.5 rounded-full shrink-0 mt-1.5" style={{ background: accent ?? '#fb923c' }} />
        <span className="flex-1 text-sm font-medium leading-snug text-gray-900">{item.title}</span>
        <div className="flex shrink-0 gap-0.5 ml-1">
          <button onClick={onEdit} className="p-1 text-gray-300 hover:text-orange-500 transition-colors" title="Editar"><Edit2 className="w-3.5 h-3.5" /></button>
          <button onClick={onDelete} className="p-1 text-gray-300 hover:text-red-500 transition-colors" title="Excluir"><X className="w-3.5 h-3.5" /></button>
        </div>
      </div>
      {preview && <div className="px-2.5 py-2 text-xs text-gray-500 leading-relaxed line-clamp-3 border-b border-black/5">{preview}</div>}
      {(assigned.length > 0 || available.length > 0) && (
        <div className="px-2.5 py-2 flex flex-wrap gap-1 items-center">
          {assigned.map((tag) => {
            const c = tagColor(tags.indexOf(tag))
            return (
              <span key={tag} className={cn('inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full text-xs font-medium border', c.bg, c.text, c.border)}>
                {tag}
                <button onClick={() => onUpdate({ ...item, tags: assigned.filter((t) => t !== tag) })} className="opacity-60 hover:opacity-100 leading-none"><X className="w-2.5 h-2.5" /></button>
              </span>
            )
          })}
          {available.length > 0 && (
            <div className="relative">
              <button onClick={() => setPickerOpen((o) => !o)} title="Adicionar tag"
                className="w-5 h-5 flex items-center justify-center rounded-full text-xs border border-dashed border-gray-300 text-gray-400 hover:border-orange-400 hover:text-orange-500">+</button>
              {pickerOpen && (
                <div className="absolute bottom-full left-0 mb-1 bg-white rounded-lg shadow-lg border border-gray-200 p-1 z-50 flex flex-col gap-0.5 min-w-max">
                  {available.map((tag) => {
                    const c = tagColor(tags.indexOf(tag))
                    return (
                      <button key={tag} onClick={() => { onUpdate({ ...item, tags: [...assigned, tag] }); setPickerOpen(false) }}
                        className={cn('px-2.5 py-1 rounded-md text-xs font-medium text-left hover:opacity-90', c.bg, c.text)}>{tag}</button>
                    )
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </>
  )
}
