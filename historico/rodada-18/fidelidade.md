# Rodada 18 — tabela de fidelidade (fase 0)

Cada elemento do mock-up aprovado (`proposta/`) contra o que os primitivos `urbi-*` dão, medido no
protótipo (`prototipo/`) montado com o shell real da instância de homologação e o SDK fixado
(`@urbiverso/sdk` 93.0.0). Vereditos:

- **igual** — o primitivo faz o que o mock-up mostra;
- **equivalente** — mesma função e mesmo conteúdo, com o desenho da plataforma;
- **não dá** — o contrato não oferece; vai o texto do pedido à plataforma.

As capturas estão em `prototipo/capturas/`, com o nome `<tela>[-alt-<escolha>]-<largura>-<esquema>.png`
(larguras 1360, 900 e 390; esquemas escuro e claro). São 106: cada tela nas seis combinações, as
alternativas em 1360 px, e as que mudam de forma no celular (lista de Estudos em tabela, painel
ao vivo recolhido e em cartão, Funding em cartões) também em 390 px. Lado a lado com o mock-up:

| Tela | Mock-up | Protótipo (1360, escuro) |
|---|---|---|
| Estudos | `proposta/G-Estudos.png` | `prototipo/capturas/estudos-1360-escuro.png` |
| Terrenos | `proposta/G-Terrenos.png` | `prototipo/capturas/terrenos-1360-escuro.png` |
| Benchmark | `proposta/G-Benchmark.png` | `prototipo/capturas/benchmark-1360-escuro.png` |
| Curvas | `proposta/G-Curvas.png` | `prototipo/capturas/curvas-1360-escuro.png` |
| Regiões monitoradas | `proposta/G-Regioes.png` | `prototipo/capturas/regioes-1360-escuro.png` |
| Resumo | `proposta/G-Resumo.png` | `prototipo/capturas/resumo-1360-escuro.png` |
| Empreendimento | `proposta/G-Empreendimento.png` | `prototipo/capturas/empreendimento-1360-escuro.png` |
| Custos | `proposta/G-Custos.png` | `prototipo/capturas/custos-1360-escuro.png` |
| Viabilidade | `proposta/G-Viabilidade.png` | `prototipo/capturas/viabilidade-1360-escuro.png` |
| Funding | `proposta/X-FundingProposta.png` | `prototipo/capturas/funding-1360-escuro.png` |
| Funding · janela | `proposta/X-FundingJanela.png` | `prototipo/capturas/funding-janela-1360-escuro.png` |
| Resultados | `proposta/G-Resultados.png` | `prototipo/capturas/resultados-1360-escuro.png` |
| Cenários | `proposta/G-Cenarios.png` | `prototipo/capturas/cenarios-1360-escuro.png` |
| Análise de mercado | `proposta/G-Mercado.png` | `prototipo/capturas/mercado-1360-escuro.png` |

## Como o protótipo foi medido, e o que ele não mede

- **Primitivos reais.** `prototipo/capturar.mjs` baixa o bundle público do shell da instância
  (o mesmo caminho de `scripts/celular/rodar.mjs`), mais a folha da página-base dela (reset de
  `html`/`body` e os temas gravados no banco), e serve os ícones pelo endpoint público
  `/api/shell/icones`. O protótipo (`prototipo/telas.js`) só aninha primitivos e só usa props que
  `node_modules/@urbiverso/sdk/dist/index.d.ts` declara. Nenhum `style=` e nenhuma folha de estilo
  própria: `grep -rnE 'style=|<style|static styles|css\`' historico/rodada-18/prototipo --include=*.js --include=*.html --include=*.mjs --exclude-dir=.shell`
  só acha comentários (sem o `--exclude-dir`, depois de rodar a ferramenta, ele também varre o
  bundle baixado do shell, que tem estilo próprio e não é do protótipo).
- **Duas exceções de protótipo, só para as capturas:** o atributo `data-aberto`, próprio do
  protótipo, marca os blocos que a foto mostra abertos, e `telas.js` liga neles o estado interno
  `_expandido` do `urbi-card` (ver "Blocos abertos nas capturas", abaixo). Nenhuma das duas é
  caminho para o produto.
