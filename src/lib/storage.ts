// ─── GitHub-backed YAML storage for pqLAB ────────────────────────────────
// Folder structure:
//   data/diario/{id}.yaml
//   data/bookmarks/{id}.yaml
//   data/rssfeeds/{id}.yaml
//   data/fichamentos/{id}.yaml
//   data/planos/{id}.yaml
//   data/listas/{id}.yaml
//   data/revisoes/{id}.yaml
//   data/proximasleituras/{id}.yaml  (legado; migrado para revisoesliteratura)
//   data/revisoesliteratura/{id}.yaml
//   data/listasprojetos/{id}.yaml  (projetos de Listas e Memorandos)
//   data/listassimples/{id}.yaml   (legado; migrado para listasprojetos)
//   attachments/{module}/{id}/{filename}

import { load as yamlLoad, dump as yamlDump } from 'js-yaml'
import {
  getGitHubConfig,
  listDirectory,
  readFile,
  writeTextFile,
  writeBinaryFile,
  deleteFile as ghDeleteFile,
  decodeContent,
  getRawUrl,
} from './github'
import type {
  DiarioEntry,
  Bookmark,
  RssFeed,
  Fichamento,
  Plano,
  Lista,
  ListaSimples,
  ListaSimpleItem,
  Revisao,
  Anexo,
  Submissao,
  SubmissaoEvento,
  ProximasLeituras,
  ProximasLeiturasItem,
  LitProjeto,
  Projeto,
  LitLeitura,
  ListaProjeto,
} from '@/types'

// ─── SHA cache ────────────────────────────────────────────────────────────

const shaCache = new Map<string, string>()

function cfg() {
  const c = getGitHubConfig()
  if (!c) throw new Error('GitHub não configurado')
  return c
}

// ─── Anexo helpers ────────────────────────────────────────────────────────

type StoredAnexo = { id: string; name: string; size: number; type: string; path: string }

function storedToAnexo(sa: StoredAnexo): Anexo {
  return { ...sa, url: getRawUrl(cfg(), sa.path) }
}

function anexoToStored(a: Anexo): StoredAnexo {
  return { id: a.id, name: a.name, size: a.size, type: a.type, path: a.path }
}

// ─── YAML helpers ─────────────────────────────────────────────────────────

async function readYaml<T>(filePath: string): Promise<T> {
  const { content, sha, encoding } = await readFile(cfg(), filePath)
  shaCache.set(filePath, sha)
  const text = encoding === 'base64' ? decodeContent(content) : content
  return yamlLoad(text) as T
}

async function writeYaml<T extends object>(filePath: string, data: T, msg: string): Promise<void> {
  const text = yamlDump(data, { indent: 2, lineWidth: -1, skipInvalid: true })
  let sha = shaCache.get(filePath)
  if (!sha) {
    // SHA not in cache (e.g. page was reloaded) — check if file already exists on GitHub.
    // Without the correct SHA, GitHub returns 422 for updates.
    try {
      const existing = await readFile(cfg(), filePath)
      sha = existing.sha
      shaCache.set(filePath, sha)
    } catch {
      // File doesn't exist yet — create mode (sha stays undefined)
    }
  }
  try {
    const result = await writeTextFile(cfg(), filePath, text, msg, sha)
    shaCache.set(filePath, result.content.sha)
  } catch (err: unknown) {
    // GitHub 422: SHA conflict (file was modified externally or cache is stale).
    // Fetch the real current SHA and retry once.
    const msg422 = err instanceof Error ? err.message : String(err)
    if (msg422.includes('but expected') || msg422.includes('SHA') || msg422.includes('422') || msg422.includes('does not match')) {
      const fresh = await readFile(cfg(), filePath)
      shaCache.set(filePath, fresh.sha)
      const result = await writeTextFile(cfg(), filePath, text, msg, fresh.sha)
      shaCache.set(filePath, result.content.sha)
    } else {
      throw err
    }
  }
}

