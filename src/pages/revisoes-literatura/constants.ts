import type { LacunaTipo, LitProjeto, MatrizColuna } from '@/types'

export const BUILTIN_COLUNAS: MatrizColuna[] = [
  { id: 'marco',       label: 'Marco Teórico',          builtin: true },
  { id: 'tese',        label: 'Tese / Argumento',       builtin: true },
  { id: 'hipoteses',   label: 'Hipóteses / RQs',        builtin: true },
  { id: 'metodologia', label: 'Metodologia / Desenho',  builtin: true },
  { id: 'limitacoes',  label: 'Principais Limitações',  builtin: true },
  { id: 'achados',     label: 'Principais Achados',     builtin: true },
]

export const BUILTIN_LACUNAS: LacunaTipo[] = [
  { id: 'conhecimento', builtin: true, label: 'Lacuna de Conhecimento',
    descricao: 'Falta de entendimento, dados ou estudos sobre um tema ou fenômeno novo' },
  { id: 'teorica', builtin: true, label: 'Lacuna Teórica',
    descricao: 'Ausência ou aplicação insuficiente de teorias ou modelos conceituais para explicar o problema' },
  { id: 'metodologica', builtin: true, label: 'Lacuna Metodológica',
    descricao: 'Necessidade de novos métodos, amostras, recortes ou formas de análise para superar limitações de estudos anteriores' },
  { id: 'empirica', builtin: true, label: 'Lacuna Empírica',
    descricao: 'Afirmações ou teorias que ainda carecem de verificação prática, experimental ou observacional no mundo real' },
  { id: 'pratica', builtin: true, label: 'Lacuna Prática',
    descricao: 'Descompasso entre o que a literatura recomenda ou descobre e o que é realmente aplicado no dia a dia' },
  { id: 'populacao', builtin: true, label: 'Lacuna de População ou Contexto',
    descricao: 'Grupos, perfis, regiões ou contextos pouco estudados que exigem testar se os achados se aplicam a eles' },
  { id: 'contraditoria', builtin: true, label: 'Lacuna de Evidência Contraditória',
    descricao: 'Evidências insuficientes, inconclusivas ou contraditórias entre diferentes pesquisas sobre o mesmo assunto' },
]

export function allColunas(p: LitProjeto): MatrizColuna[] {
  return [...BUILTIN_COLUNAS, ...p.matrizColunas]
}

export function allLacunaTipos(p: LitProjeto): LacunaTipo[] {
  return [...BUILTIN_LACUNAS, ...p.lacunaTipos]
}

export function newProjeto(name: string): LitProjeto {
  const now = new Date().toISOString()
  return {
    id: crypto.randomUUID(), name, pastas: [], leituras: [],
    matrizColunas: [], lacunaTipos: [], lacunas: [],
    created_at: now, updated_at: now,
  }
}

const base = { pastas: [], matrizColunas: [], lacunaTipos: [], lacunas: [] }

export const DEMO_PROJETOS: LitProjeto[] = [
  {
    ...base,
    id: 'demo-1', order: 0,
    name: 'Referencial teórico — Capítulo 2',
    pastas: [{ id: 'p1', name: 'Clássicos', order: 0 }],
    leituras: [
      {
        id: 'i1', order: 0, priority: 'urgente',
        title: 'Constructivism and the Learned Curriculum',
        authors: ['Coll, C.', 'Martín, E.'],
        year: 2001, journal: 'Educational Research Review',
        volume: '15', issue: '2', pages: '45–67',
        doi: '10.1016/j.edurev.2001.01.001',
        starred: true, lido: false,
        created_at: '2026-05-01T10:00:00Z', added_at: '2026-05-01T10:00:00Z',
      },
      {
        id: 'i2', order: 1, priority: 'normal',
        title: 'Learning as a Social Practice',
        authors: ['Vygotsky, L. S.'],
        year: 1978, journal: 'Mind in Society', pastaId: 'p1', lido: true,
        description: 'Texto fundamental sobre ZDP. Ver capítulo 6 com atenção especial.',
        created_at: '2026-05-02T09:00:00Z', added_at: '2026-05-02T09:00:00Z',
      },
    ],
    created_at: '2026-05-01T10:00:00Z',
    updated_at: '2026-05-02T09:00:00Z',
  },
  {
    ...base,
    id: 'demo-2', order: 1,
    name: 'Metodologia',
    leituras: [
      {
        id: 'i3', order: 0, priority: 'nao-urgente',
        title: 'Qualitative Research Methods in Education',
        authors: ['Cohen, L.', 'Manion, L.', 'Morrison, K.'],
        year: 2018, journal: 'Routledge',
        created_at: '2026-05-05T14:00:00Z', added_at: '2026-05-05T14:00:00Z',
      },
    ],
    created_at: '2026-05-05T14:00:00Z',
    updated_at: '2026-05-05T14:00:00Z',
  },
]
