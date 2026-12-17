import { useState } from 'react'
import { Plus, X, Search, Check } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Popover, PopoverTrigger, PopoverContent } from '@/components/ui/popover'
import { cn } from '@/lib/utils'
import { authorYear } from '@/lib/referencias'
import type { LacunaLinha, LacunaTipo, LitProjeto } from '@/types'
import { allLacunaTipos } from '../constants'
import { AutoTextarea } from '@/components/shared/AutoTextarea'
import type { ProjetoUpdate } from '../Projeto'

export function LacunasTab({ projeto, update }: { projeto: LitProjeto; update: ProjetoUpdate }) {
  const tipos = allLacunaTipos(projeto)
  const leiturasById = new Map(projeto.leituras.map((l) => [l.id, l]))

  const linha = (tipoId: string): LacunaLinha =>
    projeto.lacunas.find((g) => g.tipoId === tipoId) ?? { tipoId, refIds: [], texto: '' }

  function patchLinha(tipoId: string, patch: Partial<LacunaLinha>) {
    update((p) => {
      const exists = p.lacunas.some((g) => g.tipoId === tipoId)
      return {
        ...p,
        lacunas: exists
          ? p.lacunas.map((g) => (g.tipoId === tipoId ? { ...g, ...patch } : g))
          : [...p.lacunas, { tipoId, refIds: [], texto: '', ...patch }],
      }
    })
  }

  function patchTipo(id: string, patch: Partial<LacunaTipo>) {
    update((p) => ({ ...p, lacunaTipos: p.lacunaTipos.map((t) => (t.id === id ? { ...t, ...patch } : t)) }))
  }

  function addTipo() {
    update((p) => ({
      ...p,
      lacunaTipos: [...p.lacunaTipos, { id: crypto.randomUUID(), label: '', descricao: '', builtin: false }],
    }))
  }

  function removeTipo(t: LacunaTipo) {
    if (!confirm(`Excluir o tipo de lacuna “${t.label || 'sem nome'}”?`)) return
    update((p) => ({
      ...p,
      lacunaTipos: p.lacunaTipos.filter((x) => x.id !== t.id),
      lacunas: p.lacunas.filter((g) => g.tipoId !== t.id),
    }))
  }

  return (
    <div>
      <p className="text-xs text-gray-400 mb-3">
        Para cada tipo de lacuna, descreva o que falta na literatura e indique as leituras que sustentam o diagnóstico.
      </p>
      <div className="overflow-x-auto rounded-xl border border-gray-200 bg-white">
        <table className="w-full text-sm border-collapse min-w-[66rem]">
          <thead>
            <tr className="bg-gray-50 text-left text-xs font-semibold text-gray-600">
              <th className="px-3 py-2 w-[14rem] border-b border-r border-gray-200">Tipo de lacuna</th>
              <th className="px-3 py-2 w-[18rem] border-b border-r border-gray-100">Descrição</th>
              <th className="px-3 py-2 w-[16rem] border-b border-r border-gray-100">Literatura</th>
              <th className="px-3 py-2 min-w-[18rem] border-b border-gray-100">Lacuna identificada</th>
            </tr>
          </thead>
          <tbody>
            {tipos.map((t) => {
              const g = linha(t.id)
              return (
                <tr key={t.id} className="group/row align-top border-b border-gray-100 last:border-0">
                  <td className="px-2 py-2 border-r border-gray-200">
                    {t.builtin ? (
                      <p className="px-1.5 py-1 text-sm font-medium text-gray-800">{t.label}</p>
                    ) : (
                      <div className="flex items-start gap-1">
                        <AutoTextarea value={t.label} onChange={(v) => patchTipo(t.id, { label: v })}
                          placeholder="Nome do tipo…" className="font-medium text-indigo-700" />
                        <button onClick={() => removeTipo(t)} title="Excluir tipo"
                          className="opacity-0 group-hover/row:opacity-100 p-1 mt-0.5 rounded text-gray-400 hover:text-red-500">
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                  </td>
                  <td className="px-2 py-2 border-r border-gray-100">
                    {t.builtin ? (
                      <p className="px-1.5 py-1 text-xs text-gray-500 leading-relaxed">{t.descricao}</p>
                    ) : (
                      <AutoTextarea value={t.descricao} onChange={(v) => patchTipo(t.id, { descricao: v })}
                        placeholder="Descreva este tipo de lacuna…" className="text-xs text-gray-600" />
                    )}
                  </td>
                  <td className="px-2 py-2 border-r border-gray-100">
                    <div className="flex flex-wrap gap-1 items-center">
                      {g.refIds.map((rid) => {
                        const l = leiturasById.get(rid)
                        if (!l) return null
                        return (
                          <span key={rid} title={l.title}
                            className="inline-flex items-center gap-1 text-[11px] font-medium bg-indigo-50 text-indigo-700 rounded-full pl-2 pr-1 py-0.5">
                            {authorYear(l)}
                            <button onClick={() => patchLinha(t.id, { refIds: g.refIds.filter((r) => r !== rid) })}
                              className="rounded-full hover:bg-indigo-100 p-0.5" title="Remover">
                              <X className="w-2.5 h-2.5" />
                            </button>
                          </span>
                        )
                      })}
                      <RefPicker projeto={projeto} selected={g.refIds}
                        onToggle={(id) => patchLinha(t.id, {
                          refIds: g.refIds.includes(id) ? g.refIds.filter((r) => r !== id) : [...g.refIds, id],
                        })} />
                    </div>
                  </td>
                  <td className="px-2 py-2">
                    <AutoTextarea value={g.texto} onChange={(v) => patchLinha(t.id, { texto: v })}
                      placeholder="Descreva a lacuna…" />
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
      <Button variant="outline" size="sm" className="gap-1.5 mt-3" onClick={addTipo}>
        <Plus className="w-4 h-4" /> Novo tipo de lacuna
      </Button>
    </div>
  )
}

function RefPicker({ projeto, selected, onToggle }: {
  projeto: LitProjeto
  selected: string[]
  onToggle: (id: string) => void
}) {
  const [q, setQ] = useState('')
  const term = q.trim().toLowerCase()
  const options = [...projeto.leituras]
    .sort((a, b) => a.order - b.order)
    .filter((l) => !term || `${l.title} ${l.authors.join(' ')} ${l.year ?? ''}`.toLowerCase().includes(term))

  return (
    <Popover onOpenChange={(o) => { if (!o) setQ('') }}>
      <PopoverTrigger asChild>
        <button title="Adicionar referência"
          className="inline-flex items-center gap-0.5 text-[11px] text-gray-400 hover:text-indigo-600 border border-dashed border-gray-300 hover:border-indigo-300 rounded-full px-2 py-0.5">
          <Plus className="w-3 h-3" /> {selected.length === 0 && 'Referência'}
        </button>
      </PopoverTrigger>
      <PopoverContent className="w-80 p-0">
        <div className="flex items-center gap-2 px-2.5 py-2 border-b border-gray-100">
          <Search className="w-3.5 h-3.5 text-gray-400" />
          <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="Filtrar leituras…"
            className="flex-1 text-sm outline-none bg-transparent" />
        </div>
        <ul className="max-h-64 overflow-y-auto py-1">
          {projeto.leituras.length === 0 && (
            <li className="px-3 py-2 text-xs text-gray-400">Nenhuma leitura no projeto.</li>
          )}
          {options.map((l) => {
            const on = selected.includes(l.id)
            return (
              <li key={l.id}>
                <button onClick={() => onToggle(l.id)}
                  className={cn('w-full text-left flex items-start gap-2 px-3 py-1.5 hover:bg-gray-50', on && 'bg-indigo-50/50')}>
                  <span className={cn('mt-0.5 w-3.5 h-3.5 rounded border flex items-center justify-center flex-shrink-0',
                    on ? 'bg-indigo-600 border-indigo-600 text-white' : 'border-gray-300')}>
                    {on && <Check className="w-2.5 h-2.5" strokeWidth={3} />}
                  </span>
                  <span className="min-w-0">
                    <span className="block text-xs font-medium text-gray-800">{authorYear(l)}</span>
                    <span className="block text-[11px] text-gray-500 truncate">{l.title}</span>
                  </span>
                </button>
              </li>
            )
          })}
        </ul>
      </PopoverContent>
    </Popover>
  )
}
