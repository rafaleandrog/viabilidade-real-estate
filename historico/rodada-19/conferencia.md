# Rodada 19 — conferência dos 43 pedidos

Feita em 2026-12-24 sobre a `main` em `801ae0a`, com o app rodando (`scripts/celular/rodar.mjs`, app
inteiro em 1360 e 390 px, tema claro, sem conteúdo cortado) e com o código aberto. A lista é a de
`pedidos.md`.

**Resultado: 39 entregues, 4 entregues com diferença, nenhum faltando.** As quatro diferenças são B3, C1,
D9 e H7.

Como ler: "Teste" é o arquivo que fica vermelho quando o que foi pedido é retirado do código. A retirada
foi feita de verdade, uma por uma, numa cópia do repositório; onde não foi, está dito. "Captura" é
relativa a esta pasta. Os endereços de linha foram refeitos depois do PR 1207.

## A e B — base e todas as telas

| # | Pedido | Veredito | Onde | Teste | Captura |
|---|---|---|---|---|---|
| A1 | Atualizar o kit | entregue: 131.0.0 | `package.json:20` | nenhum; a versão se confere no arquivo | — |
| B1 | Nome do estudo é só o nome | entregue | `frontend/estudo-status.ts:178`, `backend/identificacao.ts` | `frontend/nome-do-estudo.test.ts` (cobre as telas e os arquivos; a coluna `nome_exibicao`, que ninguém lê, não tem teste próprio) | `nome-do-estudo/1360-claro_.png` |
| B2 | Sem o painel "Resultado ao vivo" | entregue | não existe mais no código | `frontend/faixa-indicadores.test.ts` (acrescentado nesta conferência) | `faixa/1360-claro-av-obra-topo.png` |
| B3 | Faixa fixa com quatro números | **com diferença** | `frontend/faixa-indicadores.ts:36` e `:56`, `frontend/tela-avancado.ts:393`, `frontend/tela-preliminar.ts:220` | `frontend/render/faixa-indicadores.render.test.ts` | `faixa/1360-claro-av-obra-rolado.png` |
| B4 | "Salvar alterações" no topo, em toda tela | entregue | `frontend/tela-estudo.ts:454`, `frontend/rascunho-gravacao.ts` | `frontend/render/salvar-alteracoes.render.test.ts` | `salvar/1360-claro-2-ligado.png` |
| B5 | Apagado sem mudança, aceso com mudança | entregue | `frontend/tela-estudo.ts:453` | o mesmo | `salvar/1360-claro-1-desligado.png` |
| B6 | Aviso ao salvar | entregue | `frontend/tela-estudo.ts` | o mesmo | `salvar/1360-claro-4-salvo.png` |
| B7 | Sem os botões de baixo | entregue | não existem mais no código | `frontend/faixa-indicadores.test.ts` (o mesmo) | `faixa/1360-claro-av-obra-topo.png` |
| B8 | Coluna cabe o número e o título | entregue | `frontend/larguras-coluna.ts` | `frontend/render/larguras-colunas.render.test.ts` | `larguras/` |

**B3, a diferença.** No computador a faixa fica presa. No celular e em tela de até 900 px ela rola com a
página (decisão R10: a página inteira rola). O Preliminar mostra só Resultado e Margem, porque não
calcula TIR nem exposição (R9).

## C e D — Estudos e Resumo

| # | Pedido | Veredito | Onde | Teste | Captura |
|---|---|---|---|---|---|
| C1 | Tela de Estudos como foi pensada | **com diferença** | `frontend/estudo-cartao.ts:177` e `:129` | `frontend/render/painel-estudos-cartoes.render.test.ts` | `estudos/1360-claro-seis.png` |
| D1 | Três abas | entregue | `frontend/tela-resumo.ts` | `frontend/render/resumo-blocos.render.test.ts` | `resumo/1360-claro-proforma.png` |
| D2 | Proforma é a primeira aba do Resumo | entregue | `frontend/tela-resumo.ts:283` | o mesmo | a mesma |
| D3 | Indicadores com KPIs, resumo e gráficos | entregue | `frontend/tela-resumo.ts:292` | o mesmo | `resumo/1360-claro-indicadores.png` |
| D4 | "O que falta" só em Pendências | entregue | `frontend/tela-resumo.ts:412` | o mesmo | `resumo/1360-claro-pendencias.png` |
| D5 | KPIs do mesmo tamanho, alinhados | entregue | `frontend/tela-resumo.ts:347` | o mesmo | `resumo/1360-claro-indicadores.png` |
| D6 | Sem textos acima dos KPIs | entregue | `frontend/tela-resumo.ts:292` | o mesmo | a mesma |
| D7 | Gráfico de fluxo grande | entregue | `frontend/tela-resumo.ts` | o mesmo (três larguras) | a mesma |
| D8 | Gráfico de barras alinhado e maior | entregue | `frontend/tela-resumo.ts` | o mesmo (três larguras) | a mesma |
| D9 | Benchmark menor, numa linha só | **com diferença** | `frontend/tela-resumo.ts:510` | o mesmo | a mesma |