- **Qual referência vale.** Prop e atributo: só o que o SDK fixado declara
  (`dist/index.d.ts` e `docs/`, 93.0.0). Comportamento (o que o primitivo faz com aquela prop): o
  bundle do shell da instância, que é o que roda. Quando os dois divergem, a linha diz. O caso
  medido: o `urbi-card` da instância já aceita `icone`, `selecionavel` e `selecionado`, que o
  d.ts 93.0.0 não declara (só `titulo` e `clicavel`); o protótipo não os usa, e usá-los no produto
  pede subir o pin do SDK.
- **Uma peça que não é primitivo:** `viab-grafico-stack-capital`, a torre que o app já usa hoje
  no Funding, importada do código do app sem mudança.
- **Blocos abertos nas capturas.** O `urbi-card` não tem prop para nascer aberto (P9); para as
  capturas mostrarem os blocos que o mock-up mostra abertos, `telas.js` liga o estado interno
  `_expandido`, o mesmo que o clique liga. Na tela de verdade o bloco nasce fechado.
- **Tema.** O tema da plataforma (`data-theme="urbiverso"`) nos dois esquemas, escuro e claro. A
  instância liga o esquema por `data-esquema` (`escuro`/`claro`), não por `data-theme`; é o que o
  protótipo grava no `<html>`, como a página-base da instância faz. Os outros temas da instância
  (sépia, cyberpunk, filhos e os do banco) não foram fotografados: a conferência em todos os temas
  é da fase 16.
- **Fonte.** O Google Fonts não é alcançável deste ambiente (proxy recusou `fonts.googleapis.com`),
  então as capturas saem na fonte sem serifa do sistema, não na Montserrat da instância. Muda a
  largura dos textos, não a estrutura.
- **Fora do medido:** a barra do topo da instância (marca, busca, sino e avatar) não aparece — o
  protótipo começa no `urbi-shell-page`, como o app; teclado virtual; os dados são de exemplo, os
  números do mock-up.
- **Celular sem corte:** em 390 px nenhuma tela, alternativa ou esquema tem conteúdo cortado, por
  duas medidas: nada passa da borda da tela sem rolagem (a sonda de
  `scripts/celular/rodar.mjs`), e nenhum texto é mais largo que a caixa que o contém nem escapa de
  uma caixa que o esconde (a medida que faltava: na primeira versão do protótipo a lista de Estudos
  espremia o nome do estudo numa coluna de ~50 px, que rolava por dentro e por isso passava na
  primeira). A ferramenta reprova também quando a página tem exceção, erro de console ou recurso
  que não carregou (salvo as fontes do Google, acima), e quando nenhuma tela foi medida em largura
  de celular.

## Elementos comuns do estudo Avançado

