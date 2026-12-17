import { useEffect, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { ArrowLeft, BookOpenCheck, Loader2, Library, Search, Table2, Map as MapIcon, Check } from 'lucide-react'
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs'
import { ToastContainer } from '@/components/ui/toast'
import { useAuth } from '@/contexts/AuthContext'
import { useToast } from '@/hooks/useToast'
import { uploadAnexo } from '@/lib/storage'
import type { RefMeta } from '@/lib/referencias'
import type { Anexo, LitLeitura, LitProjeto } from '@/types'
import { updateRegistro } from '@/lib/projetosStore'
import { useLitProjetos, updateProjeto, onLitError } from './store'
import { LeiturasTab } from './tabs/LeiturasTab'
import { BuscaTab } from './tabs/BuscaTab'
import { MatrizTab } from './tabs/MatrizTab'
import { LacunasTab } from './tabs/LacunasTab'

export type ProjetoUpdate = (fn: (p: LitProjeto) => LitProjeto) => void
export type AttachFile = (file: File) => Promise<Anexo | undefined>

const TABS = [
  { id: 'leituras', label: 'Próximas Leituras', icon: Library },
  { id: 'busca', label: 'Busca de Referências', icon: Search },
  { id: 'matriz', label: 'Matriz de Literatura', icon: Table2 },
  { id: 'lacunas', label: 'Mapa de Lacunas', icon: MapIcon },
] as const

export function RevisaoLiteraturaProjeto() {
  const { projetoId = '' } = useParams()
  const [params, setParams] = useSearchParams()
  const tab = params.get('tab') ?? 'leituras'
  const { projetos, loading, saving } = useLitProjetos()
  const { isDemoMode } = useAuth()
  const { toasts, toast, dismiss } = useToast()
  const projeto = projetos.find((p) => p.id === projetoId)
  const [name, setName] = useState(projeto?.name ?? '')

  useEffect(() => onLitError((m) => toast({ title: m, variant: 'destructive' })), [toast])
  useEffect(() => { if (projeto) setName(projeto.name) }, [projeto?.id, projeto?.name]) // eslint-disable-line react-hooks/exhaustive-deps

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20 text-gray-400 text-sm gap-2">
        <Loader2 className="w-4 h-4 animate-spin" /> Carregando…
      </div>
    )
  }
  if (!projeto) {
    return (
      <div className="flex flex-col items-center justify-center py-20 gap-3 text-sm text-gray-500">
        Projeto não encontrado.
        <Link to="/revisoes-literatura" className="text-indigo-600 hover:underline">Voltar aos projetos</Link>
      </div>
    )
  }

  const update: ProjetoUpdate = (fn) => updateProjeto(projeto.id, fn, projeto.name)

  const attachFile: AttachFile = async (file) => {
    if (isDemoMode) {
      return { id: crypto.randomUUID(), name: file.name, size: file.size, type: file.type, path: '', url: URL.createObjectURL(file) }
    }
    try {
      // Prefixo evita colisão de nomes iguais na mesma pasta do repositório
      const unique = new File([file], `${Date.now().toString(36)}-${file.name}`, { type: file.type })
      return await uploadAnexo('revisoesliteratura', projeto.id, unique)
    } catch {
      toast({ title: 'Erro ao enviar o arquivo', variant: 'destructive' })
      return undefined
    }
  }

  const addLeitura = (meta: RefMeta, attachment?: Anexo) => {
    const now = new Date().toISOString()
    const nova: LitLeitura = {
      id: crypto.randomUUID(),
      order: 0,
      priority: 'normal',
      title: meta.title ?? 'Sem título',
      authors: meta.authors ?? [],
      year: meta.year, journal: meta.journal, volume: meta.volume, issue: meta.issue,
      pages: meta.pages, doi: meta.doi, url: meta.url,
      attachment,
      lido: false, starred: false,
      created_at: now, added_at: now,
    }
    update((p) => ({ ...p, leituras: [nova, ...p.leituras].map((l, i) => ({ ...l, order: i })) }))
  }

  return (
    <div className="flex flex-col h-full">
      <div className="px-6 pt-4 border-b border-gray-100 bg-white sticky top-0 z-10">
        <Link to="/revisoes-literatura" className="inline-flex items-center gap-1 text-xs text-gray-400 hover:text-indigo-600 mb-1">
          <ArrowLeft className="w-3 h-3" /> Revisões de Literatura
        </Link>
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-indigo-100 flex items-center justify-center flex-shrink-0">
            <BookOpenCheck className="w-4 h-4 text-indigo-600" />
          </div>
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            onBlur={() => { const n = name.trim(); if (n && n !== projeto.name) updateRegistro(projeto.id, { name: n }); else setName(projeto.name) }}
            onKeyDown={(e) => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur() }}
            className="flex-1 min-w-0 text-lg font-semibold text-gray-900 bg-transparent outline-none rounded px-1 -mx-1 hover:bg-gray-50 focus:bg-gray-50"
          />
          <span className="text-xs text-gray-400 flex items-center gap-1 flex-shrink-0">
            {saving.has(projeto.id)
              ? <><Loader2 className="w-3 h-3 animate-spin" /> Salvando…</>
              : !isDemoMode && <><Check className="w-3 h-3" /> Salvo</>}
          </span>
        </div>
        <Tabs value={tab} onValueChange={(v) => setParams({ tab: v }, { replace: true })}>
          <TabsList className="mt-3 mb-[-1px] bg-transparent p-0 h-auto gap-1 overflow-x-auto max-w-full justify-start">
            {TABS.map(({ id, label, icon: Icon }) => (
              <TabsTrigger key={id} value={id}
                className="gap-1.5 rounded-none border-b-2 border-transparent px-3 py-2 text-gray-500 data-[state=active]:border-indigo-600 data-[state=active]:text-indigo-700 data-[state=active]:shadow-none data-[state=active]:bg-transparent">
                <Icon className="w-3.5 h-3.5" /> {label}
                {id === 'leituras' && <span className="text-[10px] text-gray-400 tabular-nums">{projeto.leituras.length}</span>}
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>
      </div>

      <div className="flex-1 overflow-y-auto px-6 py-4">
        <Tabs value={tab}>
          <TabsContent value="leituras" className="mt-0">
            <LeiturasTab projeto={projeto} update={update} attachFile={attachFile}
              onGoToSearch={() => setParams({ tab: 'busca' }, { replace: true })} />
          </TabsContent>
          <TabsContent value="busca" forceMount className="mt-0 data-[state=inactive]:hidden">
            <BuscaTab projeto={projeto} addLeitura={addLeitura} attachFile={attachFile} />
          </TabsContent>
          <TabsContent value="matriz" className="mt-0">
            <MatrizTab projeto={projeto} update={update} />
          </TabsContent>
          <TabsContent value="lacunas" className="mt-0">
            <LacunasTab projeto={projeto} update={update} />
          </TabsContent>
        </Tabs>
      </div>

      <ToastContainer toasts={toasts} onDismiss={dismiss} />
    </div>
  )
}
