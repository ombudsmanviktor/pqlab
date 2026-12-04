import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  BookOpenCheck, Plus, Loader2, FolderOpen, Pencil, Trash2, Star, Clock, BarChart3,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog'
import { ToastContainer } from '@/components/ui/toast'
import { useToast } from '@/hooks/useToast'
import { formatDate } from '@/lib/utils'
import { authorYear, PRIORITY_CONFIG } from '@/lib/referencias'
import { useLitProjetos, createProjeto, updateProjeto, removeProjeto, onLitError } from './store'

export function RevisoesLiteraturaHome() {
  const { projetos, loading } = useLitProjetos()
  const navigate = useNavigate()
  const { toasts, toast, dismiss } = useToast()
  const [dialog, setDialog] = useState<{ mode: 'create' | 'rename'; id?: string } | null>(null)
  const [nameInput, setNameInput] = useState('')
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null)

  useEffect(() => onLitError((m) => toast({ title: m, variant: 'destructive' })), [toast])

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

  function confirmDialog() {
    const name = nameInput.trim() || 'Novo projeto'
    if (dialog?.mode === 'create') {
      const p = createProjeto(name)
      setDialog(null)
      navigate(`/revisoes-literatura/${p.id}`)
      return
    }
    if (dialog?.id) updateProjeto(dialog.id, (p) => ({ ...p, name }))
    setDialog(null)
  }

  const openCreate = () => { setNameInput(''); setDialog({ mode: 'create' }) }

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
        <Button onClick={openCreate} size="sm" className="gap-1.5 bg-indigo-600 hover:bg-indigo-700 text-white">
          <Plus className="w-4 h-4" /> Novo projeto
        </Button>
      </div>

      <div className="flex-1 overflow-y-auto px-6 py-5">
        {loading ? (
          <div className="flex items-center justify-center py-20 text-gray-400 text-sm gap-2">
            <Loader2 className="w-4 h-4 animate-spin" /> Carregando…
          </div>
        ) : projetos.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-20 gap-3">
            <div className="w-12 h-12 rounded-xl bg-indigo-50 flex items-center justify-center">
              <BookOpenCheck className="w-6 h-6 text-indigo-400" />
            </div>
            <p className="text-sm text-gray-500">Nenhum projeto de revisão ainda.</p>
            <Button onClick={openCreate} variant="outline" size="sm" className="gap-1.5 border-indigo-200 text-indigo-600 hover:bg-indigo-50">
              <Plus className="w-4 h-4" /> Criar primeiro projeto
            </Button>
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

            {/* (c) Projetos */}
            <div className="xl:col-span-3">
              <h2 className="text-sm font-semibold text-gray-700 mb-3 flex items-center gap-2">
                <FolderOpen className="w-4 h-4 text-indigo-500" /> Projetos
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
                {stats.map(({ p, total, lidas, estrelas }) => (
                  <div key={p.id}
                    onClick={() => navigate(`/revisoes-literatura/${p.id}`)}
                    className="group cursor-pointer rounded-xl border border-gray-200 bg-white p-4 hover:border-indigo-300 hover:shadow-sm transition-all">
                    <div className="flex items-start justify-between gap-2">
                      <p className="font-medium text-gray-900 text-sm leading-snug">{p.name}</p>
                      <div className="flex gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity flex-shrink-0">
                        <button title="Renomear"
                          onClick={(e) => { e.stopPropagation(); setNameInput(p.name); setDialog({ mode: 'rename', id: p.id }) }}
                          className="p-1 rounded text-gray-400 hover:text-indigo-600 hover:bg-indigo-50">
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button title="Excluir"
                          onClick={(e) => { e.stopPropagation(); setDeleteTarget(p.id) }}
                          className="p-1 rounded text-gray-400 hover:text-red-500 hover:bg-red-50">
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                    <p className="text-xs text-gray-400 mt-2 flex items-center gap-3">
                      <span>{total} {total === 1 ? 'leitura' : 'leituras'}</span>
                      <span>{lidas} lidas</span>
                      {estrelas > 0 && <span className="flex items-center gap-0.5"><Star className="w-3 h-3 fill-amber-400 text-amber-400" />{estrelas}</span>}
                    </p>
                    <p className="text-[10px] text-gray-300 mt-1">Atualizado em {formatDate(p.updated_at.slice(0, 10))}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>

      <Dialog open={!!dialog} onOpenChange={(o) => { if (!o) setDialog(null) }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{dialog?.mode === 'create' ? 'Novo projeto' : 'Renomear projeto'}</DialogTitle>
          </DialogHeader>
          <input autoFocus
            className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm outline-none focus:border-indigo-400 focus:ring-1 focus:ring-indigo-100"
            placeholder="Nome do projeto…" value={nameInput}
            onChange={(e) => setNameInput(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter') confirmDialog() }} />
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialog(null)}>Cancelar</Button>
            <Button onClick={confirmDialog} className="bg-indigo-600 hover:bg-indigo-700 text-white">
              {dialog?.mode === 'create' ? 'Criar' : 'Salvar'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!deleteTarget} onOpenChange={(o) => { if (!o) setDeleteTarget(null) }}>
        <DialogContent>
          <DialogHeader><DialogTitle>Excluir projeto?</DialogTitle></DialogHeader>
          <p className="text-sm text-gray-600">
            O projeto e todas as suas leituras, matriz e mapa de lacunas serão removidos. Esta ação é irreversível.
          </p>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteTarget(null)}>Cancelar</Button>
            <Button variant="destructive" onClick={() => { if (deleteTarget) removeProjeto(deleteTarget); setDeleteTarget(null) }}>
              Excluir
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ToastContainer toasts={toasts} onDismiss={dismiss} />
    </div>
  )
}
