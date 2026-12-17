import { useState } from 'react'
import { Plus, X } from 'lucide-react'
import { cn } from '@/lib/utils'

const STYLES = [
  'bg-rose-50 text-rose-700 border-rose-200', 'bg-orange-50 text-orange-700 border-orange-200',
  'bg-amber-50 text-amber-700 border-amber-200', 'bg-lime-50 text-lime-700 border-lime-200',
  'bg-emerald-50 text-emerald-700 border-emerald-200', 'bg-cyan-50 text-cyan-700 border-cyan-200',
  'bg-blue-50 text-blue-700 border-blue-200', 'bg-violet-50 text-violet-700 border-violet-200',
  'bg-fuchsia-50 text-fuchsia-700 border-fuchsia-200', 'bg-slate-100 text-slate-700 border-slate-200',
]

/** Cor estável por nome de tag: a mesma tag tem sempre a mesma cor. */
export function tagStyle(tag: string): string {
  let h = 0
  for (const ch of tag.toLowerCase()) h = (h * 31 + ch.charCodeAt(0)) >>> 0
  return STYLES[h % STYLES.length]
}

export function TagPill({ tag, onRemove, onClick, active }: { tag: string; onRemove?: () => void; onClick?: () => void; active?: boolean }) {
  return (
    <span onClick={onClick}
      className={cn('inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium border', tagStyle(tag),
        onClick && 'cursor-pointer hover:opacity-80', active && 'ring-2 ring-offset-1 ring-current')}>
      {tag}
      {onRemove && <button type="button" onClick={(e) => { e.stopPropagation(); onRemove() }} className="opacity-60 hover:opacity-100"><X className="w-3 h-3" /></button>}
    </span>
  )
}

/** Pílulas editáveis: Enter ou vírgula adicionam; sugestões vêm das tags já usadas. */
export function TagEditor({ tags, onChange, suggestions = [] }: { tags: string[]; onChange: (t: string[]) => void; suggestions?: string[] }) {
  const [input, setInput] = useState('')
  const [open, setOpen] = useState(false)
  const add = (raw: string) => {
    const t = raw.trim().replace(/,$/, '').trim()
    if (t && !tags.some((x) => x.toLowerCase() === t.toLowerCase())) onChange([...tags, t])
    setInput('')
  }
  const sug = suggestions.filter((s) => !tags.includes(s) && s.toLowerCase().includes(input.toLowerCase())).slice(0, 6)
  return (
    <div className="flex items-center gap-1.5 flex-wrap">
      {tags.map((t) => <TagPill key={t} tag={t} onRemove={() => onChange(tags.filter((x) => x !== t))} />)}
      <div className="relative">
        <div className="flex items-center gap-1 border border-dashed border-gray-300 rounded-full px-2 py-0.5 focus-within:border-green-400">
          <Plus className="w-3 h-3 text-gray-400" />
          <input value={input} placeholder="tag" size={Math.max(4, input.length + 1)}
            onChange={(e) => setInput(e.target.value)} onFocus={() => setOpen(true)} onBlur={() => setTimeout(() => { setOpen(false); if (input.trim()) add(input) }, 120)}
            onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ',') { e.preventDefault(); add(input) } else if (e.key === 'Backspace' && !input && tags.length) onChange(tags.slice(0, -1)) }}
            className="text-xs bg-transparent outline-none w-14" />
        </div>
        {open && sug.length > 0 && (
          <div className="absolute top-full left-0 mt-1 z-50 bg-white border border-gray-200 rounded-lg shadow-lg p-1 flex flex-col gap-0.5 min-w-max">
            {sug.map((s) => <button key={s} type="button" onMouseDown={(e) => { e.preventDefault(); add(s) }} className="text-left"><TagPill tag={s} /></button>)}
          </div>
        )}
      </div>
    </div>
  )
}
