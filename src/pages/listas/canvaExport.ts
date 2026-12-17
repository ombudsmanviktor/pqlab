import jsPDF from 'jspdf'
import { slugify } from '@/lib/utils'
import type { ListaProjeto } from '@/types'
import { TICKET_W, paletteOf, tagColor } from './constants'
import { stripMd } from './listaExport'

// ─── Cena: lista de primitivas independente do formato de saída ───────────

type Prim =
  | { t: 'rect'; x: number; y: number; w: number; h: number; r: number; fill?: string; stroke?: string; sw?: number }
  | { t: 'line'; x1: number; y1: number; x2: number; y2: number; color: string; w: number }
  | { t: 'poly'; pts: number[][]; color: string; w: number; fill?: string; closed?: boolean }
  | { t: 'text'; x: number; y: number; text: string; size: number; bold?: boolean; color: string }

export interface Scene { w: number; h: number; prims: Prim[] }

const FONT = 'Helvetica, Arial, sans-serif'
let measureCtx: CanvasRenderingContext2D | null = null

function textWidth(text: string, size: number, bold = false): number {
  if (!measureCtx) measureCtx = document.createElement('canvas').getContext('2d')!
  measureCtx.font = `${bold ? 'bold ' : ''}${size}px ${FONT}`
  return measureCtx.measureText(text).width
}

function wrap(text: string, size: number, bold: boolean, maxW: number): string[] {
  const out: string[] = []
  for (const para of text.split('\n')) {
    let line = ''
    for (const word of para.split(/\s+/).filter(Boolean)) {
      let w = word
      while (textWidth(w, size, bold) > maxW && w.length > 1) {
        let cut = w.length - 1
        while (cut > 1 && textWidth(w.slice(0, cut), size, bold) > maxW) cut--
        if (line) { out.push(line); line = '' }
        out.push(w.slice(0, cut)); w = w.slice(cut)
      }
      const test = line ? `${line} ${w}` : w
      if (line && textWidth(test, size, bold) > maxW) { out.push(line); line = w } else line = test
    }
    out.push(line)
  }
  return out.length ? out : ['']
}

const clampLines = (lines: string[], n: number) =>
  lines.length <= n ? lines : [...lines.slice(0, n - 1), lines[n - 1].replace(/.{0,1}$/, '…')]

function parsePts(s: string): number[][] {
  return s.split(' ').filter(Boolean).map((p) => p.split(',').map(Number))
}

interface Box { x: number; y: number; w: number; h: number }

function edgePoint(b: Box, tx: number, ty: number): [number, number] {
  const cx = b.x + b.w / 2, cy = b.y + b.h / 2
  const dx = tx - cx, dy = ty - cy
  if (dx === 0 && dy === 0) return [cx, cy]
  const k = Math.min((b.w / 2) / Math.abs(dx || 1e-9), (b.h / 2) / Math.abs(dy || 1e-9))
  return [cx + dx * k, cy + dy * k]
}