| Elemento do mock-up | Primitivo e props | Veredito |
|---|---|---|
| Barra de etapas com ✓, ! e número | `urbi-abas` com `.abas` (`label`, `icone` `fa-solid fa-circle-check` / `fa-circle-exclamation` / `fa-<n>`, `dot: 'aviso'` na pendente), `formato-desktop` `abas` ou `botoes` | **equivalente.** O ícone sai na cor do texto da aba, não verde/âmbar: só o `dot` tem cor de estado. Pílulas do mock-up não existem; o mais perto é `formato-desktop="botoes"` (escolha 4). Pedido abaixo (P1) |
| Pílula "1 pendência" | contagem no `label` ("Viabilidade · 1") mais o `dot` | **equivalente** (escolha 5) |
| Barra de etapas no celular | `urbi-abas` em `formato-mobile="botoes"` (padrão): faixa que rola de lado | **equivalente** |
| Cabeçalho: trilha, nome, status, ações | `urbi-shell-page` `titulo`, `subtitulo` ("Estudos · Incorporação · Avançado"), `dashboard`; `urbi-botao-voltar slot="voltar" texto="Estudos"`; `urbi-badge slot="header-extra" cor="info"`; `urbi-linha slot="actions" quebrar` com `urbi-botao variante="secundario" pequeno icone=…` | **equivalente.** A trilha vira o subtítulo, sob o nome, e o "‹ Estudos" vira o botão Voltar |
| Faixa com imagem/skyline atrás do título | — | **não dá.** A imagem principal vai para um cartão no Resumo (`viab-imagem-principal`, que já existe). Pedido P2 |
| "⋯" (mais ações) | `urbi-botao variante="fantasma" icone="fa-solid fa-ellipsis" ariaLabel=…` | **igual** |
| Painel "Resultado ao vivo" recolhível | `urbi-3-colunas colapsavel-direita largura-direita="320px" label-direita="Resultado ao vivo"`, conteúdo num `urbi-hospedeiro slot="direita"` | **equivalente.** No lugar do botão "Recolher" há a alça do primitivo (chevron no topo da borda); recolhido vira um trilho vertical com "Resultado ao vivo" escrito de pé (`alt-painel-recolhido`). Alternativa: `urbi-card` com `slot="detalhe"` (escolha 2) |
| Painel ao vivo no celular | o mesmo `urbi-3-colunas`: em ≤900 px vira abas | **equivalente, com um defeito medido:** as abas são três, **"Menu · Página · Resultado ao vivo"**, e "Menu" abre uma coluna vazia, porque o primitivo não deixa omitir a coluna da esquerda (`largura-esquerda="0px"` some no desktop, mas a aba fica). O mesmo vale em Terrenos ("Menu · Terrenos · Detalhe"), Benchmark e Curvas ("Curvas · Curva · Painel", com a coluna da direita vazia). Pedido P3 |
| Conteúdo do painel (margem, mini-gráfico, VGV, TIR, VPL, payback, exposição) | `urbi-prosa papel="dica"`, `urbi-grafico-area altura="90px" legenda="nunca"`, linhas `urbi-linha justificar="entre"` com `urbi-prosa` | **equivalente.** O mini-gráfico traz eixos (o primitivo não tem modo "sparkline"); pedido P4 |
| Aviso de pendências e "Ver resultados" | `urbi-banner variante="alerta"`, `urbi-botao variante="primario" bloco` | **igual** |
| Sub-abas em pílulas | `urbi-abas` aninhado (o mesmo de hoje) | **equivalente** (sublinhado, não pílula) |
| Rodapé "‹ anterior" / "Salvar e seguir…" | `urbi-linha justificar="entre"` com dois `urbi-botao` | **igual** |
| Selos de número (KPIs) | `urbi-kpi formato="texto"` em `urbi-grid min="140px"` | **equivalente.** `urbi-kpi` não tem linha de apoio: "de VGV potencial", "após funding", "sem funding: 18,4%" foram para o `rotulo`, que quebra em duas linhas quando é longo. Pedido P5 |
| Blocos recolhíveis (gráficos sob a Proforma, grupos de Viabilidade, Reconciliação) | `urbi-card` com `slot="detalhe"` | **equivalente na tela, com dois defeitos medidos no código do primitivo** (bundle da instância): (a) o clique que abre e fecha está no cartão **inteiro**, corpo e detalhe incluídos, então clicar num campo dentro do cartão (os campos de absorção de um grupo, por exemplo) **recolhe o bloco**; (b) o cartão não tem `role`, `tabindex` nem `aria-expanded`: não abre pelo teclado e o leitor de tela não ouve "expandido/recolhido". Não há texto "Recolher"/"Mostrar", só a seta. Pedido P9 |

## Painel

