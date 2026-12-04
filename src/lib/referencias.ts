import type { ProximasLeiturasItem, ProximasLeiturasItemPriority } from '@/types'

export type RefMeta = Partial<ProximasLeiturasItem>

// ─── Prioridade ───────────────────────────────────────────────────────────

export const PRIORITY_CONFIG: Record<ProximasLeiturasItemPriority, { label: string; className: string; dot: string }> = {
  urgente:       { label: 'Urgente',     className: 'bg-red-100 text-red-700',       dot: 'bg-red-400' },
  normal:        { label: 'Normal',      className: 'bg-yellow-100 text-yellow-700', dot: 'bg-yellow-400' },
  'nao-urgente': { label: 'Não urgente', className: 'bg-gray-100 text-gray-500',     dot: 'bg-gray-300' },
}

const PRIORITY_CYCLE: ProximasLeiturasItemPriority[] = ['urgente', 'normal', 'nao-urgente']

export function nextPriority(p: ProximasLeiturasItemPriority): ProximasLeiturasItemPriority {
  return PRIORITY_CYCLE[(PRIORITY_CYCLE.indexOf(p) + 1) % PRIORITY_CYCLE.length]
}

// ─── Formatação ───────────────────────────────────────────────────────────

export function formatAPA(item: RefMeta): string {
  const authors = item.authors ?? []
  const authStr = authors.length === 0
    ? 'Autor desconhecido'
    : authors.length > 6
      ? authors.slice(0, 6).join(', ') + ', ...'
      : authors.join(', ')
  const year = item.year ? `(${item.year})` : '(s.d.)'
  const sourceParts = [
    item.journal,
    item.volume && item.issue ? `${item.volume}(${item.issue})` : item.volume,
    item.pages,
  ].filter(Boolean)
  const source = sourceParts.length ? sourceParts.join(', ') + '.' : ''
  const identifier = item.doi ? `https://doi.org/${item.doi}` : (item.url ?? '')
  return [`${authStr} ${year}.`, item.title ? item.title + '.' : '', source, identifier]
    .filter(Boolean).join(' ')
}

export function authorYear(item: RefMeta): string {
  const authors = item.authors ?? []
  const surname = (a: string) => a.split(',')[0].trim()
  const who = authors.length === 0
    ? (item.title?.slice(0, 30) ?? 'S/ autor')
    : authors.length === 1
      ? surname(authors[0])
      : authors.length === 2
        ? `${surname(authors[0])} & ${surname(authors[1])}`
        : `${surname(authors[0])} et al.`
  return `${who}, ${item.year ?? 's.d.'}`
}

export function externalLink(item: RefMeta): string | null {
  if (item.attachment?.url) return item.attachment.url
  if (item.doi) return `https://doi.org/${item.doi}`
  if (item.url) return item.url
  return null
}

