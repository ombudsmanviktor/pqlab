import { useEffect, useMemo, useSyncExternalStore } from 'react'
import { useAuth } from '@/contexts/AuthContext'
import { loadDiario, saveDiarioEntry, deleteDiarioEntry } from '@/lib/storage'
import { adoptProjetos, registerPurger, useRegistro } from '@/lib/projetosStore'
import type { DiarioEntry, Projeto } from '@/types'

/** Entradas antigas (sem projeto) pertencem a este projeto, criado automaticamente. */
export const GERAL_ID = 'diario-geral'
export const entryProjeto = (e: DiarioEntry) => e.projetoId ?? GERAL_ID

export const DEMO_ENTRIES: DiarioEntry[] = [
  {
    id: '1', date: '2026-03-10', title: 'Visita ao arquivo histórico',
    content: '## Observações\n\nPrimeira visita ao arquivo. Encontrei documentos do século XIX relacionados à [[memória coletiva]] e à temática da pesquisa.\n\n- Caixa 14: cartas de 1887\n- Caixa 22: registros paroquiais\n\nRelação com [[arquivo histórico]] e [[identidade]] local.\n\n> "A memória é o tesouro e guardião de todas as coisas." — Cícero',
    attachments: [], created_at: '2026-03-10T10:00:00Z', updated_at: '2026-03-10T10:00:00Z',
  },
  {
    id: '2', date: '2026-03-05', title: 'Entrevista com informante #1',
    content: '## Perfil\n\nIdade: 72 anos. Natural de Campos dos Goytacazes.\n\n## Pontos principais\n\nFalou sobre as práticas da [[memória coletiva]] da comunidade nos anos 60. Importante: mencionar a questão da [[identidade]] e da terra.',
    attachments: [], created_at: '2026-03-05T14:30:00Z', updated_at: '2026-03-05T14:30:00Z',
  },
]

type State = { entries: DiarioEntry[]; loading: boolean }
let state: State = { entries: [], loading: true }
let loadedFor: string | null = null
let isDemo = false
const listeners = new Set<() => void>()
const errorListeners = new Set<(msg: string) => void>()

function set(patch: Partial<State>) { state = { ...state, ...patch }; listeners.forEach((l) => l()) }
const subscribe = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l) } }
const reportError = (msg: string) => errorListeners.forEach((l) => l(msg))
export function onDiarioError(l: (msg: string) => void) {
  errorListeners.add(l)
  return () => { errorListeners.delete(l) }
}

const sortEntries = (list: DiarioEntry[]) => [...list].sort((a, b) => b.date.localeCompare(a.date))

function adoptGeral(entries: DiarioEntry[]) {
  const legacy = entries.filter((e) => !e.projetoId)
  if (!legacy.length) return
  const first = legacy.reduce((m, e) => (e.created_at < m ? e.created_at : m), legacy[0].created_at)
  const last = legacy.reduce((m, e) => (e.updated_at > m ? e.updated_at : m), legacy[0].updated_at)
  adoptProjetos('diario', [{ id: GERAL_ID, name: 'Diário de Campo (geral)', description: 'Entradas criadas antes da organização por projetos.', created_at: first, updated_at: last }])
}

async function load(key: string, demo: boolean) {
  loadedFor = key; isDemo = demo
  set({ loading: true, entries: [] })
  if (demo) { const e = sortEntries(DEMO_ENTRIES); set({ entries: e, loading: false }); adoptGeral(e); return }
  try {
    const entries = await loadDiario()
    if (loadedFor === key) { set({ entries: sortEntries(entries), loading: false }); adoptGeral(entries) }
  } catch {
    if (loadedFor === key) { set({ loading: false }); reportError('Erro ao carregar o diário') }
  }
}

export async function saveEntry(entry: DiarioEntry): Promise<boolean> {
  if (!isDemo) {
    try { await saveDiarioEntry(entry) } catch (err) {
      reportError(`Erro ao salvar: ${err instanceof Error ? err.message : String(err)}`); return false
    }
  }
  const exists = state.entries.some((e) => e.id === entry.id)
  set({ entries: sortEntries(exists ? state.entries.map((e) => (e.id === entry.id ? entry : e)) : [entry, ...state.entries]) })
  return true
}

export async function removeEntry(id: string): Promise<boolean> {
  if (!isDemo) {
    try { await deleteDiarioEntry(id) } catch (err) {
      reportError(`Erro ao excluir: ${err instanceof Error ? err.message : String(err)}`); return false
    }
  }
  set({ entries: state.entries.filter((e) => e.id !== id) })
  return true
}

async function purge(projetoId: string) {
  const mine = state.entries.filter((e) => entryProjeto(e) === projetoId)
  if (!mine.length) return
  if (!isDemo) await Promise.all(mine.map((e) => deleteDiarioEntry(e.id)))
  set({ entries: state.entries.filter((e) => entryProjeto(e) !== projetoId) })
}
registerPurger('diario', purge)

export function useDiario() {
  const { user, isDemoMode } = useAuth()
  const key = `${user?.id ?? 'anon'}:${isDemoMode}`
  useEffect(() => { if (user && loadedFor !== key) load(key, isDemoMode) }, [key, user, isDemoMode])
  return useSyncExternalStore(subscribe, () => state)
}

/** Projetos do registro, com "atualizado em" levando em conta a última entrada. */
export function useDiarioProjetos(): { projetos: Projeto[]; entries: DiarioEntry[]; loading: boolean } {
  const reg = useRegistro()
  const d = useDiario()
  const projetos = useMemo(() => reg.projetos.map((p) => {
    const last = d.entries.filter((e) => entryProjeto(e) === p.id).reduce((m, e) => (e.updated_at > m ? e.updated_at : m), '')
    return last > p.updated_at ? { ...p, updated_at: last } : p
  }), [reg.projetos, d.entries])
  return { projetos, entries: d.entries, loading: reg.loading || d.loading }
}
