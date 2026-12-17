import { useState, useEffect, useMemo } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog'
import { MarkdownEditor } from '@/components/shared/MarkdownEditor'
import { extractWikiLinks } from '@/contexts/WikiLinkContext'
import type { ListaSimpleItem, ListaGrupo } from '@/types'
import { tagColor, PALETTE } from './constants'

export function TicketEditDialog({
  open, onClose, onSave, item, canvaTags,
}: {
  open: boolean; onClose: () => void; onSave: (item: ListaSimpleItem) => void
  item: ListaSimpleItem; canvaTags: string[]
}) {
  const [title, setTitle] = useState(item.title)
  const [description, setDescription] = useState(item.description ?? '')
  const [selectedTags, setSelectedTags] = useState<string[]>(item.tags ?? [])
  const [color, setColor] = useState<string | undefined>(item.color)

  useEffect(() => {
    if (open) {
      setTitle(item.title)
      setDescription(item.description ?? '')
      setSelectedTags(item.tags ?? [])
      setColor(item.color)
    }
  }, [open, item])

  function handleSave() {
    if (!title.trim()) return
    onSave({ ...item, title: title.trim(), description: description || undefined, tags: selectedTags, color, updated_at: new Date().toISOString() })
    onClose()
  }

  function toggleTag(tag: string) {
    setSelectedTags((prev) => prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag])
  }

  return (
    <Dialog open={open} onOpenChange={(o) => { if (!o) onClose() }}>
      <DialogContent className="max-w-lg">
        <DialogHeader><DialogTitle>Editar card</DialogTitle></DialogHeader>
        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label>Título *</Label>
            <Input value={title} onChange={(e) => setTitle(e.target.value)} autoFocus
              onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); if (title.trim()) handleSave() } }} />
          </div>
          <div className="space-y-1.5">
            <Label className="flex items-center gap-1.5">
              Descrição
              <span className="text-xs text-gray-400 font-normal">(Markdown · <code className="bg-gray-100 px-1 rounded">[[wikilinks]]</code>)</span>
            </Label>
            <MarkdownEditor value={description} onChange={setDescription} minHeight={140}
              placeholder="Notas, contexto, [[título de outro item]]..." />
          </div>
          {canvaTags.length > 0 && (
            <div className="space-y-1.5">
              <Label>Tags</Label>
              <div className="flex flex-wrap gap-2">
                {canvaTags.map((tag, idx) => {
                  const c = tagColor(idx)
                  const active = selectedTags.includes(tag)
                  return (
                    <button key={tag} type="button" onClick={() => toggleTag(tag)}
                      className={`px-2.5 py-1 rounded-full text-xs font-medium border transition-all
                        ${active ? `${c.bg} ${c.text} ${c.border} shadow-sm` : 'bg-white text-gray-400 border-gray-200 hover:border-gray-400'}`}>
                      {active ? '✓ ' : ''}{tag}
                    </button>
                  )
                })}
              </div>
            </div>
          )}
          <div className="space-y-1.5">
            <Label>Cor do ticket</Label>
            <div className="flex gap-2">
              <button type="button" onClick={() => setColor(undefined)} title="Padrão"
                className={`w-6 h-6 rounded-full border bg-white text-[10px] text-gray-400 ${!color ? 'ring-2 ring-offset-1 ring-gray-400' : ''}`}>∅</button>
              {PALETTE.map((p) => (
                <button key={p.id} type="button" onClick={() => setColor(p.id)} title={p.id}
                  style={{ background: p.hex }}
                  className={`w-6 h-6 rounded-full ${color === p.id ? 'ring-2 ring-offset-1 ring-gray-500' : ''}`} />
              ))}
            </div>
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancelar</Button>
          <Button onClick={handleSave} disabled={!title.trim()}>Salvar</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}