export function cleanDOI(doi: string): string {
  return doi.replace(/^https?:\/\/(dx\.)?doi\.org\//i, '').replace(/^doi:\s*/i, '').trim()
}

// "John A. Smith" → "Smith, J. A."
function nameToAPA(full: string): string {
  const parts = full.trim().split(/\s+/)
  if (parts.length < 2) return full.trim()
  const family = parts.pop()!
  const initials = parts.map((p) => p[0].toUpperCase() + '.').join(' ')
  return `${family}, ${initials}`
}

// ─── CrossRef / URL ───────────────────────────────────────────────────────

export async function fetchDOI(doi: string): Promise<RefMeta> {
  const clean = cleanDOI(doi)
  const res = await fetch(
    `https://api.crossref.org/works/${encodeURIComponent(clean)}`,
    { signal: AbortSignal.timeout(8000) },
  )
  if (!res.ok) throw new Error('DOI não encontrado')
  const { message: m } = await res.json() as {
    message: {
      title?: string[]
      author?: { family?: string; given?: string }[]
      'published-print'?: { 'date-parts'?: number[][] }
      'published-online'?: { 'date-parts'?: number[][] }
      'container-title'?: string[]
      volume?: string; issue?: string; page?: string
    }
  }
  return {
    title:   (m.title?.[0] ?? '').replace(/<[^>]+>/g, ''),
    authors: (m.author ?? []).map((a) =>
      [a.family, a.given ? a.given[0] + '.' : ''].filter(Boolean).join(', ')),
    year:    m['published-print']?.['date-parts']?.[0]?.[0]
          ?? m['published-online']?.['date-parts']?.[0]?.[0],
    journal: m['container-title']?.[0],
    volume: m.volume, issue: m.issue, pages: m.page, doi: clean,
  }
}

export async function fetchURL(url: string): Promise<RefMeta> {
  const proxy = `https://corsproxy.io/?${encodeURIComponent(url)}`
  const res = await fetch(proxy, { signal: AbortSignal.timeout(10000) })
  const html = await res.text()
  const doc = new DOMParser().parseFromString(html, 'text/html')
  const meta = (n: string) =>
    doc.querySelector(`meta[name="${n}"], meta[property="${n}"]`)?.getAttribute('content') ?? ''
  const yearRaw = meta('citation_publication_date') || meta('article:published_time') || ''
  const authorRaw = meta('citation_author')
  return {
    title:   meta('og:title') || meta('citation_title') || doc.title || url,
    authors: authorRaw
      ? authorRaw.split(';').map((s) => s.trim()).filter(Boolean)
      : meta('author') ? [meta('author')] : [],
    year:    yearRaw ? (Number(yearRaw.slice(0, 4)) || undefined) : undefined,
    journal: meta('citation_journal_title') || meta('og:site_name') || undefined,
    url,
  }
}

export function looksLikeDOI(input: string): boolean {
  return /^(doi:\s*)?10\.\d{4,}/i.test(input.trim()) || /doi\.org/i.test(input)
}

export async function fetchMeta(input: string): Promise<RefMeta> {
  try { return looksLikeDOI(input) ? await fetchDOI(input) : await fetchURL(input) }
  catch { return { title: input, url: input.startsWith('http') ? input : undefined } }
}

// ─── OpenAlex ─────────────────────────────────────────────────────────────

export type SearchResult = RefMeta & { key: string; citedBy?: number; abstract?: string }

type OpenAlexWork = {
  id: string
  display_name?: string
  publication_year?: number
  doi?: string | null
  cited_by_count?: number
  authorships?: { author?: { display_name?: string } }[]
  primary_location?: { source?: { display_name?: string } | null; landing_page_url?: string | null } | null
  biblio?: { volume?: string | null; issue?: string | null; first_page?: string | null; last_page?: string | null }
  abstract_inverted_index?: Record<string, number[]> | null
}

function rebuildAbstract(idx?: Record<string, number[]> | null): string | undefined {
  if (!idx) return undefined
  const words: string[] = []
  for (const [w, positions] of Object.entries(idx)) for (const p of positions) words[p] = w
  return words.join(' ').trim() || undefined
}

export async function searchOpenAlex(query: string, page = 1): Promise<{ results: SearchResult[]; total: number }> {
  const url = `https://api.openalex.org/works?search=${encodeURIComponent(query)}&per-page=20&page=${page}`
  const res = await fetch(url, { signal: AbortSignal.timeout(12000) })
  if (!res.ok) throw new Error('Falha na busca')
  const data = await res.json() as { meta: { count: number }; results: OpenAlexWork[] }
  return {
    total: data.meta.count,
    results: data.results.map((w) => {
      const b = w.biblio ?? {}
      const pages = b.first_page ? (b.last_page ? `${b.first_page}–${b.last_page}` : b.first_page) : undefined
      return {
        key: w.id,
        title: w.display_name ?? '(sem título)',
        authors: (w.authorships ?? []).map((a) => a.author?.display_name).filter((n): n is string => !!n).map(nameToAPA),
        year: w.publication_year,
        journal: w.primary_location?.source?.display_name ?? undefined,
        volume: b.volume ?? undefined,
        issue: b.issue ?? undefined,
        pages,
        doi: w.doi ? cleanDOI(w.doi) : undefined,
        url: w.doi ? undefined : (w.primary_location?.landing_page_url ?? undefined),
        citedBy: w.cited_by_count,
        abstract: rebuildAbstract(w.abstract_inverted_index),
      }
    }),
  }
}

export function scholarURL(query: string): string {
  return `https://scholar.google.com/scholar?q=${encodeURIComponent(query)}`
}

// ─── PDF ──────────────────────────────────────────────────────────────────

const DOI_RE = /\b(10\.\d{4,9}\/[^\s"<>]+)/i

export async function extractPdfMeta(file: File): Promise<RefMeta> {
  const fallback: RefMeta = { title: file.name.replace(/\.pdf$/i, ''), authors: [] }
  try {
    const [pdfjs, { default: workerUrl }] = await Promise.all([
      import('pdfjs-dist'),
      import('pdfjs-dist/build/pdf.worker.min.mjs?url'),
    ])
    pdfjs.GlobalWorkerOptions.workerSrc = workerUrl
    const pdf = await pdfjs.getDocument({ data: await file.arrayBuffer() }).promise
    const { info } = await pdf.getMetadata().catch(() => ({ info: {} as Record<string, unknown> })) as { info: Record<string, unknown> }

    let text = ''
    for (let i = 1; i <= Math.min(2, pdf.numPages); i++) {
      const page = await pdf.getPage(i)
      const content = await page.getTextContent()
      text += ' ' + content.items.map((it) => ('str' in it ? it.str : '')).join(' ')
    }
    const subject = typeof info.Subject === 'string' ? info.Subject : ''
    const doiMatch = (subject + ' ' + text).match(DOI_RE)
    if (doiMatch) {
      const doi = doiMatch[1].replace(/[.,;)\]]+$/, '')
      try { return await fetchDOI(doi) } catch { /* cai para os metadados embutidos */ }
    }
    const title = typeof info.Title === 'string' && info.Title.trim().length > 3 ? info.Title.trim() : fallback.title
    const author = typeof info.Author === 'string' ? info.Author.trim() : ''
    return {
      title,
      authors: author ? author.split(/;| and | & /).map((s) => s.trim()).filter(Boolean) : [],
    }
  } catch {
    return fallback
  }
}