async function deleteYaml(filePath: string, msg: string): Promise<void> {
  let sha = shaCache.get(filePath)
  if (!sha) {
    const { sha: s } = await readFile(cfg(), filePath)
    sha = s
  }
  await ghDeleteFile(cfg(), filePath, sha, msg)
  shaCache.delete(filePath)
}

async function listYamls(dirPath: string): Promise<string[]> {
  const entries = await listDirectory(cfg(), dirPath)
  return entries
    .filter((e) => e.type === 'file' && e.name.endsWith('.yaml'))
    .map((e) => e.path)
}

// ─── File attachment upload ───────────────────────────────────────────────

export async function uploadAnexo(
  module: string,
  entityId: string,
  file: File
): Promise<Anexo> {
  const c = cfg()
  const filePath = `attachments/${module}/${entityId}/${file.name}`
  const result = await writeBinaryFile(c, filePath, file, `Upload ${file.name}`)
  shaCache.set(filePath, result.content.sha)
  return {
    id: crypto.randomUUID(),
    name: file.name,
    size: file.size,
    type: file.type,
    path: filePath,
    url: getRawUrl(c, filePath),
  }
}

// ─── DIÁRIO DE CAMPO ──────────────────────────────────────────────────────

type StoredDiario = Omit<DiarioEntry, 'attachments'> & {
  attachments: StoredAnexo[]
}

export async function loadDiario(): Promise<DiarioEntry[]> {
  const files = await listYamls('data/diario')
  const docs = await Promise.all(files.map((f) => readYaml<StoredDiario>(f)))
  return docs
    .map((d) => ({ ...d, attachments: (d.attachments ?? []).map(storedToAnexo) }))
    .sort((a, b) => b.date.localeCompare(a.date))
}

export async function saveDiarioEntry(entry: DiarioEntry): Promise<void> {
  const doc: StoredDiario = {
    ...entry,
    updated_at: new Date().toISOString(),
    attachments: entry.attachments.map(anexoToStored),
  }
  await writeYaml(`data/diario/${entry.id}.yaml`, doc, `Update diario ${entry.id}`)
}

export async function deleteDiarioEntry(id: string): Promise<void> {
  await deleteYaml(`data/diario/${id}.yaml`, `Delete diario ${id}`)
}

// ─── BOOKMARKS ────────────────────────────────────────────────────────────

type StoredBookmark = Omit<Bookmark, 'attachments'> & {
  attachments: StoredAnexo[]
}

export async function loadBookmarks(): Promise<Bookmark[]> {
  const files = await listYamls('data/bookmarks')
  const docs = await Promise.all(files.map((f) => readYaml<StoredBookmark>(f)))
  return docs
    .map((d) => ({ ...d, attachments: (d.attachments ?? []).map(storedToAnexo) }))
    .sort((a, b) => b.created_at.localeCompare(a.created_at))
}

export async function saveBookmark(bookmark: Bookmark): Promise<void> {
  const doc: StoredBookmark = {
    ...bookmark,
    updated_at: new Date().toISOString(),
    attachments: bookmark.attachments.map(anexoToStored),
  }
  await writeYaml(`data/bookmarks/${bookmark.id}.yaml`, doc, `Update bookmark ${bookmark.id}`)
}

export async function deleteBookmark(id: string): Promise<void> {
  await deleteYaml(`data/bookmarks/${id}.yaml`, `Delete bookmark ${id}`)
}

// ─── RSS FEEDS ────────────────────────────────────────────────────────────

export async function loadRssFeeds(): Promise<RssFeed[]> {
  const files = await listYamls('data/rssfeeds')
  const docs = await Promise.all(files.map((f) => readYaml<RssFeed>(f)))
  return docs.sort((a, b) => b.created_at.localeCompare(a.created_at))
}

export async function saveRssFeed(feed: RssFeed): Promise<void> {
  await writeYaml(`data/rssfeeds/${feed.id}.yaml`, feed, `Update rssfeed ${feed.id}`)
}

