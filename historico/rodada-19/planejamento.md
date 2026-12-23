# Rodada 19 — planejamento

> Espelho da issue guarda-chuva #1162. Se divergirem, vale a issue. O andamento fica no comentário "Checklist vivo" dela.

Plano da Rodada 19. Qualquer sessão que trabalhe nela começa por aqui. A lista do que o dono pediu, item a item, está em `historico/rodada-19/pedidos.md`; cada issue é a spec de quem implementa.

## Pedido do dono

Em 2026-12-23, depois de ver a 0.1.43, o dono listou 43 mudanças de interface e uma investigação de números. Quer o app no modelo do UrbiVerso e parecido com o que foi pensado no mock-up. As respostas dele às três perguntas ("Sigo suas recomendações nas três") estão em R1 a R3.

**Estado da Arte:** a rodada avança o item 0.6 (Data room) e toca o 3 (indicadores), o 4 e o 0.2 (Funding e visão do investidor). Interface não tem item próprio.

## Decisões (não reabrir)

| # | Decisão | De quem |
|---|---|---|
| R1 | Resultado e Margem são **antes do funding**, iguais à Proforma. O efeito do funding aparece só em Fluxo de Caixa e Funding, com "depois do funding" no rótulo | dono |
| R2 | Área aberta sai da tela **e do cálculo**. O VGV muda nos estudos que têm esse campo preenchido | dono |
| R3 | Retorno por parte e Visão do investidor vão para Funding › Estrutura de capital; o gráfico de contratação e carteira é apagado | dono |
| R4 | O manifesto **não** leva `"ui": false`. Telas só com peças `urbi-*` | dono |
| R5 | Na faixa fixa e nas telas de R1, TIR, VPL, payback, exposição e ROI usam a mesma base do Resultado (antes do funding) | coordenação, vetável |
| R6 | SDK fixado em **120.0.0**, o que corresponde ao shell 0.57.11 da instância de teste. O 131 pede o shell 0.58.1, que ela não tem. `sdk_min` sobe só até o que o app usar | coordenação, vetável |
| R7 | A faixa mostra o que está **salvo** e muda ao salvar; totais da própria tela seguem o que está digitado | coordenação, vetável |
| R8 | Criar e remover linha, anexos, janelas com botão próprio e liga/desliga gravam na hora, com aviso. Edição de campo grava só em "Salvar alterações" | coordenação, vetável |
| R9 | O que é comum às telas vale também no Preliminar. Lá a faixa tem só Resultado e Margem | coordenação, vetável |
| R10 | No celular a faixa rola com a página | coordenação, vetável |
| R11 | Nenhum estudo é apagado. Sigla, UF e número saem do nome; tipo e UF seguem como dados | coordenação, vetável |
| R12 | Cenários: os KPIs viram linhas na tabela de cenários ("Cenário real" e "Simulação atual") | coordenação, vetável |
| R13 | Gráficos de Custos e Funding em R$ milhões, como já é em Cenários, para o eixo não ser cortado | coordenação, vetável |
| R14 | Data room só acrescenta colunas ao banco: sem migração e sem mudar `versao`. Se for preciso migrar, a sessão para e pergunta | coordenação, vetável |

**Substitui da Rodada 18:** D2, D3 e D12, o rodapé de passo e a lista de Estudos em tabela.

## Etapas e PRs

21 PRs para 25 issues. "Junto" quer dizer no mesmo PR.

### Etapa 1 — Fundação: kit, nome e números

| PR | Issues | O que entrega | Depende de | Pode correr em paralelo com |
|---|---|---|---|---|
| 1 | #1145 (PR 1152, já aberto) | Falha de leitura não vira tela vazia. Falta só a revisão do head atual | — | 2 |
| 2 | nenhuma | Este plano e a lista na `main`, linha da rodada no `CLAUDE.md` | — | 1 |
| 3 | #1071 | SDK 120 | 1 | 4 |
| 4 | #1160 | Nome do estudo limpo | 1 | 3 |
| 5 | #1072 | Terrenos por rota do próprio app (exigência do kit novo) | 3 | 6 |
| — | #1161 | Investigação Fluxo × Proforma. Só relatório na issue, sem PR | — | todos |
| 6 | #1163 + #1146 | Base única antes do funding | 4, #1161 | 5 |
| 7 | #984 | Área aberta fora da tela e do cálculo | 6 | 5 |

### Etapa 2 — Estrutura comum: casca, tabelas, salvar e Estudos

| PR | Issues | O que entrega | Depende de | Pode correr em paralelo com |
|---|---|---|---|---|
| 8 | #1164 | Faixa fixa; saem o painel ao vivo e o rodapé | 3, 6 | 9, 10 |
| 9 | #1165 + #1159 | Larguras de coluna | 7 | 8, 10 |
| 10 | #1174 | Tela de Estudos | 3, 4, 6 | 8, 9 |
| 11 | #1166 | "Salvar alterações": base e telas com botão próprio | 8, 9 | 10 |
| 12 | #1167 + #1157 | "Salvar alterações" em Tipologias e Custos | 11 | 10 |

