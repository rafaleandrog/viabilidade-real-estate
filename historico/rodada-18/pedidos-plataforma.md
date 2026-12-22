# Rodada 18 — pedidos à plataforma (texto pronto)

Para o dono levar à plataforma. A app não escreve no monorepo, e nenhum pedido bloqueia a app: cada
um tem hoje um arranjo equivalente, descrito em "por que o app não contorna".

**Base da conferência:** `node_modules/@urbiverso/sdk/dist/index.d.ts` e `docs/` do SDK
**93.0.0** (o fixado no `package.json`), em 2026-12-22. A instância roda um SDK mais novo: antes de
abrir um pedido, confira se a versão atual já o atende. Os identificadores P1 a P10 são os da
`fidelidade.md`; P11 em diante vieram das fases de tela (PRs 1108 a 1130).

## Os quatro pedidos principais

### P2 · `urbi-shell-page`: imagem atrás do título

- **Falta:** uma prop `imagem` (URL) que ponha a imagem como fundo do topo, com o véu do tema
  garantindo o contraste do título.
- **Por que o app não contorna:** o topo é desenhado dentro do primitivo; a app só entrega conteúdo
  por slot e não estiliza o interior dele. A imagem principal do estudo fica fora do cabeçalho.
- **Precisaria:** a prop, o véu por tema e o comportamento no celular (altura do topo).
- **SDK 93.0.0:** `UrbiShellPage` declara `titulo`, `subtitulo`, `compacta` e `dashboard`.

### P1 + P11 · aba em formato de passo, com estado e contagem

- **Falta:** em `UrbiAba`, (a) um campo `estado?: 'sucesso' | 'aviso' | 'erro'` que pinte o `icone`
  com o token da variante (✓ verde, ! âmbar), (b) um nome acessível por aba, separado do rótulo, e
  (c) um contador próprio. No celular, a aba ativa deveria sempre ser rolada para a vista.
- **Por que o app não contorna:** só o `dot` tem cor de estado; o ícone sai na cor do texto. Sem nome
  acessível por aba, o leitor de tela só ouve o rótulo, então o app escreve a contagem nele
  ("Viabilidade · 2 pendências"). A rolagem da barra é interna ao primitivo.
- **Precisaria:** os três campos em `UrbiAba` e a rolagem até a ativa na primeira pintura.
- **SDK 93.0.0:** `UrbiAba` declara `id`, `label`, `icone`, `avatar`, `dot`, `cor` e `reordenavel`.

### P7 · medidor em barra reta

- **Falta:** uma variante `forma="barra"` em `urbi-grafico-medidor`: barra horizontal com as mesmas
  `faixas` e um marcador no valor, para listas de indicadores contra meta.
- **Por que o app não contorna:** o medidor é um arco, e barra própria seria HTML e CSS fora do
  contrato. A aba Benchmark usa o arco, um por cartão.
- **Precisaria:** a prop `forma`, com `rotulo`, `min`, `max`, `valor`, `faixas` e `formato` iguais.
- **SDK 93.0.0:** `UrbiGraficoMedidor` declara `rotulo`, `min`, `max`, `valor`, `faixas` e `formato`.

### Barra empilhada horizontal (`urbi-barra-segmentada`)

- **Falta:** uma barra horizontal de 100%, dividida em segmentos com rótulo e percentual dentro, para
  mostrar composição (absorção por fase, partes do plano de pagamento).
- **Por que o app não contorna:** `urbi-grafico-colunas` com `empilhado` só empilha na vertical, e
  nenhum primitivo escreve texto dentro de uma barra. A fase 9 mostra os números em `urbi-kpi`.
- **Precisaria:** um primitivo com `segmentos: { rotulo, valor, cor? }[]`, que resolva o rótulo que
  não cabe no segmento e o contraste do texto sobre a cor.
- **SDK 93.0.0:** não há primitivo de barra no `index.d.ts`.

## Demais pedidos registrados

### P3 · `urbi-3-colunas`: coluna ausente não vira aba no celular

- **Falta:** com o slot `esquerda` vazio (ou uma prop `sem-esquerda`), ter duas colunas no desktop e
  duas abas no celular.
- **Por que o app não contorna:** as abas são montadas pelo primitivo. No celular aparece
  "Menu · página · Resultado ao vivo", e "Menu" abre vazia.
- **SDK 93.0.0:** há `colapsavelEsquerda` e `colapsadaEsquerda`, nenhuma prop que omita a coluna.

### P4 · gráficos sem eixos ("sparkline")

- **Falta:** uma prop `compacto` em `urbi-grafico-linha` e `urbi-grafico-area` que tire eixos, grade
  e moldura, para mini-gráficos em listas e painéis laterais.