export async function deleteRssFeed(id: string): Promise<void> {
  await deleteYaml(`data/rssfeeds/${id}.yaml`, `Delete rssfeed ${id}`)
}

// ─── FICHAMENTOS ──────────────────────────────────────────────────────────

type StoredFichamento = Omit<Fichamento, 'attachment'> & {
  attachment?: StoredAnexo
}

export async function loadFichamentos(): Promise<Fichamento[]> {
  const files = await listYamls('data/fichamentos')
  const docs = await Promise.all(files.map((f) => readYaml<StoredFichamento>(f)))
  return docs
    .map((d) => ({
      ...d,
      attachment: d.attachment ? storedToAnexo(d.attachment) : undefined,
      subEntries: d.subEntries ?? [],
      authors: d.authors ?? [],
    }))
    .sort((a, b) => b.created_at.localeCompare(a.created_at))
}

export async function saveFichamento(f: Fichamento): Promise<void> {
  const doc: StoredFichamento = {
    ...f,
    updated_at: new Date().toISOString(),
    attachment: f.attachment ? anexoToStored(f.attachment) : undefined,
  }
  await writeYaml(`data/fichamentos/${f.id}.yaml`, doc, `Update fichamento ${f.id}`)
}

export async function deleteFichamento(id: string): Promise<void> {
  await deleteYaml(`data/fichamentos/${id}.yaml`, `Delete fichamento ${id}`)
}

// ─── PLANOS ───────────────────────────────────────────────────────────────

export async function loadPlanos(): Promise<Plano[]> {
  const files = await listYamls('data/planos')
  const docs = await Promise.all(files.map((f) => readYaml<Plano>(f)))
  return docs
    .map((p) => ({
      ...p,
      modulos: p.modulos ?? [],
      aulas: p.aulas ?? [],
      professores: p.professores ?? [],
      recursos: p.recursos ?? [],
    }))
    .sort((a, b) => b.created_at.localeCompare(a.created_at))
}

export async function savePlano(p: Plano): Promise<void> {
  const doc = { ...p, updated_at: new Date().toISOString() }
  await writeYaml(`data/planos/${p.id}.yaml`, doc, `Update plano ${p.id}`)
}

export async function deletePlano(id: string): Promise<void> {
  await deleteYaml(`data/planos/${id}.yaml`, `Delete plano ${id}`)
}

// ─── LISTAS ───────────────────────────────────────────────────────────────

type StoredListaItem = Omit<import('@/types').ListaItem, 'attachment'> & {
  attachment?: StoredAnexo
}

type StoredLista = Omit<Lista, 'items'> & {
  items: StoredListaItem[]
}

export async function loadListas(): Promise<Lista[]> {
  const files = await listYamls('data/listas')
  const docs = await Promise.all(files.map((f) => readYaml<StoredLista>(f)))
  return docs
    .map((l) => ({
      ...l,
      grupos: l.grupos ?? [],
      items: (l.items ?? []).map((item) => ({
        ...item,
        attachment: item.attachment ? storedToAnexo(item.attachment) : undefined,
      })),
    }))
    .sort((a, b) => b.created_at.localeCompare(a.created_at))
}

export async function saveLista(lista: Lista): Promise<void> {
  const doc: StoredLista = {
    ...lista,
    updated_at: new Date().toISOString(),
    items: lista.items.map((item) => ({
      ...item,
      attachment: item.attachment ? anexoToStored(item.attachment) : undefined,
    })),
  }
  await writeYaml(`data/listas/${lista.id}.yaml`, doc, `Update lista ${lista.id}`)
}

export async function deleteLista(id: string): Promise<void> {
  await deleteYaml(`data/listas/${id}.yaml`, `Delete lista ${id}`)
}

// ─── LISTAS SIMPLES ───────────────────────────────────────────────────────

type StoredListaSimpleItem = ListaSimpleItem  // no attachment to strip

