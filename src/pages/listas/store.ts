import { useEffect, useMemo, useSyncExternalStore } from 'react'
import { useAuth } from '@/contexts/AuthContext'
import { adoptProjetos, mergeProjetos, registerPurger, useRegistro, recentes } from '@/lib/projetosStore'
import {
  loadListaProjetos, saveListaProjeto, deleteListaProjeto, migrateListasSimples,
} from '@/lib/storage'
import type { ListaProjeto } from '@/types'
import { DEMO_PROJETOS, newListaProjeto } from './constants'

type State = {
  projetos: ListaProjeto[]
  loading: boolean
  saving: Set<string>
  error: string | null
}

let state: State = { projetos: [], loading: true, saving: new Set(), error: null }
let loadedFor: string | null = null
let isDemo = false
const listeners = new Set<() => void>()
const errorListeners = new Set<(msg: string) => void>()
const timers = new Map<string, ReturnType<typeof setTimeout>>()
const inFlight = new Map<string, Promise<void>>()

function set(patch: Partial<State>) {
  state = { ...state, ...patch }
  listeners.forEach((l) => l())
}

function reportError(msg: string) {
  errorListeners.forEach((l) => l(msg))
}

function subscribe(l: () => void) {
  listeners.add(l)
  return () => { listeners.delete(l) }
}

export function onListaError(l: (msg: string) => void) {
  errorListeners.add(l)
  return () => { errorListeners.delete(l) }
}

async function load(key: string, demo: boolean) {
  loadedFor = key
  isDemo = demo
  set({ loading: true, error: null, projetos: [] })
  if (demo) {
    const demoDocs = structuredClone(DEMO_PROJETOS)
    set({ projetos: demoDocs, loading: false })
    adoptProjetos('listas', demoDocs)
    return
  }
  try {
    try {
      await migrateListasSimples()
    } catch (err) {
      console.error('[pqLAB] migração de Listas e Memorandos falhou', err)
      reportError('Não foi possível migrar as Listas e Memorandos — tentaremos novamente na próxima abertura')
    }
    const projetos = await loadListaProjetos()
    if (loadedFor === key) { set({ projetos, loading: false }); adoptProjetos('listas', projetos) }
  } catch {
    if (loadedFor === key) set({ loading: false, error: 'Erro ao carregar projetos' })
  }
}

async function persist(p: ListaProjeto) {
  const prev = inFlight.get(p.id)
  if (prev) await prev.catch(() => {})
  const promise = saveListaProjeto(p)
    .catch(() => reportError('Erro ao salvar projeto'))
    .finally(() => {
      if (inFlight.get(p.id) === promise) inFlight.delete(p.id)
      const saving = new Set(state.saving); saving.delete(p.id); set({ saving })
    })
  inFlight.set(p.id, promise)
}

/** Edita o conteúdo do projeto neste módulo; cria o conteúdo vazio na primeira edição. */
export function updateProjeto(id: string, fn: (p: ListaProjeto) => ListaProjeto, name = 'Projeto') {
  const existing = state.projetos.find((p) => p.id === id)
  const cur = existing ?? { ...newListaProjeto(name), id }
  const next = { ...fn(cur), updated_at: new Date().toISOString() }
  set({ projetos: existing ? state.projetos.map((p) => (p.id === id ? next : p)) : [...state.projetos, next] })
  if (isDemo) return
  set({ saving: new Set(state.saving).add(id) })
  const t = timers.get(id)
  if (t) clearTimeout(t)
  timers.set(id, setTimeout(() => {
    timers.delete(id)
    const latest = state.projetos.find((p) => p.id === id)
    if (latest) persist(latest)
  }, 1200))
}

async function purge(id: string) {
  const t = timers.get(id)
  if (t) { clearTimeout(t); timers.delete(id) }
  const had = state.projetos.some((p) => p.id === id)
  set({ projetos: state.projetos.filter((p) => p.id !== id) })
  if (isDemo || !had) return
  await inFlight.get(id)?.catch(() => {})
  await deleteListaProjeto(id)
}
registerPurger('listas', purge)

export function useListaProjetos() {
  const { user, isDemoMode } = useAuth()
  const reg = useRegistro()
  const key = `${user?.id ?? 'anon'}:${isDemoMode}`
  useEffect(() => {
    if (user && loadedFor !== key) load(key, isDemoMode)
  }, [key, user, isDemoMode])
  const st = useSyncExternalStore(subscribe, () => state)
  const projetos = useMemo(
    () => mergeProjetos(st.projetos, reg.projetos, (r) => ({ ...newListaProjeto(r.name), id: r.id })),
    [st.projetos, reg.projetos],
  )
  return { projetos, loading: st.loading || reg.loading, saving: st.saving, error: st.error ?? reg.error }
}

export const recentProjetos = recentes