- **Por que o app não contorna:** o desenho é SVG interno. O painel ao vivo usa o gráfico com eixos, e
  a lista de curvas fica sem mini-gráfico.
- **SDK 93.0.0:** `UrbiGraficoBase` não tem essa prop (há `altura`, `legenda`, `minY`, `maxY`).

### P5 · `urbi-kpi`: linha de apoio e ícone

- **Falta:** uma prop `nota` (texto pequeno abaixo do valor, com `variante` própria opcional) e uma
  prop `icone`.
- **Por que o app não contorna:** a nota vai dentro do `rotulo`, e o cartão não tem ícone.
- **SDK 93.0.0:** `UrbiKpi` declara `rotulo`, `valor`, `variante` e `formato`.

### P6 · módulo imobiliário: imagem do lote e endereço de abrir

- **Falta:** um endereço de imagem (croqui ou mapa) do imóvel e o endereço da tela dele no módulo,
  para um "Abrir no Núcleo".
- **Por que o app não contorna:** o app só tem o que o módulo devolve, e não monta endereço de tela
  alheia. O detalhe de Terrenos sai sem croqui e sem o botão.
- **Conferência:** é contrato de dados do módulo, que o `index.d.ts` do SDK não descreve; o registro é
  o da fase 14.1 (PR 1127).

### P8 · gráficos: cor por sinal e série tracejada

- **Falta:** em `urbi-grafico-colunas`, cor diferente para valor negativo; em `urbi-grafico-linha`,
  `tracejado?: boolean` por série.
- **Por que o app não contorna:** a cor é por série. No fluxo mensal o negativo não fica vermelho, e
  nos Cenários a base e a simulada se distinguem só pela cor.
- **SDK 93.0.0:** `SerieGrafico` declara `rotulo`, `valores` e `cor`.

### P9 · `urbi-card` recolhível

- **Falta:** o gatilho ser só o cabeçalho, operável por teclado, com `aria-expanded`; uma prop
  `aberto` para o estado inicial; e um evento quando o usuário abre ou fecha.
- **Por que o app não contorna:** o clique é no cartão inteiro, e o app precisa parar a propagação no
  corpo e no detalhe. Para nascer aberto, escreve no estado interno `_expandido`: se o primitivo o
  renomear, o cartão volta a nascer fechado, sem erro.
- **SDK 93.0.0:** `UrbiCard` declara `titulo` e `clicavel`; `_expandido` é privado.

### P10 · faixa de período numa linha

- **Falta:** um primitivo pequeno que desenhe a posição de uma janela (início e duração) dentro do
  horizonte do projeto, numa barra fina que caiba numa linha de tabela.
- **Por que o app não contorna:** o Gantt do app não cabe numa linha; a coluna de período é texto.
- **SDK 93.0.0:** não há primitivo de período no `index.d.ts`.

### P12 · `urbi-botao` e `urbi-lista`: anunciar aberto e fechado

- **Falta:** `aria-expanded` no botão que abre um trecho da tela (prop `ariaExpanded` em
  `urbi-botao`) e no item de `urbi-lista` que abre o detalhe na própria linha. A doc da lista deveria
  dizer se o clique num controle dentro do item também emite `urbi:lista-click`.
- **Por que o app não contorna:** o botão e o item focáveis estão dentro do primitivo. A lista só tem
  `itemAtivo` (`aria-current`).
- **SDK 93.0.0:** nem `UrbiBotao` nem `UrbiLista` declaram prop de expandido.

### P13 · `urbi-card clicavel`: foco e Enter

- **Falta:** cartão clicável receber foco e responder a Enter e Espaço.
- **Por que o app não contorna:** medido no bundle da instância na fase 6, só o cartão `selecionavel`
  é operável por teclado, e o SDK fixado não declara `selecionavel`. Os mesmos destinos existem na
  barra de etapas e na lista "O que falta".
- **Precisaria:** teclado no `clicavel`, documentado. O bundle da instância já aceita `icone`,
  `selecionavel` e `selecionado`, que só chegam à app com o pin num SDK que os declare.

### P14 · `urbi-tabela`: linha selecionada e cor de célula

- **Falta:** um estado de linha selecionada (visual e acessível) e um meio de pintar o valor de uma
  célula por variante (negativo em vermelho).
- **Por que o app não contorna:** há `classeLinha`, mas a classe fica no shadow DOM da tabela, fora do
  alcance do CSS da app. Na aba Terrenos a linha escolhida leva o selo "Selecionado".
- **SDK 93.0.0:** `UrbiTabela` não tem prop de seleção; `UrbiColunaTabela` não tem variante de célula.

## Fora desta lista

Os pedidos abertos pela Rodada 16 (Funding) estão na linha dela, no `CLAUDE.md`, e não foram
reconferidos aqui.
