# Rodada 18 — conferência final contra a proposta

Feita em 2026-12-22, com os primitivos reais da instância de homologação e o backend do app sobre
banco em memória (`scripts/celular/rodar.mjs`). Estudo de exemplo, com dados sintéticos: os números
não se comparam com os do mock-up.

- `<Tela>.png`: a proposta (`../proposta/`) à esquerda e o app à direita, em 1360 px, tema escuro.
- `<Tela>-larguras.png`: o app em 1360 claro, 900 escuro, 900 claro, 390 escuro e 390 claro. Tela
  longa é cortada em 2.600 px de altura.

A proposta só existe em 1360 px no tema escuro. Nas outras larguras a conferência é de corte,
sobreposição e leitura, não de semelhança.

## Diferenças que valem para todas as telas

Todas vêm do contrato de UI ou de decisão do dono. Os códigos P1 a P10 são os de `../fidelidade.md`.

| Diferença | Motivo |
|---|---|
| Sem a imagem atrás do título | P2: o `urbi-shell-page` não tem essa área |
| Etapas e sub-abas sublinhadas, não em pílula; pendência como número e ponto | P1, mais a escolha do dono na fase 0 |
| Indicador sem a linha de nota embaixo | P5: o `urbi-kpi` não tem essa linha |
| Rodapé leva à próxima etapa, mas não salva | cada campo já grava sozinho (fase 4) |
| Sem a barra do topo da instância | o smoke não tem o chrome do shell; conferir na instância |

## Tela a tela

| Tela | Resultado | O que difere, e por quê |
|---|---|---|
| Estudos | diferente pelo contrato | Lista em `urbi-tabela` (escolha do dono). Sem o total de VGV no topo: somaria definições diferentes (PR 1118) |
| Terrenos | diferente pelo contrato | Sem croqui nem "Abrir no Núcleo" (P6 e D15). Um só "Criar estudo" (PR 1127) |
| Benchmark | diferente pelo contrato | Medidor em arco (P7). "Novo indicador" no título da seção e sensibilidade embaixo (PR 1128) |
| Curvas | diferente pelo contrato | Lista sem mini-gráfico (P4). Gráfico "Por mês" a mais (PR 1130) |
| Regiões monitoradas | diferente pelo contrato | "Adicionar região" no corpo da página (PR 1132). A curva juntava dias distantes: **defeito consertado aqui** |
| Resumo | diferente pelo contrato | Pizza em vez de rosca. Uma fileira de indicadores e os medidores a mais (PR 1110) |
| Empreendimento | diferente pelo contrato | Tabela de fases própria, com edição na linha (PR 1113) |
| Custos | diferente pelo contrato | Sem a barrinha de janela na linha (P10). Avanço da obra com os gráficos que já existiam (PR 1112). Rótulo do eixo cortado: defeito anterior à rodada, issue 1141 |
| Viabilidade | diferente pelo contrato | Absorção lida em números (escolha do dono), edição pelo botão "Editar" (PR 1111) |
| Funding | diferente pelo contrato | Os quatro totais de antes e a sequência "antes → depois" (decisão do dono). Valor quebrado no meio nos indicadores do Financiamento à produção: **defeito consertado aqui**. Eixo da Alavancagem: issue 1141 |
| Funding, janela | diferente pelo contrato | Etapas numa lista lateral, a janela da Rodada 16 (PR 1116). Valor quebrado no meio no resumo: **defeito consertado aqui** |
| Resultados | diferente pelo contrato | Gráficos abertos com seta de recolher (PR 1114). Aviso, cinco indicadores e Reconciliação ficam na sub-aba Fluxo de Caixa, como a issue da fase 10 fixou. Sem CSV e PDF só da Proforma: o Avançado nunca os teve, e a fase 10 não mudava a exportação. "Payback: null" sem data de início e número de issue na nota: **defeitos consertados aqui**. Eixo da Análise Financeira: issue 1141 |
| Cenários | diferente pelo contrato | Sete indicadores, com o VGV. Série simulada só por cor (decisões do dono, PR 1115) |
| Análise de mercado | diferente pelo contrato | Medidor em arco no lugar das barras de preço (P7). Custo e velocidade a mais. "Remover" transbordava o botão: **defeito consertado aqui** |

O painel "Resultado ao vivo", presente em quatro telas, tinha dois defeitos, também consertados aqui:
a exposição máxima saía com sinal de menos, diferente do Resumo e de Cenários, e o eixo da curva
cortava os reais cheios. A curva passou a R$ milhões.

Nenhuma tela ficou com diferença por defeito criada pela rodada. A issue 1141 guarda o único defeito
em aberto, que já aparecia nas capturas de antes da rodada (`../base/capturas/`).