export function buildScene(p: ListaProjeto): Scene {
  const c = p.canva
  const prims: Prim[] = []
  const boxes = new Map<string, Box>()
  const bounds = { x1: Infinity, y1: Infinity, x2: -Infinity, y2: -Infinity }
  const grow = (x: number, y: number, w = 0, h = 0) => {
    bounds.x1 = Math.min(bounds.x1, x); bounds.y1 = Math.min(bounds.y1, y)
    bounds.x2 = Math.max(bounds.x2, x + w); bounds.y2 = Math.max(bounds.y2, y + h)
  }

  // 1. Áreas hachuradas
  for (const a of c.areas) {
    const col = paletteOf(a.color)
    grow(a.x, a.y, a.w, a.h)
    prims.push({ t: 'rect', x: a.x, y: a.y, w: a.w, h: a.h, r: 10, fill: col.soft, stroke: col.hex, sw: 1.5 })
    const step = 12
    for (let k = a.x + a.y; k < a.x + a.w + a.y + a.h; k += step) {
      const px1 = Math.max(a.x, k - (a.y + a.h)), px2 = Math.min(a.x + a.w, k - a.y)
      if (px2 - px1 > 1) prims.push({ t: 'line', x1: px1, y1: k - px1, x2: px2, y2: k - px2, color: col.hex, w: 0.8 })
    }
    if (a.label) prims.push({ t: 'text', x: a.x + 10, y: a.y + 8, text: a.label, size: 13, bold: true, color: col.hex })
  }

  // 2. Caixas de tickets e notas (necessárias para ligar conectores)
  type Draw = () => void
  const draws: Draw[] = []

  for (const it of c.items) {
    const x = it.x ?? 40, y = it.y ?? 40
    const innerW = TICKET_W - 20
    const titleLines = wrap(it.title, 13, true, innerW - 12)
    const desc = stripMd(it.description).replace(/\n+/g, ' ')
    const descLines = desc ? clampLines(wrap(desc, 11, false, innerW), 3) : []
    const tags = it.tags ?? []
    // tags em linhas
    const tagRows: { tag: string; x: number; w: number; row: number }[] = []
    let tx = 0, row = 0
    for (const tag of tags) {
      const w = textWidth(tag, 10, false) + 14
      if (tx + w > innerW && tx > 0) { tx = 0; row++ }
      tagRows.push({ tag, x: tx, w, row }); tx += w + 4
    }
    const rows = tags.length ? row + 1 : 0
    let h = 12 + titleLines.length * 17
    if (descLines.length) h += 6 + descLines.length * 15
    if (rows) h += 8 + rows * 20
    h = Math.max(h + 8, 52)
    boxes.set(it.id, { x, y, w: TICKET_W, h })
    grow(x, y, TICKET_W, h)
    const col = it.color ? paletteOf(it.color) : null
    draws.push(() => {
      prims.push({ t: 'rect', x, y, w: TICKET_W, h, r: 12, fill: col ? col.soft : '#ffffff', stroke: col ? col.hex : '#e5e7eb', sw: 1.2 })
      prims.push({ t: 'rect', x: x + 10, y: y + 15, w: 6, h: 6, r: 3, fill: col ? col.hex : '#fb923c' })
      let cy = y + 10
      titleLines.forEach((l) => { prims.push({ t: 'text', x: x + 22, y: cy, text: l, size: 13, bold: true, color: '#111827' }); cy += 17 })
      if (descLines.length) {
        cy += 6
        descLines.forEach((l) => { prims.push({ t: 'text', x: x + 10, y: cy, text: l, size: 11, color: '#6b7280' }); cy += 15 })
      }
      if (rows) {
        cy += 8
        for (const t of tagRows) {
          const tc = tagColor(c.tags.indexOf(t.tag))
          const ty = cy + t.row * 20
          prims.push({ t: 'rect', x: x + 10 + t.x, y: ty, w: t.w, h: 16, r: 8, fill: tc.fill, stroke: tc.hex, sw: 0.6 })
          prims.push({ t: 'text', x: x + 10 + t.x + 7, y: ty + 2.5, text: t.tag, size: 10, color: tc.hex })
        }
      }
    })
  }

  for (const n of c.notes) {
    const col = paletteOf(n.color)
    const lines = wrap(n.text || ' ', 12, false, n.w - 20)
    const h = Math.max(lines.length * 16 + 20, 44)
    boxes.set(n.id, { x: n.x, y: n.y, w: n.w, h })
    grow(n.x, n.y, n.w, h)
    draws.push(() => {
      prims.push({ t: 'rect', x: n.x, y: n.y, w: n.w, h, r: 4, fill: col.soft, stroke: col.hex, sw: 1 })
      lines.forEach((l, i) => prims.push({ t: 'text', x: n.x + 10, y: n.y + 10 + i * 16, text: l, size: 12, color: '#1f2937' }))
    })
  }

  // 3. Conectores (por baixo dos tickets)
  for (const l of c.links) {
    const a = boxes.get(l.from), b = boxes.get(l.to)
    if (!a || !b) continue
    const [x1, y1] = edgePoint(a, b.x + b.w / 2, b.y + b.h / 2)
    const [x2, y2] = edgePoint(b, a.x + a.w / 2, a.y + a.h / 2)
    prims.push({ t: 'line', x1, y1, x2, y2, color: '#64748b', w: 2 })
    const ang = Math.atan2(y2 - y1, x2 - x1), s = 10
    prims.push({
      t: 'poly', color: '#64748b', w: 1, fill: '#64748b', closed: true,
      pts: [[x2, y2], [x2 - s * Math.cos(ang - 0.4), y2 - s * Math.sin(ang - 0.4)], [x2 - s * Math.cos(ang + 0.4), y2 - s * Math.sin(ang + 0.4)]],
    })
    if (l.label) {
      const mx = (x1 + x2) / 2, my = (y1 + y2) / 2, w = textWidth(l.label, 11) + 12
      prims.push({ t: 'rect', x: mx - w / 2, y: my - 9, w, h: 18, r: 9, fill: '#ffffff', stroke: '#cbd5e1', sw: 0.8 })
      prims.push({ t: 'text', x: mx - w / 2 + 6, y: my - 6, text: l.label, size: 11, color: '#475569' })
    }
  }

  // 4. Traços à mão livre
  for (const s of c.strokes) {
    const pts = parsePts(s.pts)
    if (pts.length < 2) continue
    pts.forEach(([x, y]) => grow(x - s.width, y - s.width, s.width * 2, s.width * 2))
    prims.push({ t: 'poly', pts, color: s.color, w: s.width })
  }

  // 5. Tickets e notas por cima
  draws.forEach((d) => d())

  if (!isFinite(bounds.x1)) { bounds.x1 = 0; bounds.y1 = 0; bounds.x2 = 600; bounds.y2 = 360 }
  const pad = 40
  const ox = bounds.x1 - pad, oy = bounds.y1 - pad
  const w = Math.max(400, Math.ceil(bounds.x2 - bounds.x1 + pad * 2))
  const h = Math.max(300, Math.ceil(bounds.y2 - bounds.y1 + pad * 2))
  const shift = (pr: Prim): Prim => {
    switch (pr.t) {
      case 'rect': case 'text': return { ...pr, x: pr.x - ox, y: pr.y - oy }
      case 'line': return { ...pr, x1: pr.x1 - ox, x2: pr.x2 - ox, y1: pr.y1 - oy, y2: pr.y2 - oy }
      case 'poly': return { ...pr, pts: pr.pts.map(([x, y]) => [x - ox, y - oy]) }
    }
  }
  return { w, h, prims: prims.map(shift) }
}