| Elemento | Primitivo e props | Veredito |
|---|---|---|
| Abas gerais (Estudos…Regiões) | `urbi-abas` no corpo do `urbi-shell-page` | **equivalente** (sublinhado no lugar de pílulas, à esquerda e não ao centro) |
| Ação principal (Novo estudo etc.) | `urbi-botao slot="actions" variante="primario" pequeno icone="fa-solid fa-plus"` | **igual** |
| Busca e filtros Tipo/Status | `urbi-linha quebrar` com `urbi-input expandir icone="fa-solid fa-magnifying-glass"` e `urbi-botao variante="secundario"` | **igual** |
| Estudos: resumo "6 estudos · R$ 599,9 mi de VGV" | `urbi-prosa papel="dica" inline` na linha dos filtros | **igual** (em 390 px desce para baixo dos filtros) |
| Lista de estudos em linhas | escolha 1: `urbi-lista` com `render_item` (em cima ícone, nome, apoio e `urbi-badge`; embaixo três `urbi-kpi` num `urbi-grid min="120px"`), `clicavel separador`; ou `urbi-tabela` com `render` nas colunas Estudo e Status, `clicavel responsivo="multiline"` | **equivalente.** Na lista, os três números viram cartões `urbi-kpi` (altos); na tabela ficam alinhados em colunas. A seta "→" do fim da linha não existe em nenhum dos dois: a linha inteira é clicável |
| Terrenos: tabela com selos e "Criar estudo" | `urbi-card` + `urbi-tabela` com `render` (`urbi-badge`, `urbi-botao pequeno`) | **igual** |
| Terrenos: painel de detalhe | `urbi-3-colunas` com `slot="direita"` | **equivalente** (no celular, aba "Detalhe"; e a aba "Menu" vazia, P3) |
| Terrenos: "Criar estudo Preliminar" e "Criar estudo Avançado" | `urbi-botao variante="primario" bloco` e `variante="secundario" bloco`, com o `urbi-banner variante="info"` acima | **igual** |
| Terrenos: "Abrir no Núcleo" | `urbi-botao slot="actions" variante="secundario" pequeno` | **igual** na tela; o destino depende da plataforma dar o endereço (D15, P6) |
| Terrenos: croqui do lote | — (no protótipo, `urbi-estado-vazio` no lugar) | **não dá** sem uma imagem servida pelo Núcleo; ver D15. Pedido P6 |
| Benchmark: Incorporação/Loteamento | `urbi-abas formato-desktop="botoes"` | **equivalente** |
| Benchmark: barra colorida com marcador | `urbi-grafico-medidor` (`faixas` com `var(--cor-erro|alerta|sucesso)`, `valor`, `formato="porcentagem"`) num `urbi-card` por indicador, em `urbi-grid min="260px"` | **não dá como barra reta;** o arco é o primitivo para "um valor dentro de faixas". Cada indicador vira um cartão com o medidor e os campos Valor/Regra embaixo. Pedido P7 |
| Benchmark: Valor e Regra | `urbi-input`, `urbi-select` em `urbi-linha quebrar` | **igual** |
| Benchmark: Sensibilidade à direita | `urbi-3-colunas` `slot="direita"`, `urbi-input` aos pares | **equivalente** (no celular, aba "Menu" vazia, P3) |
| Curvas: lista com mini-gráfico | `urbi-lista` com `itemAtivo` e `render_item` (nome e duração) em `urbi-3-colunas slot="esquerda"` | **equivalente, sem o mini-gráfico.** Um `urbi-grafico-linha` por item cabe, mas sai com eixos; ficou só nome e duração. Pedido P4 |
| Curvas: Nome da curva e Meses | dois `urbi-input` numa `urbi-linha` | **igual** |
| Curvas: gráfico e tabela | `urbi-grafico-area formato="porcentagem"`, `urbi-tabela` | **igual** (no celular, aba "Painel" vazia, P3) |
| Regiões: quatro números | `urbi-kpi` em `urbi-grid min="140px"` | **igual** |
| Regiões: cartão por região | `urbi-card expandir` em `urbi-grid min="260px"`, `urbi-grafico-linha altura="80px"` | **equivalente** (o gráfico traz eixos, P4) |
| Regiões: selo Ativa/Pausada e "Última coleta" | `urbi-badge cor="sucesso|padrao"`; linha de termo com `urbi-prosa` | **igual** (o selo fica na linha dos termos, não ao lado do nome: o título do `urbi-card` não aceita selo) |