type StoredListaSimples = Omit<ListaSimples, 'items'> & {
  items: StoredListaSimpleItem[]
}

export async function loadListasSimples(): Promise<ListaSimples[]> {
  const files = await listYamls('data/listassimples')
  const docs = await Promise.all(files.map((f) => readYaml<StoredListaSimples>(f)))
  return docs
    .map((l) => ({
      ...l,
      grupos: l.grupos ?? [],
      items: l.items ?? [],
    }))
    .sort((a, b) => b.created_at.localeCompare(a.created_at))
}

export async function saveListaSimples(lista: ListaSimples): Promise<void> {
  const doc: StoredListaSimples = {
    ...lista,
    updated_at: new Date().toISOString(),
    items: lista.items,
  }
  await writeYaml(`data/listassimples/${lista.id}.yaml`, doc, `Update listasimples ${lista.id}`)
}

export async function deleteListaSimples(id: string): Promise<void> {
  await deleteYaml(`data/listassimples/${id}.yaml`, `Delete listasimples ${id}`)
}

// ─── REVISÕES ─────────────────────────────────────────────────────────────

export async function loadRevisoes(): Promise<Revisao[]> {
  const files = await listYamls('data/revisoes')
  if (files.length === 0) return []
  const results = await Promise.allSettled(files.map((f) => readYaml<Revisao>(f)))
  const failed = results.filter((r): r is PromiseRejectedResult => r.status === 'rejected')
  if (failed.length > 0) {
    console.error(`[loadRevisoes] ${failed.length}/${files.length} arquivo(s) falharam ao carregar:`,
      failed.map((r) => r.reason))
  }
  if (failed.length === files.length) {
    // Every single file failed — surface the first error instead of returning empty silently
    throw failed[0].reason
  }
  return results
    .filter((r): r is PromiseFulfilledResult<Revisao> =>
      r.status === 'fulfilled' &&
      r.value != null &&
      typeof (r.value as unknown as Record<string, unknown>).created_at === 'string'
    )
    .map((r) => r.value)
    .sort((a, b) => (b.created_at ?? '').localeCompare(a.created_at ?? ''))
}

export async function saveRevisao(r: Revisao): Promise<void> {
  const doc = { ...r, updated_at: new Date().toISOString() }
  await writeYaml(`data/revisoes/${r.id}.yaml`, doc, `Update revisao ${r.id}`)
}

export async function deleteRevisao(id: string): Promise<void> {
  await deleteYaml(`data/revisoes/${id}.yaml`, `Delete revisao ${id}`)
}

// ─── SUBMISSÕES ───────────────────────────────────────────────────────────

type StoredEvento = {
  id: string
  tipo: string
  descricao?: string
  data?: string
  revista?: string
  created_at: string
}

type StoredSubmissao = Omit<Submissao, 'user_id'> & {
  eventos: StoredEvento[]
}

const GH_USER_SUB = 'github-user'

export async function loadSubmissaoOrder(): Promise<Record<string, string[]>> {
  try {
    const result = await readYaml<Record<string, string[]>>('data/submissoes/_order.yaml')
    return result ?? {}
  } catch {
    return {}
  }
}

export async function saveSubmissaoOrder(order: Record<string, string[]>): Promise<void> {
  await writeYaml('data/submissoes/_order.yaml', order, 'Update submissao column order')
}

export async function loadSubmissoes(): Promise<{
  submissoes: Submissao[]
  eventos: SubmissaoEvento[]
}> {
  const files = (await listYamls('data/submissoes')).filter(f => !f.includes('_order'))
  const docs = await Promise.all(files.map((f) => readYaml<StoredSubmissao>(f)))

  const submissoes: Submissao[] = []
  const eventos: SubmissaoEvento[] = []

  for (const doc of docs) {
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const { eventos: _e, ...rest } = doc
    submissoes.push({ ...rest, user_id: GH_USER_SUB })
    for (const e of doc.eventos ?? []) {
      eventos.push({ ...e, user_id: GH_USER_SUB, submissao_id: doc.id })
    }
  }

  return { submissoes, eventos }
}

