import { useEffect, useMemo } from 'react'
import { Link } from 'react-router-dom'
import { BookOpen, Loader2, Clock, BarChart3, Star, FileText } from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { ToastContainer } from '@/components/ui/toast'
import { ProjetosPanel } from '@/components/shared/ProjetosPanel'
import { useToast } from '@/hooks/useToast'
import { formatDate } from '@/lib/utils'
import { isVisibleIn, onProjetosError } from '@/lib/projetosStore'
import { useDiarioProjetos, entryProjeto, onDiarioError } from './store'

function plain(md: string) { return md.replace(/\[\[([^\]]+)\]\]/g, '$1').replace(/[#*_~`>[\]]/g, '').replace(/\n+/g, ' ').trim().slice(0, 110) }

export function DiarioHome() {
  const { projetos: todos, entries, loading } = useDiarioProjetos()
  const projetos = useMemo(() => todos.filter((p) => isVisibleIn(p, 'diario')), [todos])
  const { toasts, toast, dismiss } = useToast()
  useEffect(() => onDiarioError((m) => toast({ title: m, variant: 'destructive' })), [toast])
  useEffect(() => onProjetosError((m) => toast({ title: m, variant: 'destructive' })), [toast])

  const visibleIds = useMemo(() => new Set(projetos.map((p) => p.id)), [projetos])
  const mine = useMemo(() => entries.filter((e) => visibleIds.has(entryProjeto(e))), [entries, visibleIds])
  const recentes = useMemo(() => [...mine].sort((a, b) => b.updated_at.localeCompare(a.updated_at)).slice(0, 10), [mine])
  const nameOf = (id: string) => todos.find((p) => p.id === id)?.name ?? 'Projeto'

  const stats = useMemo(() => projetos.map((p) => {
    const es = mine.filter((e) => entryProjeto(e) === p.id)
    return { p, total: es.length, estrelas: es.filter((e) => e.starred).length, anexos: es.reduce((n, e) => n + e.attachments.length, 0) }
  }), [projetos, mine])
  const totals = stats.reduce((a, s) => ({ total: a.total + s.total, estrelas: a.estrelas + s.estrelas, anexos: a.anexos + s.anexos }), { total: 0, estrelas: 0, anexos: 0 })
  const maxTotal = Math.max(1, ...stats.map((s) => s.total))

  return (
    <div className="flex flex-col h-full">
      <div className="flex items-center px-6 py-4 border-b border-gray-100 bg-white sticky top-0 z-10">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-amber-100 flex items-center justify-center"><BookOpen className="w-4 h-4 text-amber-600" /></div>
          <div>
            <h1 className="text-lg font-semibold text-gray-900">Diário de Campo</h1>
            {!loading && <p className="text-xs text-gray-400">{projetos.length} {projetos.length === 1 ? 'projeto' : 'projetos'} · {totals.total} {totals.total === 1 ? 'entrada' : 'entradas'}</p>}
          </div>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto px-6 py-5">
        {loading ? (
          <div className="flex items-center justify-center py-20 text-gray-400 text-sm gap-2"><Loader2 className="w-4 h-4 animate-spin" /> Carregando…</div>
        ) : (
          <div className="grid grid-cols-1 xl:grid-cols-3 gap-5 items-start">
            <Card className="xl:col-span-2">
              <CardHeader className="pb-2">
                <CardTitle className="text-sm flex items-center gap-2 text-gray-700"><Clock className="w-4 h-4 text-amber-500" /> Atualizações recentes</CardTitle>
              </CardHeader>
              <CardContent>
                {recentes.length === 0 ? <p className="text-xs text-gray-400 py-4">Nenhuma entrada ainda.</p> : (
                  <ul className="divide-y divide-gray-50">
                    {recentes.map((e) => (
                      <li key={e.id} className="py-2 flex items-start gap-3">
                        <FileText className="w-4 h-4 mt-0.5 text-amber-400 flex-shrink-0" />
                        <div className="flex-1 min-w-0">
                          <p className="text-sm text-gray-800 truncate">{e.title}</p>
                          <p className="text-xs text-gray-400 truncate">{formatDate(e.date)} · {plain(e.content)}</p>
                        </div>
                        <Link to={`/diario/${entryProjeto(e)}`}
                          className="text-[10px] font-medium bg-amber-50 text-amber-700 hover:bg-amber-100 px-2 py-0.5 rounded-full truncate max-w-[12rem] flex-shrink-0">
                          {nameOf(entryProjeto(e))}
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm flex items-center gap-2 text-gray-700"><BarChart3 className="w-4 h-4 text-amber-500" /> Dados</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-2 gap-2">
                  {[
                    { label: 'Projetos', value: projetos.length }, { label: 'Entradas', value: totals.total },
                    { label: 'Favoritas', value: totals.estrelas }, { label: 'Anexos', value: totals.anexos },
                  ].map((s) => (
                    <div key={s.label} className="rounded-lg bg-gray-50 px-3 py-2">
                      <p className="text-xl font-semibold text-gray-900 tabular-nums">{s.value}</p>
                      <p className="text-[11px] text-gray-500">{s.label}</p>
                    </div>
                  ))}
                </div>
                <div className="space-y-2.5">
                  {stats.map((s) => (
                    <div key={s.p.id}>
                      <div className="flex justify-between text-xs mb-1">
                        <span className="text-gray-700 truncate pr-2">{s.p.name}</span>
                        <span className="text-gray-400 tabular-nums flex-shrink-0">{s.total}</span>
                      </div>
                      <div className="h-1.5 rounded-full bg-gray-100 overflow-hidden">
                        <div className="h-full bg-amber-500 rounded-full" style={{ width: `${(s.total / maxTotal) * 100}%` }} />
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>

            <div className="xl:col-span-3">
              <ProjetosPanel modulo="diario" accent="amber" basePath="/diario" projetos={todos}
                renderMeta={(pp) => {
                  const es = entries.filter((e) => entryProjeto(e) === pp.id)
                  const st = es.filter((e) => e.starred).length
                  return (<>
                    <span>{es.length} {es.length === 1 ? 'entrada' : 'entradas'}</span>
                    {st > 0 && <span className="flex items-center gap-0.5"><Star className="w-3 h-3 fill-amber-400 text-amber-400" />{st}</span>}
                  </>)
                }} />
            </div>
          </div>
        )}
      </div>
      <ToastContainer toasts={toasts} onDismiss={dismiss} />
    </div>
  )
}