// ─── Helpers de saída ─────────────────────────────────────────────────────

const fileBase = (p: ListaProjeto) => `canva-${slugify(p.name) || 'projeto'}`

function download(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url; a.download = filename; a.click()
  URL.revokeObjectURL(url)
}

function rgb(hex: string): [number, number, number] {
  const h = hex.replace('#', '')
  return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)]
}

const GLYPHS: Record<string, string> = { '“': '"', '”': '"', '‘': "'", '’': "'", '–': '-', '—': '-', '…': '...', '•': '*' }
function latin1(s: string): string {
  return Array.from(s).map((ch) => GLYPHS[ch] ?? (ch.charCodeAt(0) > 255 ? '?' : ch)).join('')
}

// ─── PNG ──────────────────────────────────────────────────────────────────

function rrPath(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  const rr = Math.min(r, w / 2, h / 2)
  ctx.beginPath()
  ctx.moveTo(x + rr, y)
  ctx.arcTo(x + w, y, x + w, y + h, rr); ctx.arcTo(x + w, y + h, x, y + h, rr)
  ctx.arcTo(x, y + h, x, y, rr); ctx.arcTo(x, y, x + w, y, rr)
  ctx.closePath()
}

export async function exportCanvaPNG(p: ListaProjeto) {
  const scene = buildScene(p)
  const scale = Math.min(2, 8000 / Math.max(scene.w, scene.h))
  const cv = document.createElement('canvas')
  cv.width = Math.round(scene.w * scale); cv.height = Math.round(scene.h * scale)
  const ctx = cv.getContext('2d')!
  ctx.scale(scale, scale)
  ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, scene.w, scene.h)
  ctx.lineCap = 'round'; ctx.lineJoin = 'round'
  for (const pr of scene.prims) {
    if (pr.t === 'rect') {
      rrPath(ctx, pr.x, pr.y, pr.w, pr.h, pr.r)
      if (pr.fill) { ctx.fillStyle = pr.fill; ctx.fill() }
      if (pr.stroke) { ctx.strokeStyle = pr.stroke; ctx.lineWidth = pr.sw ?? 1; ctx.stroke() }
    } else if (pr.t === 'line') {
      ctx.strokeStyle = pr.color; ctx.lineWidth = pr.w
      ctx.beginPath(); ctx.moveTo(pr.x1, pr.y1); ctx.lineTo(pr.x2, pr.y2); ctx.stroke()
    } else if (pr.t === 'poly') {
      ctx.beginPath(); pr.pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)))
      if (pr.closed) ctx.closePath()
      if (pr.fill) { ctx.fillStyle = pr.fill; ctx.fill() }
      if (!pr.closed || !pr.fill) { ctx.strokeStyle = pr.color; ctx.lineWidth = pr.w; ctx.stroke() }
    } else {
      ctx.font = `${pr.bold ? 'bold ' : ''}${pr.size}px ${FONT}`
      ctx.fillStyle = pr.color; ctx.textBaseline = 'alphabetic'
      ctx.fillText(pr.text, pr.x, pr.y + pr.size * 0.82)
    }
  }
  const blob = await new Promise<Blob | null>((res) => cv.toBlob(res, 'image/png'))
  if (blob) download(blob, `${fileBase(p)}.png`)
}