**C1, a diferença.** O cartão tem tudo o que o desenho pedia e mais três coisas: o terreno, a área de venda
e a data. O menu **⋯** guarda as ações que a tabela antiga tinha.

**D9, a diferença.** No Resumo do Avançado o medidor virou barra, quatro numa linha. A aba Gráficos do
Preliminar continua com os medidores em arco: o pedido falava do Resumo.

## E e F — Empreendimento e Custos

| # | Pedido | Veredito | Onde | Teste | Captura |
|---|---|---|---|---|---|
| E1 | Anexo mora no Data room | entregue | `frontend/data-room.ts`, `frontend/data-room-painel.ts` | `frontend/render/empreendimento.render.test.ts` | `data-room/1360-claro-itens.png` |
| E2 | Informações com pouca coisa editável | entregue | `frontend/tela-empreendimento-info.ts:229` e `:250` | o mesmo | `informacoes/1360-claro-1-oito-imagens.png` |
| E3 | Imagens que rolam, projetos e links | entregue | `frontend/tela-empreendimento-info.ts:164` e `:333` | o mesmo | a mesma |
| E4 | Adicionar arquivo ou link, com nome | entregue | `frontend/data-room-janela.ts:21` | `frontend/render/data-room.render.test.ts` | `data-room/1360-claro-link.png` |
| E5 | Unidades cabe número e título | entregue | `frontend/larguras-coluna.ts` | `frontend/render/larguras-colunas.render.test.ts` | `larguras/1360-claro_detalhe_10_empreendimento_tipologias.png` |
| E6 | Nome cabe o nome | entregue | `frontend/larguras-coluna.ts:24` | o mesmo | a mesma |
| E7 | Sem Área aberta, também no cálculo | entregue | `frontend/fluxo-shared.ts:243` | `frontend/area-aberta-fora.test.ts` | `area-aberta/depois-1360.png` |
| F1 | Início e Duração com largura de três dígitos | entregue | `frontend/tela-fluxo-custos.ts:1099` e `:1126` | `frontend/render/larguras-colunas.render.test.ts` | `larguras/1360-claro_detalhe_10_obra_obra.png` |

## G — Viabilidade

| # | Pedido | Veredito | Onde | Teste | Captura |
|---|---|---|---|---|---|
| G1 | Dois botões no topo do grupo, com a bolinha | entregue | `frontend/tela-fluxo-receitas.ts:424` | `frontend/render/receitas-leitura-grupos.render.test.ts` ("cada grupo tem os dois botões no topo") | `receitas/1360-claro-1-pagina.png` |
| G2 | Resumo das vendas depois dos grupos | entregue | `frontend/tela-fluxo-receitas.ts:475` | o mesmo ("Resumo das vendas") | `receitas/1360-claro-1-resumo.png` |
| G3 | Linha acumulada de unidades vendidas | entregue | `frontend/tela-fluxo-receitas.ts:505` | o mesmo | a mesma |

## H — Funding

| # | Pedido | Veredito | Onde | Teste | Captura |
|---|---|---|---|---|---|
| H1 | Três abas | entregue | `frontend/funding-abas.ts`, `frontend/tela-funding.ts:1155` | `frontend/render/funding-pagina.render.test.ts` (a barra passou a ser conferida nesta conferência: antes, tirar uma aba não acusava) | `funding/1360-claro-operacoes.png` |
| H2 | KPIs de endividamento e alavancagem | entregue | `frontend/tela-funding.ts:1050` | o mesmo | a mesma |
| H3 | Tabela simples com toda operação ativa | entregue | `frontend/tela-funding.ts:1021` | o mesmo | a mesma |
| H4 | Clicar mostra o cartão embaixo | entregue | `frontend/tela-funding.ts:793` | `frontend/render/funding-operacoes.render.test.ts` | `funding/1360-claro-linha-operacao.png` |
| H5 | Criar operação continua como está | entregue | janela não mexida | teste de render da janela; retirada não medida, porque nada mudou | — |
| H6 | Financiamento à produção: formulário fixo com liga e desliga | entregue | `frontend/tela-funding.ts:896` e `:869` | `frontend/render/funding-fap-toggle.render.test.ts` | `funding/1360-claro-financiamento-producao.png` |
| H7 | Estrutura de capital: só resumo e gráfico | **com diferença** | `frontend/tela-funding.ts:1068` | `frontend/render/funding-estrutura.render.test.ts` | `funding/1360-claro-estrutura.png` |

