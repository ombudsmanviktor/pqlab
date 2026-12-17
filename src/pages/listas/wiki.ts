import { useEffect } from 'react'
import { useWikiLinks, extractWikiLinks } from '@/contexts/WikiLinkContext'
import type { ListaProjeto } from '@/types'

/** Registra cada projeto de Listas no mapa de conhecimento / links [[wiki]]. */
export function useListaWikiLinks(projetos: ListaProjeto[]) {
  const { register } = useWikiLinks()
  useEffect(() => {
    register(projetos.map((p) => ({
      id: p.id, title: p.name, route: `/listas/${p.id}`, module: 'listas' as const,
      wikiLinks: [
        ...extractWikiLinks(p.description ?? ''),
        ...p.lista.items.flatMap((i) => extractWikiLinks(`${i.title}\n${i.description ?? ''}`)),
        ...p.canva.items.flatMap((i) => extractWikiLinks(`${i.title}\n${i.description ?? ''}`)),
        ...p.canva.notes.flatMap((n) => extractWikiLinks(n.text)),
      ],
    })))
  }, [projetos, register])
}