export async function saveSubmissaoFile(
  submissao: Submissao,
  allEventos: SubmissaoEvento[]
): Promise<void> {
  const myEventos = allEventos.filter((e) => e.submissao_id === submissao.id)
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { user_id: _u, ...rest } = submissao
  const doc: StoredSubmissao = {
    ...rest,
    updated_at: new Date().toISOString(),
    eventos: myEventos.map((e) => ({
      id: e.id,
      tipo: e.tipo,
      descricao: e.descricao,
      data: e.data,
      revista: e.revista,
      created_at: e.created_at,
    })),
  }
  await writeYaml(
    `data/submissoes/${submissao.id}.yaml`,
    doc,
    `Update submissao ${submissao.id}`
  )
}

export async function deleteSubmissaoFile(id: string): Promise<void> {
  await deleteYaml(`data/submissoes/${id}.yaml`, `Delete submissao ${id}`)
}

// ─── PRÓXIMAS LEITURAS (legado — lido apenas pela migração) ──────────────

type StoredProximasLeiturasItem = Omit<ProximasLeiturasItem, 'attachment'> & {
  attachment?: StoredAnexo
}

type StoredProximasLeituras = Omit<ProximasLeituras, 'items'> & {
  items: StoredProximasLeiturasItem[]
}

// ─── REVISÕES DE LITERATURA ───────────────────────────────────────────────

const LIT_DIR = 'data/revisoesliteratura'
const LIT_MARKER = `${LIT_DIR}/_migration.yaml`

type StoredLitLeitura = Omit<LitLeitura, 'attachment'> & { attachment?: StoredAnexo }
type StoredLitProjeto = Omit<LitProjeto, 'leituras'> & { leituras: StoredLitLeitura[] }

function normalizeProjeto(p: StoredLitProjeto): LitProjeto {
  return {
    ...p,
    created_at: p.created_at ?? '',
    updated_at: p.updated_at ?? p.created_at ?? '',
    pastas: p.pastas ?? [],
    matrizColunas: p.matrizColunas ?? [],
    lacunaTipos: p.lacunaTipos ?? [],
    lacunas: p.lacunas ?? [],
    leituras: (p.leituras ?? []).map((l) => ({
      ...l,
      authors: l.authors ?? [],
      created_at: l.created_at ?? '',
      attachment: l.attachment ? storedToAnexo(l.attachment) : undefined,
    })),
  }
}

export async function loadLitProjetos(): Promise<LitProjeto[]> {
  const files = (await listYamls(LIT_DIR)).filter((f) => !f.split('/').pop()!.startsWith('_'))
  if (files.length === 0) return []
  const results = await Promise.allSettled(files.map((f) => readYaml<StoredLitProjeto>(f)))
  return results
    .filter((r): r is PromiseFulfilledResult<StoredLitProjeto> => r.status === 'fulfilled' && !!r.value)
    .map((r) => normalizeProjeto(r.value))
    .sort((a, b) => b.updated_at.localeCompare(a.updated_at))
}

function projetoToStored(p: LitProjeto): StoredLitProjeto {
  return {
    ...p,
    leituras: p.leituras.map((l) => ({
      ...l,
      attachment: l.attachment ? anexoToStored(l.attachment) : undefined,
    })),
  }
}

export async function saveLitProjeto(p: LitProjeto): Promise<void> {
  await writeYaml(`${LIT_DIR}/${p.id}.yaml`, projetoToStored(p), `Update revisaoliteratura ${p.id}`)
}

export async function deleteLitProjeto(id: string): Promise<void> {
  await deleteYaml(`${LIT_DIR}/${id}.yaml`, `Delete revisaoliteratura ${id}`)
}