## Estudo, página a página

| Página · elemento | Primitivo e props | Veredito |
|---|---|---|
| Resumo · quatro selos e quatro cartões de leitura com ícone | `urbi-kpi` em dois `urbi-grid min="140px"` | **equivalente** para os números; **não dá** para o ícone redondo dos cartões e para o selo "flutuando" sobre o cartão, que o `urbi-kpi` não tem (P5). A nota ("20% do custo", "18 meses · jun/29") vai no rótulo (P5) |
| Resumo · imagem principal | `urbi-card` com `viab-imagem-principal` (no protótipo, um `urbi-estado-vazio` no lugar) | **equivalente** (sai do cabeçalho, P2) |
| Resumo · fluxo acumulado e mensal | `urbi-grafico-area`, `urbi-grafico-colunas` em `urbi-card` | **equivalente.** As colunas negativas não ficam vermelhas: a cor é por série, não por sinal. Pedido P8 |
| Resumo · "O que falta em cada etapa" | `urbi-card` + `urbi-lista separador clicavel` com `urbi-badge cor="sucesso|alerta|padrao"` e `urbi-prosa` | **igual** (a pílula "2 pendências" vai no título do cartão) |
| Resumo · composição dos custos | `urbi-grafico-pizza formato="porcentagem"` | **equivalente:** pizza, não rosca, e sem o total no centro (o total vai no título) |
| Resumo · indicadores vs. benchmark | `urbi-grafico-medidor` por indicador em `urbi-grid min="140px"` | **não dá como barra;** medidor, como no Benchmark (P7) |
| Empreendimento · data e Pré-lançamento | `urbi-input`, `urbi-checkbox` | **igual** |
| Empreendimento · Gantt | o Gantt de hoje (`tela-fluxo-cronograma.ts`), sem mudança; no protótipo, um `urbi-estado-vazio` marca o lugar | **igual** (componente do app) |
| Empreendimento · linhas das fases | `urbi-grid min="200px"` com o nome, `urbi-select` (Início) e `urbi-input` (Duração) | **equivalente:** sem o quadradinho de cor da fase; o nome identifica a fase, e a cor dela continua no Gantt |
| Custos · tabela de orçamento | `urbi-tabela` com `render` de `urbi-input`/`urbi-select` por linha, `responsivo="multiline"`; "Adicionar custo" | **equivalente** para a tabela. **Não dá** para a barrinha de posição da janela na obra: fica o texto "Obra · 18 m · Curva S 24m". Pedido P10 |
| Custos · consolidado e avanço da obra | `urbi-card` com linhas de termo; `urbi-grafico-area` | **igual** |
| Viabilidade · aviso, "Novo grupo" | `urbi-banner variante="alerta"`, `urbi-botao` | **igual** |
| Viabilidade · cartão por grupo, recolhível | `urbi-card` (tabela no corpo, absorção e pagamento no `detalhe`) | **equivalente** |
| Viabilidade · barra empilhada de absorção e de pagamento | escolha 3: `urbi-kpi` por fase (padrão) ou `urbi-grafico-colunas empilhado formato="porcentagem"` (uma coluna por bloco); a barra horizontal do mock-up só com HTML próprio | **não dá como barra horizontal.** Ver escolha 3 e o texto do registro de exceções |
| Viabilidade · campos da absorção e do pagamento | `urbi-input` em `urbi-grid min="120px"` | **igual** |
| Funding · quatro números | `urbi-kpi` (nota no rótulo, P5) | **equivalente** |
| Funding · operações em linhas, detalhe na linha | escolha 6: `urbi-lista` com `indicador` (a cor do tipo vira o ponto à esquerda), `itemAtivo` e `render_item` que mostra o detalhe da linha aberta; ou um `urbi-card` com `detalhe` por operação | **equivalente.** O ponto de cor da `urbi-lista` fica no meio vertical do item, então na linha aberta ele desce para o meio do detalhe. A lista não tem "abrir a linha": quem abre é o app, re-renderizando o item; o `urbi-card` abre pela seta e anuncia o estado sozinho |
| Funding · ações Subir, Descer, Excluir, Editar | `urbi-botao pequeno` (Excluir em `variante="perigo"`) | **igual** na tela; dentro de um item `clicavel` da `urbi-lista`, ver o risco da escolha 6 |
| Funding · prévia de entradas e pagamentos | `urbi-grafico-colunas` com duas séries | **igual** |
| Funding · Financiamento à produção, liga/desliga | `urbi-toggle checked .ariaLabel=${…}` + `urbi-prosa` "Ligado" | **equivalente** (toggle no lugar da caixa) |
| Funding · estrutura de capital | `viab-grafico-stack-capital` (sem mudança) + `urbi-tabela` da sequência, empilhados | **igual** (a torre é a de hoje, com nível e %) |
| Funding · janela: Voltar, Cancelar, Continuar | `urbi-botao` `secundario`, `fantasma` e `primario` numa `urbi-linha justificar="entre"` | **igual** |
| Funding · janela de operação | `urbi-modal maxWidth="980px" .closeOnBackdrop=false`; etapas em `urbi-abas formato-desktop="botoes"` com ícones; campos em `urbi-linha quebrar`; "Resumo ao vivo" em `urbi-card`; `urbi-banner variante="info"` | **equivalente.** Hoje a janela usa `urbi-nav` para as etapas; as duas servem. O "⋯" do canto é o fechar do modal |
| Resultados · aviso e cinco números | `urbi-banner variante="info"`, `urbi-kpi` | **equivalente** (nota no rótulo, P5) |
| Resultados · Proforma, CSV e PDF | `urbi-card` + `urbi-tabela` + dois `urbi-botao pequeno` | **equivalente.** O vermelho dos valores negativos não sai de `urbi-tabela`; a Proforma de hoje usa `celulaProforma` (parênteses), que continua |
| Resultados · gráficos recolhíveis e Reconciliação | `urbi-card` com o gráfico no `detalhe` (abertos), Reconciliação fechada | **equivalente** |
| Cenários · parâmetros com sliders | `urbi-slider label sufixo="%" .min .max .valor` | **igual** (o valor fica ao lado da faixa, à direita) |
| Cenários · "Salvar cenário", Otimista, Pessimista | `urbi-botao variante="primario"` e dois `variante="secundario"` | **igual** |
| Cenários · seis números com variação | `urbi-kpi variante="erro"` com a variação no rótulo | **equivalente:** a cor vai no valor inteiro, não só no "−8,0%" (P5) |
| Cenários · real × simulado | `urbi-grafico-linha` com duas séries | **equivalente** (a simulada não sai tracejada; P8) |
| Cenários · cenários salvos | `urbi-tabela` | **igual** |
| Mercado · frase-resumo | `urbi-prosa` com `<b>` | **igual** |
| Mercado · projeto × mercado em barras | `urbi-grafico-medidor formato="moeda"` (faixa baixa → alta, agulha no preço do projeto) + linhas de termo | **não dá como barras;** medidor (P7). Os extremos em moeda ficam largos para o arco |
| Mercado · sinais de risco | `urbi-banner variante="alerta"` e `variante="sucesso"` | **igual** |
| Mercado · apelo: nota em anel e fatores em barras | `urbi-grafico-medidor` (0–100) e um `urbi-kpi` por fator (`variante="alerta"` abaixo de 70) | **equivalente:** arco no lugar do anel, números no lugar das barras |
| Mercado · fontes do apelo, coletado, indicadores macro | `urbi-tabela` com `urbi-badge`, `urbi-kpi` | **igual** |
| Mercado · "Recalcular", "Adicionar fonte", "Coletar agora" | `urbi-botao variante="secundario" pequeno`, numa `urbi-linha justificar="fim"` dentro do cartão (o título do `urbi-card` não aceita ação ao lado) | **equivalente** (o botão fica sob o título, não à direita dele) |

