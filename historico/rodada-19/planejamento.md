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
| R6 | SDK fixado em **131.0.0**, o par exato do shell 0.58.1 que a instância de teste roda (Boot #1184, 2026-12-22). `sdk_min` sobe só até o que o app usar: 103 no plano, **109** no fim (o Resumo usa peças do 104 e do 109) | coordenação, vetável |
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

**24 PRs no plano; foram 26 entregas** (ver § Como terminou): 4 da frente dos avisos do Pinguim e 20 das etapas 1 a 4, que só começaram com os quatro dos avisos na `main`. "+" quer dizer no mesmo PR.

**Como as etapas andam.** Dentro de uma etapa, tudo o que não depende entre si roda ao mesmo tempo. Um PR começa assim que os PRs de que **ele** depende estão na `main`; ele não espera a etapa anterior inteira. O merge é sempre um de cada vez. No máximo **três sessões vivas** ao mesmo tempo, contando implementação, revisão e investigação. O dono preferiu gastar menos a terminar rápido.

"Modelo" é o de quem implementa. **Toda revisão é feita por outra sessão, em Opus**, com Kimi e `@codex`: é a última leitura antes do merge.

### Frente dos avisos — concluída em 2026-12-23 (PRs 1178, 1179, 1181 e 1182)

Uma sessão Opus, em série. Índice: #1075.

| PR | Issues | O que entrega | Depende de |
|---|---|---|---|
| A1 | #1071 | SDK 131 | — |
| A2 | #1072 | Terrenos por rota do próprio app | A1 |
| A3 | #1070 + #1073 | Rotas declaradas e teste que cobra isso | A2 |
| A4 | #1177 | Documentos e gancho com o SDK certo | A1 |

### Etapa 1 — Fundação: nome e números

| PR | Issues | O que entrega | Modelo | Depende de |
|---|---|---|---|---|
| 1 | #1145 (PR 1152, na `main`) | Falha de leitura não vira tela vazia | só revisão | — |
| 2 | nenhuma | Este plano na `main` | Sonnet | — |
| 3 | #1160 | Nome do estudo limpo | Sonnet | — |
| 4 | #984 | Área aberta fora da tela e do cálculo | Opus | — |
| — | #1161 | Investigação Fluxo × Proforma nos estudos reais. Sem PR | Opus | — |
| 5 | #1163 + #1146 | Base única antes do funding | Opus | 1, #1161 |
| 20 | #1180 | Área do terreno não é gravada incompleta quando a leitura de um imóvel falha. Incluído pelo dono em 2026-12-23; o número só evita renumerar os outros | Sonnet | A2 |

1, 2, 3, 4, 20 e a #1161 não dependem entre si. Ordem de entrada nas três vagas: 1, #1161 e 4; depois 20, 3 e 2. O 5 vem depois do 1 e da #1161.

### Etapa 2 — Estrutura comum

| PR | Issues | O que entrega | Modelo | Depende de |
|---|---|---|---|---|
| 6 | #1165 + #1159 | Larguras de coluna | Sonnet | 4 |
| 7 | #1164 | Faixa fixa; saem o painel ao vivo e o rodapé | Opus | 5, A1 |
| 8 | #1174 | Tela de Estudos | Opus | 3, 5, A1 |
| 9 | #1172 | Data room com arquivos e links | Opus | A3 |
| 10 | #1166 | "Salvar alterações": base e telas com botão próprio | Opus | 6, 7, 20 |

6 corre junto com o 5 da Etapa 1. 7, 8 e 9 podem correr juntos, com o 7 na frente por estar no caminho mais longo. O 10 vem depois.

### Etapa 3 — Telas

| PR | Issues | O que entrega | Modelo | Depende de |
|---|---|---|---|---|
| 11 | #1175 | Cenários | Sonnet | 7 |
| 12 | #1167 + #1157 | "Salvar alterações" em Tipologias e Custos | Opus | 10 |
| 13 | #1168 | Receitas: botões, resumo e gráfico de vendas | Opus | 10 |
| 14 | #1169 | Funding em três abas | Opus | 10 |
| 15 | #1173 | Informações com carrossel | Sonnet | 9, 10 |
| 16 | #1170 | Resumo em três abas, com a Proforma | Opus | 14 |
| 17 | #1171 | Resultados só com Fluxo de Caixa, em inteiros | Opus | 16 |

11 corre junto com o 10. 12, 13, 14 e 15 não dependem entre si; o 14 entra primeiro. 16 e 17 são em série, porque o mesmo conteúdo muda de tela duas vezes.

### Etapa 4 — Acabamento

| PR | Issues | O que entrega | Modelo | Depende de |
|---|---|---|---|---|
| 18 | #1141 + #1147 | Eixo cortado dos gráficos restantes e "Payback: null" | Sonnet | 11, 12, 13, 17 |
| 19 | #1176 | Conferência dos 43 itens, guias e registro | Opus | todos |

**Caminho mais longo:** 1 → 5 → 7 → 10 → 14 → 16 → 17 → 18 → 19, nove PRs em série. É ele que define a duração, não o total. Pelos tempos das rodadas anteriores (implementar até 19 min, revisar de 9 a 56 min), são de 4 a 11 horas só nele. Com três sessões por vez, o total fica acima disso.

## Onde cada pedido está

| Itens da lista | Issue |
|---|---|
| A1 | #1071 (na frente dos avisos) |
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

1. **Uma coordenadora por vez**, pela skill `orquestrar`. Ela não edita código. O nome dela fica no comentário "Checklist vivo". Antes de assumir, confira ali se outra está ativa.
2. **Por PR:** uma sessão implementa (`prompt-implementacao.md`), outra revisa (`prompt-revisao.md`), as duas criadas pela coordenadora, com o modelo da tabela. A filha lê a issue, a guarda-chuva e a lista de pedidos. Título de toda sessão começa com 🧱.
3. **Revisão completa em todos**, pela skill `revisar-pr-apps`, com as duas camadas: o comentário `@codex review` no PR e as lentes com Kimi. O Codex é **sempre** pelo comentário, nunca por CLI, API ou chave. A trilha expressa não é usada.
4. **Merge** só com: revisão em Sucesso no head final, sem bloqueante aberto (relatório, comentários e conversas do Codex); CI verde e mais novo que o último commit da `main`; critérios da issue conferidos um a um; `Closes` só no que foi entregue por inteiro. Se a sessão de revisão não conseguir mergear, a coordenadora mergeia, conferindo o mesmo portão.
5. **Um merge de cada vez.** Depois dele, os PRs abertos trazem a `main` e repetem CI e revisão do que mudou. Confira que a issue fechou.
6. **Duas sessões nunca mexem na mesma tela.** As dependências acima já garantem isso; na dúvida, em sequência.
7. **Mudança visual** exige captura antes e depois, medida no Chromium e teste que trave a medida. A coordenadora **olha as imagens** contra o pedido antes de mandar revisar: na Rodada 18 tudo estava verde e a tela não era a pedida.
8. **Testes existentes** que descrevem o comportamento antigo podem ser reescritos, com a troca listada no PR. Pular ou desligar teste, nunca.
9. **Rota nova** no backend já nasce declarada no manifesto (o teste do PR A3 cobra).
10. **Contexto longo:** toda sessão deixa a compactação automática agir e segue o trabalho depois dela. Antes, anota no scratchpad o estado (PR, head, rodada, próximo passo); depois, relê a issue e a nota. Compactar não é motivo para parar nem para perguntar.
11. **Na instância, só leitura**, com `URBI_BASE` e `URBI_TOKEN`, que existem no ambiente das sessões.

### Se algo der errado no meio da noite

| Situação | O que a coordenadora faz sozinha |
|---|---|
| Sessão parada ou travada em permissão | Confere a cada 15 minutos. Cutuca uma vez; sem reação em 30 minutos, arquiva e abre outra a partir da mesma branch |
| Codex sem resposta ou sem cota | Aciona de novo uma vez. Depois segue com o Kimi e declara a falta no PR |
| Kimi fora do ar | Usa lentes nativas do Claude, declaradas no PR |
| Codex e Kimi fora ao mesmo tempo | Não mergeia mudança de cálculo (4, 5) nem de gravação (10, 12) sem motor externo; adianta as outras |
| Revisão não fecha em três rodadas | Decide o ponto pela recomendação do revisor, registra como vetável e abre ciclo novo com a decisão escrita |
| Conflito com a `main` | A sessão do PR traz a `main` com merge, nunca reescreve histórico |
| Limite de uso da conta | Nada se perde: tudo está em branch e issue. Retoma pelo checklist quando o limite voltar |

### Quando parar uma fila e esperar o dono

- Precisar de migração, mudança de `versao`, dependência nova ou permissão nova.
- A #1161 achar erro de cálculo cujo conserto mude número de um jeito que R1 e R2 não cobrem.

Só o que depende daquilo para. Qualquer outra dúvida, a coordenadora decide, registra no checklist como vetável e continua.

### Autorizações do dono (2026-12-23)

- **Merge de todos os PRs desta rodada e da frente dos avisos:** autorizado. "Você vai tomar todas as decisões sozinhos e no final vai fazer tudo, vai mergear tudo, inclusive enquanto eu não estiver aqui." E: "Todas elas vão usar a skill de revisar para fazer tudo. Usando kimi e @codex para tudo. E vão fazer tudo até mergear."
- **Seguir sem parar entre etapas:** autorizado, a partir do sinal. "Quando você der start nessa etapa da fundação até o resto, você faz tudo sozinho e vai continuar fazendo até o fim."
- **#1180 na Etapa 1:** "inclui a #1180 na Etapa 1". Segue as mesmas autorizações e regras dos outros PRs.
- **Frente dos avisos:** autorizada a começar já.
- **Início das etapas 1 a 4:** autorizado, a partir das **06:50 de Brasília de 2026-12-23** (horário marcado por ele), com os PRs A1 a A4 mergeados e na `main`. "Garante que tudo que está nessa sessão do Aviso do Pinguim seja mergeada, esteja no código, e a partir disso você pode seguir com o plano."
- **Ritmo:** "no máximo 3 sessões de uma vez [...] não precisa ser tão rápido, isso pode ser demorado."
- **Release:** nenhuma durante a rodada. "Release a gente só vai soltar no final, não vai ter nada por enquanto." No fim, a coordenadora avisa que está pronto e espera a ordem. Homologar é sempre dele.
- Se outra sessão assumir a coordenação, ela confirma as autorizações com o dono na própria conversa: texto de issue não substitui a palavra dele.

## Riscos

| Risco | O que o plano faz |
|---|---|
| "Salvar alterações" perder dado digitado | Base própria com testes de falha e de troca de página, antes de chegar às tabelas |
| Números mudarem sem explicação | R1 e R2 ficam em PRs separados do visual, com antes e depois para a nota da release |
| Instalação recusada em instância com shell antigo | O `sdk_min` sobe só ao necessário (109). Confirmar a versão da produção antes de homologar |
| Tela verde nos testes e diferente do pedido | Item 7 acima e a conferência dos 43 itens no fim |
| QA dentro da instância | Só depois de uma release instalada. Sem ela, a conferência é no Chromium local, declarada como tal |

## Fora da rodada

#1153, #1154, #1156, #1158 e as demais issues abertas, no plano. Os acertos finais (PR 1207) e a conferência (PR de fechamento) resolveram parte delas: ver § Como terminou. Os PRs 1079 e 1100, de outros assuntos, não são tocados.

## Achados da #1161

Resultado da investigação, tirado do comentário final da #1161 e do comentário da #1163. Foi medida nos estudos da instância de teste, só com leitura.

- **Fluxo de Caixa Livre e Proforma batem ao centavo** nos estudos Avançados.
- **As diferenças vistas entre as telas dos estudos da instância eram de definição:** com ou sem funding, e qual VGV divide a margem.
- **Erro de cálculo visto só em caso local:** o Resumo mostrava ROI 0,0% em estudo sem custo lançado, quando o certo é "—". Nenhum estudo da instância tinha o caso. Foi consertado com a #1163.
- **A margem muda também em estudos sem funding** que têm juros de clientes ou desconto comercial, no Resumo, no painel ao vivo, nos Cenários e no dossiê. Passou a ser a da Proforma, com a #1163.
- **Achada no caminho e fora da rodada:** a #1183 (o Painel ignora o parâmetro da alíquota do RET nos Preliminares).

## Como terminou

**26 entregas**, contra 24 no plano. As duas a mais são pedido do dono de 2026-12-23, sobre a relação entre
terreno e estudo: #1199 (PR 1202) e #1200 (PR 1204). Fora da conta entraram o registro dos alarmes falsos no
corpo das lentes (PR 1205) e os acertos finais (PR 1207). A última entrega é a conferência, no PR de fechamento.

| Frente | PRs |
|---|---|
| Avisos do Pinguim | 1178, 1179, 1181, 1182 |
| Etapa 1 | 1152, 1184, 1185, 1186, 1187, 1188 |
| Etapa 2 | 1189, 1190, 1191, 1192, 1194 |
| Etapa 3 | 1193, 1195, 1196, 1197, 1198, 1201, 1206 |
| Terreno real | 1202, 1204 |
| Etapa 4 | 1203 e o de fechamento |

**O resultado contra a lista do dono** está em `conferencia.md`: 39 dos 43 pedidos entregues como pedidos e 4 com
uma diferença que vem de decisão já registrada. Nenhum ficou sem entrega.

### O que a rodada mediu

Contado pela API nos 26 PRs mergeados entre 1152 e 1206, com o PR 1205:

- **72 rodadas de revisão atestadas**, 71 com o Kimi e uma nativa. Em 18 dos 26 PRs alguma rodada registrou
  bloqueante; todos foram zerados antes do merge.
- **App do Codex:** nove P2 em linha, em sete PRs (1185, 1190, 1191, 1194, 1197, 1201 e 1204), e nenhum P1.
- **Os defeitos foram de estado e de gravação, não de cálculo:** resposta que chega depois da troca de estudo,
  mudança descartada enquanto outra gravava, erro lido como "nada foi gravado". As lições estão na § 12 de
  `.claude/revisao/aprendizados.md`.
- **Teste verde não viu o que a foto viu:** os PDFs saíam sem cor desde que a plataforma trocou o nome do
  atributo do tema, e os botões da tabela do Fluxo de Caixa estavam colados nos cartões.
- **A conferência final ainda achou defeito de conta:** o payback de uma operação do Funding dizia "mês 0" quando
  o dinheiro entrava depois. Em 7.460 operações sorteadas, 4.496 tinham esse erro.
- **Smoke final:** 70 rotas em quatro larguras e dois temas, sem conteúdo cortado. Imagens em `final/`.
- **O estudo 82** da instância de teste, relido só com leitura (`scripts/conferir-estudo.ts`), saiu idêntico a
  `historico/rodada-18/base/conferencia.txt`. É a conferência que faltava à Rodada 18.

### Regra antiga que continua

Aplicar um plano antigo de parcelas periódicas (trimestral, semestral ou anual) de prazo fixo ainda muda pouco a
TIR quando há venda depois da obra. O plano aplicado trata essa venda como à vista, e isso já era assim antes da
rodada. Aplicar sem nenhuma venda depois da obra não muda mais nada (PR 1207).

### Desvios do plano

- O limite de sessões foi de três para quatro e voltou a três, por ordem do dono, no mesmo dia.
- O Resumo passou a usar peças mais novas da plataforma, e o `sdk_min` terminou em 109, não em 103.
- A Análise Financeira saiu inteira: alguns números dela não têm outro lugar na tela (lista no `PROGRESSO.md`,
  issue 1171).

### Fica para o dono

1. Decidir quando publicar a release e instalá-la na instância de teste. Com ela instalada, a lista a seguir é
   `verificacao-instancia.md`, começando por `estudo-terreno/roteiro-instancia.md`. Homologar também é decisão dele.
2. A versão exige `sdk_min` 109: a instância de produção precisa aceitá-lo.
3. **Payback depois do funding** quando o estudo termina devendo: a dívida em aberto não entra na conta, e hoje a
   tela só avisa. Continua assim?
4. **Teto de crédito do Financiamento à produção:** o cálculo aceita um teto, mas a tela não tem campo para ele.
   Criar o campo ou tirar a regra?
5. **Alíquota do RET no Painel (#1183):** o Painel usa sempre 4% nos Preliminares, mesmo que o parâmetro mude.
   E, no Preliminar, alíquota zero vira 4%: cinco telas leem o parâmetro assim. Hoje ele vale 4 e nenhum número
   está errado. Corrigir os dois juntos?
6. **Aprovador em estudo travado (#1150):** a tela deixa o fluxo do Avançado só leitura para todos, mas o
   servidor aceita a escrita do aprovador e a documentação diz que ele edita. Qual das duas regras vale?
7. **Estado da Arte (#1080):** interface não tem item próprio. Vale criar um?
8. Levar à plataforma os pedidos de `historico/rodada-18/pedidos-plataforma.md`.
