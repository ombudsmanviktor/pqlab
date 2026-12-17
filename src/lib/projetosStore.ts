import { useEffect, useSyncExternalStore } from 'react'
import { useAuth } from '@/contexts/AuthContext'
import { loadRegistroProjetos, saveRegistroProjeto, deleteRegistroProjeto } from '@/lib/storage'
import type { Projeto, ProjetoHidden, ProjetoModulo } from '@/types'

/**
 * Registro único de projetos, compartilhado por Diário de Campo, Revisões de
 * Literatura e Listas e Memorandos. Cada módulo guarda seu conteúdo em arquivos
 * próprios com o mesmo id; aqui ficam nome, descrição, favorito, arquivamento e
 * a visibilidade por módulo.
 */

type State = { projetos: Projeto[]; loading: boolean; error: string | null }

let state: State = { projetos: [], loading: true, error: null }
let loadedFor: string | null = null
let isDemo = false
let readyResolve: () => void = () => {}
let ready: Promise<void> = new Promise((r) => { readyResolve = r })
const listeners = new Set<() => void>()
const errorListeners = new Set<(msg: string) => void>()
const purgers = new Map<ProjetoModulo, (id: string) => Promise<void>>()

export const MODULOS: { id: ProjetoModulo; label: string }[] = [
  { id: 'diario', label: 'Diário de Campo' },
  { id: 'literatura', label: 'Revisões de Literatura' },
  { id: 'listas', label: 'Listas e Memorandos' },
]

function set(patch: Partial<State>) {
  state = { ...state, ...patch }
  listeners.forEach((l) => l())
}
const subscribe = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l) } }
const reportError = (msg: string) => errorListeners.forEach((l) => l(msg))

export function onProjetosError(l: (msg: string) => void) {
  errorListeners.add(l)
  return () => { errorListeners.delete(l) }
}

/** Cada módulo registra como apagar seu próprio conteúdo de um projeto. */
export function registerPurger(modulo: ProjetoModulo, fn: (id: string) => Promise<void>) {
  purgers.set(modulo, fn)
}

async function load(key: string, demo: boolean) {
  loadedFor = key
  isDemo = demo
  ready = new Promise((r) => { readyResolve = r })
  set({ loading: true, error: null, projetos: [] })
  if (demo) { set({ loading: false }); readyResolve(); return }
  try {
    const projetos = await loadRegistroProjetos()
    if (loadedFor === key) set({ projetos, loading: false })
  } catch {
    if (loadedFor === key) set({ loading: false, error: 'Erro ao carregar projetos' })
  } finally {
    readyResolve()
  }
}

// A API de conteúdo do GitHub rejeita commits simultâneos na mesma branch (409/422),
// então todas as gravações do registro entram numa única fila, com novas tentativas.
let queue: Promise<void> = Promise.resolve()
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms))

function persist(p: Projeto) {
  if (isDemo) return
  const latest = () => state.projetos.find((x) => x.id === p.id) ?? p
  queue = queue.then(async () => {
    for (let attempt = 0; attempt < 4; attempt++) {
      try { await saveRegistroProjeto(latest()); return } catch {
        if (attempt === 3) { reportError('Erro ao salvar projeto'); return }
        await wait(600 * (attempt + 1))
      }
    }
  })
}

export function createRegistro(name: string, description?: string): Projeto {
  const now = new Date().toISOString()
  const p: Projeto = { id: crypto.randomUUID(), name: name.trim() || 'Novo projeto', description: description?.trim() || undefined, created_at: now, updated_at: now }
  set({ projetos: [p, ...state.projetos] })
  persist(p)
  return p
}

export function updateRegistro(id: string, patch: Partial<Omit<Projeto, 'id'>>) {
  const cur = state.projetos.find((p) => p.id === id)
  if (!cur) return
  const next = { ...cur, ...patch, updated_at: new Date().toISOString() }
  set({ projetos: state.projetos.map((p) => (p.id === id ? next : p)) })
  persist(next)
}