// ─── PDF (vetorial, uma página do tamanho do desenho) ─────────────────────

export function exportCanvaPDF(p: ListaProjeto) {
  const scene = buildScene(p)
  const doc = new jsPDF({ unit: 'pt', format: [scene.w, scene.h], orientation: scene.w >= scene.h ? 'landscape' : 'portrait' })
  doc.setLineCap('round'); doc.setLineJoin('round')
  for (const pr of scene.prims) {
    if (pr.t === 'rect') {
      if (pr.fill) doc.setFillColor(...rgb(pr.fill))
      if (pr.stroke) { doc.setDrawColor(...rgb(pr.stroke)); doc.setLineWidth(pr.sw ?? 1) }
      const style = pr.fill && pr.stroke ? 'FD' : pr.fill ? 'F' : 'S'
      doc.roundedRect(pr.x, pr.y, pr.w, pr.h, pr.r, pr.r, style)
    } else if (pr.t === 'line') {
      doc.setDrawColor(...rgb(pr.color)); doc.setLineWidth(pr.w)
      doc.line(pr.x1, pr.y1, pr.x2, pr.y2)
    } else if (pr.t === 'poly') {
      const [x0, y0] = pr.pts[0]
      const rel = pr.pts.slice(1).map(([x, y], i) => [x - pr.pts[i][0], y - pr.pts[i][1]])
      doc.setDrawColor(...rgb(pr.color)); doc.setLineWidth(pr.w)
      if (pr.fill) { doc.setFillColor(...rgb(pr.fill)); doc.lines(rel, x0, y0, [1, 1], 'F', true) }
      else doc.lines(rel, x0, y0, [1, 1], 'S', false)
    } else {
      doc.setFont('helvetica', pr.bold ? 'bold' : 'normal'); doc.setFontSize(pr.size)
      doc.setTextColor(...rgb(pr.color))
      doc.text(latin1(pr.text), pr.x, pr.y + pr.size * 0.82)
    }
  }
  doc.save(`${fileBase(p)}.pdf`)
}

