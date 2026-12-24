<!-- CORPUS-REVISAO: marcador carimbado por scripts/carimbar-corpus-revisao.mjs. NÃO edite à mão. -->
<!-- corpus=v31-28b15d90 -->

# Achados retirados — não levante de novo sem evidência nova

Cada entrada aqui é um achado que **foi levantado por uma lente, verificado, e derrubado**. O
registro existe por um motivo aritmético: sem ele, o mesmo falso positivo volta a cada revisão e
custa um ciclo de verificação do orquestrador **toda vez**.

**Como usar, se você é uma lente:** leia antes de escrever o achado. Se o que você ia levantar está
aqui, você precisa de **evidência nova** — o mundo mudou, ou a entrada está errada. Nos dois casos,
diga qual é a evidência. Silenciar um achado real por causa desta lista é tão ruim quanto repetir um
falso; a lista tira o **automático**, não o julgamento.

**Como escrever uma entrada** — os quatro campos são obrigatórios, e a bateria
`scripts/testar-corpus-revisao.mjs` reprova entrada incompleta:

```
### <título curto do achado>
- **Afirmação:** o que a lente disse
- **Por que é falsa:** a razão
- **Evidência:** o comando, o arquivo:linha ou a medição que derrubou
- **Data:** AAAA-MM-DD · PR <n>
```

Entrada que **deixou de valer** — o código mudou e o achado voltaria a ser verdadeiro — não é
apagada: ganha a linha `- **Revogada:** <motivo> · <data>` e sai de circulação com história.

⚠️ **Entradas se separam por linha em branco, nunca por `---`.** Este arquivo tem **exatamente uma**
divisória `---`, a que fecha esta explicação — e é ela que o carimbador e a bateria usam para excluir
o molde acima da contagem de entradas. Uma segunda divisória, em qualquer posição, reprova
`scripts/testar-corpus-revisao.mjs`. A regra está aqui porque é aqui que se escreve entrada; sem
isso, quem separasse duas entradas com uma divisória tomava vermelho com uma mensagem sobre o molde,
que não descreve o caso dele. Achado de lente.

---

### O binário `kimi` não existe em `/opt/node22/bin`

