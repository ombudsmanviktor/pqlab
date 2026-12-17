import { useEffect, useMemo } from 'react'
import { Link } from 'react-router-dom'
import { List, Loader2, Clock, BarChart3, LayoutGrid, Star } from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { ToastContainer } from '@/components/ui/toast'
import { ProjetosPanel } from '@/components/shared/ProjetosPanel'
import { useToast } from '@/hooks/useToast'
import { formatDate } from '@/lib/utils'
import { isVisibleIn, onProjetosError } from '@/lib/projetosStore'
import { useListaProjetos, onListaError } from './store'
import { useListaWikiLinks } from './wiki'

export function ListasHome() {
  const { projetos: todos, loading } = useListaProjetos()
  const projetos = useMemo(() => todos.filter((p) => isVisibleIn(p, 'listas')), [todos])
  const { toasts, toast, dismiss } = useToast()
  useListaWikiLinks(todos)

  useEffect(() => onListaError((m) => toast({ title: m, variant: 'destructive' })), [toast])
  useEffect(() => onProjetosError((m) => toast({ title: m, variant: 'destructive' })), [toast])

  const recentes = useMemo(() => projetos
    .flatMap((p) => [
      ...p.lista.items.map((i) => ({ i, p, kind: 'Lista' })),
      ...p.canva.items.map((i) => ({ i, p, kind: 'Canva' })),
    ].map((x) => ({ ...x, at: x.i.updated_at ?? x.i.created_at ?? p.updated_at })))
    .sort((a, b) => b.at.localeCompare(a.at))
    .slice(0, 10), [projetos])

  const stats = useMemo(() => projetos.map((p) => ({
    p, itens: p.lista.items.length, tickets: p.canva.items.length,
    extras: p.canva.notes.length + p.canva.areas.length + p.canva.strokes.length,
  })), [projetos])
  const totals = stats.reduce((a, s) => ({
    itens: a.itens + s.itens, tickets: a.tickets + s.tickets, extras: a.extras + s.extras,
  }), { itens: 0, tickets: 0, extras: 0 })
  const maxTotal = Math.max(1, ...stats.map((s) => s.itens + s.tickets))

  return (
    <div className="flex flex-col h-full">
      <div className="flex items-center px-6 py-4 border-b border-gray-100 bg-white sticky top-0 z-10">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-orange-100 flex items-center justify-center">
            <List className="w-4 h-4 text-orange-600" />
          </div>
          <div>
            <h1 className="text-lg font-semibold text-gray-900">Listas e Memorandos</h1>
            {!loading && <p className="text-xs text-gray-400">{projetos.length} {projetos.length === 1 ? 'projeto' : 'projetos'} · {totals.itens} {totals.itens === 1 ? 'item de lista' : 'itens de lista'} · {totals.tickets} tickets</p>}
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
                <CardTitle className="text-sm flex items-center gap-2 text-gray-700"><Clock className="w-4 h-4 text-orange-500" /> Atualizações recentes</CardTitle>
              </CardHeader>
              <CardContent>
                {recentes.length === 0 ? <p className="text-xs text-gray-400 py-4">Nada por aqui ainda.</p> : (
                  <ul className="divide-y divide-gray-50">
                    {recentes.map(({ i, p, kind, at }) => (
                      <li key={`${p.id}-${kind}-${i.id}`} className="py-2 flex items-start gap-3">
                        <span className="mt-1.5 w-2 h-2 rounded-full flex-shrink-0 bg-orange-400" />
                        <div className="flex-1 min-w-0">
                          <p className="text-sm text-gray-800 truncate">{i.title || 'Sem título'}</p>
                          <p className="text-xs text-gray-400">{kind === 'Lista' ? 'Item de lista' : 'Ticket do canva'} · {formatDate(at.slice(0, 10))}</p>
                        </div>
                        <Link to={`/listas/${p.id}?tab=${kind === 'Lista' ? 'lista' : 'canva'}`}
                          className="text-[10px] font-medium bg-orange-50 text-orange-600 hover:bg-orange-100 px-2 py-0.5 rounded-full truncate max-w-[12rem] flex-shrink-0">
                          {p.name}
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm flex items-center gap-2 text-gray-700"><BarChart3 className="w-4 h-4 text-orange-500" /> Dados</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-2 gap-2">
                  {[
                    { label: 'Projetos', value: projetos.length },
                    { label: 'Itens de lista', value: totals.itens },
                    { label: 'Tickets', value: totals.tickets },
                    { label: 'Notas, áreas e traços', value: totals.extras },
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
                        <span className="text-gray-400 tabular-nums flex-shrink-0">{s.itens} · {s.tickets}</span>
                      </div>
                      <div className="h-1.5 rounded-full bg-gray-100 overflow-hidden flex">
                        <div className="h-full bg-orange-500" style={{ width: `${(s.itens / maxTotal) * 100}%` }} title="Itens de lista" />
                        <div className="h-full bg-orange-300" style={{ width: `${(s.tickets / maxTotal) * 100}%` }} title="Tickets" />
                      </div>
                    </div>
                  ))}
                  {stats.length > 0 && <p className="text-[10px] text-gray-400 flex items-center gap-3"><span className="flex items-center gap-1"><i className="w-2 h-2 rounded-full bg-orange-500" />lista</span><span className="flex items-center gap-1"><i className="w-2 h-2 rounded-full bg-orange-300" />canva</span></p>}
                </div>
              </CardContent>
            </Card>

            <div className="xl:col-span-3">
              <ProjetosPanel modulo="listas" accent="orange" basePath="/listas" projetos={todos}
                renderMeta={(pp) => {
                  const p = todos.find((x) => x.id === pp.id)
                  if (!p) return null
                  return (<>
                    <span className="flex items-center gap-1"><List className="w-3 h-3" />{p.lista.items.length}</span>
                    <span className="flex items-center gap-1"><LayoutGrid className="w-3 h-3" />{p.canva.items.length}</span>
                    {p.starred && <Star className="w-3 h-3 fill-amber-400 text-amber-400" />}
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
