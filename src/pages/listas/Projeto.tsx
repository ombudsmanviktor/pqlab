import { useEffect, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { ArrowLeft, List, Loader2, Check, LayoutGrid } from 'lucide-react'
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs'
import { ToastContainer } from '@/components/ui/toast'
import { useAuth } from '@/contexts/AuthContext'
import { useToast } from '@/hooks/useToast'
import { updateRegistro, onProjetosError } from '@/lib/projetosStore'
import type { ListaProjeto } from '@/types'
import { useListaProjetos, updateProjeto, onListaError } from './store'
import { useListaWikiLinks } from './wiki'
import { ListaTab } from './tabs/ListaTab'
import { CanvaTab } from './tabs/CanvaTab'

const TABS = [
  { id: 'lista', label: 'Lista', icon: List },
  { id: 'canva', label: 'Canva', icon: LayoutGrid },
] as const

export function ListaProjetoPage() {
  const { projetoId = '' } = useParams()
  const [params, setParams] = useSearchParams()
  const tab = params.get('tab') ?? 'lista'
  const { projetos, loading, saving } = useListaProjetos()
  const { isDemoMode } = useAuth()
  const { toasts, toast, dismiss } = useToast()
  const projeto = projetos.find((p) => p.id === projetoId)
  const [name, setName] = useState(projeto?.name ?? '')
  useListaWikiLinks(projetos)

  useEffect(() => onListaError((m) => toast({ title: m, variant: 'destructive' })), [toast])
  useEffect(() => onProjetosError((m) => toast({ title: m, variant: 'destructive' })), [toast])
  useEffect(() => { if (projeto) setName(projeto.name) }, [projeto?.id, projeto?.name]) // eslint-disable-line react-hooks/exhaustive-deps

  if (loading) return <div className="flex items-center justify-center py-20 text-gray-400 text-sm gap-2"><Loader2 className="w-4 h-4 animate-spin" /> Carregando…</div>
  if (!projeto) {
    return (
      <div className="flex flex-col items-center justify-center py-20 gap-3 text-sm text-gray-500">
        Projeto não encontrado.
        <Link to="/listas" className="text-orange-600 hover:underline">Voltar aos projetos</Link>
      </div>
    )
  }

  const update = (fn: (p: ListaProjeto) => ListaProjeto) => updateProjeto(projeto.id, fn, projeto.name)

  return (
    <div className="flex flex-col h-full">
      <div className="px-6 pt-4 border-b border-gray-100 bg-white sticky top-0 z-10">
        <Link to="/listas" className="inline-flex items-center gap-1 text-xs text-gray-400 hover:text-orange-600 mb-1">
          <ArrowLeft className="w-3 h-3" /> Listas e Memorandos
        </Link>
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-orange-100 flex items-center justify-center flex-shrink-0"><List className="w-4 h-4 text-orange-600" /></div>
          <input value={name} onChange={(e) => setName(e.target.value)}
            onBlur={() => { const n = name.trim(); if (n && n !== projeto.name) updateRegistro(projeto.id, { name: n }); else setName(projeto.name) }}
            onKeyDown={(e) => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur() }}
            className="flex-1 min-w-0 text-lg font-semibold text-gray-900 bg-transparent outline-none rounded px-1 -mx-1 hover:bg-gray-50 focus:bg-gray-50" />
          <span className="text-xs text-gray-400 flex items-center gap-1 flex-shrink-0">
            {saving.has(projeto.id) ? <><Loader2 className="w-3 h-3 animate-spin" /> Salvando…</> : !isDemoMode && <><Check className="w-3 h-3" /> Salvo</>}
          </span>
        </div>
        <Tabs value={tab} onValueChange={(v) => setParams({ tab: v }, { replace: true })}>
          <TabsList className="mt-3 mb-[-1px] bg-transparent p-0 h-auto gap-1 justify-start">
            {TABS.map(({ id, label, icon: Icon }) => (
              <TabsTrigger key={id} value={id}
                className="gap-1.5 rounded-none border-b-2 border-transparent px-3 py-2 text-gray-500 data-[state=active]:border-orange-500 data-[state=active]:text-orange-700 data-[state=active]:shadow-none data-[state=active]:bg-transparent">
                <Icon className="w-3.5 h-3.5" /> {label}
                <span className="text-[10px] text-gray-400 tabular-nums">{id === 'lista' ? projeto.lista.items.length : projeto.canva.items.length}</span>
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>
      </div>
      <div className="flex-1 overflow-y-auto px-6 py-4">
        <Tabs value={tab}>
          <TabsContent value="lista" forceMount className="mt-0 data-[state=inactive]:hidden"><ListaTab projeto={projeto} update={update} /></TabsContent>
          <TabsContent value="canva" forceMount className="mt-0 data-[state=inactive]:hidden"><CanvaTab projeto={projeto} update={update} /></TabsContent>
        </Tabs>
      </div>
      <ToastContainer toasts={toasts} onDismiss={dismiss} />
    </div>
  )
}