**H3, o que mudou nesta conferência.** O Financiamento à produção saía numa segunda tabela, com o cabeçalho
repetido. Agora é uma linha da mesma tabela, a primeira, porque a ordem é a de senioridade. Desligado, ele
não tem linha, e continua sem Subir, Descer nem Excluir.

**H7, a diferença.** Além do resumo e do gráfico, a aba traz Retorno por parte e Visão do investidor, por
decisão do dono (R3, resposta 3 de `pedidos.md`).

## I e J — Resultados e Cenários

| # | Pedido | Veredito | Onde | Teste | Captura |
|---|---|---|---|---|---|
| I1 | Sem gráficos embaixo da Proforma | entregue | `frontend/tela-resumo.ts:283` | `frontend/render/resumo-blocos.render.test.ts` | `resumo/1360-claro-proforma.png` |
| I2 | Sem a aba Análise Financeira | entregue | `frontend/tela-avancado.ts:415` | `frontend/fluxo-inteiros.test.ts` ("não aparece no app nem nos guias") | `resultados/1360-claro-resultados.png` |
| I3 | Fluxo de Caixa sem casas decimais | entregue, com CSV e PDF | `frontend/viab-format.ts:246` | `frontend/fluxo-inteiros.test.ts` | a mesma |
| I4 | Por que o Fluxo não bate com a Proforma | entregue: era o funding; hoje há uma base só, antes do funding | `frontend/indicadores-ao-vivo.ts` | `frontend/base-unica.test.ts` | `base-unica/1360-claro-fluxo.png` |
| J1 | Sem KPIs repetidos | entregue: "Simulação atual" é linha da tabela | `frontend/tela-cenarios.ts:612` | `frontend/render/cenarios-efeito.render.test.ts` | `cenarios/1360-claro_detalhe_10_cenarios_simulado.png` |
| J2 | Gráfico ao lado dos controles | entregue | `frontend/tela-cenarios.ts:451` | o mesmo | a mesma |

## O que esta conferência consertou

Cada conserto de tela tem teste que fica vermelho sem ele.

- **Estudo só para leitura:** as unidades do orçamento em Custos e a "Correção de estoque" na janela de
  Absorção pareciam clicáveis. Agora aparecem como etiqueta, com a opção em uso em destaque.
- **Análise de mercado no celular:** uma região de nome comprido empurrava o seletor para fora da tela.
- **Cronograma:** o asterisco de "Data de início do projeto" caía sozinho na linha de baixo.
- **Textos com nome antigo de página:** a linha do serviço da dívida na Proforma citava a "aba Fluxo de
  Caixa", e a aba Financeiro citava "Obra". Agora dizem Resultados e Custos › Financeiro.
- **Payback de cada operação do Funding:** saía "mês 0" quando o dinheiro entrava depois do primeiro mês, no
  cartão da operação, em Retorno por parte e no dossiê. Agora só conta depois do primeiro desembolso. Em 3.000
  estudos sorteados (7.460 operações), mudou só o payback que caía antes do desembolso, e nenhum outro
  número. O payback do projeto, antes ou depois do funding, não mudou: ele já esperava o caixa ficar negativo.
- **Abrir um estudo com o servidor em erro** dizia "Estudo não encontrado ou sem acesso". Agora diz que não foi
  possível abrir e oferece **Tentar de novo**; e o estudo que estava na tela não fica no endereço do outro.
- **Produtos do Loteamento** rolava de lado antes da hora, em tela média, por usar a largura mínima da Incorporação.
- **Guias:** oito guias com frases que não descreviam mais a tela.

## O que ficou por consertar

- **Falha de leitura em outras telas (#1153).** Custos, Cronograma, Tipologias, Análise de mercado e Receitas
  avisam que a leitura falhou, mas a tela segue vazia, como se não houvesse dado. Gráficos e Premissas do
  Preliminar nem avisam.
- **Valor inválido em campo do estudo ou de região de mercado (#1156)** ainda chega ao banco e volta como erro
  do servidor, em vez de uma recusa com o motivo.
