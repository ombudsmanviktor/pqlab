import { useRef, useState } from 'react'
import { Search, Loader2, ExternalLink, Plus, Check, FileUp, Hash, Quote } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import {
  searchOpenAlex, scholarURL, fetchDOI, extractPdfMeta, formatAPA, cleanDOI,
  type RefMeta, type SearchResult,
} from '@/lib/referencias'
import type { Anexo, LitProjeto } from '@/types'
import type { AttachFile } from '../Projeto'

function normTitle(t?: string) {
  return (t ?? '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim()
}

export function BuscaTab({ projeto, addLeitura, attachFile }: {
  projeto: LitProjeto
  addLeitura: (meta: RefMeta, attachment?: Anexo) => void
  attachFile: AttachFile
}) {
  const [query, setQuery] = useState('')
  const [lastQuery, setLastQuery] = useState('')
  const [results, setResults] = useState<SearchResult[]>([])
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(1)
  const [searching, setSearching] = useState(false)
  const [searchError, setSearchError] = useState<string | null>(null)

  const [doiInput, setDoiInput] = useState('')
  const [doiLoading, setDoiLoading] = useState(false)
  const [doiResult, setDoiResult] = useState<RefMeta | null>(null)
  const [doiError, setDoiError] = useState<string | null>(null)

  const [pdfItems, setPdfItems] = useState<{ key: string; file: File; meta: RefMeta | null }[]>([])
  const [dragOver, setDragOver] = useState(false)
  const [adding, setAdding] = useState<string | null>(null)
  const [added, setAdded] = useState<Set<string>>(new Set())
  const fileRef = useRef<HTMLInputElement>(null)

  const existingDOIs = new Set(projeto.leituras.map((l) => l.doi && cleanDOI(l.doi).toLowerCase()).filter(Boolean))
  const existingTitles = new Set(projeto.leituras.map((l) => normTitle(l.title)).filter(Boolean))
  const isDuplicate = (m: RefMeta) =>
    (m.doi && existingDOIs.has(cleanDOI(m.doi).toLowerCase())) || existingTitles.has(normTitle(m.title))

  async function runSearch(p = 1) {
    const q = query.trim()
    if (!q) return
    setSearching(true); setSearchError(null)
    try {
      const r = await searchOpenAlex(q, p)
      setResults((prev) => (p === 1 ? r.results : [...prev, ...r.results]))
      setTotal(r.total); setPage(p); setLastQuery(q)
    } catch {
      setSearchError('Não foi possível buscar agora. Tente novamente ou use o Google Scholar.')
    } finally {
      setSearching(false)
    }
  }

  async function runDOI() {
    const d = doiInput.trim()
    if (!d) return
    setDoiLoading(true); setDoiError(null); setDoiResult(null)
    try { setDoiResult(await fetchDOI(d)) }
    catch { setDoiError('DOI não encontrado no CrossRef.') }
    finally { setDoiLoading(false) }
  }

  async function handleFiles(files: FileList | File[]) {
    const pdfs = Array.from(files).filter((f) => f.type.includes('pdf') || f.name.toLowerCase().endsWith('.pdf'))
    for (const file of pdfs) {
      const key = `pdf-${crypto.randomUUID()}`
      setPdfItems((prev) => [{ key, file, meta: null }, ...prev])
      extractPdfMeta(file).then((meta) =>
        setPdfItems((prev) => prev.map((it) => (it.key === key ? { ...it, meta } : it))))
    }
  }

  async function add(key: string, meta: RefMeta, file?: File) {
    setAdding(key)
    const attachment = file ? await attachFile(file) : undefined
    if (file && !attachment) { setAdding(null); return }
    addLeitura(meta, attachment)
    setAdded((prev) => new Set(prev).add(key))
    setAdding(null)
  }

  return (
    <div className="max-w-4xl space-y-6">
      {/* Busca */}
      <section>
        <form onSubmit={(e) => { e.preventDefault(); runSearch(1) }} className="flex gap-2">
          <div className="flex-1 flex items-center gap-2 border border-gray-200 rounded-lg px-3 bg-white focus-within:border-indigo-400 focus-within:ring-1 focus-within:ring-indigo-100">
            <Search className="w-4 h-4 text-gray-400 flex-shrink-0" />
            <input value={query} onChange={(e) => setQuery(e.target.value)}
              placeholder="Buscar artigos, livros, autores, temas…"
              className="flex-1 py-2 text-sm outline-none bg-transparent" />
          </div>
          <Button type="submit" disabled={searching || !query.trim()} className="bg-indigo-600 hover:bg-indigo-700 text-white gap-1.5">
            {searching && page === 1 ? <Loader2 className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />} Buscar
          </Button>
          <a href={scholarURL(query)} target="_blank" rel="noreferrer"
            className={cn('inline-flex items-center gap-1.5 px-3 rounded-lg border border-gray-200 text-sm text-gray-600 hover:bg-gray-50 whitespace-nowrap',
              !query.trim() && 'pointer-events-none opacity-40')}>
            <ExternalLink className="w-4 h-4" /> Ver no Google Scholar
          </a>
        </form>
        <p className="text-[11px] text-gray-400 mt-1.5">
          Resultados via OpenAlex, base acadêmica aberta com mais de 250 milhões de trabalhos.
        </p>

        {searchError && <p className="text-sm text-red-500 mt-3">{searchError}</p>}

        {results.length > 0 && (
          <div className="mt-4">
            <p className="text-xs text-gray-400 mb-2">
              {total.toLocaleString('pt-BR')} resultados para “{lastQuery}”
            </p>
            <ul className="space-y-2">
              {results.map((r) => (
                <ResultCard key={r.key} meta={r} citedBy={r.citedBy} abstract={r.abstract}
                  duplicate={!!isDuplicate(r)} added={added.has(r.key)} adding={adding === r.key}
                  onAdd={() => add(r.key, r)} />
              ))}
            </ul>
            {results.length < total && (
              <div className="flex justify-center mt-3">
                <Button variant="outline" size="sm" disabled={searching} onClick={() => runSearch(page + 1)}>
                  {searching ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Carregar mais'}
                </Button>
              </div>
            )}
          </div>
        )}
      </section>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* DOI */}
        <section className="rounded-xl border border-gray-200 bg-white p-4">
          <h3 className="text-sm font-medium text-gray-800 flex items-center gap-1.5 mb-2">
            <Hash className="w-4 h-4 text-indigo-500" /> Buscar por DOI
          </h3>
          <form onSubmit={(e) => { e.preventDefault(); runDOI() }} className="flex gap-2">
            <input value={doiInput} onChange={(e) => setDoiInput(e.target.value)} placeholder="10.xxxx/… ou https://doi.org/…"
              className="flex-1 min-w-0 border border-gray-200 rounded-lg px-3 py-1.5 text-sm outline-none focus:border-indigo-400" />
            <Button type="submit" size="sm" variant="outline" disabled={doiLoading || !doiInput.trim()}>
              {doiLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Buscar'}
            </Button>
          </form>
          {doiError && <p className="text-xs text-red-500 mt-2">{doiError}</p>}
          {doiResult && (
            <ul className="mt-3">
              <ResultCard meta={doiResult} compact duplicate={!!isDuplicate(doiResult)}
                added={added.has(`doi-${doiResult.doi}`)} adding={adding === `doi-${doiResult.doi}`}
                onAdd={() => add(`doi-${doiResult.doi}`, doiResult)} />
            </ul>
          )}
        </section>

        {/* PDF */}
        <section className="rounded-xl border border-gray-200 bg-white p-4">
          <h3 className="text-sm font-medium text-gray-800 flex items-center gap-1.5 mb-2">
            <FileUp className="w-4 h-4 text-indigo-500" /> Anexar PDF
          </h3>
          <div
            onDragOver={(e) => { e.preventDefault(); setDragOver(true) }}
            onDragLeave={() => setDragOver(false)}
            onDrop={(e) => { e.preventDefault(); setDragOver(false); handleFiles(e.dataTransfer.files) }}
            onClick={() => fileRef.current?.click()}
            className={cn('rounded-lg border-2 border-dashed px-4 py-5 text-center cursor-pointer transition-colors',
              dragOver ? 'border-indigo-400 bg-indigo-50' : 'border-gray-200 hover:border-indigo-300')}>
            <p className="text-sm text-gray-500">Arraste PDFs aqui ou clique para escolher</p>
            <p className="text-[11px] text-gray-400 mt-0.5">O DOI é lido do arquivo e os dados completados pelo CrossRef</p>
          </div>
          <input ref={fileRef} type="file" accept="application/pdf,.pdf" multiple className="hidden"
            onChange={(e) => { if (e.target.files) handleFiles(e.target.files); e.target.value = '' }} />
          {pdfItems.length > 0 && (
            <ul className="mt-3 space-y-2">
              {pdfItems.map((it) => it.meta ? (
                <ResultCard key={it.key} meta={it.meta} compact fileName={it.file.name}
                  duplicate={!!isDuplicate(it.meta)} added={added.has(it.key)} adding={adding === it.key}
                  onAdd={() => add(it.key, it.meta!, it.file)} />
              ) : (
                <li key={it.key} className="flex items-center gap-2 text-xs text-gray-400 px-1">
                  <Loader2 className="w-3.5 h-3.5 animate-spin" /> Lendo {it.file.name}…
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  )
}

function ResultCard({ meta, citedBy, abstract, duplicate, added, adding, onAdd, compact, fileName }: {
  meta: RefMeta
  citedBy?: number
  abstract?: string
  duplicate: boolean
  added: boolean
  adding: boolean
  onAdd: () => void
  compact?: boolean
  fileName?: string
}) {
  const [showAbstract, setShowAbstract] = useState(false)
  const link = meta.doi ? `https://doi.org/${meta.doi}` : meta.url
  return (
    <li className={cn('rounded-lg border bg-white flex gap-3', compact ? 'flex-col p-2.5 border-gray-100' : 'p-3 border-gray-200')}>
      <div className="flex-1 min-w-0">
        <p className="text-sm font-medium text-gray-900 leading-snug">{meta.title}</p>
        <p className="text-xs text-gray-500 mt-0.5 line-clamp-2">{formatAPA({ ...meta, title: undefined, doi: undefined, url: undefined })}</p>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mt-1 text-[11px] text-gray-400">
          {fileName && <span className="truncate max-w-[14rem]">📎 {fileName}</span>}
          {citedBy !== undefined && <span>Citado por {citedBy.toLocaleString('pt-BR')}</span>}
          {link && <a href={link} target="_blank" rel="noreferrer" className="hover:text-indigo-600 inline-flex items-center gap-0.5">
            <ExternalLink className="w-3 h-3" /> {meta.doi ? 'DOI' : 'Link'}</a>}
          {abstract && (
            <button onClick={() => setShowAbstract((s) => !s)} className="hover:text-indigo-600 inline-flex items-center gap-0.5">
              <Quote className="w-3 h-3" /> {showAbstract ? 'Ocultar resumo' : 'Resumo'}
            </button>
          )}
          {duplicate && !added && <span className="text-amber-600">Já está na lista</span>}
        </div>
        {showAbstract && abstract && <p className="text-xs text-gray-600 mt-2 leading-relaxed">{abstract}</p>}
      </div>
      <div className="flex-shrink-0">
        {added ? (
          <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-600 px-2 py-1.5">
            <Check className="w-3.5 h-3.5" /> Adicionada
          </span>
        ) : (
          <Button size="sm" variant={duplicate ? 'outline' : 'default'} disabled={adding} onClick={onAdd}
            className={cn('gap-1 whitespace-nowrap', !duplicate && 'bg-indigo-600 hover:bg-indigo-700 text-white')}>
            {adding ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Plus className="w-3.5 h-3.5" />} Adicionar à Lista
          </Button>
        )}
      </div>
    </li>
  )
}
