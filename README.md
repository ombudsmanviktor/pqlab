# :pencil2: pqLAB

[![DOI](https://img.shields.io/badge/DOI-10.5281%2Fzenodo.22756527-blue)](https://doi.org/10.5281/zenodo.22756527)

O pqLAB é uma ferramenta web de organização de pesquisa qualitativa que centraliza em uma única interface os instrumentos do trabalho acadêmico: diário de campo, revisões de literatura, listas e canvas, tarefas, favoritos, fichamentos, arguições e pareceres, planos de curso e submissões, todos conectados por [[links internos]] navegáveis. Diário de Campo, Revisões de Literatura e Listas e Memorandos se organizam em **projetos compartilhados**: um mesmo projeto de pesquisa reúne suas entradas de campo, sua revisão bibliográfica e suas listas e mapas. Os dados são armazenados diretamente no repositório GitHub privado do próprio usuário, sem servidor intermediário, e uma visualização em grafo revela automaticamente as conexões temáticas entre o material registrado, formando um mapa mental, capaz de fornecer *insights* sobre sua própria investigação.

<img src="screenshots/ombudsman-logo.png" alt="Desenvolvido por Viktor Chagas" align="right" width="100">O software foi desenvolvido por [Viktor Chagas](https://scholar.google.com/citations?user=F02DKoAAAAAJ&hl=en) e pelo [coLAB/UFF](http://colab-uff.github.io), com auxílio do Claude Code Sonnet 4.6 para as tarefas de programação. Os autores agradecem a Rafael Cardoso Sampaio pelos comentários e sugestões de adoção de ferramentas de IA, que levaram ao planejamento inicial da aplicação.

# :octocat: Frameworks

O pqLAB foi desenvolvido em TypeScript com React 19 como framework de interface, utilizando Vite 7 como bundler e servidor de desenvolvimento. A estilização é feita com Tailwind CSS v4 (via plugin oficial para Vite). Para roteamento foi utilizado React Router v7 com rotas aninhadas, e o gerenciamento de dados assíncronos é feito com TanStack Query v5. Os componentes de interface seguem o padrão shadcn/ui, construídos sobre primitivos Radix UI com utilitários cva, clsx e tailwind-merge. Recursos adicionais incluem @hello-pangea/dnd para drag-and-drop (kanban, listas e pastas), Recharts para gráficos, jsPDF + jspdf-autotable para exportação em PDF, docx para documentos Word, xlsx para planilhas, pdf.js para ler metadados de PDFs, OpenAlex e CrossRef para busca bibliográfica e js-yaml para serialização dos dados e SVG puro para o grafo, além de opcionalmente integrar com Firebase.

Toda a persistência de dados ocorre diretamente no repositório GitHub do usuário por meio da GitHub Contents API (REST), sem banco de dados externo. Os dados são armazenados em arquivos YAML e anexos em base64, organizados por entidade no repositório. O projeto não depende de nenhum serviço de backend próprio — o navegador se comunica diretamente com as APIs do GitHub e do Firebase.

---

## :gem: Módulos

### Projetos compartilhados

Diário de Campo, Revisões de Literatura e Listas e Memorandos usam a **mesma lista de projetos**: criar ou excluir um projeto em um módulo vale para os três. O usuário pode **arquivar** projetos (de forma integrada, em todos os módulos) e **ocultá-los** módulo a módulo — ocultar em um não oculta nos outros. Projetos ocultos e arquivados ficam sempre disponíveis em seções recolhidas logo abaixo dos projetos, e a sidebar mostra os três projetos mais recentes de cada módulo ativo. Todos os módulos de projeto abrem em um dashboard com atualizações recentes, dados e projetos.

### 1. Diário de Campo

Registre, em entradas cronológicas organizadas por projeto, os principais encontros e acontecimentos relacionados à sua pesquisa. O módulo permite documentar momentos importantes de sua investigação, criando [[links internos]] para associar episódios ou sujeitos. O compilado de todos os registros ou as entradas individualmente podem ser exportados em diferentes formatos e o usuário pode ainda favoritar suas anotações mais importantes.

![pqLAB](./screenshots/01-diario.png)

![pqLAB](./screenshots/01-diario-exp.png)


### 2. Revisões de Literatura

Organize a revisão bibliográfica de cada projeto em quatro abas: **Próximas Leituras** (pastas, prioridades, lido/a ler, estrelas, anotações e anexos), **Busca de Referências** (busca acadêmica via OpenAlex, DOI via CrossRef e leitura de metadados de PDFs), **Matriz de Literatura** (marco teórico, tese, hipóteses, metodologia, limitações e achados, com colunas personalizadas e exportação em XLS, Markdown e PDF) e **Mapa de Lacunas** de pesquisa.

![pqLAB](./screenshots/10-literatura.png)

![pqLAB](./screenshots/10-literatura-leituras.png)

![pqLAB](./screenshots/10-literatura-busca.png)

![pqLAB](./screenshots/10-literatura-matriz.png)

![pqLAB](./screenshots/10-literatura-lacunas.png)


### 3. Listas e Memorandos

Cada projeto tem uma aba **Lista** — com grupos, numeração opcional, arrastar e soltar, notas em markdown, mapa mental e exportação em DOCX, PDF, XLS e Markdown — e uma aba **Canva**, um quadro livre de tickets com tags e cores, anotações à mão livre, notas de texto, áreas hachuradas que agrupam tickets, setas de conexão, zoom, desfazer e exportação em PNG, PDF e EPS. Se sua pesquisa é ancorada em fichas ou anotações de campo esparsas, que funcionam como memorandos, conforme o jargão da *Grounded Theory*, este módulo ajuda a visualizar padrões e tendências de forma exploratória, e também a organizar o sumário de um livro, tese ou dissertação.

![pqLAB](./screenshots/02-listas.png)

![pqLAB](./screenshots/02-listas-exp.png)

![pqLAB](./screenshots/02-listas-canva.png)


### 4. Tarefas

Gerencie as principais tarefas relacionadas à sua pesquisa, incluindo metas abrangentes, compromissos específicos e prazos, agora com o mesmo layout limpo das listas. O módulo apresenta ainda uma visualização para acompanhamento do progresso de suas atividades.

![pqLAB](./screenshots/03-tarefas.png)

![pqLAB](./screenshots/03-tarefas-exp.png)


### 5. Favoritos

Guarde links, artigos e documentos em arquivos importantes, salvando todos os favoritos de sua pesquisa em um só local. O módulo permite trabalhar tanto com URLs quanto com arquivos como PDF, ePUB e DOC, importando automaticamente os metadados dos documentos anexados. Há ainda opção para assinar o feed RSS de blogs e portais importantes para sua pesquisa.

![pqLAB](./screenshots/04-bookmarks.png)

![pqLAB](./screenshots/04-bookmarks-exp.png)


### 6. Fichamentos

Construa fichamentos sobre referências bibliográficas e leituras importantes para sua pesquisa. O módulo organiza e documenta suas leituras em diferentes padrões de normatização (ABNT/APA), permite inserir comentários e citações página a página, **etiquetar os fichamentos com tags coloridas** (nomes de projetos, temas etc.) e filtrá-los por tag, além de exportar em diferentes formatos.

![pqLAB](./screenshots/05-fichamentos.png)

![pqLAB](./screenshots/05-fichamentos-exp.png)


### 7. Arguições e Pareceres

Prepare arguições de bancas e pareceres, com edição inline em markdown e exportação para Word.

![pqLAB](./screenshots/08-revisoes.png)

![pqLAB](./screenshots/08-revisoes-exp.png)


### 8. Planos

Cadastre planos de trabalho ou programas de disciplinas, associando a descrição de atividades e recomendações de leitura a datas específicas e organizando por temas, em um sistema simples de *drag and drop*. Os planos podem ser ainda exportados em diferentes formatos para fácil compartilhamento.

![pqLAB](./screenshots/06-planos.png)

![pqLAB](./screenshots/06-planos-exp.png)


### 9. Submissões

Gerencie o ciclo de vida dos artigos submetidos a periódicos e congressos em um quadro Kanban com cinco colunas: Purgatório, Resumo ou Draft, Queue, Em Avaliação e Aguardando Publicação. Cada submissão pode ter autores, resumo e um log cronológico de eventos (submissões, rodadas de revisão, aceites e recusas) registrado na forma de uma linha do tempo.

![pqLAB](./screenshots/09-submissoes.png)

![pqLAB](./screenshots/09-submissoes-exp.png)


### 10. Visualização em Mapa

Acompanhe e visualize as associações construídas a partir de [[links internos]] nas suas anotações de diário de campo, tarefas, fichamentos, listas e outros módulos em um mapa mental interativo, produzido a partir de um grafo *force-directed* gerado automaticamente com os dados providos pelos módulos.

![pqLAB](./screenshots/07-mapa.png)

![pqLAB](./screenshots/07-mapa-exp.png)


---

# 🚀 Como começar

## Usar sem instalar nada (recomendado)

Basta ter uma conta no GitHub. Abra **[pqlab.colab.meme](https://pqlab.colab.meme/#/primeiro-acesso)** e siga os três passos da página **Primeiro acesso**:

1. criar um repositório **privado** para os seus dados;
2. gerar uma chave restrita (*fine-grained token*) com *Contents: Read and write* apenas nesse repositório, sem vencimento;
3. colar a chave no pqLAB.

Nos acessos seguintes, o nome do repositório e a chave funcionam como login e senha, em qualquer dispositivo.

Os dados ficam no seu repositório. Os responsáveis pelo pqLAB não têm acesso a eles nem à sua chave; como em qualquer site, você confia no código publicado (aberto e auditável).

## Instalação independente (fork)

1. Faça um [fork do pqLAB](https://github.com/ombudsmanviktor/pqlab/fork).
2. No fork, em **Settings → Pages → Source**, selecione **GitHub Actions**.
3. Na aba **Actions**, habilite os workflows, escolha **Deploy pqLAB to GitHub Pages** e clique em **Run workflow**.
4. Acesse `https://SEU-USUARIO.github.io/pqlab/` e siga a página **Primeiro acesso**.

> O fork é público: nunca grave nele sua chave ou seus dados. O repositório de dados é outro, e privado.

---

## Login com Google (opcional)

Para habilitar o login com Google, edite o arquivo `public/config.json` no seu fork e preencha os campos do bloco `firebase` com as credenciais do seu projeto Firebase. O commit acionará um novo deploy automaticamente.

Deixe os campos em branco para usar apenas o modo PAT — o app funciona normalmente sem Firebase.

---

## Instalação local (desenvolvimento)

Se preferir rodar o app localmente:

```bash
git clone https://github.com/SEU-USUARIO/pqlab.git
cd pqlab
npm install
npm run dev        # http://localhost:5173
```

![pqLAB](./screenshots/00-login.png)


## Estrutura de dados criada automaticamente

```
meus-dados-pq/
│
├── data/
│   ├── projetos/              ← registro único de projetos (nome, arquivado, oculto por módulo)
│   │   └── {uuid}.yaml
│   │
│   ├── diario/                ← entradas; o campo projetoId liga a um projeto
│   │   └── {uuid}.yaml
│   │
│   ├── revisoesliteratura/    ← conteúdo de Revisões de Literatura (um arquivo por projeto)
│   │   └── {uuid}.yaml
│   │
│   ├── listasprojetos/        ← conteúdo de Listas e Memorandos: lista + canva (um arquivo por projeto)
│   │   └── {uuid}.yaml
│   │
│   ├── bookmarks/
│   │   └── {uuid}.yaml
│   │
│   ├── rssfeeds/
│   │   └── {uuid}.yaml
│   │
│   ├── fichamentos/
│   │   └── {uuid}.yaml
│   │
│   ├── planos/
│   │   └── {uuid}.yaml
│   │
│   ├── revisoes/              ← Arguições e Pareceres
│   │   └── {uuid}.yaml
│   │
│   ├── listas/                ← Tarefas (com checkbox)
│   │   └── {uuid}.yaml
│   │
│   ├── proximasleituras/      ← legado (v0.14β): mantido como backup após a migração
│   └── listassimples/         ← legado (v0.15β): mantido como backup após a migração
│
└── attachments/
    ├── diario/{id}/{arquivo}   ← PDFs, imagens etc. por módulo
    ├── revisoesliteratura/{projetoId}/{arquivo}
    ├── bookmarks/{id}/{arquivo}
    └── fichamentos/{id}/{arquivo}
```

## :clapper: Tutorial (deprecado)

> **Atenção:** este vídeo está deprecado, porque se refere a uma versão anterior do app. Telas, módulos e o processo de instalação mudaram; para começar hoje, siga a seção [Como começar](#-como-começar).

<a href="https://www.loom.com/share/a12be151ba284ed2832ec130017b1b11"><img src="screenshots/tutorial_pqlab.png"></a>

## Changelog

### v0.20β — 19 de dezembro de 2026 (versão atual estável)

#### Mudança importante: usar o pqLAB sem instalar nada

- Qualquer pessoa com conta no GitHub pode usar o endereço publicado, com seus dados no próprio repositório privado
- Tela de login simplificada: nome do repositório e chave secreta funcionam como login e senha

- Página **Primeiro acesso**: repositório privado, chave restrita e conexão em três passos, com conferência automática
- Funciona também em forks (caminhos relativos); redirecionamento automático para HTTPS

### v0.16β — 17 de dezembro de 2026

#### Canva · Tarefas · Fichamentos · README

- **Canva:** botão **Limpar tudo** ao lado de Desfazer (com confirmação; dá para desfazer em seguida)
- **Tarefas:** layout mais limpo e elegante, igual ao de Listas — grupos em cartões suaves, linhas divisórias finas, alça de arraste e ações que aparecem ao passar o mouse
- **Listas:** aba Lista com a mesma largura do Canva, novo visual e **modo numerado** (a numeração acompanha a reordenação por arrastar e vai para as exportações)
- **Fichamentos:** **tags com pílulas coloridas** (cor estável por nome), edição no formulário e no card, sugestões, filtro e busca por tag
- **Correção:** o registro de projetos agora grava em fila, com novas tentativas, evitando o erro "Erro ao salvar projeto" na primeira abertura
- README reformulado com todos os módulos e novos prints

### v0.15β — 17 de dezembro de 2026

#### Projetos compartilhados · Listas e Memorandos com Canva · Diário de Campo por projeto

- **Projetos compartilhados** entre Diário de Campo, Revisões de Literatura e Listas e Memorandos: criar/excluir vale para os três; arquivar é integrado; ocultar é por módulo (seções recolhidas "Ocultos" e "Arquivados")
- **Diário de Campo** com dashboard e entradas por projeto; entradas antigas vão para "Diário de Campo (geral)"
- **Listas e Memorandos** em projetos com abas Lista (exporta DOCX, PDF, XLS, Markdown) e Canva (caneta, notas, áreas hachuradas, conexões, zoom; exporta PNG, PDF, EPS)
- Revisões de Literatura: miniaturas nas leituras. Nenhum dado existente é perdido ou movido

### v0.14β — 4 de dezembro de 2026

#### Revisões de Literatura · Busca acadêmica · Matriz e Mapa de Lacunas · Arguições e Pareceres

#### Novo módulo: Revisões de Literatura

Módulo Revisões de Literatura (substitui Próximas Leituras): leituras organizadas em projetos, cada um com quatro abas — Próximas Leituras, Busca de Referências, Matriz de Literatura e Mapa de Lacunas de Pesquisa

Tela inicial do módulo com Atualizações Recentes (últimas leituras e projeto de origem), Dados (totais, lidas, urgentes, com estrela e progresso de leitura por projeto) e lista de Projetos (criar, renomear, excluir)

Sidebar: com o módulo ativo, os três projetos atualizados mais recentemente aparecem como submenu recolhível, junto do link "Ver mais projetos"

Próximas Leituras: checkbox Lido/A ler, estrela para itens importantes, lápis para editar metadados em diálogo, prioridade (Urgente/Normal/Não urgente), pastas para organizar as leituras com arrastar e soltar entre pastas, e filtro Todas/A ler/Lidas/Com estrela

Busca de Referências: busca acadêmica no próprio app via OpenAlex (base aberta com mais de 250 milhões de trabalhos), com resumo, número de citações e botão "Ver no Google Scholar"; busca por DOI via CrossRef; e área para arrastar PDFs

Leitura de metadados de PDF: o app procura o DOI nas primeiras páginas do arquivo e completa autores, ano e periódico pelo CrossRef; sem DOI, usa título e autores embutidos no PDF

Botão "Adicionar à Lista" em todo resultado de busca, DOI ou PDF: a leitura entra no topo da lista; referências já presentes são sinalizadas

Matriz de Literatura: tabela com uma linha por leitura e colunas Marco Teórico, Tese/Argumento, Hipóteses/RQs, Metodologia/Desenho, Principais Limitações e Principais Achados, editáveis inline; colunas personalizadas; exportação em XLS, Markdown e PDF

Mapa de Lacunas de Pesquisa: tabela com os sete tipos de lacuna (Conhecimento, Teórica, Metodológica, Empírica, Prática, População ou Contexto, Evidência Contraditória), descrição, literatura associada em pílulas "Autor, ano" e campo de preenchimento inline; tipos personalizados editáveis

#### Migração de dados

Migração automática e sem perdas: cada lista de Próximas Leituras vira um projeto com todas as leituras, prioridades, anotações e PDFs; a contagem é conferida antes de concluir e os arquivos originais em `data/proximasleituras/` ficam preservados como backup

Endereço antigo `/proximas-leituras` redireciona para o novo módulo

#### Outras mudanças

Módulo "Revisões" renomeado para "Arguições e Pareceres"

---

### v0.13β — 14 de setembro de 2026

#### Sidebar recolhível · Duplicação de planos · Recursos com rótulo · APA 7th no PDF

#### Novas funcionalidades

Sidebar recolhível no desktop: botão toggle (⊣/⊢) coloca a barra lateral em modo compacto com logo e ícone de expansão visíveis; estado persiste entre sessões via `localStorage`

Módulo Planos — botão **Duplicar plano** no card: clona um plano inteiro com novos IDs e título com sufixo "(cópia)", e abre o assistente de calendário para remapear as datas preservando títulos, descrições e referências de todas as aulas

Módulo Planos — **Recursos Adicionais**: aceita o formato `Texto (URL)` para exibir apenas o rótulo como link clicável; URLs puras continuam funcionando normalmente; recursos aparecem no cabeçalho do editor e na visão expandida do card

#### Melhorias no PDF (Planos)

Referências bibliográficas em formato **APA 7th**: cada referência em bloco próprio com autores, ano e título; URL/DOI em linha separada abaixo em azul; todo o bloco é um link PDF clicável via anotação `doc.link()`

Recursos adicionais: rótulo parsed exibido como texto azul com link PDF clicável; URL exibida em tamanho menor abaixo do rótulo quando difere do texto; QR code gerado para a URL correta

Títulos longos não ultrapassam mais a margem direita — margem de segurança de 2 mm adicionada ao cálculo de largura disponível

#### Correções

Módulo Planos: datas definidas no assistente de calendário não eram aplicadas ao editor ao criar ou duplicar um plano; corrigido forçando remontagem do `PlanoEditor` via `key` composta (`id + startDate + contagem de aulas`)

Sidebar: ícones cortados na borda ao recolher; corrigido adicionando `w-full` ao elemento raiz do `SidebarContent` e aumentando a largura recolhida de `w-12` para `w-14`

---

### v0.12β — 11 de maio de 2026

#### Atalhos de teclado no editor · Botão maximizar em Revisões · Correções

#### Novas funcionalidades

Atalhos de formatação Markdown em todos os campos de edição inline do app: Cmd/Ctrl+B (negrito), Cmd/Ctrl+I (itálico), Cmd/Ctrl+S (sublinhado); funciona sobre seleção ou insere placeholder quando não há texto selecionado

Módulo Revisões — botão **Maximizar** em cada arguição e parecer: a entrada ocupa toda a janela do browser em overlay fixo com conteúdo centralizado e expandido automaticamente; botão **Restaurar** devolve à visualização normal

Módulo Revisões — botão × para excluir seções visível ao passar o cursor sobre o título, sem necessidade de entrar no modo de edição do rótulo

#### Correções

Módulo Revisões: campo "Anotações de Outros Membros da Banca" não duplicava a cada caractere digitado (o trecho sintético injetado por `getArguicaoSecoes` era reinserido em `data.secoes` a cada render, crescendo indefinidamente)

Editor inline: `_texto_` (underscore simples) agora renderiza corretamente como itálico no editor ao vivo, assim como `*texto*`; o tokenizador passa a reconhecer ambas as sintaxes, com `__texto__` (sublinhado) consumido antes para evitar conflito

Módulo Próximas Leituras: listas colapsadas persistem entre sessões via `localStorage` — cada card lê e grava seu estado independentemente

---

### v0.11β — 8 de maio de 2026

#### Próximas Leituras: modos de visualização, campo de descrição, reordenação de listas

#### Novas funcionalidades

Três modos de visualização alternáveis por ícone no cabeçalho: **Cards** (padrão, grade de listas), **Timeline** (todos os itens de todas as listas agrupados por prioridade, com linha vertical e badge de lista) e **Tabela** (colunas Autores, Título, Ano, Publicação, Prioridade, Adicionado, Link)

Campo de **descrição** por entrada: anotações em markdown inline colapsáveis via botão StickyNote; snippet da descrição visível no modo recolhido

Botão de link externo (ExternalLink) quando não há arquivo anexado mas há DOI ou URL — diferenciado do ícone Paperclip de download de arquivo

Reordenação drag-and-drop dos próprios cards de lista (além dos itens dentro de cada lista), via alça GripVertical no cabeçalho do card; contexto DnD único na página gerencia tanto `type="LIST"` quanto `type="ITEM"`

Listas colapsáveis via botão ∧/∨ no cabeçalho do card, ocultando itens e área de adição

#### Correções

Debounce de 1,2 s no salvamento para evitar conflitos de SHA ao digitar rapidamente em campos inline (editor disparava um save por tecla, gerando escritas concorrentes na API do GitHub)

---

### v0.10β — 5 de maio de 2026

#### Novo módulo: Próximas Leituras (substitui Ordem do Dia)

#### Novas funcionalidades

Múltiplas listas de leituras pendentes exibidas como cards nomeados e reordenáveis por drag-and-drop

Importação de metadados via **DOI** (API CrossRef) ou **URL** (proxy CORS + parsing de meta tags `<og:title>`, `citation_*`); fallback para título = input quando a importação falha

Citação em **formato APA** editável inline com campos expandíveis (título, autores, ano, periódico, volume, número, páginas, DOI, URL)

**Pílulas de prioridade** clicáveis — Urgente (vermelho) / Normal (amarelo) / Não urgente (cinza) — que ciclam por clique

Reordenação de entradas por drag-and-drop dentro de cada lista; numeração automática atualizada após a reordenação

Anexo de arquivos PDF por drag-and-drop na dropzone do card ou por seleção via diálogo de arquivo; upload para o repositório GitHub

---

### v0.9β — 28 de abril de 2026

#### Melhorias em Submissões

#### Novas funcionalidades

Submissões: arquivo de cards e marcação com estrela — cards arquivados ficam ocultos por padrão com toggle para exibição

Submissões: chips de autores com adição e remoção individual

Submissões: salvamento otimista — atualização imediata na UI antes da confirmação do GitHub, sem spinner bloqueante

Submissões: recursos por card (links para versões, respostas a pareceristas, cartas etc.) com título e URL

Submissões: sugestões de tags ao digitar baseadas nas tags já existentes no quadro

Submissões: reordenação de cards por drag-and-drop dentro de cada coluna

#### Correções

Kanban: ordem dos cards armazenada em arquivo único `_order.yaml` em vez de campos por card, eliminando condição de corrida em saves simultâneos

Kanban: saves executados em série com atualização de estado in-place para evitar flickering

`ghFetch` com `cache: no-store` para evitar respostas obsoletas da API do GitHub em ambiente com cache de service worker

---

### v0.8β — 21 de abril de 2026

#### Editor inline reimplementado: contenteditable AST

O editor inline foi completamente reescrito. Em vez de uma sobreposição de <textarea>, passa a usar um <div contenteditable> com tokenizador AST próprio, eliminando qualquer deslocamento de layout ao entrar no modo de edição.

#### Novas funcionalidades

Highlighting de sintaxe Markdown em tempo real enquanto o usuário digita — **negrito**, *itálico*, ~~tachado~~, __sublinhado__, ==highlight==, [[wikilinks]]

Barra de ferramentas flutuante com underline, destaque por cor (amarelo/verde/azul/rosa) e todos os controles anteriores

Pílulas visuais para referências de página (p. 90, pp. 90–92) e numeração de tópicos (1), (2) — na renderização e no editor

Substituição automática de setas ao digitar: -> → →, <- → ←; Backspace restaura os dois caracteres originais

Selects Radix UI para Tipo de Banca e Modalidade no formulário de Arguição

Campo Instituição com autocomplete inline: até 5 sugestões abaixo do campo, ghost text para a correspondência de prefixo, Tab para aceitar, ↑↓ para navegar na lista

Labels de seção maiores nas Arguições

#### Correções

Inserção de caracteres: substituição do onBeforeInput delegado pelo React (root container) por addEventListener('beforeinput', …) nativo direto no elemento — ev.preventDefault() confiável em React 19 e Chrome ≥ 147

Dropdowns de Tipo de Banca e Modalidade exibindo apenas uma opção corrigidos (remoção de h-[var(--radix-select-trigger-height)] no viewport do Radix Select)

Sugestões do autocomplete de Instituição não desaparecem mais após cada tecla (rastreamento de lastEmittedRef para distinguir updates do próprio componente de resets externos)

Layout mobile dos cards de Arguição e Parecer: conteúdo ocupa a largura total, botões de ação ficam em linha própria abaixo

### v0.7β — 17–20 de abril de 2026

#### Edição inline introduzida em Fichamentos e Revisões

#### Novas funcionalidades

Edição inline de dois passos: clicar no texto revela campo de edição no mesmo lugar; clicar fora salva automaticamente após 1,5 s de inatividade

Auto-save com indicador de status (● Não salvo → Salvando… → ✓ Salvo)

Suporte a quebras de linha na renderização: \n simples vira <br>, \n\n vira parágrafo com espaçamento

Barra de ferramentas flutuante posicionada acima do campo ativo

#### Correções

Eliminado salto de layout ao ativar o modo de edição

Fonte, tamanho e cursor herdados corretamente do contexto visual dos cards

Overlay transparente de textarea sobre div sem deslocamento

v0.65β — 5 de abril de 2026 · DOI 10.5281/zenodo.19434033

Dark mode e melhorias no módulo Revisões

#### Novas funcionalidades

Dark mode completo com alternância persistente via botão na sidebar

Top bar mobile reposicionada sem sobreposição ao conteúdo

Módulo Revisões: importação de arguições e pareceres existentes via arquivo YAML (drag-and-drop na lista)

Módulo Revisões: ordenação da lista por data, título ou autor, com botão de direção crescente/decrescente

Módulo Revisões: contador de palavras e caracteres no campo Parecer

#### Correções

loadRevisoes passa a usar Promise.allSettled — falha em um arquivo individual não trava o carregamento da lista inteira

Auto-retry em conflito de SHA no writeYaml; importações executadas em série para evitar race conditions

Guard contra created_at indefinido em registros YAML malformados

v0.5β — 29 de março de 2026 · DOI 10.5281/zenodo.19324964

Favicon e seções dinâmicas na Arguição

#### Novas funcionalidades

Favicon SVG com ícone GraduationCap — identidade visual do pqLAB

Módulo Revisões — Arguição: seções de conteúdo dinâmicas; o usuário pode adicionar, renomear (clicando no lápis) e remover seções personalizadas além das padrão

### v0.4β — 29 de março de 2026 · DOI 10.5281/zenodo.19305324

#### Novo módulo: Submissões

#### Novas funcionalidades

Módulo Submissões: quadro Kanban para acompanhamento de artigos, capítulos e outros trabalhos submetidos a periódicos e coletâneas — migrado e adaptado do SucupiraLAB

Cor sky (azul-céu) na sidebar para o módulo Submissões, diferenciando-o do módulo Planos (roxo)

### v0.3β — 28 de março de 2026 · DOI 10.5281/zenodo.19299289

#### Novo módulo: Canvas no Listas

#### Novas funcionalidades

Módulo Listas — modo Canvas: disposição livre em 2D com drag-and-drop, tags por card e persistência de posição

Cards do Canvas com diálogo de edição, tags individuais, preview de descrição e suporte a wikilinks

#### Correções

Exportações PDF das Revisões passam a renderizar Markdown formatado — negrito, itálico e referências de página em teal bold

### v0.2β — 26 de março de 2026 · DOI 10.5281/zenodo.19229101

#### Novo módulo: Revisões

#### Novas funcionalidades

Módulo Revisões: gerenciamento de arguições de banca (TCC, mestrado, doutorado) e pareceres ad hoc, com campos estruturados por seção, referência formatada ABNT/APA e exportação para PDF, DOCX e Markdown

Pílulas inline de referência de página (p. X, pp. X–Y) nos campos das Revisões

Busca por texto nas Revisões

Módulo Planos: exportação PDF com QR codes, links clicáveis e reordenação das seções da capa

#### Correções

Cabeçalho PDF e alinhamento do formulário nas Revisões

### v0.1β — 17 de março de 2026 · DOI 10.5281/zenodo.19058215

#### Lançamento inicial

Primeira versão pública do pqLAB. Plataforma web estática (React 19 + Vite + Tailwind CSS) com armazenamento em repositório GitHub do próprio pesquisador via API (YAML/Markdown).

#### Módulos

Fichamentos: diário de campo e notas de leitura com campos estruturados e exportação

Listas: listas e memorandos em modo kanban e modo canvas

Planos: planos de trabalho e de disciplina em formato estruturado com exportação PDF

Grafo: visualização automática das conexões entre registros via wikilinks [[título]]

#### Infraestrutura

Backend-less: dados armazenados diretamente no repositório GitHub do usuário (sem servidor)

Deploy estático via GitHub Actions → GitHub Pages com domínio personalizado (pqlab.ombudsmanviktor.me)

Licença GPL-3.0

---

*pqLAB — Gestão de rotinas de pesquisa · um projeto desenvolvido por [coLAB/UFF](https://colab-uff.github.io/)*