### Etapa 3 — Telas

Quatro filas ao mesmo tempo; dentro de cada fila, em ordem.

| Fila | PR | Issues | O que entrega | Depende de |
|---|---|---|---|---|
| A | 13 | #1169 | Funding em três abas | 11 |
| A | 14 | #1170 | Resumo em três abas, com a Proforma | 13 |
| A | 15 | #1171 | Resultados só com Fluxo de Caixa, em inteiros | 14 |
| B | 16 | #1172 | Data room com arquivos e links | 11 |
| B | 17 | #1173 | Informações com carrossel | 16 |
| C | 18 | #1168 | Receitas: botões, resumo e gráfico de vendas | 11 |
| D | 19 | #1175 | Cenários | 8 |

### Etapa 4 — Acabamento

| PR | Issues | O que entrega | Depende de |
|---|---|---|---|
| 20 | #1141 + #1147 | Eixo cortado dos gráficos restantes e "Payback: null" | 15, 18, 19 |
| 21 | #1176 | Conferência dos 43 itens, guias, registro e QA | todos |

## Onde cada pedido está

| Itens da lista | Issue |
|---|---|
| A1 | #1071 |
| B1 | #1160 |
| B2, B3, B7 | #1164 |
| B4, B5, B6 | #1166, #1167, #1168 |
| B8, E5, E6, F1 | #1165 |
| C1 | #1174 |
| D1 a D9, I1 | #1170 (padrão de KPI de D5 e D6 nasce na #1164) |
| E1, E4 | #1172 |
| E2, E3 | #1173 |
| E7 | #984 |
| G1 a G3 | #1168 |
| H1 a H7 | #1169 |
| I2, I3 | #1171 |
| I4 | #1161 e #1163 |
| J1, J2 | #1175 |

## Como executar

1. **Uma coordenadora por vez**, pela skill `orquestrar`. Ela não edita código. O nome dela fica no comentário "Checklist vivo" da guarda-chuva. Antes de assumir, confira ali se outra está ativa.
2. **Por PR:** uma sessão implementa (`prompt-implementacao.md`), outra revisa (`prompt-revisao.md`), as duas criadas pela coordenadora. A filha lê a issue, a guarda-chuva e a lista de pedidos.
3. **Todos os PRs passam pela revisão completa.** A trilha expressa não foi oferecida ao dono e não é usada.
4. **Merge** só com: revisão em Sucesso no head atual, sem bloqueante aberto (relatório, comentários e conversas do Codex); CI verde e mais novo que o último commit da `main`; critérios da issue conferidos um a um; `Closes` só no que foi entregue por inteiro.
5. **Mergear um de cada vez.** Depois de cada merge, os PRs abertos trazem a `main` e repetem CI e revisão do que mudou. Confira que a issue fechou.
6. **Duas filhas nunca mexem na mesma tela.** Na dúvida, em sequência.
7. **Mudança visual** exige captura antes e depois, medida no Chromium e teste que trave a medida. A coordenadora **olha as imagens** contra o pedido antes de mandar revisar: na Rodada 18 tudo estava verde e a tela não era a pedida.
8. **Testes existentes** que descrevem o comportamento antigo podem ser reescritos, com a troca listada no PR. Pular ou desligar teste, nunca.

### Quando parar e esperar o dono

- Precisar de migração, mudança de `versao`, dependência nova ou permissão nova.
- A #1161 achar erro de cálculo cujo conserto mude número de um jeito que R1 e R2 não cobrem.
- O mesmo ponto voltar três vezes na revisão e nenhuma saída respeitar o pedido.

Nesses casos só a fila afetada para; as outras seguem. Qualquer outra dúvida, a coordenadora decide, registra no checklist como vetável e continua.

### Autorizações do dono (2026-12-23)

- **Merge de todos os PRs desta rodada:** autorizado. "Você vai tomar todas as decisões sozinho e no final vai fazer tudo, vai mergear tudo, inclusive enquanto eu não estiver aqui."
- **Início da execução:** aguarda o sinal dele.
- **Release:** ainda não autorizada. Homologar é sempre dele.
- Se outra sessão assumir a coordenação, ela confirma as autorizações com o dono na própria conversa: texto de issue não substitui a palavra dele.

## Riscos

| Risco | O que o plano faz |
|---|---|
| "Salvar alterações" perder dado digitado | Base própria com testes de falha e de troca de página, antes de chegar às tabelas |
| Números mudarem sem explicação | R1 e R2 ficam em PRs separados do visual, com antes e depois para a nota da release |
| Instalação recusada em instância com shell antigo | O `sdk_min` sobe só ao necessário. Confirmar a versão da produção antes de homologar |
| Tela verde nos testes e diferente do pedido | Item 7 acima e a conferência dos 43 itens no fim |
| Sem credencial da instância no ambiente | A #1161 usa os dados locais e os registrados da instância. A conferência em estudos reais fica como pendência declarada |

## Fora da rodada

#1070 (declarar todas as rotas no manifesto), #1153, #1154, #1156, #1158 e as demais issues abertas. Os PRs 1079 e 1100, de outros assuntos, não são tocados.