export function listaToProjeto(lista: StoredProximasLeituras): StoredLitProjeto {
  return {
    id: lista.id,
    name: lista.name,
    order: lista.order,
    pastas: [],
    leituras: (lista.items ?? []).map((it) => ({
      ...it,
      lido: false,
      starred: false,
      added_at: it.created_at,
    })),
    matrizColunas: [],
    lacunaTipos: [],
    lacunas: [],
    migratedFrom: `data/proximasleituras/${lista.id}.yaml`,
    created_at: lista.created_at,
    updated_at: lista.updated_at ?? lista.created_at,
  }
}

export type MigrationResult = { migrated: boolean; projetos: number; leituras: number }

// Copia cada lista de data/proximasleituras para um projeto com o mesmo id.
// Os arquivos antigos não são tocados; o marcador só é gravado após conferência.
export async function migrateProximasLeituras(): Promise<MigrationResult> {
  const marker = await listYamls(LIT_DIR)
  if (marker.includes(LIT_MARKER)) return { migrated: false, projetos: 0, leituras: 0 }

  const oldFiles = await listYamls('data/proximasleituras')
  const listas = await Promise.all(oldFiles.map((f) => readYaml<StoredProximasLeituras>(f)))
  const projetos = listas.filter(Boolean).map(listaToProjeto)

  for (const p of projetos) {
    await writeYaml(`${LIT_DIR}/${p.id}.yaml`, p, `Migrate proximasleituras ${p.id}`)
  }

  const counts: Record<string, number> = {}
  for (const p of projetos) {
    const back = await readYaml<StoredLitProjeto>(`${LIT_DIR}/${p.id}.yaml`)
    const n = back?.leituras?.length ?? 0
    if (n !== p.leituras.length) {
      throw new Error(`Migração: contagem divergente em ${p.name} (${n} ≠ ${p.leituras.length})`)
    }
    counts[p.id] = n
  }

  const total = Object.values(counts).reduce((a, b) => a + b, 0)
  await writeYaml(LIT_MARKER, {
    migrated_at: new Date().toISOString(),
    source: 'data/proximasleituras',
    projetos: projetos.length,
    leituras: total,
    por_projeto: counts,
  }, 'Migrate proximasleituras → revisoesliteratura')
  return { migrated: true, projetos: projetos.length, leituras: total }
}

// ─── LISTAS E MEMORANDOS (projetos) ───────────────────────────────────────

const LP_DIR = 'data/listasprojetos'
const LP_MARKER = `${LP_DIR}/_migration.yaml`

function normalizeListaProjeto(p: ListaProjeto): ListaProjeto {
  const c = p.canva ?? ({} as ListaProjeto['canva'])
  return {
    ...p,
    created_at: p.created_at ?? '',
    updated_at: p.updated_at ?? p.created_at ?? '',
    lista: { grupos: p.lista?.grupos ?? [], items: p.lista?.items ?? [] },
    canva: {
      items: c.items ?? [], tags: c.tags ?? [], areas: c.areas ?? [],
      notes: c.notes ?? [], strokes: c.strokes ?? [], links: c.links ?? [],
    },
  }
}

export async function loadListaProjetos(): Promise<ListaProjeto[]> {
  const files = (await listYamls(LP_DIR)).filter((f) => !f.split('/').pop()!.startsWith('_'))
  if (files.length === 0) return []
  const results = await Promise.allSettled(files.map((f) => readYaml<ListaProjeto>(f)))
  return results
    .filter((r): r is PromiseFulfilledResult<ListaProjeto> => r.status === 'fulfilled' && !!r.value)
    .map((r) => normalizeListaProjeto(r.value))
    .sort((a, b) => b.updated_at.localeCompare(a.updated_at))
}

export async function saveListaProjeto(p: ListaProjeto): Promise<void> {
  await writeYaml(`${LP_DIR}/${p.id}.yaml`, p, `Update listaprojeto ${p.id}`)
}

export async function deleteListaProjeto(id: string): Promise<void> {
  await deleteYaml(`${LP_DIR}/${id}.yaml`, `Delete listaprojeto ${id}`)
}