## As cinco escolhas (e uma sexta, do Funding)

Cada uma tem as duas alternativas capturadas em 1360 px, nos dois esquemas; as que mudam de
forma no celular também em 390 px.

1. **Lista de Estudos** — `estudos-1360-*.png` (`urbi-lista`) × `estudos-alt-tabela-1360-*.png`
   (`urbi-tabela`). A lista mostra VGV, Margem e ROI como cartões `urbi-kpi`, que ocupam altura; a
   tabela alinha os números em colunas e permite filtro por coluna. **Recomendação: tabela.**
2. **Painel ao vivo** — `empreendimento-1360-*.png` (`urbi-3-colunas colapsavel-direita`),
   `empreendimento-alt-painel-recolhido-1360-*.png` (o mesmo, recolhido) ×
   `empreendimento-alt-painel-cartao-1360-*.png` (`urbi-card` com `detalhe` no topo da página).
   Também em 390 px: `empreendimento-390-*.png` e `empreendimento-alt-painel-cartao-390-*.png`. As
   colunas fazem o que D2 pede (lado a lado, recolher vira trilho); o cartão economiza largura mas
   empurra o conteúdo para baixo quando aberto. **Recomendação: colunas** — com o defeito da aba
   "Menu" vazia no celular (P3) dito ao dono. O cartão, além disso, herda os dois defeitos do
   `urbi-card` recolhível (P9).
