# Rodada 19 — pedidos do dono sobre a interface (2026-12-23)

Lista de preparo das issues. Fonte: pedido do dono na conversa de 2026-12-23, depois de ver a
0.1.43 na instância de teste. "Hoje" foi conferido no código da `main` em `b27ac193`.

**Regra geral dada pelo dono:** seguir o modelo do UrbiVerso à risca. O manifesto **não** leva
`"ui": false`. As telas usam as peças `urbi-*` e devem ficar parecidas com o mock-up aprovado
(`historico/rodada-18/proposta/`) na divisão das telas e no que é usado.

**O que esta rodada substitui da Rodada 18:** D2 e D3 (painel "Resultado ao vivo" e gráficos sob a
Proforma), D12 (Funding em página única), o rodapé de passo e a lista de Estudos em tabela.

## A. Base

| # | Pedido | Hoje | Observação |
|---|---|---|---|
| A1 | Atualizar o kit (SDK) | fixado em 93.0.0; a instância de teste (shell 0.58.1) é o par da 131.0.0 | Já existe a issue #1071. Vem antes das telas: traz a barra de progresso e a pizza em anel |

## B. Em todas as telas do estudo

| # | Pedido | Hoje | Observação |
|---|---|---|---|
| B1 | Nome do estudo é só o nome, sem sigla, UF e número | `montarNomeExibicao` em `backend/identificacao.ts` monta "INC - Nome - DF - 002" | Issue #1160. Tipo e UF seguem como dados dentro do estudo |
| B2 | Tirar o painel "Resultado ao vivo" de tudo | coluna direita em Empreendimento, Custos, Viabilidade, Funding e Premissas (Preliminar) | sai também o botão "Ver resultados", que mora nele |
| B3 | Faixa fixa entre o título e as abas principais, com quatro números: Resultado final, Margem líquida, TIR e Exposição máxima | não existe | Visível em todas as abas. O Preliminar não calcula TIR nem exposição. No celular a página inteira rola, então a faixa pode não ficar presa |
| B4 | Botão "Salvar alterações" no topo, ao lado de "Submeter para análise", em todas as telas | cada tela salva de um jeito: Tipologias, Custos e Receitas gravam a cada campo; Informações, Cronograma, Financeiro, Imposto e Premissas têm botão próprio | É o item mais trabalhoso: exige rascunho único por estudo |
| B5 | O botão fica apagado sem mudança e acende quando algo muda | só alguns botões fazem isso (Cronograma e Imposto) | junto do B4 |
| B6 | Aviso na tela sempre que salvar | só parte das telas avisa | junto do B4 |
| B7 | Tirar os botões de baixo (voltar, "Seguir para…") de todas as telas | `_renderRodape` em `tela-avancado.ts` e `tela-preliminar.ts` | |
| B8 | Largura de coluna suficiente para o número e o título, em toda tabela | larguras fixas em `ch`; já repetiu nas issues #334, #489, #741 e #1159 | Regra única para todas as tabelas, com teste que reprova valor ou título cortado. C, E e F dizem onde dói mais |

## C. Estudos (tela inicial)

| # | Pedido | Hoje | Observação |
|---|---|---|---|
| C1 | Implementar a tela como foi pensada | tabela de onze colunas com nome quebrado em quatro linhas | Referência `G-Estudos.png`: uma linha larga por estudo, com ícone do tipo, nome, "tipo · nível · autor", VGV, Margem, ROI, status e seta; busca pequena ao lado de Tipo e Status; total de estudos e de VGV à direita. Virou tabela na fase 0 da Rodada 18 |

## D. Resumo

| # | Pedido | Hoje | Observação |
|---|---|---|---|
| D1 | Três abas: Proforma (primeira), Indicadores e Pendências | página única | |
| D2 | Proforma sai de Resultados e vira a primeira aba do Resumo | sub-aba de Resultados | |
| D3 | Indicadores recebe os demais KPIs, o resumo e os gráficos | misturados na página | |
| D4 | "O que falta em cada etapa" vai só para a aba Pendências | ao lado do gráfico, maior que ele | |
| D5 | KPIs com tamanho padrão e alinhados | fileiras de 4, 3 e 4 cartões de formatos diferentes | |
| D6 | Tirar os textos desnecessários acima dos KPIs | nota "Indicadores e gráficos do Fluxo de Caixa após funding" e o rótulo "Resultado · margem de caixa 50%" | |
| D7 | Gráfico de fluxo volta a ocupar grande parte da tela | meia largura | |
| D8 | Gráfico de barras alinhado e maior | meia largura, desalinhado | |
| D9 | Indicadores vs. benchmark menores, numa linha só | medidores em arco, dois por linha | cabe na barra de progresso do kit novo |

## E. Empreendimento