export function listaSimplesToProjeto(l: ListaSimples): ListaProjeto {
  const isCanva = l.kind === 'canva'
  return normalizeListaProjeto({
    id: l.id,
    name: l.title,
    description: l.description,
    starred: l.starred,
    lista: isCanva ? { grupos: [], items: [] } : { grupos: l.grupos ?? [], items: l.items ?? [] },
    canva: {
      items: isCanva ? (l.items ?? []) : [],
      tags: isCanva ? (l.canvaTags ?? []) : [],
      areas: [], notes: [], strokes: [], links: [],
    },
    migratedFrom: `data/listassimples/${l.id}.yaml`,
    created_at: l.created_at,
    updated_at: l.updated_at ?? l.created_at,
  })
}

// Copia cada lista/canva de data/listassimples para um projeto com o mesmo id.
// Os arquivos antigos não são tocados; o marcador só é gravado após conferência.
export async function migrateListasSimples(): Promise<MigrationResult> {
  const existing = await listYamls(LP_DIR)
  if (existing.includes(LP_MARKER)) return { migrated: false, projetos: 0, leituras: 0 }

  const oldFiles = await listYamls('data/listassimples')
  const listas = await Promise.all(oldFiles.map((f) => readYaml<ListaSimples>(f)))
  const projetos = listas.filter(Boolean).map(listaSimplesToProjeto)

  for (const p of projetos) {
    await writeYaml(`${LP_DIR}/${p.id}.yaml`, p, `Migrate listassimples ${p.id}`)
  }

  const counts: Record<string, number> = {}
  for (const p of projetos) {
    const back = await readYaml<ListaProjeto>(`${LP_DIR}/${p.id}.yaml`)
    const n = (back?.lista?.items?.length ?? 0) + (back?.canva?.items?.length ?? 0)
    const expected = p.lista.items.length + p.canva.items.length
    if (n !== expected) throw new Error(`Migração: contagem divergente em ${p.name} (${n} ≠ ${expected})`)
    counts[p.id] = n
  }

  const total = Object.values(counts).reduce((a, b) => a + b, 0)
  await writeYaml(LP_MARKER, {
    migrated_at: new Date().toISOString(),
    source: 'data/listassimples',
    projetos: projetos.length,
    itens: total,
    por_projeto: counts,
  }, 'Migrate listassimples → listasprojetos')
  return { migrated: true, projetos: projetos.length, leituras: total }
}


// ─── PROJETOS (registro compartilhado entre Diário, Literatura e Listas) ──
// data/projetos/{id}.yaml — só metadados. O conteúdo de cada módulo continua em
// seus próprios arquivos (data/diario, data/revisoesliteratura, data/listasprojetos)
// com o mesmo id de projeto, de modo que nada é movido nem reescrito.

const PROJ_DIR = 'data/projetos'

export async function loadRegistroProjetos(): Promise<Projeto[]> {
  const files = (await listYamls(PROJ_DIR)).filter((f) => !f.split('/').pop()!.startsWith('_'))
  if (!files.length) return []
  const results = await Promise.allSettled(files.map((f) => readYaml<Projeto>(f)))
  const failed = results.filter((r) => r.status === 'rejected').length
  if (failed) console.error(`[pqLAB] ${failed} projeto(s) do registro não puderam ser lidos`)
  return results
    .filter((r): r is PromiseFulfilledResult<Projeto> => r.status === 'fulfilled' && !!r.value?.id)
    .map((r) => r.value)
}

export async function saveRegistroProjeto(p: Projeto): Promise<void> {
  await writeYaml(`${PROJ_DIR}/${p.id}.yaml`, p, `Update projeto ${p.id}`)
}

export async function deleteRegistroProjeto(id: string): Promise<void> {
  await deleteYaml(`${PROJ_DIR}/${id}.yaml`, `Delete projeto ${id}`)
}