3. **Absorção e pagamento por grupo** — `viabilidade-1360-*.png` (`urbi-kpi` por fase) ×
   `viabilidade-alt-grafico-empilhado-1360-*.png` (`urbi-grafico-colunas empilhado`). A terceira
   alternativa, a barra horizontal do mock-up, **só sai com HTML próprio**, e o protótipo não a
   monta porque o critério dele é "sem CSS próprio"; a aparência dela é a do próprio mock-up
   (`proposta/G-Viabilidade.png`). Se o dono escolher a barra, a linha do registro de exceções a
   levar à plataforma é:

   > `app viabilidade` · `frontend/tela-fluxo-receitas.ts` · barra horizontal empilhada de
   > percentuais (absorção de vendas e fluxo de pagamento por grupo de unidades), com o rótulo de
   > cada fase dentro do segmento · motivo: não há primitivo de barra empilhada horizontal de 100%;
   > `urbi-grafico-colunas empilhado` é vertical e com eixos · candidata a primitivo
   > (`urbi-barra-segmentada`), útil a qualquer app que mostre composição percentual.

   **Recomendação: `urbi-kpi`** (sem exceção nova; os números já estão nos campos logo abaixo, então
   o dono pode também preferir só os campos).
4. **Barra de etapas** — `viabilidade-1360-*.png` (`formato-desktop="abas"`) ×
   `viabilidade-alt-etapas-botoes-1360-*.png` (`"botoes"`). Os botões ficam mais perto das pílulas
   do mock-up e põem o ícone acima do rótulo; ocupam o dobro da altura. **Recomendação: abas.**
5. **Contagem de pendências** — `viabilidade-1360-*.png` ("Viabilidade · 1" e o `dot`) ×
   `viabilidade-alt-contagem-dot-1360-*.png` (só o `dot`). **Recomendação: contagem no rótulo**:
   o ícone não tem cor de estado (P1), então o número é o que diferencia "1" de "3".