| # | Pedido | Hoje | Observação |
|---|---|---|---|
| E1 | Todo anexo passa a morar no Data room | anexos entram por Informações; o Data room só lê | |
| E2 | Informações mostra dados gerais, com pouca coisa editável | formulário com quatro cartões | |
| E3 | Faixa de imagens que rola da esquerda para a direita, e projetos e links, tudo vindo do Data room | só a imagem principal e uma lista de nomes | o kit não tem carrossel pronto; montar com as peças existentes |
| E4 | Data room: em cada categoria, adicionar **arquivo** (com nome, para baixar) ou **link** (com nome), quantos quiser | só leitura; Terreno, Jurídico e Financeiro nem têm tipo | muda `estudo_documentos` (link, categorias, tipos de arquivo) |
| E5 | Tipologias: coluna Unidades cabe o número e o título | 8 dígitos de largura | #1159 |
| E6 | Tipologias: campo do nome cabe o nome | 150 px | |
| E7 | Tipologias: tirar a coluna Área aberta | coluna editável que **entra no VGV** (preço cheio) e no R$/m² | Decidido: sai também do cálculo (#984) |

## F. Custos

| # | Pedido | Hoje | Observação |
|---|---|---|---|
| F1 | Início e Duração, em todos os grupos: largura de três dígitos, com o título sem quebrar | com tempo customizado o campo estica a coluna (ícone, campo e sufixo) | |

## G. Viabilidade

| # | Pedido | Hoje | Observação |
|---|---|---|---|
| G1 | Absorção de vendas e Fluxo de pagamento voltam a ser dois botões no topo do grupo, com a bolinha vermelha ou verde (não editado ou editado) | dois blocos embaixo do grupo, com selos | versão original no commit `1e84a88`, `tela-fluxo-receitas.ts`; os blocos de baixo saem |
| G2 | Depois de todos os grupos, um resumo das vendas: unidades por período (pré-lançamento, lançamento, obra, pós), em quantidade e percentual, e o fluxo de pagamento, em poucos KPIs | não existe | |
| G3 | Gráfico de linha acumulado das unidades vendidas ao longo do tempo | só dentro da janela de um grupo | |

## H. Funding

| # | Pedido | Hoje | Observação |
|---|---|---|---|
| H1 | Três abas: Operações, Financiamento à produção, Estrutura de capital | página única | |
| H2 | Operações começa com KPIs de endividamento e alavancagem | usos, dívida, equity e incorporador no pico | |
| H3 | Tabela simples com toda operação ativa, financiamento à produção incluído: tipo, nome e características | linhas com cartões e detalhes abertos | a tabela existia até o commit `40e8cd61` (Tipo, Nome, Valor, Início, Taxa / retorno) |
| H4 | Clicar numa operação mostra o cartão de resumo dela embaixo, na mesma aba | abre dentro da linha | |
| H5 | Criar operação continua como está | janela com etapas | não mexer |
| H6 | Financiamento à produção: formulário fixo, já preenchido, com liga e desliga | uma linha da lista | era assim no commit `1e84a88` |
| H7 | Estrutura de capital: só o resumo e o gráfico | gráfico, tabela e cinco parágrafos | |

## I. Resultados

| # | Pedido | Hoje | Observação |
|---|---|---|---|
| I1 | Tirar os gráficos embaixo da Proforma | dois gráficos recolhíveis | |
| I2 | Excluir a aba Análise Financeira | sub-aba própria | três blocos não têm cópia em outra tela: ver a resposta 3 |
| I3 | Fluxo de Caixa sem casa decimal em nenhum valor em reais | duas casas | muda a regra registrada no `CLAUDE.md`; CSV e PDF acompanham a tela, como na Proforma |
| I4 | Investigar por que o Fluxo de Caixa não bate com a Proforma | ver abaixo | Issue #1161 |

Com D2 e I2, Resultados fica só com o Fluxo de Caixa e deixa de ter sub-abas.

## J. Cenários

| # | Pedido | Hoje | Observação |
|---|---|---|---|
| J1 | Tirar os KPIs repetidos | sete no topo e mais nove dentro do fluxo | o resultado da simulação passa a ser uma linha "Simulação atual" na tabela de cenários |
| J2 | Gráfico ao lado dos controles | à direita, mas empurrado para baixo pelos KPIs | |

## Achado do I4

Estudo do ambiente local, capturas em `historico/rodada-18/base/capturas/`:

| | Proforma | Fluxo de Caixa |
|---|---:|---:|
| Receita bruta | 124.251.450 | 124.251.450 |
| Imposto | 4.970.058 | 4.970.058 |
| Corretagem + marketing | 8.697.602 (dedução da receita) | 8.697.602 (dentro de Custos Diretos) |
| Resultado antes do funding | 40.103.675 | 40.103.675 |
| **Resultado mostrado em destaque** | **40.103.675** | **63.103.675** |

A diferença de R$ 23.000.000 é o funding: entraram 63 milhões e saíram 40. O que entrou de dívida e
de equity e não foi devolvido no prazo do estudo aparece como se fosse resultado.

No estudo 82 da instância (medido em 2026-12-19): 42.429.403 antes e 38.734.155 depois do funding.

## Respostas do dono (2026-12-23)

"Sigo suas recomendações nas três":

1. Resultado e margem da faixa fixa: **antes** do funding, iguais à Proforma.
2. Área aberta: sai também do cálculo do VGV.
3. Retorno por parte e Visão do investidor vão para Funding; o gráfico de contratação e carteira é apagado.

## Assumido, salvo correção do dono

- O que é comum (B1 a B8) vale também para o Preliminar.
- Só a regra do nome muda nos estudos existentes; nenhum estudo é apagado.
- Janelas (nova operação, absorção, pagamento) e anexos gravam no próprio botão de confirmar.
- As issues antigas #1071, #1159, #1146 e #984 são aproveitadas, não duplicadas.
- O PR 1152, aberto, mexe em falha de leitura das telas e precisa ser resolvido antes, para não conflitar.

## Ordem e issues

Em `planejamento.md`, nesta pasta.
