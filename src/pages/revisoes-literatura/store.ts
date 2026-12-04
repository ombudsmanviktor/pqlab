import { useEffect, useSyncExternalStore } from 'react'
import { useAuth } from '@/contexts/AuthContext'
import {
  loadLitProjetos, saveLitProjeto, deleteLitProjeto, migrateProximasLeituras,
} from '@/lib/storage'
import type { LitProjeto } from '@/types'
import { DEMO_PROJETOS, newProjeto } from './constants'

type State = {
  projetos: LitProjeto[]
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

export function onLitError(l: (msg: string) => void) {
  errorListeners.add(l)
  return () => { errorListeners.delete(l) }
}

async function load(key: string, demo: boolean) {
  loadedFor = key
  isDemo = demo
  set({ loading: true, error: null, projetos: [] })
  if (demo) {
    set({ projetos: structuredClone(DEMO_PROJETOS), loading: false })
    return
  }
  try {
    try {
      await migrateProximasLeituras()
    } catch (err) {
      console.error('[pqLAB] migração de Próximas Leituras falhou', err)
      reportError('Não foi possível migrar as Próximas Leituras — tentaremos novamente na próxima abertura')
    }
    const projetos = await loadLitProjetos()
    if (loadedFor === key) set({ projetos, loading: false })
  } catch {
    if (loadedFor === key) set({ loading: false, error: 'Erro ao carregar projetos' })
  }
}

async function persist(p: LitProjeto) {
  const prev = inFlight.get(p.id)
  if (prev) await prev.catch(() => {})
  const promise = saveLitProjeto(p)
    .catch(() => reportError('Erro ao salvar projeto'))
    .finally(() => {
      if (inFlight.get(p.id) === promise) inFlight.delete(p.id)
      const saving = new Set(state.saving); saving.delete(p.id); set({ saving })
    })
  inFlight.set(p.id, promise)
}

export function updateProjeto(id: string, fn: (p: LitProjeto) => LitProjeto) {
  const cur = state.projetos.find((p) => p.id === id)
  if (!cur) return
  const next = { ...fn(cur), updated_at: new Date().toISOString() }
  set({ projetos: state.projetos.map((p) => (p.id === id ? next : p)) })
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

export function createProjeto(name: string): LitProjeto {
  const p = newProjeto(name)
  set({ projetos: [p, ...state.projetos] })
  if (!isDemo) {
    set({ saving: new Set(state.saving).add(p.id) })
    persist(p)
  }
  return p
}

export async function removeProjeto(id: string) {
  const t = timers.get(id)
  if (t) { clearTimeout(t); timers.delete(id) }
  set({ projetos: state.projetos.filter((p) => p.id !== id) })
  if (isDemo) return
  await inFlight.get(id)?.catch(() => {})
  try { await deleteLitProjeto(id) }
  catch { reportError('Erro ao excluir projeto') }
}

export function useLitProjetos() {
  const { user, isDemoMode } = useAuth()
  const key = `${user?.id ?? 'anon'}:${isDemoMode}`
  useEffect(() => {
    if (user && loadedFor !== key) load(key, isDemoMode)
  }, [key, user, isDemoMode])
  return useSyncExternalStore(subscribe, () => state)
}

export function recentProjetos(projetos: LitProjeto[], n: number): LitProjeto[] {
  return [...projetos].sort((a, b) => b.updated_at.localeCompare(a.updated_at)).slice(0, n)
}