6. **Funding, montagem das linhas** (a #1098 deixa para esta fase) — `funding-1360-*.png`
   (`urbi-lista`, a primeira linha aberta) × `funding-alt-linha-aberta-cartao-1360-*.png` (um
   `urbi-card` com `detalhe` por operação). Medido no código do primitivo: o `urbi-card` abre e fecha
   com um clique em qualquer ponto dele, mas **não** é operável por teclado nem anuncia o estado
   (P9), e a #1098 pede as duas coisas. A `urbi-lista clicavel` dá `role="button"`, `tabindex` e
   Enter/Espaço, e `itemAtivo` marca `aria-current` na linha aberta; falta só "expandido"
   (P9). **Risco da lista, a medir na fase 9b:** com `clicavel` o item inteiro é um botão, e a linha
   aberta e a do Financiamento carregam botões e o `urbi-toggle` dentro dele. O doc garante que o
   teclado do item ignora filhos focáveis; não diz que o clique num botão interno deixa de disparar
   `urbi:lista-click` (o app teria de parar a propagação), e botão dentro de botão é ruído para o
   leitor de tela. **Recomendação: `urbi-lista`**, com o app abrindo a linha no `urbi:lista-click`
   e esse risco tratado na 9b; se não fechar, a saída é a lista sem `clicavel` com um botão
   "Mostrar/Recolher" por linha.

## Pedidos à plataforma (texto pronto)

Para o dono levar; nenhum bloqueia as fases, que usam o veredito "equivalente" enquanto isso.

- **P1 · `urbi-abas`: cor de estado no ícone da aba.** Hoje só o `dot` aceita preset de estado; o
  `icone` sai na cor do texto da aba. Pedido: um campo `estado?: 'sucesso' | 'aviso' | 'erro'` em
  `UrbiAba` que pinte o ícone com o token da variante, para barras de etapas (✓ verde, ! âmbar).
- **P9 · `urbi-card` recolhível acessível e sem clique fantasma.** Hoje o `@click` que alterna o
  `detalhe` está no cartão inteiro: clicar num campo do corpo ou do detalhe recolhe o bloco. E o
  cartão com `detalhe` não tem `role="button"`/`tabindex`/`aria-expanded`. Pedido: o gatilho é só o
  cabeçalho (título e seta), operável por teclado, com `aria-expanded`; e uma prop `aberto` para o
  app definir o estado inicial (hoje ele nasce sempre fechado). O mesmo `aria-expanded` vale para a
  `urbi-lista` que abre o item no lugar.
- **P10 · faixa de período numa linha.** Um primitivo pequeno que desenhe a posição de uma janela
  (início e duração) dentro do horizonte do projeto, numa barra fina, para linhas de custo e de
  operação ("Obra · 18 m"). Hoje o app tem o Gantt próprio, que não cabe numa linha de tabela.
- **P2 · `urbi-shell-page`: imagem atrás do título.** Uma prop `imagem` (URL) que ponha a imagem
  como fundo do topo, com o véu do tema garantindo o contraste do título. Uso: a imagem principal
  do estudo no cabeçalho.
- **P3 · `urbi-3-colunas`: coluna ausente não vira aba no celular.** Com o slot `esquerda` vazio (ou
  uma prop `sem-esquerda`), o primitivo deveria ter só duas colunas no desktop (sem a borda da
  coluna de 0 px) e só duas abas no celular. Hoje a aba "Menu" abre uma coluna vazia.
- **P4 · gráficos: modo sem eixos ("sparkline").** Uma prop `compacto` em `urbi-grafico-linha` e
  `urbi-grafico-area` que tire eixos, grade e moldura, para mini-gráficos em linhas de lista e
  painéis laterais.
- **P5 · `urbi-kpi`: linha de apoio e ícone.** Uma prop `nota` (texto pequeno abaixo do valor:
  "após funding", "de VGV potencial", "−8,0% vs. real", com `variante` própria opcional), para não
  carregar a nota no `rotulo`; e uma prop `icone`, para os cartões de leitura do Resumo (Terreno,
  Obra, Vendas, Funding).
- **P6 · Núcleo: imagem do lote.** Um endereço de imagem (croqui ou mapa) do imóvel, para o painel
  de detalhe de Terrenos; e o endereço de "Abrir no Núcleo" (D15).
- **P7 · medidor em barra.** Uma variante `forma="barra"` em `urbi-grafico-medidor` (barra
  horizontal com as mesmas `faixas` e um marcador no valor), para listas de indicadores contra meta.
- **P8 · gráficos: cor por sinal e série tracejada.** Em `urbi-grafico-colunas`, cor diferente para
  valores negativos (fluxo de caixa); em `urbi-grafico-linha`, `tracejado?: boolean` por série
  (cenário simulado).
