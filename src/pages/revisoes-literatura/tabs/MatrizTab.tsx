import { useEffect, useRef, useState } from 'react'
import * as XLSX from 'xlsx'
import jsPDF from 'jspdf'
import autoTable from 'jspdf-autotable'
import { Plus, X, FileSpreadsheet, FileText, FileDown, Table2, ChevronLeft, ChevronRight } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { slugify } from '@/lib/utils'
import { authorYear } from '@/lib/referencias'
import type { LitLeitura, LitProjeto, MatrizColuna } from '@/types'
import { allColunas } from '../constants'
import { AutoTextarea } from '@/components/shared/AutoTextarea'
import type { ProjetoUpdate } from '../Projeto'

function artigoLabel(l: LitLeitura) {
  return `${authorYear(l)}. ${l.title}`
}

function rows(projeto: LitProjeto, cols: MatrizColuna[]) {
  return [...projeto.leituras]
    .sort((a, b) => a.order - b.order)
    .map((l) => [artigoLabel(l), ...cols.map((c) => l.matriz?.[c.id] ?? '')])
}

function download(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url; a.download = filename; a.click()
  URL.revokeObjectURL(url)
}

function exportXLS(projeto: LitProjeto, cols: MatrizColuna[]) {
  const header = ['Artigo', ...cols.map((c) => c.label)]
  const ws = XLSX.utils.aoa_to_sheet([header, ...rows(projeto, cols)])
  ws['!cols'] = header.map((_, i) => ({ wch: i === 0 ? 50 : 40 }))
  const wb = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(wb, ws, 'Matriz')
  XLSX.writeFile(wb, `matriz-${slugify(projeto.name)}.xlsx`)
}

function exportMarkdown(projeto: LitProjeto, cols: MatrizColuna[]) {
  const cell = (s: string) => s.replace(/\|/g, '\\|').replace(/\r?\n/g, '<br>')
  const header = ['Artigo', ...cols.map((c) => c.label)]
  const lines = [
    `# Matriz de Literatura — ${projeto.name}`,
    '',
    `| ${header.map(cell).join(' | ')} |`,
    `| ${header.map(() => '---').join(' | ')} |`,
    ...rows(projeto, cols).map((r) => `| ${r.map(cell).join(' | ')} |`),
  ]
  download(new Blob([lines.join('\n')], { type: 'text/markdown;charset=utf-8' }), `matriz-${slugify(projeto.name)}.md`)
}

function exportPDF(projeto: LitProjeto, cols: MatrizColuna[]) {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' })
  doc.setFontSize(13)
  doc.text(`Matriz de Literatura — ${projeto.name}`, 10, 12)
  autoTable(doc, {
    startY: 17,
    margin: { left: 10, right: 10 },
    head: [['Artigo', ...cols.map((c) => c.label)]],
    body: rows(projeto, cols),
    styles: { fontSize: 7, cellPadding: 1.5, overflow: 'linebreak', valign: 'top' },
    headStyles: { fillColor: [79, 70, 229], fontSize: 7.5 },
    columnStyles: { 0: { cellWidth: 45, fontStyle: 'bold' } },
  })
  doc.save(`matriz-${slugify(projeto.name)}.pdf`)
}

