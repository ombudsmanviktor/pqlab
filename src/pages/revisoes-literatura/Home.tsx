import { useEffect, useMemo } from 'react'
import { Link } from 'react-router-dom'
import {
  BookOpenCheck, Loader2, Star, Clock, BarChart3,
} from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { ProjetosPanel } from '@/components/shared/ProjetosPanel'
import { isVisibleIn, onProjetosError } from '@/lib/projetosStore'
import { ToastContainer } from '@/components/ui/toast'
import { useToast } from '@/hooks/useToast'
import { formatDate } from '@/lib/utils'
import { authorYear, PRIORITY_CONFIG } from '@/lib/referencias'
import { useLitProjetos, onLitError } from './store'

export function RevisoesLiteraturaHome() {
  const { projetos: todos, loading } = useLitProjetos()
  const projetos = useMemo(() => todos.filter((p) => isVisibleIn(p, 'literatura')), [todos])
  const { toasts, toast, dismiss } = useToast()

  useEffect(() => onLitError((m) => toast({ title: m, variant: 'destructive' })), [toast])
  useEffect(() => onProjetosError((m) => toast({ title: m, variant: 'destructive' })), [toast])

  const recentes = useMemo(() => projetos
    .flatMap((p) => p.leituras.map((l) => ({ l, p })))
    .sort((a, b) => (b.l.added_at ?? b.l.created_at).localeCompare(a.l.added_at ?? a.l.created_at))
    .slice(0, 10), [projetos])

  const stats = useMemo(() => projetos.map((p) => ({
    p,
    total: p.leituras.length,
    lidas: p.leituras.filter((l) => l.lido).length,
    urgentes: p.leituras.filter((l) => l.priority === 'urgente' && !l.lido).length,
    estrelas: p.leituras.filter((l) => l.starred).length,
  })), [projetos])

  const totals = stats.reduce((acc, s) => ({
    total: acc.total + s.total, lidas: acc.lidas + s.lidas,
    urgentes: acc.urgentes + s.urgentes, estrelas: acc.estrelas + s.estrelas,
  }), { total: 0, lidas: 0, urgentes: 0, estrelas: 0 })

  return (
    <div className="flex flex-col h-full">
      <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100 bg-white sticky top-0 z-10">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-indigo-100 flex items-center justify-center">
            <BookOpenCheck className="w-4 h-4 text-indigo-600" />
          </div>
          <div>
            <h1 className="text-lg font-semibold text-gray-900">Revisões de Literatura</h1>
            {!loading && (
              <p className="text-xs text-gray-400">
                {projetos.length} {projetos.length === 1 ? 'projeto' : 'projetos'} · {totals.total} {totals.total === 1 ? 'leitura' : 'leituras'}
              </p>
            )}
          </div>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto px-6 py-5">
        {loading ? (
          <div className="flex items-center justify-center py-20 text-gray-400 text-sm gap-2">
            <Loader2 className="w-4 h-4 animate-spin" /> Carregando…
          </div>
        ) : (
          <div className="grid grid-cols-1 xl:grid-cols-3 gap-5 items-start">
            {/* (a) Atualizações recentes */}
            <Card className="xl:col-span-2">
              <CardHeader className="pb-2">
                <CardTitle className="text-sm flex items-center gap-2 text-gray-700">
                  <Clock className="w-4 h-4 text-indigo-500" /> Atualizações recentes
                </CardTitle>
              </CardHeader>
              <CardContent>
                {recentes.length === 0 ? (
                  <p className="text-xs text-gray-400 py-4">Nenhuma leitura adicionada ainda.</p>
                ) : (
                  <ul className="divide-y divide-gray-50">
                    {recentes.map(({ l, p }) => (
                      <li key={`${p.id}-${l.id}`} className="py-2 flex items-start gap-3">
                        <span className={`mt-0.5 w-2 h-2 rounded-full flex-shrink-0 ${PRIORITY_CONFIG[l.priority].dot}`} />
                        <div className="flex-1 min-w-0">
                          <p className="text-sm text-gray-800 truncate">{l.title || 'Sem título'}</p>
                          <p className="text-xs text-gray-400">{authorYear(l)} · {formatDate((l.added_at ?? l.created_at).slice(0, 10))}</p>
                        </div>
                        <Link to={`/revisoes-literatura/${p.id}`}
                          className="text-[10px] font-medium bg-indigo-50 text-indigo-600 hover:bg-indigo-100 px-2 py-0.5 rounded-full truncate max-w-[12rem] flex-shrink-0">
                          {p.name}
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
              </CardContent>
            </Card>

            {/* (b) Dados */}
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm flex items-center gap-2 text-gray-700">
                  <BarChart3 className="w-4 h-4 text-indigo-500" /> Dados
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-2 gap-2">
                  {[
                    { label: 'Leituras', value: totals.total },
                    { label: 'Lidas', value: totals.lidas },
                    { label: 'Urgentes a ler', value: totals.urgentes },
                    { label: 'Com estrela', value: totals.estrelas },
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
                        <span className="text-gray-400 tabular-nums flex-shrink-0">{s.lidas}/{s.total} lidas</span>
                      </div>
                      <div className="h-1.5 rounded-full bg-gray-100 overflow-hidden">
                        <div className="h-full bg-indigo-500 rounded-full"
                          style={{ width: s.total ? `${(s.lidas / s.total) * 100}%` : '0%' }} />
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>

            {/* (c) Projetos (compartilhados) */}
            <div className="xl:col-span-3">
              <ProjetosPanel modulo="literatura" accent="indigo" basePath="/revisoes-literatura" projetos={todos}
                renderMeta={(pp) => {
                  const s = stats.find((x) => x.p.id === pp.id) ?? { total: todos.find((x) => x.id === pp.id)?.leituras.length ?? 0, lidas: todos.find((x) => x.id === pp.id)?.leituras.filter((l) => l.lido).length ?? 0, estrelas: 0 }
                  return (<>
                    <span>{s.total} {s.total === 1 ? 'leitura' : 'leituras'}</span>
                    <span>{s.lidas} lidas</span>
                    {s.estrelas > 0 && <span className="flex items-center gap-0.5"><Star className="w-3 h-3 fill-amber-400 text-amber-400" />{s.estrelas}</span>}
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