// ─── EPS (PostScript) ─────────────────────────────────────────────────────

export function exportCanvaEPS(p: ListaProjeto) {
  const { w, h, prims } = buildScene(p)
  const n = (v: number) => v.toFixed(2)
  const col = (hex: string) => rgb(hex).map((v) => (v / 255).toFixed(3)).join(' ')
  const Y = (y: number) => n(h - y)
  const esc = (s: string) => latin1(s).replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)')
    .replace(/[\u0080-\u00ff]/g, (c) => '\\' + c.charCodeAt(0).toString(8))

  const out: string[] = [
    '%!PS-Adobe-3.0 EPSF-3.0',
    `%%BoundingBox: 0 0 ${Math.ceil(w)} ${Math.ceil(h)}`,
    '%%Creator: pqLAB',
    `%%Title: ${latin1(p.name).replace(/[\r\n]/g, ' ')}`,
    '%%EndComments',
    '/reencode { findfont dup length dict begin { 1 index /FID ne { def } { pop pop } ifelse } forall /Encoding ISOLatin1Encoding def currentdict end definefont pop } def',
    '/Helvetica /HelvL reencode /Helvetica-Bold /HelvB reencode',
    '/rrect { /r exch def /h exch def /w exch def /y exch def /x exch def',
    '  newpath x r add y moveto',
    '  x w add y  x w add y h add  r arcto 4 { pop } repeat',
    '  x w add y h add  x y h add  r arcto 4 { pop } repeat',
    '  x y h add  x y  r arcto 4 { pop } repeat',
    '  x y  x w add y  r arcto 4 { pop } repeat closepath } def',
    '1 setlinecap 1 setlinejoin',
    '1 1 1 setrgbcolor 0 0 ' + n(w) + ' ' + n(h) + ' rectfill',
  ]
  for (const pr of prims) {
    if (pr.t === 'rect') {
      const args = `${n(pr.x)} ${Y(pr.y + pr.h)} ${n(pr.w)} ${n(pr.h)} ${n(pr.r)} rrect`
      if (pr.fill) out.push(`${args} ${col(pr.fill)} setrgbcolor fill`)
      if (pr.stroke) out.push(`${args} ${col(pr.stroke)} setrgbcolor ${n(pr.sw ?? 1)} setlinewidth stroke`)
    } else if (pr.t === 'line') {
      out.push(`${col(pr.color)} setrgbcolor ${n(pr.w)} setlinewidth newpath ${n(pr.x1)} ${Y(pr.y1)} moveto ${n(pr.x2)} ${Y(pr.y2)} lineto stroke`)
    } else if (pr.t === 'poly') {
      const path = pr.pts.map(([x, y], i) => `${n(x)} ${Y(y)} ${i ? 'lineto' : 'moveto'}`).join(' ')
      if (pr.fill) out.push(`newpath ${path} closepath ${col(pr.fill)} setrgbcolor fill`)
      else out.push(`newpath ${path} ${col(pr.color)} setrgbcolor ${n(pr.w)} setlinewidth stroke`)
    } else {
      out.push(`/${pr.bold ? 'HelvB' : 'HelvL'} findfont ${n(pr.size)} scalefont setfont ${col(pr.color)} setrgbcolor ${n(pr.x)} ${Y(pr.y + pr.size * 0.82)} moveto (${esc(pr.text)}) show`)
    }
  }
  out.push('showpage', '%%EOF')
  download(new Blob([out.join('\n')], { type: 'application/postscript' }), `${fileBase(p)}.eps`)
}

