import { useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import {
  GraduationCap, ArrowLeft, ExternalLink, ShieldCheck, Eye, EyeOff, Loader2, ChevronDown, GitFork,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { useAuth } from '@/contexts/AuthContext'
import { conferirAcesso, repoUrl, tokenUrl, nomeDoRepo } from '@/lib/primeiroAcesso'

const Ext = ({ href, children }: { href: string; children: ReactNode }) => (
  <a href={href} target="_blank" rel="noreferrer" className="text-green-700 underline underline-offset-2 inline-flex items-center gap-0.5">
    {children}<ExternalLink className="w-3 h-3" />
  </a>
)

const BotaoLink = ({ href, children }: { href: string; children: ReactNode }) => (
  <a href={href} target="_blank" rel="noreferrer"
    className="inline-flex items-center gap-2 rounded-lg bg-gray-900 hover:bg-gray-700 text-white text-sm font-medium px-4 py-2">
    {children}<ExternalLink className="w-3.5 h-3.5" />
  </a>
)

function Passo({ n, titulo, children }: { n: number; titulo: string; children: ReactNode }) {
  return (
    <section className="bg-white border border-gray-100 shadow-sm rounded-2xl p-5 sm:p-6">
      <h2 className="flex items-center gap-3 text-base font-semibold text-gray-900 mb-3">
        <span className="w-7 h-7 rounded-full bg-green-500 text-white text-sm flex items-center justify-center flex-shrink-0">{n}</span>
        {titulo}
      </h2>
      <div className="space-y-3 text-sm text-gray-600 leading-relaxed">{children}</div>
    </section>
  )
}

function Duvida({ pergunta, children }: { pergunta: string; children: ReactNode }) {
  return (
    <details className="group border-b border-gray-100 last:border-0 py-3">
      <summary className="flex items-center justify-between cursor-pointer text-sm font-medium text-gray-800 list-none">
        {pergunta}<ChevronDown className="w-4 h-4 text-gray-400 group-open:rotate-180 transition-transform" />
      </summary>
      <div className="mt-2 text-sm text-gray-600 leading-relaxed space-y-2">{children}</div>
    </details>
  )
}

export function PrimeiroAcesso() {
  const { configureGitHub } = useAuth()
  const [repo, setRepo] = useState('nomedeusuario-dados')
  const [token, setToken] = useState('')
  const [ver, setVer] = useState(false)
  const [conectando, setConectando] = useState(false)
  const [erro, setErro] = useState<string | null>(null)

  async function conectar(e: React.FormEvent) {
    e.preventDefault()
    setErro(null)
    setConectando(true)
    const r = await conferirAcesso(token.trim(), repo)
    if (!r.ok) { setErro(r.erro); setConectando(false); return }
    const res = await configureGitHub({ token: token.trim(), owner: r.owner, repo: r.repo, branch: r.branch })
    if (!res.ok) { setErro(res.error ?? 'Não foi possível conectar.'); setConectando(false); return }
    // Recarrega para que nenhum dado de uma sessão anterior permaneça na memória.
    window.location.hash = '#/diario'
    window.location.reload()
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-green-50 via-white to-emerald-50 px-4 py-8">
      <div className="max-w-2xl mx-auto space-y-4">
        <Link to="/login" className="inline-flex items-center gap-1 text-sm text-gray-500 hover:text-gray-800">
          <ArrowLeft className="w-4 h-4" /> Voltar ao login
        </Link>

        <header className="text-center py-2">
          <div className="w-14 h-14 rounded-2xl bg-green-500 flex items-center justify-center mx-auto mb-3 shadow-lg shadow-green-200">
            <GraduationCap className="w-7 h-7 text-white" />
          </div>
          <h1 className="text-2xl font-bold text-gray-900">Primeiro acesso ao pqLAB</h1>
          <p className="text-sm text-gray-500 mt-1">Três passos, cerca de cinco minutos. Você só precisa de uma conta no GitHub.</p>
        </header>

        <div className="flex gap-3 bg-green-50 border border-green-200 rounded-2xl p-4 text-sm text-green-900 leading-relaxed">
          <ShieldCheck className="w-5 h-5 flex-shrink-0 mt-0.5 text-green-600" />
          <div>
            <p className="font-semibold">Seus dados ficam na sua conta.</p>
            <p>Tudo o que você escrever é gravado em um repositório <strong>privado</strong>, seu, no GitHub. Os responsáveis pelo pqLAB não têm acesso a ele nem à sua chave.</p>
          </div>
        </div>

        <p className="text-sm text-gray-500 text-center">
          Ainda não tem conta? <Ext href="https://github.com/signup">Crie uma gratuitamente no GitHub</Ext> e volte aqui.
        </p>

        <Passo n={1} titulo="Crie o cofre dos seus dados">
          <p>No GitHub, um <em>repositório</em> é uma pasta. O botão abaixo abre a criação já preenchida.</p>
          <BotaoLink href={repoUrl(nomeDoRepo(repo) || 'nomedeusuario-dados')}>Criar meu repositório privado</BotaoLink>
          <ul className="list-disc pl-5 space-y-1">
            <li>Confira que está marcado <strong>Private</strong>.</li>
            <li>Ative <strong>Add a README</strong>.</li>
            <li>Clique em <strong>Create repository</strong>.</li>
          </ul>
          <label className="block">
            <span className="text-xs font-medium text-gray-500">Nome do repositório — troque “nomedeusuario” pelo seu nome de usuário, ou escolha outro nome</span>
            <Input value={repo} onChange={(e) => setRepo(e.target.value)} className="mt-1" />
          </label>
        </Passo>

        <Passo n={2} titulo="Gere sua chave de acesso">
          <p>A chave funciona como uma senha do pqLAB, válida <strong>apenas</strong> para o repositório que você acabou de criar.</p>
          <BotaoLink href={tokenUrl()}>Gerar minha chave</BotaoLink>
          <p>Nome, validade (<strong>sem vencimento</strong>) e permissão de leitura e escrita já vêm preenchidos. Falta só escolher o repositório:</p>
          <ul className="list-disc pl-5 space-y-1">
            <li>Em <strong>Repository access</strong>, marque <strong>Only select repositories</strong>.</li>
            <li>Em <strong>Select repositories</strong>, escolha <strong>{nomeDoRepo(repo) || 'o repositório do passo 1'}</strong>.</li>
            <li>Confira em <strong>Permissions</strong> que <strong>Contents</strong> está como <strong>Read and write</strong>.</li>
            <li>Clique em <strong>Generate token</strong> e <strong>copie o código</strong> que começa com <code className="bg-gray-100 rounded px-1">github_pat_</code>.</li>
          </ul>
          <p className="bg-amber-50 border border-amber-200 rounded-lg px-3 py-2 text-amber-800">
            O GitHub mostra o código uma única vez. Guarde-o em um gerenciador de senhas e não o envie a ninguém.
          </p>
        </Passo>

        <Passo n={3} titulo="Conecte o pqLAB">
          <form onSubmit={conectar} className="space-y-3">
            <div className="relative">
              <Input type={ver ? 'text' : 'password'} value={token} onChange={(e) => setToken(e.target.value)}
                placeholder="Cole aqui sua chave (github_pat_…)" autoComplete="off" className="pr-10" />
              <button type="button" onClick={() => setVer((v) => !v)} title={ver ? 'Ocultar chave' : 'Mostrar chave'}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600">
                {ver ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
            {erro && <p className="bg-red-50 border border-red-200 rounded-lg px-3 py-2 text-red-700">{erro}</p>}
            <Button type="submit" className="w-full" disabled={conectando || !token.trim() || !repo.trim()}>
              {conectando ? <><Loader2 className="w-4 h-4 animate-spin" /> Conferindo…</> : 'Conectar e entrar'}
            </Button>
          </form>
        </Passo>

        <section className="bg-white border border-gray-100 shadow-sm rounded-2xl px-5 sm:px-6 py-2">
          <h2 className="text-base font-semibold text-gray-900 pt-3">Dúvidas comuns</h2>
          <Duvida pergunta="Quem consegue ver meus dados?">
            <p>Você, e quem você convidar para o seu repositório. Seu navegador conversa diretamente com o GitHub; o pqLAB não tem servidor próprio nem banco de dados.</p>
            <p>A chave fica salva neste navegador. Em computadores compartilhados, use <strong>Sair</strong> ao terminar.</p>
            <p>Como em qualquer site, você confia em quem publica o código desta página. Ele é aberto e pode ser auditado. Se preferir controlar isso também, faça sua própria instalação (abaixo).</p>
          </Duvida>
          <Duvida pergunta="Algo é enviado a outros serviços?">
            <p>Só quando você usa certos recursos: as buscas bibliográficas enviam o termo ou o DOI ao OpenAlex e ao CrossRef; e a leitura de dados de links e de feeds RSS passa o endereço da página por serviços intermediários públicos. Sua chave nunca é enviada a eles.</p>
          </Duvida>
          <Duvida pergunta="Posso usar outro dispositivo (outro computador, um celular ou um tablet) para acessar?">
            <p>Sim, basta você inserir a sua chave secreta e o nome do seu repositório privado de dados na <Link to="/login" className="text-green-700 underline">tela inicial de login</Link>. Os dados continuam acessíveis de qualquer dispositivo, porque ficam salvos no seu repositório privado no GitHub.</p>
          </Duvida>
          <Duvida pergunta="No meu próximo acesso, o que preciso saber?">
            <p>Apenas o nome do seu repositório privado no GitHub e sua chave secreta (PAT), que passam a funcionar como seu login e senha, respectivamente. A partir desses dados, basta você acessar a <Link to="/login" className="text-green-700 underline">tela inicial de login</Link> do pqLAB, inserir seus dados e continuar a utilizar o app.</p>
          </Duvida>
          <Duvida pergunta="Perdi a chave. Perdi meus dados?">
            <p>Não. Os dados continuam no repositório. Gere uma chave nova (passo 2) e conecte de novo (passo 3).</p>
            <p>Como a chave não vence, apague-a se ela vazar ou se você deixar de usar o pqLAB, em <Ext href="https://github.com/settings/personal-access-tokens">suas chaves do GitHub</Ext>.</p>
          </Duvida>
        </section>

        <section className="bg-white border border-gray-100 shadow-sm rounded-2xl p-5 sm:p-6 text-sm text-gray-600 leading-relaxed space-y-3">
          <h2 className="flex items-center gap-2 text-base font-semibold text-gray-900">
            <GitFork className="w-4 h-4 text-green-600" /> Quer uma instalação só sua? (opcional)
          </h2>
          <p>Você não precisa disso para usar o pqLAB. Mas, se quiser uma cópia independente, que só muda quando você decidir:</p>
          <ol className="list-decimal pl-5 space-y-1">
            <li><Ext href="https://github.com/ombudsmanviktor/pqlab/fork">Faça um fork do pqLAB</Ext> na sua conta.</li>
            <li>No seu fork, abra <strong>Settings → Pages</strong> e, em <em>Source</em>, escolha <strong>GitHub Actions</strong>.</li>
            <li>Abra a aba <strong>Actions</strong> e habilite os workflows.</li>
            <li>Escolha <strong>Deploy pqLAB to GitHub Pages</strong> e clique em <strong>Run workflow</strong>.</li>
            <li>Após alguns minutos, acesse <code className="bg-gray-100 rounded px-1">https://SEU-USUARIO.github.io/pqlab/</code> e faça os três passos desta página por lá.</li>
          </ol>
          <p>O repositório de dados é separado do fork e continua privado. O fork é público, por isso nunca grave a chave nem seus dados nele.</p>
        </section>
      </div>
    </div>
  )
}
