import { useEffect, useLayoutEffect, useRef } from 'react'
import { cn } from '@/lib/utils'

export function AutoTextarea({
  value, onChange, placeholder, className, readOnly,
}: {
  value: string
  onChange?: (v: string) => void
  placeholder?: string
  className?: string
  readOnly?: boolean
}) {
  const ref = useRef<HTMLTextAreaElement>(null)
  const fit = () => {
    const el = ref.current
    if (!el) return
    el.style.height = 'auto'
    el.style.height = `${el.scrollHeight}px`
  }
  useLayoutEffect(fit, [value])
  useEffect(() => {
    const el = ref.current
    if (!el) return
    let width = el.clientWidth
    const ro = new ResizeObserver(() => {
      if (el.clientWidth !== width) { width = el.clientWidth; fit() }
    })
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  return (
    <textarea
      ref={ref}
      rows={1}
      value={value}
      readOnly={readOnly}
      placeholder={placeholder}
      onChange={(e) => onChange?.(e.target.value)}
      className={cn(
        'w-full resize-none overflow-hidden bg-transparent outline-none text-sm leading-relaxed placeholder:text-gray-300',
        'rounded px-1.5 py-1 hover:bg-gray-50 focus:bg-white focus:ring-1 focus:ring-indigo-200 transition-colors',
        readOnly && 'hover:bg-transparent focus:ring-0 cursor-default',
        className,
      )}
    />
  )
}