export function MatrizTab({ projeto, update }: { projeto: LitProjeto; update: ProjetoUpdate }) {
  const cols = allColunas(projeto)
  const leituras = [...projeto.leituras].sort((a, b) => a.order - b.order)
  const [newCol, setNewCol] = useState<string | null>(null)
  const scrollRef = useRef<HTMLDivElement>(null)
  const [edges, setEdges] = useState({ left: false, right: false })

  function updateEdges() {
    const el = scrollRef.current
    if (!el) return
    const left = el.scrollLeft > 4
    const right = el.scrollLeft + el.clientWidth < el.scrollWidth - 4
    setEdges((e) => (e.left === left && e.right === right ? e : { left, right }))
  }

  useEffect(() => {
    const el = scrollRef.current
    if (!el) return
    updateEdges()
    const ro = new ResizeObserver(updateEdges)
    ro.observe(el)
    if (el.firstElementChild) ro.observe(el.firstElementChild)
    return () => ro.disconnect()
  }, [leituras.length, cols.length, newCol !== null]) // eslint-disable-line react-hooks/exhaustive-deps

  const scrollBy = (dir: 1 | -1) =>
    scrollRef.current?.scrollBy({ left: dir * Math.max(240, scrollRef.current.clientWidth * 0.6), behavior: 'smooth' })

  function setCell(leituraId: string, colId: string, value: string) {
    update((p) => ({
      ...p,
      leituras: p.leituras.map((l) => (l.id === leituraId ? { ...l, matriz: { ...l.matriz, [colId]: value } } : l)),
    }))
  }

  function addColumn() {
    const label = newCol?.trim()
    if (label) update((p) => ({ ...p, matrizColunas: [...p.matrizColunas, { id: crypto.randomUUID(), label, builtin: false }] }))
    setNewCol(null)
  }

  function renameColumn(id: string, label: string) {
    update((p) => ({ ...p, matrizColunas: p.matrizColunas.map((c) => (c.id === id ? { ...c, label } : c)) }))
  }

  function removeColumn(col: MatrizColuna) {
    if (!confirm(`Excluir a coluna “${col.label}” e todo o seu conteúdo?`)) return
    update((p) => ({
      ...p,
      matrizColunas: p.matrizColunas.filter((c) => c.id !== col.id),
      leituras: p.leituras.map((l) => {
        if (!l.matriz?.[col.id]) return l
        const { [col.id]: _removed, ...rest } = l.matriz
        return { ...l, matriz: rest }
      }),
    }))
  }

  return (
    <div>
      <div className="flex flex-wrap items-center gap-2 mb-3">
        <p className="text-xs text-gray-400 flex-1">
          Uma linha por leitura da lista. Clique em qualquer célula para escrever.
        </p>
        <Button variant="outline" size="sm" className="gap-1.5" onClick={() => setNewCol('')}>
          <Plus className="w-4 h-4" /> Coluna
        </Button>
        <div className="flex items-center gap-1 border-l border-gray-200 pl-2 ml-1">
          <span className="text-xs text-gray-400 mr-1">Exportar</span>
          <Button variant="outline" size="sm" className="gap-1" onClick={() => exportXLS(projeto, cols)} disabled={!leituras.length}>
            <FileSpreadsheet className="w-3.5 h-3.5" /> XLS
          </Button>
          <Button variant="outline" size="sm" className="gap-1" onClick={() => exportMarkdown(projeto, cols)} disabled={!leituras.length}>
            <FileText className="w-3.5 h-3.5" /> MD
          </Button>
          <Button variant="outline" size="sm" className="gap-1" onClick={() => exportPDF(projeto, cols)} disabled={!leituras.length}>
            <FileDown className="w-3.5 h-3.5" /> PDF
          </Button>
        </div>
      </div>

      {leituras.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-16 gap-2 rounded-xl border border-dashed border-gray-200 text-sm text-gray-500">
          <Table2 className="w-6 h-6 text-indigo-300" />
          Adicione leituras ao projeto para preencher a matriz.
        </div>
      ) : (
        <div className="relative">
        <div ref={scrollRef} onScroll={updateEdges} className="overflow-x-auto rounded-xl border border-gray-200 bg-white">
          <table className="text-sm border-collapse" style={{ minWidth: `${16 + cols.length * 15 + (newCol !== null ? 15 : 0)}rem` }}>
            <thead>
              <tr className="bg-gray-50 text-left">
                <th className="sticky left-0 z-[1] bg-gray-50 w-64 min-w-[16rem] px-3 py-2 text-xs font-semibold text-gray-600 border-b border-r border-gray-200">
                  Artigo
                </th>
                {cols.map((c) => (
                  <th key={c.id} className="min-w-[15rem] px-2 py-2 text-xs font-semibold text-gray-600 border-b border-r border-gray-100 align-top">
                    {c.builtin ? (
                      <span className="px-1">{c.label}</span>
                    ) : (
                      <div className="group/col flex items-center gap-1">
                        <input defaultValue={c.label}
                          onBlur={(e) => { const v = e.target.value.trim(); if (v && v !== c.label) renameColumn(c.id, v); else e.target.value = c.label }}
                          onKeyDown={(e) => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur() }}
                          className="flex-1 min-w-0 bg-transparent outline-none rounded px-1 hover:bg-white focus:bg-white focus:ring-1 focus:ring-indigo-200 text-indigo-700" />
                        <button onClick={() => removeColumn(c)} title="Excluir coluna"
                          className="opacity-0 group-hover/col:opacity-100 p-0.5 rounded text-gray-400 hover:text-red-500">
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                  </th>
                ))}
                {newCol !== null && (
                  <th className="min-w-[15rem] px-2 py-2 border-b border-gray-100 align-top">
                    <input autoFocus value={newCol} placeholder="Nome da coluna…"
                      onChange={(e) => setNewCol(e.target.value)}
                      onBlur={addColumn}
                      onKeyDown={(e) => { if (e.key === 'Enter') addColumn(); if (e.key === 'Escape') setNewCol(null) }}
                      className="w-full text-xs font-semibold bg-white outline-none rounded px-1 py-0.5 ring-1 ring-indigo-300" />
                  </th>
                )}
              </tr>
            </thead>
            <tbody>
              {leituras.map((l) => (
                <tr key={l.id} className="align-top border-b border-gray-100 last:border-0">
                  <td className="sticky left-0 z-[1] bg-white px-3 py-2 border-r border-gray-200 w-64 min-w-[16rem]">
                    <p className="text-xs font-semibold text-gray-800">{authorYear(l)}</p>
                    <p className="text-xs text-gray-500 leading-snug line-clamp-3">{l.title}</p>
                  </td>
                  {cols.map((c) => (
                    <td key={c.id} className="px-1 py-1 border-r border-gray-50">
                      <AutoTextarea value={l.matriz?.[c.id] ?? ''} onChange={(v) => setCell(l.id, c.id, v)}
                        placeholder="—" className="text-xs" />
                    </td>
                  ))}
                  {newCol !== null && <td />}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {edges.left && (
          <div className="pointer-events-none absolute inset-y-px left-[16rem] w-14 bg-gradient-to-r from-white to-transparent flex items-start">
            <button onClick={() => scrollBy(-1)} title="Rolar para a esquerda"
              className="pointer-events-auto sticky top-1/2 mt-12 ml-1 w-8 h-8 rounded-full bg-white border border-gray-200 shadow-md flex items-center justify-center text-gray-500 hover:text-indigo-600 hover:border-indigo-300">
              <ChevronLeft className="w-4 h-4" />
            </button>
          </div>
        )}
        {edges.right && (
          <div className="pointer-events-none absolute inset-y-px right-px w-20 rounded-r-xl bg-gradient-to-l from-white via-white/80 to-transparent flex items-start justify-end">
            <button onClick={() => scrollBy(1)} title="Ver mais colunas"
              className="pointer-events-auto sticky top-1/2 mt-12 mr-2 w-8 h-8 rounded-full bg-indigo-600 text-white shadow-md flex items-center justify-center hover:bg-indigo-700 animate-pulse hover:animate-none">
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        )}
        </div>
      )}
    </div>
  )
}
