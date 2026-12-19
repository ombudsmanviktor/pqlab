// Conferência da chave restrita (fine-grained) no primeiro acesso.
// Fala somente com api.github.com; a chave não é enviada a nenhum outro lugar.

export function repoUrl(nome: string) {
  const q = new URLSearchParams({
    name: nome, visibility: 'private', description: 'Meus dados do pqLAB',
  })
  return `https://github.com/new?${q}`
}

export function tokenUrl() {
  const q = new URLSearchParams({
    name: 'pqLAB', description: 'Chave de acesso do pqLAB ao meu repositório de dados',
    expires_in: 'none', contents: 'write',
  })
  return `https://github.com/settings/personal-access-tokens/new?${q}`
}

/** Aceita o nome, "usuario/nome" ou o endereço completo do repositório. */
export function nomeDoRepo(entrada: string): string {
  return entrada.trim().replace(/\/+$/, '').replace(/\.git$/, '').split('/').pop() ?? ''
}

export type Conferencia =
  | { ok: true; owner: string; repo: string; branch: string }
  | { ok: false; erro: string }

async function gh(token: string, path: string, init?: RequestInit) {
  return fetch(`https://api.github.com${path}`, {
    cache: 'no-store', ...init,
    headers: { Authorization: `Bearer ${token}`, Accept: 'application/vnd.github+json' },
  })
}

export async function conferirAcesso(token: string, repoInformado: string): Promise<Conferencia> {
  const repo = nomeDoRepo(repoInformado)
  if (!token.startsWith('github_pat_')) {
    return { ok: false, erro: 'Isto não parece uma chave restrita: ela começa com "github_pat_". Volte ao passo 2 e copie o código inteiro.' }
  }
  if (!repo) return { ok: false, erro: 'Informe o nome do repositório criado no passo 1.' }

  try {
    const userRes = await gh(token, '/user')
    if (!userRes.ok) return { ok: false, erro: 'O GitHub não aceitou a chave. Ela pode ter sido copiada pela metade, ter vencido ou ter sido apagada.' }
    const owner: string = (await userRes.json()).login

    const repoRes = await gh(token, `/repos/${owner}/${repo}`)
    if (!repoRes.ok) {
      return { ok: false, erro: `Não encontrei o repositório "${owner}/${repo}". Confira o nome e se ele foi selecionado em "Only select repositories" ao gerar a chave.` }
    }
    const info = await repoRes.json()
    if (!info.private) {
      return { ok: false, erro: `O repositório "${repo}" está público: qualquer pessoa veria seus dados. Torne-o privado (Settings → Change visibility) ou crie outro.` }
    }

    // Grava um arquivo de apresentação: confirma que a chave tem permissão de escrita.
    const path = `/repos/${owner}/${repo}/contents/pqlab.md`
    const atual = await gh(token, path)
    const sha: string | undefined = atual.ok ? (await atual.json()).sha : undefined
    const texto = '# Dados do pqLAB\n\nEste repositorio guarda os dados do pqLAB. Mantenha-o privado e nao edite os arquivos a mao.\n'
    const put = await gh(token, path, {
      method: 'PUT',
      body: JSON.stringify({ message: 'Conecta o pqLAB a este repositorio', content: btoa(texto), sha }),
    })
    if (!put.ok) {
      return { ok: false, erro: 'A chave não tem permissão para gravar neste repositório. Gere outra com "Contents: Read and write" e o repositório selecionado.' }
    }
    return { ok: true, owner, repo, branch: info.default_branch || 'main' }
  } catch {
    return { ok: false, erro: 'Não foi possível falar com o GitHub. Verifique sua conexão e tente de novo.' }
  }
}