export function setHidden(id: string, modulo: ProjetoModulo, hidden: boolean) {
  const cur = state.projetos.find((p) => p.id === id)
  if (!cur) return
  const h: ProjetoHidden = { ...cur.hidden, [modulo]: hidden }
  updateRegistro(id, { hidden: h })
}

export const setArchived = (id: string, archived: boolean) => updateRegistro(id, { archived })

/** Remove o projeto em todos os módulos (registro + conteúdo). */
export async function removeRegistro(id: string) {
  set({ projetos: state.projetos.filter((p) => p.id !== id) })
  if (isDemo) { await Promise.all([...purgers.values()].map((fn) => fn(id))); return }
  try {
    await queue
    await Promise.all([...purgers.values()].map((fn) => fn(id)))
    await deleteRegistroProjeto(id)
  } catch {
    reportError('Erro ao excluir projeto')
  }
}

type Adoptable = Pick<Projeto, 'id' | 'name' | 'description' | 'starred' | 'created_at' | 'updated_at'>

/**
 * Projetos que já existem em um módulo mas ainda não estão no registro (dados
 * antigos) são adotados automaticamente: nada se perde. Nos demais módulos eles
 * começam ocultos, para que cada área continue parecendo como antes; o usuário
 * pode torná-los visíveis quando quiser.
 */
export async function adoptProjetos(modulo: ProjetoModulo, docs: Adoptable[]) {
  await ready
  const known = new Set(state.projetos.map((p) => p.id))
  const fresh = docs.filter((d) => !known.has(d.id))
  if (!fresh.length) return
  const hidden: ProjetoHidden = Object.fromEntries(MODULOS.filter((m) => m.id !== modulo).map((m) => [m.id, true]))
  const adotados: Projeto[] = fresh.map((d) => ({
    id: d.id, name: d.name, description: d.description, starred: d.starred,
    hidden: { ...hidden }, created_at: d.created_at, updated_at: d.updated_at,
  }))
  set({ projetos: [...state.projetos, ...adotados.filter((a) => !state.projetos.some((p) => p.id === a.id))] })
  adotados.forEach(persist)
}

export function useRegistro(): State {
  const { user, isDemoMode } = useAuth()
  const key = `${user?.id ?? 'anon'}:${isDemoMode}`
  useEffect(() => {
    if (user && loadedFor !== key) load(key, isDemoMode)
  }, [key, user, isDemoMode])
  return useSyncExternalStore(subscribe, () => state)
}

// ─── Helpers ──────────────────────────────────────────────────────────────

export const isVisibleIn = (p: { archived?: boolean; hidden?: ProjetoHidden }, m: ProjetoModulo) => !p.archived && !p.hidden?.[m]
export const isHiddenIn = (p: { archived?: boolean; hidden?: ProjetoHidden }, m: ProjetoModulo) => !p.archived && !!p.hidden?.[m]

type Mergeable = { id: string; name: string; description?: string; starred?: boolean; archived?: boolean; hidden?: ProjetoHidden; created_at: string; updated_at: string }

/** Junta o registro com o conteúdo do módulo; projetos sem conteúdo ainda ganham um projeto vazio. */
export function mergeProjetos<T extends Mergeable>(docs: T[], registro: Projeto[], empty: (r: Projeto) => T): T[] {
  const byId = new Map(docs.map((d) => [d.id, d]))
  return registro.map((r) => {
    const d = byId.get(r.id)
    const base = d ?? empty(r)
    return {
      ...base, name: r.name, description: r.description, starred: r.starred,
      archived: r.archived, hidden: r.hidden, created_at: r.created_at,
      updated_at: d && d.updated_at > r.updated_at ? d.updated_at : r.updated_at,
    }
  })
}

export function recentes<T extends { updated_at: string }>(list: T[], n: number): T[] {
  return [...list].sort((a, b) => b.updated_at.localeCompare(a.updated_at)).slice(0, n)
}