- **Afirmação:** *"Hoje `/opt/node22/bin` contém **apenas** `node` — não há `kimi` ali, nem em
  `/usr/local/bin`, `~/.local/bin` ou `/opt/node22/lib/node_modules."*
- **Por que é falsa:** a lente não alcança `/opt` com `Read`/`Grep`/`Glob` — o diretório de trabalho
  dela é a árvore do repositório. Ela traduziu "não consigo ler" em "não existe", que é a classe
  descrita em `aprendizados.md` § 1.
- **Evidência:** `command -v kimi` → `/opt/node22/bin/kimi`; `readlink -f` → `../lib/node_modules/@moonshot-ai/kimi-code/dist/main.mjs`;
  `ls -la` mostra o symlink. E a própria revisão que levantou o achado **estava rodando nesse binário**.
- **Data:** 2026-09-16 · PR 737

### `$HOME` expandido sem aspas dentro de `[ -s … ]`

- **Afirmação:** *"a nova expande `$HOME` nu dentro de `[ ]`, e um HOME com espaço ou `*` quebra o
  teste por word splitting/globbing"*.
- **Por que é falsa:** a expansão **está** entre aspas nos dois hooks — a própria citação que a
  lente colou no achado mostra `"$HOME/.codex/auth.json"`. A lente contradisse a evidência que ela
  mesma trouxe.
- **Evidência:** `grep -n 'codex/auth.json' .claude/lembrete-processo.sh .claude/preparar-sessao.sh`
  mostra as aspas; e com `HOME` contendo espaço o hook executa limpo (`rc=0`, medido).
- **Data:** 2026-09-16 · PR 737

### Copiar o `AGENTS.md` do monorepo faz o conhecimento do repo chegar às lentes

- **Afirmação:** o `.claude/motor-revisao.md` do monorepo afirma que *"os dois motores procuram
  `AGENTS.md` … e o injetam como dado de referência"*, do que se conclui que basta pôr o arquivo na
  raiz para a lente conhecer as convenções do repositório.
- **Por que é falsa:** **nesta escala de repositório, nada é injetado.** Num repositório minúsculo o
  CLI injeta um **retrato do projeto** — e por isso acerta até o conteúdo de arquivo que o
  `AGENTS.md` nunca apontou, o que revela que não é o `AGENTS.md` que está sendo seguido. No
  repositório real, nem o `CLAUDE.md` nem um `AGENTS.md` na raiz chegam à lente.
- **Evidência:** quatro execuções do `kimi-k3`, todas com **zero chamadas de ferramenta** — repo
  minúsculo com sentinela no `AGENTS.md`: acertou; repo minúsculo, arquivo **não apontado**: também
  acertou; repo real, sentinela do `CLAUDE.md`: **`NAO SEI`**; repo real, `AGENTS.md` na raiz com
  sentinela: **`NAO SEI`**.
- **Data:** 2026-09-16 · PR 738

> ⚠️ A terceira entrada é de natureza diferente das duas primeiras: não é falso positivo de lente, é
> **premissa de desenho** que foi medida e reprovada. Mora aqui pelo mesmo motivo — sem o registro,
> a próxima sessão lê o doc do monorepo e tenta de novo. É por causa dela que o briefing **manda
> ler** este corpo em vez de confiar em injeção automática.

### `_editarCustoUnidade:729` não segue o deslocamento imposto pelo merge

- **Afirmação:** *"o merge altera `tela-premissas.ts` em dois hunks (+13 e +1) … `_editarCustoUnidade:571`
  virou `:729`, um salto de +158, sem nenhum hunk no diff que o justifique; pelo mesmo deslocamento
  seria `:584`"* — acusando endereço `arquivo:linha` que teria deixado de resolver.
- **Por que é falsa:** a lente inferiu o deslocamento **só pelos hunks que o diff daquele PR
  mostrava**, e a função já tinha se movido num commit anterior da `main`, fora daquele patch. Ela
  mesma declarou o limite (*"a lente só enxerga o diff"*) e mesmo assim tratou a inferência como
  medição — é a classe do § 1: **o que você não consegue ler se declara NÃO VERIFICÁVEL, nunca
  "não resolve"**. O endereço estava certo.
- **Evidência:** `grep -n '_editarCustoUnidade' frontend/tela-premissas.ts` devolve `729:  private
  _editarCustoUnidade(...)` — exatamente o endereço acusado; `:584` é outra coisa (o `Promise.all`
  do carregamento de catálogo). E `scripts/guard-enderecos-doc.mjs` passa **verde** sobre
  `frontend/`, o que só acontece se o símbolo citado aparecer a ±3 linhas do alvo.
- **Data:** 2026-09-16 · PR 744

> **Se você é uma lente e for acusar endereço deslocado:** o diff do PR **não** é o histórico do
> arquivo. Um símbolo pode ter andado antes da base que você enxerga. Confirme com `grep -n` no
> arquivo real — que você tem — antes de derivar a posição por aritmética de hunks.

### O texto "com as abertas" de `tela-graficos.test.ts` ficou falso
- **Afirmação:** o texto que fala da Área Privativa Total "com as abertas" (`frontend/tela-graficos.test.ts:161`) ficou falso com a retirada da área aberta.
- **Por que é falsa:** a retirada alcançou a tipologia e o cálculo do Avançado. No Preliminar a área privativa da Incorporação continua somando as áreas abertas, e o texto fala dela. ⚠️ Só o texto é derrubado: uso errado dessa soma em algum cálculo continua achado.
- **Evidência:** `frontend/proforma.ts:561`: `areaPrivativa = rFech + nrFech + rAb + nrAb;`.
- **Data:** 2026-12-23 · PR 1184

### Alíquota do RET nula virando "—" nos indicadores do Preliminar
- **Afirmação:** com a alíquota nula a tela mostra "—" em vez de calcular com o padrão.
- **Por que é falsa:** a rota só devolve nulo quando a leitura do parâmetro falha; parâmetro sem sobrescrita resolve o `padrao` do manifesto. Mostrar "—" com o motivo, numa falha de leitura, é o comportamento pedido. ⚠️ Não alcança a alíquota `0`, que `Number(...) || 4` troca por 4: esse é outro defeito.
- **Evidência:** `backend/rotas/config.ts:23-27` (`obter` dentro de `try`, `null` só no `catch`) e `frontend/tela-preliminar.ts:221` (`MOTIVO_CONFIG`).
- **Data:** 2026-12-23 · PR 1189

### Cartões da faixa de indicadores sem `expandir` ficam com alturas diferentes
- **Afirmação:** sem `expandir`, os cartões da faixa fixa podem sair com tamanhos diferentes.
- **Por que é falsa:** a nota citada é do `urbi-card`, e a faixa usa `urbi-kpi` dentro de `urbi-grid`. Com os primitivos reais os cartões saíram iguais nas páginas e larguras medidas, e o smoke reprova diferença acima de 1 px. ⚠️ Derruba só essa causa: altura diferente por outro motivo continua achado.
- **Evidência:** `frontend/fileira-kpis.ts:48-50` e `scripts/celular/rodar.mjs:888`.
- **Data:** 2026-12-23 · PR 1189

### O `gap` de 12px no detalhe de Produtos dobra os vãos
- **Afirmação:** trocar o `urbi-hospedeiro` por um bloco com `gap: 12px` acrescenta vão entre os campos.
- **Por que é falsa:** o `urbi-hospedeiro` já empilhava o conteúdo com o mesmo vão de 12px, então os vãos não mudam.
- **Evidência:** `referencia/ui-urbiverso/primitivos.json` (`urbi-hospedeiro`, `--hospedeiro-gap`: `12px`) e `frontend/tela-premissas.ts:518` (`.detalhe-produtos`, `gap: 12px`).
- **Data:** 2026-12-23 · PR 1191

### Pré-lançamento DESLIGADO no servidor: falha ao gravar perde a duração digitada nele
- **Afirmação:** com o Pré-lançamento desligado no servidor, a falha de gravação perde o que foi digitado na linha dele.
- **Por que é falsa:** essa linha não existe na tela: ela desenha só as linhas que a rota devolve, e a rota tira o Pré-lançamento desligado. ⚠️ Com ele ligado a linha existe, e perder o digitado numa falha é defeito.
- **Evidência:** `backend/rotas/avancado.ts:475` (`filter` por `temPreLancamento`) e `frontend/tela-fluxo-cronograma.ts:244` e `:325` (as linhas vêm de `this.crono`).
- **Data:** 2026-12-23 · PR 1194

### O aviso regulatório do Funding ficou menor e só na aba Operações
- **Afirmação:** o aviso perdeu destaque e sumiu das outras abas do Funding.
- **Por que é falsa:** é o pedido do dono, na letra: "O aviso regulatório continua, em uma linha, na aba Operações." ⚠️ Se ele sumir da aba Operações, com ou sem operação cadastrada, é defeito.
- **Evidência:** corpo da issue 1169 (`gh api repos/{owner}/{repo}/issues/1169`) e `frontend/tela-funding.ts:1139`.
- **Data:** 2026-12-23 · PR 1195

### Remover uma linha descarta a pendência da linha de mesmo id noutro estudo
- **Afirmação:** o rascunho esquece por tipo e id, então remover uma linha pode atingir a de mesmo id em outro estudo.
- **Por que é falsa:** o `id` é auto-incremento da tabela inteira, não do estudo: dois estudos nunca têm linhas com o mesmo id (o `schema.json` não usa `subtipo_de`, a exceção).
- **Evidência:** `node_modules/@urbiverso/sdk/docs/banco-de-dados.md:79` (`id`: inteiro, chave primária, auto-incremento) e `grep -c subtipo_de schema.json` = 0.
- **Data:** 2026-12-23 · PR 1196

### A mensagem "a unidade permutada contou como vendida" contradiz o valor esperado
- **Afirmação:** a mensagem do `assert` afirma o contrário do que o teste espera.
- **Por que é falsa:** o terceiro argumento do `assert` é a mensagem impressa quando a asserção QUEBRA: aqui ela descreve o defeito, e isso é válido. ⚠️ Mensagem que descreve outra coisa, nem o defeito nem o esperado, continua achado.
- **Evidência:** `frontend/render/receitas-leitura-grupos.render.test.ts:108`.
- **Data:** 2026-12-23 · PR 1197

### Parcela semestral ao longo da obra muda de etiqueta (Reforço × Parcela) depois de aplicada
- **Afirmação:** o mesmo recebimento conta como Reforço no plano antigo e como Parcela no plano já aplicado, logo uma das etiquetas está errada.
- **Por que é falsa:** o recebimento muda de fato, e cada etiqueta descreve o que se recebe: o plano antigo paga no intervalo da periodicidade, e o aplicado vira `ate_marco`, mensal até o fim da obra. ⚠️ Derruba só o erro de ETIQUETA. Aplicar um plano antigo troca semestral por mensal, e se isso é correto é questão ABERTA de produto: não use esta entrada para calar um achado sobre a troca.
- **Evidência:** `frontend/fluxo-caixa-motor.ts:538-548` (`vencimentosAoLongoObra` usa o intervalo) e `:1053-1057` (`ao_longo_obra` vira `ate_marco` sem periodicidade).
- **Data:** 2026-12-23 · PR 1197
- **Revogada:** aplicar o plano antigo passou a manter o intervalo (`intervaloMeses` no componente), e a etiqueta não muda mais; se mudar, é achado · 2026-12-24

### `textoPayback` mostra `M+N` para um fluxo sem payback
- **Afirmação:** quando o mês do payback cai fora de todo período da visão Anual, `paybackMes` fica nulo, `paybackMesDoProjeto` continua preenchido e o texto sai como se houvesse payback.
- **Por que é falsa:** os períodos anuais cobrem `0..prazo-1` sem buraco, e o fluxo depois do funding tem o mesmo horizonte, então o caso não ocorre nos chamadores de hoje. ⚠️ Chamador que passe períodos de um prazo e o cálculo de outro é achado.
- **Evidência:** `periodosAnuais` em `frontend/fluxo-shared.ts:89-107`, `paybackPorPeriodo` em `frontend/fluxo-real.ts:88-94` e o mesmo prazo nos dois lados: `frontend/tela-fluxo-ver.ts:348` (`this.calc.prazo`) e `frontend/funding-motor.ts:1095` (`fluxoLivreMensal.length`).
- **Data:** 2026-12-23 · PR 1203

### `git ls-files 'frontend/*.ts'` não alcança subpastas
- **Afirmação:** a guarda que enumera o frontend com esse padrão deixa `frontend/render/` e `frontend/fixtures/` de fora.
- **Por que é falsa:** no pathspec do git o `*` casa `/`. (É o contrário do glob do shell, que o `package.json` usa nos testes e que de fato não desce.)
- **Evidência:** `git ls-files 'frontend/*.ts' | grep '^frontend/[^/]*/'` lista os arquivos das subpastas.
- **Data:** 2026-12-23 · PR 1203

### Desvincular lote ou gleba sem aviso de sucesso é REGRESSÃO
- **Afirmação:** remover um imóvel do terreno deixou de notificar o sucesso.
- **Por que é falsa:** não é regressão: antes da mudança o caminho de sucesso também só notificava a falha da área, e a lista mostra o imóvel sair. ⚠️ Derruba só a regressão: propor o aviso como melhoria é legítimo.
- **Evidência:** `git show d83d448^:frontend/tela-terreno-nucleo.ts` (`_remover` com `if (!gravou)`) e `frontend/tela-terreno-nucleo.ts:464`.
- **Data:** 2026-12-23 · PR 1204

### Resposta do estudo anterior é aplicada numa página do estudo seguinte
- **Afirmação:** a guarda de leitura (`_seq`) de uma página não confere o id do estudo, então trocar de estudo com o pedido em voo mostraria o dado do anterior.
- **Por que é falsa:** ao trocar de estudo, `viab-tela-estudo` entra em carregamento e desmonta a página; a resposta velha cai num elemento que saiu da tela. ⚠️ Vale para página desenhada por `viab-tela-estudo`. Gravação em voo que escreve no estudo errado, ou componente que não é desmontado na troca, continua achado.
- **Evidência:** `frontend/tela-estudo.ts:310` (`this.carregando = true`) e `:357` (só o carregamento é desenhado).
- **Data:** 2026-12-24 · PR 1207

### Duplicar ou criar o Avançado não revalida nome acima de 200 caracteres
- **Afirmação:** a recusa de nome longo existe em criar e renomear, e falta em duplicar e em derivar.
- **Por que é falsa:** as duas rotas copiam o nome gravado, e a coluna `estudos.nome` tem limite 200: não existe original com nome maior. ⚠️ Rota que passe a receber o nome no corpo, ou a acrescentar texto a ele, volta a ser achado.
- **Evidência:** `schema.json` (`estudos.nome`, limite 200), `backend/rotas/estudos.ts:790` e `backend/rotas/derivar-avancado.ts:705`.
- **Data:** 2026-12-24 · PR 1207

### `max-width: 100%` num primitivo é CSS de tela proibido
- **Afirmação:** limitar a largura de um `urbi-*` à do contêiner, no `static styles` da tela, viola a regra "Tela não escreve CSS" e bloqueia o merge.
- **Por que é falsa:** o app já limita assim campos do Funding, das Premissas e de Resultados; `urbi-select` e `urbi-linha` não têm prop de largura no SDK fixado, e sem o limite a opção de nome longo passa da borda no celular. ⚠️ Derruba só o limite `max-width: 100%` sem prop equivalente. Cor, espaçamento, altura ou largura fixa num primitivo continuam achado, e o conserto de fundo é pedido à plataforma.
- **Evidência:** `frontend/tela-analise-mercado.ts:109`, `frontend/funding-janela.ts:94` e `frontend/render/mercado-preliminar.render.test.ts:20` (`seletorLargura`).
- **Data:** 2026-12-24 · PR 1209
