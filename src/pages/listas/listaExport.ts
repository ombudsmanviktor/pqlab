import * as XLSX from 'xlsx'
import jsPDF from 'jspdf'
import { Document, Packer, Paragraph, TextRun, HeadingLevel, AlignmentType } from 'docx'
import { slugify } from '@/lib/utils'
import type { ListaProjeto, ListaSimpleItem } from '@/types'

export function stripMd(s?: string): string {
  return (s ?? '')
    .replace(/\[\[([^\]]+)\]\]/g, '$1')
    .replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/(\*\*|__|\*|_|`|~~)/g, '')
    .replace(/^>\s?/gm, '')
    .replace(/^\s*[-*+]\s+/gm, '• ')
    .trim()
}

function download(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url; a.download = filename; a.click()
  URL.revokeObjectURL(url)
}

interface Section { title?: string; items: ListaSimpleItem[] }

function sections(p: ListaProjeto): Section[] {
  const items = [...p.lista.items].sort((a, b) => a.order - b.order)
  const groups = [...p.lista.grupos].sort((a, b) => a.order - b.order)
  const out: Section[] = []
  const ungrouped = items.filter((i) => !i.grupoId || !groups.some((g) => g.id === i.grupoId))
  if (ungrouped.length) out.push({ title: groups.length ? 'Sem grupo' : undefined, items: ungrouped })
  for (const g of groups) {
    const gi = items.filter((i) => i.grupoId === g.id)
    if (gi.length) out.push({ title: g.title, items: gi })
  }
  return out
}

const base = (p: ListaProjeto) => `lista-${slugify(p.name) || 'projeto'}`

// ─── Markdown ─────────────────────────────────────────────────────────────

export function exportListaMarkdown(p: ListaProjeto) {
  const lines: string[] = [`# ${p.name}`, '']
  if (p.description) lines.push(p.description, '')
  for (const s of sections(p)) {
    if (s.title) lines.push(`## ${s.title}`, '')
    s.items.forEach((it, n) => {
      lines.push(p.lista.numbered ? `${n + 1}. **${it.title}**` : `- **${it.title}**`)
      if (it.description) {
        for (const l of it.description.split('\n')) lines.push(`   ${l}`)
      }
    })
    lines.push('')
  }
  download(new Blob([lines.join('\n')], { type: 'text/markdown;charset=utf-8' }), `${base(p)}.md`)
}

// ─── XLS ──────────────────────────────────────────────────────────────────

export function exportListaXLS(p: ListaProjeto) {
  const rows: string[][] = [['Grupo', 'Item', 'Notas']]
  for (const s of sections(p)) for (const it of s.items) rows.push([s.title ?? '', (p.lista.numbered ? `${s.items.indexOf(it) + 1}. ` : '') + it.title, stripMd(it.description)])
  const ws = XLSX.utils.aoa_to_sheet(rows)
  ws['!cols'] = [{ wch: 24 }, { wch: 50 }, { wch: 80 }]
  const wb = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(wb, ws, 'Lista')
  XLSX.writeFile(wb, `${base(p)}.xlsx`)
}

// ─── PDF ──────────────────────────────────────────────────────────────────

export function exportListaPDF(p: ListaProjeto) {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' })
  const M = 18, W = 210 - M * 2
  let y = M

  const ensure = (h: number) => { if (y + h > 297 - M) { doc.addPage(); y = M } }
  const write = (text: string, x: number, size: number, style: 'normal' | 'bold' | 'italic', color: [number, number, number], lh: number, width = W - (x - M)) => {
    doc.setFont('helvetica', style); doc.setFontSize(size); doc.setTextColor(...color)
    for (const line of doc.splitTextToSize(text, width) as string[]) {
      ensure(lh); doc.text(line, x, y + lh * 0.75); y += lh
    }
  }

  write(p.name, M, 18, 'bold', [30, 30, 30], 8)
  if (p.description) { y += 1; write(stripMd(p.description), M, 10, 'italic', [110, 110, 110], 5) }
  y += 4

  for (const s of sections(p)) {
    if (s.title) {
      ensure(14); y += 3
      write(s.title.toUpperCase(), M, 10, 'bold', [234, 88, 12], 5)
      doc.setDrawColor(253, 186, 116); doc.line(M, y, M + W, y); y += 3
    }
    s.items.forEach((it, n) => {
      ensure(10)
      if (p.lista.numbered) { doc.setFont('helvetica', 'bold'); doc.setFontSize(10); doc.setTextColor(234, 88, 12); doc.text(`${n + 1}.`, M + 4, y + 4, { align: 'right' }) }
      else { doc.setFillColor(251, 146, 60); doc.circle(M + 1.5, y + 2.4, 0.9, 'F') }
      write(it.title, M + 5, 11, 'bold', [30, 30, 30], 5.2, W - 5)
      if (it.description) write(stripMd(it.description), M + 5, 9.5, 'normal', [90, 90, 90], 4.4, W - 5)
      y += 2.2
    })
  }
  doc.save(`${base(p)}.pdf`)
}

// ─── DOCX ─────────────────────────────────────────────────────────────────

export async function exportListaDocx(p: ListaProjeto) {
  const children: Paragraph[] = [
    new Paragraph({ heading: HeadingLevel.TITLE, children: [new TextRun({ text: p.name, bold: true })] }),
  ]
  if (p.description) {
    children.push(new Paragraph({ spacing: { after: 200 }, children: [new TextRun({ text: stripMd(p.description), italics: true, color: '666666' })] }))
  }
  for (const s of sections(p)) {
    if (s.title) children.push(new Paragraph({ heading: HeadingLevel.HEADING_2, spacing: { before: 280, after: 100 }, children: [new TextRun({ text: s.title })] }))
    s.items.forEach((it, n) => {
      children.push(new Paragraph({ ...(p.lista.numbered ? { indent: { left: 360 } } : { bullet: { level: 0 } }), spacing: { before: 60 }, children: [new TextRun({ text: (p.lista.numbered ? `${n + 1}. ` : '') + it.title, bold: true })] }))
      if (it.description) {
        for (const line of stripMd(it.description).split('\n').filter((l) => l.trim())) {
          children.push(new Paragraph({
            indent: { left: 720 }, alignment: AlignmentType.LEFT,
            children: [new TextRun({ text: line, size: 21, color: '444444' })],
          }))
        }
      }
    })
  }
  const blob = await Packer.toBlob(new Document({ sections: [{ children }] }))
  download(blob, `${base(p)}.docx`)
}