export function ItemDetailDialog({
  open, onClose, onSave, initial, grupos,
}: {
  open: boolean; onClose: () => void; onSave: (item: ListaSimpleItem) => void;
  initial?: ListaSimpleItem; grupos: ListaGrupo[];
}) {
  const [title, setTitle] = useState(initial?.title ?? '')
  const [description, setDescription] = useState(initial?.description ?? '')
  const [grupoId, setGrupoId] = useState(initial?.grupoId ?? '')

  useEffect(() => {
    if (open) {
      setTitle(initial?.title ?? '')
      setDescription(initial?.description ?? '')
      setGrupoId(initial?.grupoId ?? '')
    }
  }, [open, initial])

  function handleSave() {
    if (!title.trim()) return
    onSave({
      id: initial?.id ?? crypto.randomUUID(),
      title: title.trim(),
      description: description || undefined,
      order: initial?.order ?? 0,
      grupoId: grupoId || undefined,
      created_at: initial?.created_at ?? new Date().toISOString(),
      updated_at: new Date().toISOString(),
    })
    onClose()
  }

  return (
    <Dialog open={open} onOpenChange={(o) => { if (!o) onClose() }}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>{initial ? 'Editar item' : 'Novo item'}</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label>Título *</Label>
            <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Título do item" autoFocus />
          </div>
          {grupos.length > 0 && (
            <div className="space-y-1.5">
              <Label>Grupo</Label>
              <select value={grupoId} onChange={(e) => setGrupoId(e.target.value)}
                className="flex h-9 w-full rounded-md border border-gray-200 bg-white px-3 py-1 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-green-500">
                <option value="">Sem grupo</option>
                {grupos.map((g) => <option key={g.id} value={g.id}>{g.title}</option>)}
              </select>
            </div>
          )}
          <div className="space-y-1.5">
            <Label>Notas</Label>
            <MarkdownEditor value={description} onChange={setDescription} placeholder="Notas sobre este item..." minHeight={120} />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancelar</Button>
          <Button onClick={handleSave} disabled={!title.trim()}>
            {initial ? 'Salvar' : 'Adicionar'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}


interface SimNode { id: string; label: string; isRoot: boolean }
interface SimEdge { source: string; target: string; isMain: boolean }

function computeLayout(
  nodes: SimNode[], edges: SimEdge[], width: number, height: number,
): Map<string, { x: number; y: number }> {
  const cx = width / 2, cy = height / 2
  const itemNodes = nodes.filter((n) => !n.isRoot)
  const positions = new Map<string, { x: number; y: number }>()

  nodes.forEach((node) => {
    if (node.isRoot) { positions.set(node.id, { x: cx, y: cy }); return }
    const idx = itemNodes.findIndex((n) => n.id === node.id)
    const angle = (2 * Math.PI * idx) / Math.max(itemNodes.length, 1) - Math.PI / 2
    const r = Math.min(width, height) * 0.36
    positions.set(node.id, { x: cx + Math.cos(angle) * r, y: cy + Math.sin(angle) * r })
  })

  const wikiEdges = edges.filter((e) => !e.isMain)
  if (wikiEdges.length > 0) {
    for (let iter = 0; iter < 200; iter++) {
      const forces = new Map<string, { fx: number; fy: number }>()
      nodes.forEach((n) => forces.set(n.id, { fx: 0, fy: 0 }))
      const cooling = Math.max(0, 1 - iter / 220)

      for (let i = 0; i < nodes.length; i++) {
        for (let j = i + 1; j < nodes.length; j++) {
          const pi = positions.get(nodes[i].id)!
          const pj = positions.get(nodes[j].id)!
          const dx = pi.x - pj.x, dy = pi.y - pj.y
          const dist = Math.sqrt(dx * dx + dy * dy) || 1
          const force = 5000 / (dist * dist)
          const fi = forces.get(nodes[i].id)!, fj = forces.get(nodes[j].id)!
          fi.fx += (dx / dist) * force; fi.fy += (dy / dist) * force
          fj.fx -= (dx / dist) * force; fj.fy -= (dy / dist) * force
        }
      }

      edges.forEach(({ source, target, isMain }) => {
        const ps = positions.get(source), pt = positions.get(target)
        if (!ps || !pt) return
        const dx = pt.x - ps.x, dy = pt.y - ps.y
        const dist = Math.sqrt(dx * dx + dy * dy) || 1
        const ideal = isMain ? 160 : 90
        const k = isMain ? 0.02 : 0.07
        const force = (dist - ideal) * k
        const fs = forces.get(source)!, ft = forces.get(target)!
        fs.fx += (dx / dist) * force; fs.fy += (dy / dist) * force
        ft.fx -= (dx / dist) * force; ft.fy -= (dy / dist) * force
      })

      nodes.forEach((node) => {
        if (node.isRoot) { positions.set(node.id, { x: cx, y: cy }); return }
        const p = positions.get(node.id)!, f = forces.get(node.id)!
        f.fx += (cx - p.x) * 0.01; f.fy += (cy - p.y) * 0.01
        positions.set(node.id, {
          x: Math.max(50, Math.min(width - 50, p.x + f.fx * cooling)),
          y: Math.max(35, Math.min(height - 35, p.y + f.fy * cooling)),
        })
      })
    }
  }

  return positions
}

export function ListaMindMap({ lista, onItemClick }: {
  lista: { title: string; items: ListaSimpleItem[] }
  onItemClick: (item: ListaSimpleItem) => void
}) {
  const W = 700, H = 430

  const nodes: SimNode[] = useMemo(() => [
    { id: 'root', label: lista.title, isRoot: true },
    ...lista.items.map((item) => ({ id: item.id, label: item.title, isRoot: false })),
  ], [lista.title, lista.items])

  const edges: SimEdge[] = useMemo(() => {
    const result: SimEdge[] = []
    lista.items.forEach((item) => result.push({ source: 'root', target: item.id, isMain: true }))
    lista.items.forEach((item) => {
      extractWikiLinks(item.description ?? '').forEach((title) => {
        const target = lista.items.find((i) => i.title.toLowerCase() === title.toLowerCase())
        if (target) result.push({ source: item.id, target: target.id, isMain: false })
      })
    })
    return result
  }, [lista.items])

  const positions = useMemo(() => computeLayout(nodes, edges, W, H), [nodes, edges])

  const hasWikiEdges = edges.some((e) => !e.isMain)

  return (
    <div className="border border-gray-200 rounded-xl overflow-hidden bg-gray-50">
      {!hasWikiEdges && lista.items.length > 0 && (
        <div className="px-4 py-2 bg-amber-50 border-b border-amber-100 text-xs text-amber-700">
          Adicione <code className="bg-amber-100 px-1 rounded">[[título do item]]</code> nas notas dos itens para criar conexões no mapa.
        </div>
      )}
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full" style={{ height: H }}>
        {/* Edges */}
        {edges.map((edge, i) => {
          const ps = positions.get(edge.source), pt = positions.get(edge.target)
          if (!ps || !pt) return null
          return (
            <line key={i}
              x1={ps.x} y1={ps.y} x2={pt.x} y2={pt.y}
              stroke={edge.isMain ? '#d1d5db' : '#f97316'}
              strokeWidth={edge.isMain ? 1 : 2}
              strokeDasharray={edge.isMain ? '4 3' : undefined}
              strokeOpacity={edge.isMain ? 0.6 : 0.85}
            />
          )
        })}

        {/* Nodes */}
        {nodes.map((node) => {
          const p = positions.get(node.id)
          if (!p) return null

          if (node.isRoot) {
            return (
              <g key={node.id} transform={`translate(${p.x},${p.y})`}>
                <circle r={38} fill="#f97316" stroke="#ea580c" strokeWidth={2} />
                <text textAnchor="middle" dominantBaseline="middle" fill="white"
                  fontSize={11} fontWeight="bold">
                  {node.label.length > 22 ? node.label.slice(0, 21) + '…' : node.label}
                </text>
              </g>
            )
          }

          const item = lista.items.find((i) => i.id === node.id)
          const hasLinks = extractWikiLinks(item?.description ?? '').length > 0
          const isLinked = edges.some((e) => !e.isMain && (e.source === node.id || e.target === node.id))

          return (
            <g key={node.id} transform={`translate(${p.x},${p.y})`}
              onClick={() => item && onItemClick(item)}
              style={{ cursor: 'pointer' }}>
              <circle r={30}
                fill={isLinked ? '#fff7ed' : 'white'}
                stroke={isLinked ? '#fb923c' : '#e5e7eb'}
                strokeWidth={isLinked ? 2 : 1}
              />
              {hasLinks && (
                <circle r={5} cx={22} cy={-22} fill="#fb923c" />
              )}
              <text textAnchor="middle" dominantBaseline="middle"
                fill="#374151" fontSize={9.5}>
                {node.label.length > 20 ? node.label.slice(0, 19) + '…' : node.label}
              </text>
            </g>
          )
        })}

        {lista.items.length === 0 && (
          <text x={W / 2} y={H / 2} textAnchor="middle" fill="#9ca3af" fontSize={13}>
            Nenhum item nesta lista ainda.
          </text>
        )}
      </svg>
    </div>
  )
}

