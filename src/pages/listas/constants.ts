import type { ListaProjeto } from '@/types'

export const TAG_COLORS = [
  { bg: 'bg-violet-100', text: 'text-violet-700', border: 'border-violet-200', hex: '#7c3aed', fill: '#ede9fe' },
  { bg: 'bg-blue-100', text: 'text-blue-700', border: 'border-blue-200', hex: '#1d4ed8', fill: '#dbeafe' },
  { bg: 'bg-emerald-100', text: 'text-emerald-700', border: 'border-emerald-200', hex: '#047857', fill: '#d1fae5' },
  { bg: 'bg-amber-100', text: 'text-amber-700', border: 'border-amber-200', hex: '#b45309', fill: '#fef3c7' },
  { bg: 'bg-rose-100', text: 'text-rose-700', border: 'border-rose-200', hex: '#be123c', fill: '#ffe4e6' },
  { bg: 'bg-cyan-100', text: 'text-cyan-700', border: 'border-cyan-200', hex: '#0e7490', fill: '#cffafe' },
]
export const tagColor = (idx: number) => TAG_COLORS[(idx < 0 ? 0 : idx) % TAG_COLORS.length]

// Paleta compartilhada por tickets, notas, áreas e traços do Canva
export const PALETTE = [
  { id: 'orange', hex: '#f97316', soft: '#ffedd5' },
  { id: 'blue',   hex: '#3b82f6', soft: '#dbeafe' },
  { id: 'green',  hex: '#10b981', soft: '#d1fae5' },
  { id: 'violet', hex: '#8b5cf6', soft: '#ede9fe' },
  { id: 'rose',   hex: '#f43f5e', soft: '#ffe4e6' },
  { id: 'amber',  hex: '#eab308', soft: '#fef9c3' },
  { id: 'slate',  hex: '#475569', soft: '#e2e8f0' },
]
export const paletteOf = (id?: string) => PALETTE.find((p) => p.id === id) ?? PALETTE[0]

export const CANVA_W = 2400
export const CANVA_H = 1600
export const TICKET_W = 224

export function newListaProjeto(name: string): ListaProjeto {
  const now = new Date().toISOString()
  return {
    id: crypto.randomUUID(), name,
    lista: { grupos: [], items: [] },
    canva: { items: [], tags: [], areas: [], notes: [], strokes: [], links: [] },
    created_at: now, updated_at: now,
  }
}

export const DEMO_PROJETOS: ListaProjeto[] = [
  {
    id: 'demo-lista-1', name: 'Leituras do semestre',
    description: 'Textos sobre [[memória coletiva]] e [[identidade]] para ler este semestre',
    starred: true,
    lista: {
      grupos: [
        { id: 'g1', title: 'Teóricos clássicos', order: 0 },
        { id: 'g2', title: 'Contemporâneos', order: 1 },
      ],
      items: [
        { id: 'i1', title: 'A Imaginação Sociológica – C. Wright Mills', order: 0, grupoId: 'g1' },
        { id: 'i2', title: 'Economia e Sociedade – Max Weber (cap. 1)', order: 1, grupoId: 'g1' },
        { id: 'i3', title: 'O Capital – Marx (livro I, cap. 1)', order: 2, grupoId: 'g1' },
        { id: 'i4', title: 'Modernidade e Ambivalência – Bauman', order: 3, grupoId: 'g2' },
        { id: 'i5', title: 'A Distinção – Pierre Bourdieu', description: 'Análise do capital cultural e [[identidade]] de classe', order: 4, grupoId: 'g2' },
        { id: 'i6', title: 'Dicionário de Ciências Sociais – IUPERJ', order: 5 },
      ],
    },
    canva: {
      tags: ['teoria', 'método'],
      items: [
        { id: 'c1', title: 'Pergunta de pesquisa', description: 'Como a **memória coletiva** molda a identidade?', order: 0, x: 80, y: 80, tags: ['teoria'] },
        { id: 'c2', title: 'Entrevistas', order: 1, x: 420, y: 90, tags: ['método'] },
        { id: 'c3', title: 'Análise de conteúdo', order: 2, x: 420, y: 300, tags: ['método'] },
      ],
      areas: [{ id: 'a1', x: 380, y: 40, w: 330, h: 380, label: 'Campo', color: 'blue' }],
      notes: [{ id: 'n1', x: 90, y: 300, w: 180, text: 'Definir recorte temporal até sexta', color: 'amber' }],
      strokes: [],
      links: [{ id: 'l1', from: 'c1', to: 'c2', label: 'orienta' }],
    },
    created_at: '2026-03-01T00:00:00Z', updated_at: '2026-03-01T00:00:00Z',
  },
  {
    id: 'demo-lista-2', name: 'Ideias soltas',
    lista: { grupos: [], items: [{ id: 'm1', title: 'Rever notas do campo de março', order: 0 }] },
    canva: { items: [], tags: [], areas: [], notes: [], strokes: [], links: [] },
    created_at: '2026-03-05T00:00:00Z', updated_at: '2026-03-05T00:00:00Z',
  },
]
