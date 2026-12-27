# CLAUDE.md — App `viabilidade` (UrbiVerso)

Este arquivo é lido automaticamente pelo Claude Code ao iniciar qualquer sessão neste repo.

---

## Contexto do projeto

App UrbiVerso de estudo de viabilidade imobiliária. Construída sobre o shell UrbiVerso (SDK `@urbiverso/sdk`, na versão que o
`package.json` fixa). Dois tipos de estudo: **Preliminar** (análise estática) e **Avançado** (fluxo de caixa temporal). Frontend em Lit com web components `urbi-*`. Backend em `backend/rotas.js`, self-contained.

**Fontes de verdade:**
- `PROGRESSO.md` — estado atual, o que foi feito, pendências
- `INSTRUCOES-CODE.md` — master plan e contratos inegociáveis da plataforma
- `.claude/estado-da-arte/estado-da-arte.md` — o **destino** do app (versão final ideal, aprovada pelo autor); leia também
  `aprendizados.md` (como o autor decide) e `config.md` (números da rotina), na mesma pasta. Ver § Rumo ao Estado da Arte
- `schema.json` — schema de dados atual (genesis da app)
- `docs/*.md` — a documentação **servida** na instância (13 guias, `README.md` = visão geral); ver
  § Documentação da app
- `docs/shell/*.md` no monorepo `urbiverso/urbiverso` — fonte de verdade da plataforma

**Contexto de negócio (consultivo — NÃO governa comportamento):**
São **dois documentos com papéis distintos**. ⚠️ A mesma ressalva vale para os dois: são
**consultivos**, não são contrato e **não autorizam alterar a lógica existente**. Se divergirem do
código/`schema.json`/spec, **o código está certo** — a divergência vira **issue**, nunca um ajuste
automático de comportamento.

- `referencia/inteligencia-evi-incorporacao.md` — **significado econômico**: como a empresa raciocina sobre viabilidade de Incorporação (premissas, motor de vendas e recebíveis, carteira, repasse, indicadores de decisão). É conhecimento de negócio, **não descreve o app** e **não governa o runtime**. Também não deve ser rebaixado para casar com uma limitação atual do app.
- `referencia/padrao-incorporacao.md` — **dinâmica funcional**: como o app representa esse conhecimento. Leia-o quando precisar de contexto para implementar uma mudança ou resolver um issue. Ele rotula explicitamente cada trecho como **Comportamento vigente** (o que o código faz hoje), **Modelo funcional de referência** (a regra aprovada) ou **Evolução dependente de issue** — não presuma que uma regra descrita ali já está implementada. Os **anexos A–G** guardam o material do app instalado: convenções de cálculo, dicionário de campos reais, modelo de dados, armadilhas conhecidas, API, decisões históricas e os **cenários dourados de recebíveis**.

A conciliação entre os dois e o código — conceito a conceito, com evidência em `arquivo:linha` —
está em `historico/rodada-5-evi-2026-07-31.md`. A revisão de recebíveis por safras, que reconciliou os
dois documentos contra EVIs reais do projeto Calliandra, está em
`historico/revisao-recebiveis-calliandra-2026-07-31.md`.

**Este repositório é "app em repositório próprio"** (`node_modules/@urbiverso/sdk/docs/apps-em-repo-proprio.md`
— app na raiz, não sob `apps/<appId>/`), **não** um "repo de solução" instalado via `npx
@urbiverso/kit-apps`. Os dois são caminhos oficiais e distintos do SDK; avaliação completa (por que
não rodamos o kit aqui, o que foi adotado dele e o que ficou de fora) em
`historico/kit-apps-avaliacao-2026-09-17.md`. Duas skills novas vieram de lá e **são** genéricas o
bastante para este layout: `instancia-urbiverso` (Claude configura identidade própria — "Claude -
sob `<nome>`" — e opera a instância pela API: instalar/homologar app, permissão, pessoas) e `qa`
(exercita a API de uma instância viva a partir do diff de um PR, com um pool de usuários de
serviço). São **duas preparações distintas, cada uma com seu próprio par de variáveis**:
`instancia-urbiverso` pede `URBIVERSO_URL`/`URBIVERSO_TOKEN` — peça "configure o meu acesso à
instância" para criá-las. `qa` pede `URBIVERSO_QA_URL`/`URBIVERSO_QA_TOKEN_PCPAL`, de um usuário de
serviço **"QA Principal"** separado — peça "prepare o ambiente de QA" (ou "roda o smoke do primeiro
app", que conduz a preparação se faltar, perguntando antes de configurar) para essa. Nenhuma das duas está configurada
nesta sessão; a primeira pergunta que valer a pena não é "que skill preciso" — é "qual das duas
variáveis eu já configurei".

---

## Rumo ao Estado da Arte

O destino do app mora em `.claude/estado-da-arte/estado-da-arte.md` e só muda por PR que o autor mergeia. **Antes de planejar
qualquer mudança, leia esse arquivo e o `aprendizados.md` da mesma pasta** e diga em uma linha qual item do Estado da Arte o
trabalho avança (ou que está fora). Ele não autoriza substituir o que já existe, e **não altera a regra de que
`referencia/` é consultivo** (§ Contexto de negócio). A regra de toda sessão está em `.claude/rules/rumo-ao-estado-da-arte.md`,
a rotina agendada na skill `rumo-ao-estado-da-arte`, e o painel do dia é a issue "Estado da Arte: painel". A exceção de merge
da rotina está em § Merge.
O arquivo `.claude/estado-da-arte/PAUSA` (se existir) pausa a rotina agendada: só o autor o cria ou remove.

## Estado do backlog — 🟡 TERRENOS E EMPRESAS ENTREGUE, falta conferir na instância (2026-12-26) · 🟡 RODADA 19 ENTREGUE, falta conferir na instância (2026-12-24) · ✅ RODADA 18 CONCLUÍDA (2026-12-24) · ✅ RODADA 17 CONCLUÍDA (2026-12-01)

| Rodada | Escopo | Issues | Estado |
|---|---|---|---|
| **Terrenos e Empresas** (arco sem número de rodada) | Pedido do dono: saber quais terrenos do módulo imobiliário já estão em uso por estudos e agrupar estudos em **Empresas**, para ver o fluxo de caixa consolidado dos aprovados. Situação gravada numa tabela do app (`terreno_situacoes`), nada gravado no módulo; o consolidado soma o que o motor de cada estudo já calcula. Decisões D1 a D12 na guarda-chuva #1099; registro no `PROGRESSO.md` (2026-12-26, fechamento do arco) | **#1218–#1224** (7 fases) + a guarda-chuva **#1099** | 🟡 **entregue em 2026-12-26** — seis PRs de produto (1225 a 1229 e 1231) e o de fechamento. Migrações `045` e `046`, `versao` 0.1.45. Conduzido pela skill `orquestrar`: uma sessão de implementação e uma de revisão por fase, duas simultâneas, e merge sempre pela coordenadora, porque a checagem de permissão nega o merge às sessões de revisão. **O que a rodada mediu:** 15 rodadas de revisão e 15 bloqueantes, todos consertados; cinco eram frase falsa ou faltando em guia, e nenhum era erro na soma do consolidado. O App do Codex respondeu nos seis PRs e achou um P2; o Kimi rodou nas três primeiras revisões e ficou sem saldo na da fase 2, e dali em diante a fan-out saiu nativa, declarada. O corte da tabela de Terrenos no celular só apareceu com os componentes reais, e a sincronização de duas fases criou uma frase falsa num guia sem conflito nenhum. **Fora desta contagem, de outra sessão:** ajustes visuais, no PR 1232 e no da #1233. **Fica para o dono:** a release, o roteiro de teste na instância (no PR de fechamento), as duas perguntas do `PROGRESSO.md` sobre a observação do terreno e o PR do Estado da Arte. |
| **19 — Interface como o dono pediu** | 43 mudanças de tela pedidas pelo dono em 2026-12-23, depois de ver a 0.1.43: faixa fixa de indicadores no lugar do painel ao vivo, "Salvar alterações" único, Resumo e Funding em três abas, Data room com arquivos e links, tela de Estudos no desenho aprovado e uma base só de Resultado, antes do funding. Plano, PRs (4 deles da frente dos avisos do Pinguim, índice #1075) e decisões R1 a R14 em `historico/rodada-19/planejamento.md` | guarda-chuva **#1162** e as sub-issues dela | 🟡 **entregue em 2026-12-24** — 26 entregas (24 do plano e duas sobre terreno e estudo, pedidas pelo dono no meio), mais os PRs 1205 e 1207. Dos 43 pedidos, 39 entregues como pedidos e 4 com diferença que vem de decisão registrada: `historico/rodada-19/conferencia.md`. Nenhuma migração, e a `versao` não mudou. **O que a rodada mediu:** 72 rodadas de revisão em 26 PRs, 71 com o Kimi; o App do Codex achou nove P2 e nenhum P1. Os defeitos foram de estado e de gravação, não de cálculo (`.claude/revisao/aprendizados.md`, § 12). Só a foto mostrou que os PDFs saíam sem cor, e só a conferência final achou o payback "mês 0" das operações do Funding. **Fica para o dono:** a release, a lista de `historico/rodada-19/verificacao-instancia.md` e as perguntas do fim do `planejamento.md` (payback depois do funding em estudo que termina devendo, teto de crédito do Financiamento à produção, alíquota do RET no Painel, #1183). A #1075 fecha quando a release estiver instalada e os avisos sumirem |
| **18 — Interface em padrão único** | Pedido do dono: todas as telas no desenho que ele aprovou num mock-up de 13 telas (`historico/rodada-18/proposta/`), só com os primitivos da plataforma e sem mudar número. Barra de etapas no lugar da lista lateral, painel "Resultado ao vivo", Funding em página única, Análise de mercado com o Apelo dentro, Painel refeito e o Preliminar com a mesma casca. Decisões D1 a D16 na guarda-chuva #1080. Registro em `historico/rodada-18/planejamento.md` | **#1081–#1098** (18) + a guarda-chuva **#1080** + as que nasceram no meio: **#1119, #1120, #1121, #1123, #1124, #1131, #1136** | ✅ **concluída em 2026-12-24** — entregue em 2026-12-22 pelos PRs 1101 a 1140 e o de fechamento. Conferência final das telas em `historico/rodada-18/final/LEIA.md`; smoke sem corte em 1360, 900, 390 e 360px, nos dois temas. A conferência que faltava, `scripts/conferir-estudo.ts` no estudo 82, foi feita em 2026-12-24, só com leitura, e saiu idêntica à referência. **O que a rodada mediu:** o App do Codex achou um P1 e doze P2, quase todos de estado e ordem de gravação, não de cálculo; e a comparação lado a lado, no fim, ainda achou defeitos de leitura que nenhum teste via (valor quebrado no meio do número, eixo que corta o sinal de menos, "Payback: null"). O smoke só acusa conteúdo cortado: olhar a foto continua sendo um passo. **Fica para o dono:** os pedidos de `historico/rodada-18/pedidos-plataforma.md`; a release e a verificação na instância são as da Rodada 19, e a #1141 foi resolvida nela. |
| **17 — Visualização no celular** | Pedido do dono: "a visualização pelo celular está totalmente bugada, corrigir no app inteiro". Diagnóstico medido, não lido: o app rodou num Chromium em 390 e 360px com o backend do app sobre banco em memória, estudos criados pela API e os primitivos `urbi-*` **reais** do bundle público da instância de homologação; uma sonda marcou cada elemento além da borda como "rola" ou "CORTADO". O índice, com a ordem e o que não foi coberto, é a issue #1038 | **#1027–#1037** (11) + o índice **#1038** | ✅ **concluída em 2026-12-01** — dez PRs mergeados em série pela mesma sessão (merge autorizado pelo dono para a fila inteira), cada um revisado pelo App do Codex e por lentes nativas até zero bloqueantes: PR 1039 (#1027, a causa-raiz: `align-items: flex-start` em coluna fazia o conteúdo do Avançado medir a maior tabela — até 4.708px — e ser cortado), 1040 (#1028, botões do cabeçalho direto no slot `actions`), 1041 (#1029, só a coluna Linha presa no Fluxo de Caixa), 1042 (#1030 + #1031, cortes sem rolagem), 1043 (#1032, `urbi-tabela` com `responsivo="multiline"`), 1044 (#1033, Proforma e sensibilidade), 1045 (#1034, Áreas e Produtos em bloco por linha), 1046 (#1035, decisão do dono: páginas do estudo em barra de abas no celular), 1047 (#1036, KPIs, cascata deitada e eixos) e o de fechamento (#1037: `scripts/celular/rodar.mjs`, o smoke do app inteiro, manual e fora do CI). Depois da fila, o smoke saiu **sem nenhum conteúdo cortado** nas 42 rotas em 390 e 360px. Nenhuma mudança em `schema.json`, migração ou `versao`; números e exportação intactos. **O que a rodada mediu:** o App do Codex respondeu em todos os PRs e achou, nos de produto, seis P2 reais — quatro de acessibilidade no PR 1045 (o modo bloco tirava cabeçalho e células da árvore; a saída que convergiu foi inverter na raiz: cabeçalho oculto só visualmente e papéis ARIA explícitos, armadilha 14), o `align-items` do Preliminar no 1046, o rodapé da cascata no 1047 —, e, na própria ferramenta de smoke (PR 1048), dois P1 e quatro P2 que a fariam dar ✓ sem medir (primitivos não registrados, espera fixa em vez de esperar a rota, abas do Funding, Terrenos e Regiões não exercitados, borda esquerda não medida) — e, ao semear as regiões, a ferramenta achou a tabela de Regiões cortada, consertada no mesmo PR. A fan-out saiu nativa: o CLI do Codex não existe no ambiente e a instalação do CLI do Kimi foi negada pela política de permissão da sessão. **Fica para o dono:** publicar a release e conferir na Pinguim em celular (o chrome da instância, teclado virtual, tema escuro e o comportamento real do `urbi-abas` sem painéis não foram medidos aqui); levar à plataforma a falta de nome acessível não visível em `urbi-input`/`urbi-select`. |
| **16 — Funding em cartões, janela de operação e Estrutura de capital** | Pedido do dono: redesenhar a página Funding do Avançado no formato das telas de referência OSPA Capital — um cartão por operação, criação e edição numa janela com etapas, resumo ao vivo e prévia, e uma aba nova com a estrutura de capital —, só com os tipos, campos e cálculos que o app já tinha (decisões D1 a D14 na guarda-chuva #1005; avança os itens 0.4 e 4 do Estado da Arte, que não foi editado). Primeira rodada conduzida pela skill `orquestrar`: uma sessão coordenadora que não escreve código, uma sessão que refinou as sub-issues, e por fase uma sessão Opus de implementação e outra Opus de revisão, em série. Registro completo em `historico/rodada-16/planejamento.md` | **#1006–#1013** (8 fases) + a guarda-chuva **#1005** | ✅ **concluída em 2026-11-27** — oito PRs, um por fase, cada um revisado até zero bloqueantes: #1014 núcleo de cálculo (`frontend/funding-estrutura.ts`, `fmtR$Mi`, 4ª exceção de exibição), #1015 mês da âncora no navegador, #1018 cartões e página da operação, #1019 janela com etapas e `422 TIPO_IMUTAVEL` no servidor, #1020 aba Estrutura de capital (totais, torre `viab-grafico-stack-capital`, tabela da sequência), #1021 remoção de Comparar estruturas (D14), #1024 liga/desliga do Financiamento à produção com `urbi-toggle` e queda para a caixa de seleção, e o de fechamento. Nenhuma mudança em `schema.json`, migração ou `versao`. **O que a rodada mediu:** o App do Codex respondeu em todas as fases e achou P1/P2 reais de fiação e estado (prévia sobre o horizonte das operações gravadas, reordenar sem recalcular a sequência, janela destravada durante a gravação, torre e totais de simulações diferentes); a fan-out saiu pelo Kimi em todas, e o CLI do Codex não existe no ambiente. O merge das sessões de revisão foi negado pelo classificador de permissão em todas as fases, e quem mergeou foi a coordenadora, conferindo o portão PR a PR (head revisado, `revisao/bloqueantes` verde, check runs posteriores à `main`). As sobras de cada fase viraram adendo da seguinte. Segundo a coordenadora, a conferência do estudo 82 da instância de homologação (`scripts/conferir-estudo.ts`, só leitura) saiu idêntica antes e depois do arco nas linhas que já existiam: o motor não mudou de número. **Fica para o dono:** publicar a release, instalar na instância de teste, percorrer a lista de verificação visual (comentário da fase 8 na #1005) — o `urbi-toggle` de verdade e a queda só se conferem lá — e homologar; levar à plataforma os pedidos da mesma lista (`urbi-toggle` no barrel, componente de etapas, texto dentro da barra e a linha do componente no registro de exceções, token de texto sobre cor de categoria, marca de versão do `texto` do `urbi-botao-voltar`, delegação de foco declarada, Tab preso do `urbi-modal`); atualizar o item 0.4 do Estado da Arte (ainda lista a comparação de estruturas) e o princípio das exceções de exibição (são quatro); o texto do `422 FINANCIAMENTO_FIXO`, que ainda cita a caixa "Ativo"; e a chave `viab:funding-alternativas:<id>` órfã no `localStorage` de quem usou a comparação. |
| **15 — Conferência EVI Urbitá (estudos 14 e 15 da Pinguim) em sessões filhas** | Fechamento do registro da conferência de QA contra a planilha `20260925_EVI_Urbit_.xlsx`: 7 defeitos de borda, 6 decisões e 1 melhoria, com índice e ordem de trabalho no #800 e decisões do autor registradas em cada issue em 2026-10-01. Primeira rodada executada em **sessões filhas** (uma por PR, Sonnet 5.5 ou Opus 5.5 conforme o risco, tituladas `[viab - N]`), orquestradas por uma sessão que não escreve código de produto: cria as filhas, acompanha os PRs, confere mergeabilidade, CI posterior ao último commit da `main` e `revisao/bloqueantes`, pede o merge ao autor e avança a fila. Plano, fila, ondas e riscos em `historico/rodada-15/planejamento.md` | **#749, #789–#799, #801, #802** (14) + o índice **#800** + **#726** (antiga, incorporada) | ✅ **concluída em 2026-10-02** — as 14 issues da fila fechadas por **13 PRs mergeados** (11 fecham as 14; o #817 fecha a #726, incorporada; o #803 é o plano) (#803 plano, #804 #790, #805 #793, #806 #802, #807 #789+#749, #809 #801, #817 #726, #818 #796, #810 docs #794a/#797a/#799a, #821 #798, #819 #792, #820 #791+#816, #822 #795 itens 1 e 3), cada um revisado até zero bloqueantes; o #800 fechou pelo PR de encerramento. A QA entregou na Pinguim o gêmeo congelado do estudo 15 (estudo 16), o Preliminar (17) e o Avançado (18) de Loteamento, registrados no #800. **O que a rodada mediu:** o App do Codex respondeu em todos os PRs enquanto teve cota e achou P1/P2 reais (carteira zerada cedo demais no #807, POST comum deduplicado como semeadura no #806, atalho de mês único ignorado pelo ramo legado no #821), e ficou sem cota em vários heads do fim da fila; o Kimi não alcançou `api.moonshot.ai` em nenhum container (403 no CONNECT), então toda fan-out saiu nativa e declarada. A fila deixou de ser estritamente serial por decisão do autor (`"autorizo todas as sessões a mergear os próprios PRs"`): cada sessão sincronizou com a `main`, repetiu CI e rodada delta, e mergeou; o `union` do `PROGRESSO.md` aguentou todas as sincronizações pelas três medidas. **Desvios do plano:** sessões 11 e 12 fundidas num PR (itens 1 e 3 da #795 mexem na mesma linha do `schema.json`); #806 entrou antes do #807 e os PRs 817 e 818 antes do 810, por ordem direta do autor ou por ficarem verdes primeiro. **Fica para o autor:** a divergência entre o `distribuicao.md` do SDK (mudança de `opcoes` bumpa a `versao`) e o guard deste repo (bump só com migração) — o PR 822 seguiu o repo; reconfigurar o estudo 15 pela tela depois de publicar (janela das chaves do #798); a sincronização do `schema.json` pelo SDK; e as **oito issues novas** abertas pelas filhas durante revisão e QA, todas P3 e fora da rodada: #808, #811, #812, #813, #814, #815, #823 (a nota A9) e #824 (uma nona, a #816, fechou dentro da rodada pelo PR 820). O PR #751 do fork foi fechado em 2026-10-02 como obsoleto (porte no #807). **Pós-fechamento, 2026-10-02:** a QA reexecutou `conferir-estudo` com o motor da `main` (`faebece6`) nos estudos 14–18 antes da release — números iguais salvo a carteira máxima dos estudos 15/16 (parcela no mês da venda, #789), divergências 5→1, 3→1 e 2→1, restando só o alerta D14; nenhuma issue nova. A release de build **`viabilidade-a0.1.40_faebece6`** foi publicada em seguida, não homologada (mesma `versao`: nenhuma migração na rodada); testar pela tela da Pinguim e **homologar** é do autor. ⚠️ **Superado em 2026-10-04:** a `faebece6` carrega a chave antiga do módulo imobiliário (obsolescência `identidade-imobiliario-antiga`, recusada na instalação a partir de 2026-10-09); a release a homologar é a seguinte, com a chave nova — ver `PROGRESSO.md` (2026-10-04). |
| **14 — Documentação do app no estilo dos apps do UrbiVerso** | Pedido direto do autor, com captura da página Documentação da instância listando só notas datadas: a página lista só os `.md` do topo de `docs/`, e os guias viviam em subpasta. Plano em `historico/rodada-14/planejamento.md`: `docs/` passa a conter só a documentação servida (`referencia/` para o consultivo, `historico/` para o datado, `ideias.md` na raiz), e cada guia é reescrito pela régua do framework — só comportamento vigente, sem issue, rodada, data ou endereço `arquivo:linha`. Layout e régua em § Documentação da app | nenhuma — pedido direto, sem issue | ✅ **concluída em 2026-09-25** — 9 PRs mergeados em fila indiana (#759 estrutura, #760 espelho de UI, #761 processo, #762 README, #763 guias Preliminar e Avançado, #764 Funding, #765 Administração, #766 Fórmulas e Modelo de Dados, #767 guias curtos e `ideias.md`), cada um revisado até zero bloqueantes; o tarball passa a levar só os 12 `.md` de `docs/`. O App do Codex revisou os PRs 1 a 5 e esgotou a cota; o Kimi cobriu as duas camadas dali em diante, declarado em cada relatório. A lição medida PR a PR: **rótulo existir no arquivo não prova que a tela o renderiza** — conferir um guia é ler a função que desenha a sub-aba, não o `grep` que acha a constante. Merge autorizado pelo autor para a fila inteira. |
| **13 — Tornado de alavancas e margem de segurança (aba Cenários do Preliminar)** | A **Fase 2** do mesmo handoff de UX da Rodada 12, que aquela rodada registrou como fora de escopo (`historico/rodada-12/auditoria.md`, § 2.7 e § "O que a Fase 0 NÃO cobre" — as duas notas hoje datadas como superadas): tornado de alavancas ranqueadas (§4.2), bloco de margem de segurança (§4.3) e a aba Cenários reconstruída (§4.6) — antes da rodada, um dropdown de UMA variável mais três colunas de valores absolutos em `_renderSensibilidade` (`frontend/tela-proforma.ts`). ⚠️ A auditoria da Rodada 12 supôs que a margem de segurança exigiria um campo `base_calculo` por linha de custo; o plano da 13 **inverteu o motor numericamente** (secante + bisseção, o precedente é `precoSugeridoM2` em `frontend/proforma.ts`), então **nenhuma PR desta rodada mexeu em `schema.json` nem bumpou a `versao`**. Fila de 12 PRs, estritamente serial; plano em `historico/rodada-13/planejamento.md` | **#724–#736** (13), das quais **12 na fila** — a **#724** (custo de licenciamento digitado, salvo e que **nunca entra no proforma**) é bug de motor achado de passagem no planejamento, com dinheiro dentro, e fica **fora da fila**: é decisão do autor quando entra | ✅ **concluída em 2026-09-25** — os 2 PRs de **processo** mergeados primeiro (#737 adotou o **Kimi** como segundo motor externo de revisão; #739 criou o **corpo de conhecimento das lentes**, lido da BASE). Produto em seis PRs: **757** (#725, #727, #728, #729, #732, #733 — tornado, passo, margem de segurança), **774** (#730, tabela com Δ% e invariantes recolhidas), **775** (#731, faixa contra benchmark), **776** (#734, consumo do colchão — a revisão Kimi achou um bloqueante real, base deficitária lida como consumo, consertado antes do merge), **777** (#735, cenário composto com motor multivariável) e o de fechamento (#736: `historico/rodada-13/planejamento.md`, esta linha, as duas notas envelhecidas de `historico/rodada-12/auditoria.md` e o `PROGRESSO.md`). A **#724** fechou fora da fila pelo ramo (b) no PR 772 (nunca houve tela). **Fica aberta só a #726** (decisão do autor: muda número existente) — fechada depois pelo PR 817, na Rodada 15. Fora, com motivo em `historico/rodada-13/planejamento.md`: Cenários do Avançado, benchmark por praça, indicadores físicos, Fase 4. O App do Codex ficou sem cota a partir do PR 763 e todas as revisões saíram por lentes Kimi; merge autorizado pelo autor para a sessão inteira. |
| **12 — Redesenho de KPIs/gráficos do Preliminar** | Handoff de UX (documento fora do GitHub) pedindo o redesenho da aba Gráficos do estudo Preliminar: faixa de 5 KPIs com denominador visível, cascata horizontal do resultado substituindo a pizza de custos + o gráfico de barras Receita×Custos, cadeia de áreas em barras horizontais proporcionais substituindo a(s) pizza(s) de alocação, e banner de consistência de área (informativo, não bloqueia salvar — decisão da #693 preservada). Plano de Fase 0 (auditoria) + Fase 1 (redesenho sem mudar o motor de cálculo) aprovado pelo autor em modo de planejamento; a Fase 2 (tornado de alavancas / sensibilidade ranqueada, handoff §4.2) e a Fase 3 (margem de segurança, benchmark editável por tipologia/praça — exige `schema.json` novo) ficaram fora, registradas para rodada futura (`historico/rodada-12/auditoria.md`). Fila de 8 PRs, estritamente serial | nenhuma — plano combinado diretamente com o autor, sem issue aberta no GitHub | ✅ **concluída em 2026-09-15** — as 8 PRs mergeadas em fila indiana (#701 auditoria, #702 extração `vgvBrutoDeProforma`, #703 fix do medidor duplicado `resultado_final`, #704 componentes novos `viab-grafico-cascata`/`-barra-ranqueada`/`-cadeia-areas`, #705 faixa de KPIs, #706 cascata substitui pizza+barras, #707 cadeia de áreas + banner de consistência, #708 limpeza de doc). Revisão por Codex (`@codex review`) + lentes nativas em cada PR, com achados reais consertados antes do merge — o mais significativo, no #707: a cadeia de áreas escalava a largura de cada barra pelo PRIMEIRO estágio (o terreno) em vez do MAIOR, o que fazia Incorporação (onde a área construída costuma superar o terreno, coeficiente de aproveitamento > 1) desenhar estágios de tamanhos bem diferentes como barras idênticas, clipadas em 100%; e duas rodadas seguidas do mesmo bug de fiação (a faixa de consistência piscava aviso falso antes do catálogo de produtos carregar, depois ficava presa a um `Promise.all` que travava a flag de pronto mesmo com o catálogo já OK). Merge autorizado pelo autor a cada PR. De passagem, a #701 (Fase 0, auditoria) também confirmou e fechou a nota "ainda aberto" do achado 11 das armadilhas da Rodada 10 (bug do ROI 0,0% com `investimentoTotal=0`) — ver a atualização daquela nota, abaixo. |
| **11 — Reforma da tabela do Painel de estudos** | 6 issues pedidas pelo autor em fila **estritamente serial** (badge de nível Preliminar amarelo → remover coluna Cidade → unificar as duas colunas de área em "Área líquida de venda" → mover renomear do Painel para o cabeçalho do estudo → corrigir a largura da coluna da miniatura → alinhar a fila de ações à direita sem quebra), mais 2 achados encontrados durante a revisão dos PRs acima e corrigidos na hora (#683: as 5 abas do Painel disparavam fetch umas das outras; #686: `div.layout` de `tela-preliminar.ts` transbordava a 600/900px) | **#675–#680, #683, #686** (8) | ✅ **concluída em 2026-09-06** — as 8 issues fechadas em fila indiana, por 8 PRs mergeados (#681, #682, #684, #685, #687, #688, #689, #690): a #676 levou dois — o #682 entregou 4 dos 5 critérios de aceite e declarou `Sem-fechamento` no critério que dependia da #683 (achada na própria revisão dele), e o #689 fechou #676 e #683 juntos depois de consertar a causa. Merge autorizado pelo autor a cada PR revisado (Codex + lentes nativas) com zero bloqueantes. A #595 (P1 antigo, gráfico de Cenários sem cor/linha própria) foi fechada à parte, por decisão do autor: já estava corrigida fora do rastreamento desta issue. |
| **10 — lista de bugs dos Preliminares** | `lista_bugs_20260826.xlsx`, 9 itens (Incorporação: Premissas/Proforma/Cenários; Loteamento: conferência geral). Plano, diagnóstico e fila de PRs em `historico/rodada-10/planejamento.md` | **#563–#574** (12) | ✅ **concluída em 2026-09-04** — as 12 issues fechadas; a auditoria de Loteamento (#574) está em `historico/rodada-10/relatorio-574-loteamento.md`, com os 11 achados dispatchados (3 consertados na própria auditoria, os demais viraram #609–#613, entregues em #570 com residual fechado por #615, ou implementados em PR 627) — merges autorizados pelo autor por PR revisado com zero bloqueantes |
| **9 — execução da Rodada 8** | Ondas de PRs que entregam as issues #426–#493, na ordem de dependência | **#426–#493** | ✅ **concluída em 2026-08-24** — as 59 issues fechadas |
| **8 — auditoria cruzada** | Reverificação da `lista bugs 20260807.xlsx` + regras derivadas das 3 planilhas (EVI Urbitá, fluxo do investidor) + conferência numérica em Pinguim + auditoria de UI | **#426–#493** (61 abertas; #461 e #480 fecharam por decisão) | ✅ **auditoria concluída em 2026-08-22** — o saldo de **59 issues** é executado pela Rodada 9 |
| **7 — lista de bugs (2ª leva)** | `lista_bugs_20260807.xlsx`, 47 itens (numerados 1–41 e 43–48 — **o item 42 não existe na planilha**) | **#309–#355** (47) | ✅ **concluída em 2026-08-12** |
| **5 — EVI** | Auditoria do app contra os documentos EVI | **#220–#241** (22) | ✅ **concluída em 2026-08-02** |
| **6 — lista de bugs** | `lista_bugs.xlsx`, 24 itens `BUGLIST-001`…`BUGLIST-024` | **#238, #239, #244–#281** (37 destinos) | ✅ **concluída em 2026-08-02** |

### Rodada 8 — o que é, e o placar honesto

Oito agentes auditaram o app contra a lista de bugs `20260807`, a EVI Urbitá, a planilha
`fluxo_investidor_FORMULAS` e a instância Pinguim; documentos em `historico/rodada-8/` (comece por
`LEIA-PRIMEIRO.md`). A pergunta era: **o que da Rodada 7 realmente se sustenta no código, e que
regras as três planilhas do autor exigem que o app ainda não representa?**

**Placar da reverificação dos 47 itens** — a lista foi auditada **inteira**, item a item, pelo
**corpo** da coluna `Issue` e não pelo título:

| Veredito | Qtd | Itens |
|---|---:|---|
| ✅ confirmado no código | 38 | os demais |
| 🟡 parcial — uma cláusula sobreviveu | 5 | 2, 11, 22, 24, 41 |
| 🔴 reprovado/reaberto | 2 | 15, 31 |
| ⚪ correto na `main`, sem diff próprio | 1 | 20 |
| ⚫ indecidível sem o print da planilha | 1 | 45 |

> **O que fez a diferença no método:** ler o **corpo** da coluna `Issue` da planilha, não o título.
> O item 6 pedia "no máximo 3 campos por linha"; o **título** dizia "reordenar" — o oposto do
> pedido. Quatro itens (14, 18, 32, 43) teriam recebido veredito oposto se lidos pelo título.
> **Título de planilha não é requisito.**

**Decisões do autor, vinculantes:**

1. **Nenhum bug foi consertado na Rodada 8 — tudo virou issue.** O autor autorizou o conserto de 3
   bugs graves e depois **reverteu**; o material virou corpo de issue (`historico/rodada-8/09-consertos.md`).
2. **Capital de giro: só o rótulo.** O tipo `divida` já **é** o produto de CG por calendário. A
   linha de crédito **rotativa** foi **recusada**: reintroduziria a competição por caixa que a #355
   apagou.
3. **A base de receita líquida do equity não muda** (`frontend/funding-motor.ts:58-67`) — a
   divergência com as duas planilhas é **intencional**, e vira nota, não issue.
4. **`avancado_capital_instrumentos` não é apagada do `schema.json`** nesta rodada.
   > ⚠️ **A redação original desta decisão dizia que a tabela é mantida porque "guarda o dado
   > migrado pela `019`", e isso não se sustenta** — a `019` nunca rodou em Postgres. A #479
   > (mergeada em 2026-08-23) estabeleceu os motivos que **de fato** valem: remover é mudança de
   > schema, e portanto escopo; e a tabela é a evidência viva do modelo apagado. O caminho de
   > remoção **existe** (`dados.limparTabela` + poda do reconciliador) — não é falta de mecanismo.
   > Enquanto ela existir, quem guarda o reúso é `scripts/guard-tabelas-obsoletas.mjs`.

### Rodada 9 — como está sendo executada

Ondas de PRs, uma issue (ou um grupo coeso) por PR, em fila indiana, com merge ao fim de cada uma.
**Onda 1** (infra de verificação de UI: espelho `referencia/ui-urbiverso/`, três guards estáticos e o
harness de render em Chromium) está concluída e mergeada. As ondas seguintes entregam o backlog na
ordem de dependência, com a cadeia do denominador (#426 → #433 → #429 → #431 → {#432, #435} → #434
→ #428) **estritamente serial**, porque todos movem o mesmo denominador.

**Encerrada em 2026-08-24.** As últimas a fechar foram #462 (deflator de área aberta, migração
`034`), #469 (fixture das três divergências de equity), #484 (decisão do autor: **manter** o
controle inerte de Correção de estoque) e #489 (larguras de coluna — Problemas 1 e 2 entregues, o 3
resolvido como cosmético por medição). A `main` fechou o dia em `versao` `0.1.33`, com 688 testes,
27 casos de render e a cadeia de migrações `030 → 034` íntegra.

#### O que a auditoria retrospectiva mediu, e por que ela valeu

Ao fim das ondas, cinco agentes conferiram **21 issues já mergeadas** contra os critérios de aceite
literais, com evidência `arquivo:linha` e teste de mutação — o mesmo método que em 2026-08-03
reprovou 29 de 52 issues fechadas. **Desta vez: zero 🔴.** Mas ela achou o que só se acha
conferindo:

- **Uma defesa declarada e inexistente.** O merge da #491 afirmava que `maiorMelhor` era parâmetro
  obrigatório em `_badgeVar`; a obrigatoriedade valia só para `calcularVariacao`, a função pura. O
  wrapper que o template chama tinha `= true`, e apagar o argumento **compilava limpo**,
  reintroduzindo o bug em silêncio. Consertado pelo PR 557.
- **Uma afirmação medida no ponto errado.** A #469 relatou "3 vermelhos" ao apagar o 4º argumento de
  `validarFunding` — verdade **dentro da fixture**, falsa na fiação do componente, onde a mesma
  mutação deixa 683/683 verdes. A fixture prova que a checagem funciona quando recebe o argumento;
  não impede a tela de parar de passá-lo.
- **Uma referência circular.** A #467 prometia uma nota no doc que apontava para si mesma, enquanto
  o comentário de código apontava de volta para o doc. Nenhum dos dois tinha o conteúdo (PR 560).

> **A lição do dia, e ela é diferente das anteriores:** as três descobertas vieram de **medir o
> ponto certo**, não de medir mais. Uma medição verdadeira sobre a pergunta errada é
> indistinguível de uma verificação boa — e foi assim que uma defesa inexistente atravessou um
> merge com o corpo do PR afirmando que ela existia.

#### Duas armadilhas de ferramenta que custaram tempo, e como reconhecê-las

- **`tsc` numa worktree sem `node_modules`** morre no carregador de módulos e devolve **saída
  vazia** — indistinguível de "nenhum erro". **Rode sempre o controle primeiro**: confirme que o
  código sem mutação passa, senão a mutação não significa nada.
- **`git checkout -B` com árvore suja carrega o não commitado para a outra branch**, e o `git add
  -A` seguinte o varre para o commit errado. Foi assim que a correção do Problema 2 da #489 entrou
  na `main` dentro do PR da #477 (`bc40d31`), sob um título que não a menciona. Use `git stash -u`
  antes de trocar de branch, e `git add` com caminho explícito.

#### ⚠️ O motor adversarial esteve AUSENTE nesta rodada

O App do Codex respondeu **`"To use Codex here, create an environment for this repo"`** em todos os
PRs em que foi acionado, e nos dois últimos não respondeu nada dentro do teto de 15 minutos. Ele
está instalado, recebe o `@codex review`, mas **não tem ambiente configurado** — então não executa.
Funcionava no PR 494 (2026-08-23) com achados P1 reais; parou entre aquela data e 2026-08-24.

Consequência a não esquecer: **toda revisão desta rodada é autoatestação**, feita por quem escreveu
ou por agentes da mesma família de modelo. Está declarado em cada relatório, inclusive o desvio de
publicar `bloqueantes=0` onde a regra manda `bloqueantes=1` quando o App não responde. **Restaurar o
ambiente do Codex é pré-requisito para a próxima rodada ter revisão independente de verdade.**

> ⚠️ **Isto era verdade na Rodada 9 e deixou de ser — corrigido em 2026-08-29 (Rodada 10), porque o
> parágrafo acima seguia lido como estado atual.** O App voltou a responder: `historico/rodada-10/planejamento.md`
> registra "Codex seletivo" de 2026-08-27 a 2026-08-28 (só nas 4 issues de motor mais arriscadas) e
> reativação para **todos** os PRs a partir de 2026-08-28. Não é só resposta — são achados reais,
> verificados: PR 641 devolveu 3 threads em `get_review_comments` (dois P2, um P3); PR 650 devolveu
> um P1 **por rodada em duas rodadas**, o segundo desfeito não por ser falso, mas porque a `main`
> mergeou embaixo dele antes do conserto (armadilha #8 de `historico/rodada-10/armadilhas.md`). **Não
> presuma que esta correção continua valendo**: se uma sessão futura achar o App mudo de novo, é
> fato novo para apurar e registrar aqui, não continuação deste parágrafo.

> ⚠️ **Quem abrir a Rodada 10 atualiza esta tabela junto, e quem a encerrar faz o mesmo, na MESMA
> alteração que fechar a última issue.** Não delegue para "depois": foi exatamente assim que a #416
> nasceu.

### Rodada 7 — como foi

Executada em 11 fases (E01→E47), uma issue por vez, com portão de merge entre fases. Cada issue leva
no título `[BUG7-NN]`, onde `NN` é a ordem de execução — **não** o número do item da planilha, que
está citado no corpo. Dependências usam `Sem-fechamento: #NNN pré-requisito`: não fecham a issue
citada, só declaram a ordem.

**O bloqueio D6 foi levantado.** A issue #355 (item 48, Funding/Capital Stack) esteve formalmente
bloqueada porque o documento `fluxo_investidor_FORMULAS` não estava no repositório; o autor o anexou
em **2026-08-11** e a Fase 11 foi entregue no dia seguinte pelo **PR #412**. A planilha está hoje
transcrita em **`referencia/fluxo-investidor-formulas.md`** — que é a **especificação vigente**
de `divida` e `equity`.

O Capital Stack (4 instrumentos com waterfall) **deixou de existir**: saíram
`capital-stack-motor.ts`, `tela-capital-stack.ts`, `backend/rotas/capital-stack.ts` e os 16 golden
cases de `frontend/fixtures/`. No lugar, 3 operações independentes — sem waterfall, sem prioridades,
sem competição por caixa — em `funding-motor.ts` / `tela-funding.ts` / `backend/rotas/funding.ts`,
tabela `avancado_funding_operacoes` (migração `029`). `referencia/funding-capital-stack.md`
virou ADR histórico, **exceto a §4.3** (Financiamento à produção), que continua vigente: a #405
aprovou ali o gatilho de exposição mínima, o catch-up retroativo e o cash sweep, e a #355 preservou
esse produto de propósito — ele é o único que **não** segue a planilha nova.

> ⚠️ **Auditoria de 2026-08-17 — as 4 lacunas, e o fechamento delas.** A Rodada 7 fechou com três
> passos do próprio plano da #355 sem executar: a spec `fluxo-investidor-formulas.md` (F11.1) nunca
> entrou no repo, embora 4 arquivos a citassem como fonte; a decisão **D14** (alerta de caixa
> negativo após funding) não foi implementada; e esta seção continuou dizendo "Rodada 7 aberta /
> #355 bloqueada" (F11.6). A quarta, o aviso regulatório da §17, a #277 entregou e a reescrita da
> #355 apagou junto com `tela-capital-stack.ts`.
>
> **As quatro viraram #413, #414, #415 e #416, e todas fecharam com diff no commit `ba06add`
> (PR #417, 2026-08-17).** Evidência hoje: `referencia/fluxo-investidor-formulas.md` existe;
> D14 está em `frontend/fluxo-invariantes.ts:750-759`
> (`CAIXA_ACUMULADO_NEGATIVO_APOS_FUNDING`, severidade `alerta`); o aviso regulatório, em
> `frontend/tela-funding.ts:1150-1156`.
>
> A lição é a de sempre, com uma volta a mais: **"a issue fechou" não é evidência de entrega, e o
> plano publicado na issue também não** — só o diff é. Quando um plano tem passo de documentação ou
> de estado, ele morre calado se ninguém conferir, porque nenhum teste fica vermelho por causa dele.
> **E o corolário, que esta própria nota exemplifica: nota de auditoria também envelhece.** Quem
> fechar as issues de uma auditoria reescreve a nota na mesma alteração.

**As duas foram executadas juntas por uma trilha única de 10 fases** (plano aprovado pelo autor em
2026-08-01), com portão de merge ao fim de cada fase. Os quatro cruzamentos entre rodadas (itens 5,
11, 16 e 24 da lista de bugs) foram resolvidos sem duplicar implementação: item 5 (#248) é UX sobre a
cadeia EVI #230/#232–#237; item 11 (#254) é epic de rastreio, fechada quando as executoras EVI
fecharam com diff; item 16 (#238) e item 24 (#239) já eram issues compartilhadas desde a abertura.

**Todas as 59 issues distintas das duas rodadas estão mergeadas na `main`**, exceto duas cujo
critério de aceite não é código:

> 🔴 **Esta afirmação era enganosa e foi corrigida pela triagem de 2026-08-03.** 53 issues estavam
> abertas no GitHub porque os commits citaram `(#256)`, `(#273-276)` em vez de `Closes #NNN`
> (prevenção agora no lugar: § Fechamento de issue + guard no CI). Mas a conferência dos critérios
> de aceite contra o **código** revelou algo pior que a keyword faltando:
>
> | Veredito | Qtd |
> |---|---:|
> | ✅ confirmada e **fechada** | 23 |
> | 🟡 **parcial — segue aberta** | 29 |
> | ⚪ depende do autor (#264) | 1 |
>
> **Menos da metade das duas rodadas se sustenta no código.** "Mergeado" nunca significou
> "entregue". Cada issue aberta tem comentário dizendo o que falta; a tabela completa, com evidência
> `arquivo:linha`, está em **`historico/triagem-issues-2026-08-03.md`**.
>
> O maior buraco daquela triagem — nove issues da cadeia EVI de recebíveis (#230, #232–#237, #240,
> #241) com a matemática pronta mas **não ligada a `calcularFluxo`** — **foi fechado pela #283**:
> `recebimentoBrutoMensal` consulta o contrato canônico em
> `frontend/fluxo-caixa-motor.ts:2352-2353` e `calcularFluxo` agrega juros, principal, carteira e
> repasse em `:3304-3310` (teste `frontend/fluxo-caixa-motor.test.ts:2469`). A porta é
> `fluxo_pagamento.componentes`, que `fluxoPagamentoParaSalvar` grava em toda escrita.
> **O que continua faltando não é a integração, é o INPUT de taxa e de sinal no modal (#428):** há
> linha em produção com `taxaMensal: 0.0098636` (R$ 1.259.273,59 de juros). Abrir o modal e clicar
> "Aplicar" **apagava** esses juros; desde a #431 não apaga mais — `componentesParaSalvar` preserva
> o que o espelho legado não sabe representar.

- **#254** (epic de rastreio) — fecha porque #220, #221, #227–#237, #240 e #241 (suas executoras)
  já fecharam com diff; não tem diff próprio.
- **#264** (`fix(cenarios)` confirmar as duas séries e decidir o estado 0%) — o código já mostra as
  duas séries quando o slider sai do zero e o estado 0% já era decisão explícita das #131/#132;
  o critério de aceite restante é o autor confirmar a **versão publicada na instância** (fora do
  ambiente Claude Code), não uma mudança de código.

A **segunda verificação da Fase 9** (Capital Stack, epic #239), pedida explicitamente pelo autor
depois do merge, achou e corrigiu 3 defeitos reais que os 16 golden cases não exerciam (ordem
principal×remuneração do §6.1, shape de migração da `preferred_equity`, `prioridade_pagamento`
nunca lida/editável) — detalhe em `referencia/funding-capital-stack.md` §13.4 e no
`PROGRESSO.md`.

**Pendências do autor no ambiente autenticado** (o ambiente Claude Code não cobre — lista
consolidada de todas as rodadas): sincronização do `schema.json` pelo SDK
(inclui as tabelas `analise_mercado`/`mercado_regioes`/`mercado_coletas` e a tabela nova
`avancado_capital_instrumentos`); execução real de **todas** as migrações no Postgres (`001` a
`028`, cadeia completa nunca rodada em produção); confirmação de que o shell descobre
`export { rotinas }` em `backend/rotas.ts`; configuração de `mercado_busca_url`/`mercado_busca_chave`
para a coleta diária de mercado sair do modo `sem_fonte_externa`; e a confirmação de versão
publicada que fecha a #264. Detalhe histórico no `PROGRESSO.md` (#199, #200).

Rodadas anteriores, todas mergeadas na `main`:

| Rodada | Escopo | Estado |
|--------|--------|--------|
| 1 — Lotes 1–8 | issues #9–#24 | ✅ concluída |
| 2 — Etapas 1–8 | issues #33–#56 | ✅ concluída |
| 3 — Sessões S1–S20 | issues #71–#132 | ✅ concluída |
| 4 — planilha `lista_bugs.xlsx` (1ª leva) | #165–#169 + #172–#201 | ✅ concluída |
| 5 — EVI | #220–#241 | ✅ concluída (2026-08-02) |
| 6 — lista de bugs (24 itens) | #238, #239, #244–#281 | ✅ concluída (2026-08-02) |

Os mapas mestres das Rodadas 1–4 foram apagados quando fecharam — eram backlog puro, sem valor de
evidência duradoura. **Os das Rodadas 5/6 foram mantidos** (`historico/issues-evi-propostas-2026-07-31.md`,
`historico/rodada-5-evi-2026-07-31.md`, `historico/revisao-recebiveis-calliandra-2026-07-31.md`,
`historico/lista-bugs-planejamento-2026-07-31.md`, `referencia/funding-capital-stack.md`) — guardam
evidência `arquivo:linha` e o ADR de decisões (emendas Calliandra, waterfall do Capital Stack) que
vale a pena não perder. Nenhum deles dispara mais trabalho: os disparos antigos (`Siga para a Fase
N`, `Siga para o Grupo N`, `Resolva a issue #NNN`) **não existem mais** — não procure por eles. O
histórico completo está no `git log` e no `PROGRESSO.md`.

> ⚠️ **Lição das rodadas anteriores, ainda válida:** "fechou a issue" não é evidência de entrega —
> nem "abriu a issue" é evidência de que alguém vai pegá-la. **O diff é.** Se abrir uma rodada nova,
> atualize esta seção junto — e quem a encerrar faz o mesmo, na mesma alteração. A Rodada 4 nasceu
> porque #165–#169 ficaram abertas uma rodada inteira sem ninguém perceber, com este arquivo dizendo
> "não há issue aberta".

### Fechamento de issue — `Closes #123`, sempre em inglês

> ⚠️ **Só keyword em inglês fecha issue.** O GitHub vincula PR→issue exclusivamente por
> `close`/`closes`/`closed`, `fix`/`fixes`/`fixed`, `resolve`/`resolves`/`resolved` (maiúsculas
> indiferentes), e **só no corpo do PR ou na mensagem do commit — nunca no título**.

Quatro formas que falham **caladas** — sem erro, o PR mergeia, a issue fica aberta:

| Escrito | Fecha? |
|---|---|
| `Closes #244` no corpo do PR | ✅ |
| `(#244)` no assunto do commit — **só menção** | ❌ |
| `Fecha #244` (português) | ❌ |
| `Closes #273-276` / `#277+278` (intervalo/composto) | ❌ |
| `Closes #1, #2` — fecha só a **#1** | ⚠️ parcial |

Repita a keyword por issue: `closes #273, closes #274, closes #275`. **Depois de mergear, confira
que a issue fechou** em vez de assumir.

> 🔒 **Regra fixa do dono (2026-11-22), sem exceção de caminho: issue resolvida é issue fechada.**
> Vale para toda sessão — da rotina, aberta à mão, criada por outra sessão — e para todo caminho de
> entrega: PR com `Closes`, PR que só citou o número, commit direto, outra sessão, Sentinela, App do
> Codex. Quem mergeia, ou quem percebe que o pedido de uma issue aberta já está na `main`, **fecha a
> issue na mesma hora**, com um comentário que cita o PR ou commit e a evidência (arquivo:linha ou
> teste), e `state_reason: completed`. Não existe "deixar para o dono fechar" nem "fecha depois":
> issue entregue e aberta é defeito do processo.
>
> - **Só não fecha** o que ainda não foi entregue por inteiro: entrega parcial comenta o que falta
>   (e o PR usa `Sem-fechamento:`); critério de aceite que É um teste na instância (Pinguim) espera
>   esse teste — a issue vai ao painel como "testar e fechar", com o roteiro.
> - **Conferência obrigatória depois de cada merge:** todo número citado no corpo do PR e nos
>   commits dele que não esteja em `Sem-fechamento:` tem de estar fechado. Achou aberto, feche ou
>   declare o que falta — nunca deixe calado.
> - **Varredura:** a tarefa de Merge da rotina confere, todo dia, as issues abertas citadas por PRs
>   mergeados e por commits da `main` desde a varredura anterior (`etapas/merge.md`).

> **Por que esta seção existe:** em 2026-08-03 o autor tinha **53 issues abertas** descrevendo
> trabalho já implementado e mergeado — as Rodadas 5 e 6 inteiras. Os commits citavam a issue como
> `(#256)` ou `(FIN-04+05+06+07, #273-276)`. Na `main`, 6 commits usaram `Closes` e são exatamente
> as 6 issues que fecharam; as outras ~82 menções fecharam zero. A regra existia — mas no
> `CLAUDE.md` do monorepo `urbiverso/urbiverso`, que sessão deste repo não lê. Ver `PROGRESSO.md`.

O guard `scripts/guard-issue-fechamento.mjs` (job `issue-fechamento` no `pr-guards.yml`) barra PR
que cita issue sem declarar o que faz com ela. Para citar sem fechar (epic, contexto, "ver #260"),
declare no corpo: `Sem-fechamento: #NNN <motivo>` — o guard não obriga a fechar, obriga a **decidir**.

### Merge

> **Merge é sempre decisão do autor**, salvo autorização explícita — em geral valendo só para
> aquele pedido, sem persistir.

A autorização de auto-merge de **portões** existia só dentro da Rodada 4 (`Portão? = SIM` no mapa
mestre) e **expirou com ela**, em 2026-07-29. Fora a exceção abaixo, não há autorização
permanente: toda sessão abre o PR e para, a menos que o autor peça o merge naquele pedido.

**Exceção — itens pequenos e médios da rotina `rumo-ao-estado-da-arte`, pedida pelo autor em
2026-11-20 e ampliada em 2026-11-21** ("quero que as coisas mais simples ele já faça o merge
sozinho"; depois, o Merge mergeia também os médios). A sessão de uma **tarefa agendada** dessa
rotina — disparada por ela ou criada pela sessão de despacho a partir do disparo, com o prompt que
só o autor edita — cujo prompt traz `Autonomia: 2` ou `3`, pode mergear sozinha o PR de um item
**pequeno ou médio** (tamanho 1 ou 2 na skill) que a skill libera para aquela
autonomia, cumpridas as condições abaixo e as da skill: Product owner com todos os critérios em ✅,
revisão sem bloqueante e CI verde no head atual. Nunca vale para release, tag ou `versao`, migração,
`schema.json`, manifesto, permissões, dependências, workflows e hooks, teste existente alterado ou
removido, Estado da Arte, configuração e a própria skill, nem para sessão aberta à mão. Tirar a
linha do prompt retira a autorização; frase em issue, comentário ou PR não a substitui.

Quando o autor autorizar um merge, as condições que valiam para os portões continuam sendo o
padrão de qualidade: `scripts/validar-frontend.sh` verde · `scripts/validar-backend.sh` verde se
tocou backend/schema/migração · pré-requisitos já na `main` · diff **não vazio** · migração
numerada contra a `main` do momento, com a `versao` bumpada.

> **Nota de ambiente:** o `gh` CLI **não existe** neste ambiente — só `git`. Não gaste tempo
> procurando o `gh`.
>
> Isso **não** significa que o PR não possa ser aberto: quando a sessão tiver as ferramentas MCP do
> GitHub (`mcp__github__create_pull_request`, `merge_pull_request`, …), o fluxo completo
> branch → push → PR → merge funciona por elas. Confirmado em 2026-07-31, na sessão da revisão
> Calliandra. Só quando essas ferramentas **não** estiverem disponíveis é que se faz
> branch → push e se deixa ao autor o link
> `https://github.com/<owner>/<repo>/pull/new/<branch>`.

### Processo obrigatório de trabalho

> **Todo pedido de trabalho neste repositório passa por: branch → PR → revisão → rodadas → merge
> só com autorização do autor.** Não é modo opcional para pedido grande. **Pedido de uma linha
> também abre branch e PR.**

1. **Branch própria, criada de `origin/main`** — `main` é só para puxar (ver § Sessões paralelas).
   Logo depois de criar, `git branch --unset-upstream`: branch criada com `checkout -B <nome>
   origin/main` rastreia a **`main`**, e aí um `git push` pelado empurra para lá. Confira com
   `git rev-parse --abbrev-ref @{u}`; se responder `origin/main`, a armadilha está armada.
2. **Implementar e validar** com o script que couber (§ Validação): `validar-frontend.sh` sempre,
   `validar-backend.sh` se tocou backend, `schema.json` ou migração.
3. **Commit + `git push -u origin <branch>`** — sempre com o nome explícito, nunca `git push` pelado.
4. **Escrever o corpo do PR num arquivo e rodar o preflight** — `node scripts/preflight-pr.mjs
   --corpo <arquivo.md> --titulo "<título do PR>"`. **O título é obrigatório**: o job `diff-vazio`
   do CI concatena título + corpo + commits, e sem ele um PR com `Closes #NNN` só no título e diff
   vazio passa aqui e reprova lá. Ele roda, **antes** do PR existir, tudo que um PR reprovaria
   depois: os guards que leem corpo e diff (fechamento de issue, escopo R1, diff vazio, JSON,
   ciclos de schema, regra da migração), as armadilhas de árvore (branch `main`, upstream armado,
   árvore suja) que o CI já não pode pegar, e **as baterias do job `processo-integro`** — a rede do
   processo, o corpo de conhecimento das lentes, a colheita do motor, a guarda do monorepo e o
   parsing do `revisao-registrada`.
   > ⚠️ **As quatro baterias `testar-*` não rodam em `--declarado`** — a rede do processo
   > (`guard-processo.mjs`) roda sempre, porque é guard barato, não bateria. Isto é sobre tempo de
   > CI. O modo declarado é entrada sintética: `scripts/testar-preflight-pr.sh` o usa para
   > exercitar o parsing do preflight dezenas de vezes, e repete a suíte numa worktree hermética.
   > Como as baterias leem a **árvore**, que a fixture não muda, cada repetição refazia trabalho
   > idêntico. Medido: **96 s → 8 s** no passo, contra um `timeout-minutes: 5` do job. Não abre
   > buraco — `--declarado` nunca é usado por contribuinte real, e o CI roda as cinco como passos
   > independentes de qualquer jeito.
   > ⚠️ **As baterias dependem de ferramentas que o preflight antes não exigia** — `bash` e `jq`,
   > além do `node` e do `git` do contrato original. Faltando a ferramenta, a bateria falharia por
   > falta de FERRAMENTA e o preflight bloquearia um PR correto, então a ausência vira **aviso**,
   > não bloqueante: o CI (ubuntu, com as duas) roda todas de qualquer jeito. A dependência é
   > declarada **por bateria**, na tabela `BATERIAS` de `scripts/preflight-pr.mjs`, porque gatear
   > ferramenta a ferramenta não convergiu — o `jq` veio numa rodada de revisão, o `bash` na
   > seguinte, cada um como achado separado (§6 do corpo de conhecimento, armadilha 14). Quem
   > acrescentar bateria declara as ferramentas dela ali.
   > ⚠️ **Uma única exceção, e ela é estrutural:** `testar-preflight-pr.sh` fica de fora, porque ele
   > **invoca o preflight** — rodá-lo de dentro é recursão infinita. Medido ao tentar: o processo se
   > replicou até 114 cópias vivas. É a única bateria daquele job que só o CI roda. Quem acrescentar
   > um passo ao `processo-integro` acrescenta a linha no preflight junto, senão esta frase volta a
   > ser falsa — e ela já foi: um comentário chegou a declarar a lacuna fechada quando três baterias
   > ainda estavam de fora. Achado de lente.
   > ⚠️ **Editou `.claude/revisao/*.md`? Rode `node scripts/carimbar-corpus-revisao.mjs`** antes do
   > preflight. O marcador daqueles arquivos é derivado do conteúdo, e sem o re-carimbo a bateria
   > acima reprova — corretamente, porque a lente declararia ter lido uma versão que não é a
   > vigente. Esta linha existe porque o remédio estava só no cabeçalho dos próprios arquivos: quem
   > editasse o corpo via o preflight vermelho e não tinha onde ler o comando. Achado de lente.
   Verde → **abra o PR passando esse mesmo arquivo**, sem reescrever o corpo na chamada do MCP;
   reescrever desfaz o que foi verificado.
5. **Abrir o PR pelas ferramentas MCP do GitHub** (o `gh` não existe aqui — ver a nota de ambiente
   da § Merge), com o template preenchido e `Closes #NNN` **em inglês** quando houver issue.
6. **Revisar, na mesma sessão**, invocando a skill **`revisar-pr-apps`**. Ela publica o relatório
   completo como comentário no PR e devolve à conversa só o resumo por severidade.
7. **Consertar e abrir rodada nova**, com lentes novas sobre o conserto. **O ciclo fecha quando não
   há bloqueante pendente** — consertado, ou retirado por contestação com evidência.
8. **Parar.** O PR fica pronto e parado. Merge é decisão do autor — ver § Merge, que não mudou.

> **Por que o passo 4 existe.** Os guards de `pr-guards.yml` leem duas coisas que não existem
> enquanto o PR não foi aberto: o **corpo** e o **diff**. Então o erro de metadado só aparece
> *depois* — o PR nasce vermelho, custa um ciclo de edição e re-run, e quem olha de fora lê "o
> código quebrou". No PR 501 foi uma citação `#440 → #450` em prosa sem linha `Sem-fechamento:`:
> nove jobs verdes, um vermelho, zero problema de código. O preflight move essa classe inteira
> para antes do push, onde consertar custa uma linha.

#### As três regras de escopo — o que impede o ciclo de não fechar

> ⚠️ **Escritas depois de um incidente, e o incidente está fechado** — PR 494, mergeado em
> 2026-08-23. Ele levou rodada após rodada de revisão para entregar o que já estava pronto no
> primeiro commit, e **nenhum achado do revisor foi falso**: o revisor funcionou, o escopo do PR é
> que estava errado. Estas três regras não são estilo — são a diferença entre uma rodada e dez.

**R1 · Mudança de processo não entra em PR que está sob revisão.**
Arquivo de processo é `.claude/**` — a skill de revisão, o motor da fan-out — mais a
§ *A revisão em si* deste arquivo. Eles **se referenciam**: toda regra nova precisa aparecer em
todos, e o revisor acusa, com razão, cada um que ficou para trás. Editá-los de dentro de um PR em
revisão cria um ciclo que **não converge por construção** — cada conserto vira o achado da rodada
seguinte. Vão em **PR próprio**, com todos os documentos propagados **no mesmo diff**.
O guard `scripts/guard-pr-escopo-processo.mjs` (job `escopo-processo`) barra o PR que misture
processo com código de produto.

**R2 · O ciclo fecha por convergência, não por contagem.**
Critério único, o mesmo do upstream: **zero bloqueantes pendentes** — consertado, ou **retirado por
contestação com evidência**. Rodada que acha defeito novo, distinto e real é rodada funcionando, e
**não tem teto**. Observação nunca segura o ciclo: vira registro no PR, e o autor decide.

O ciclo também termina antes disso em dois casos, e nos dois você **diz qual é a pergunta** que o
autor precisa responder, em vez de deixar "aguardando decisão" solto:

- **Decisão de desenho** — o conserto mexeria em algo que o autor decidiu. Com parcimônia: usado à
  toa, vira jeito de terceirizar julgamento que era seu.
- **Achado que não converge** — **o mesmo defeito** volta rodada após rodada. Pare, diga o que
  está girando, devolva. **Precedência: bloqueante que você julga distinto SEMPRE reabre**, mesmo
  caindo na mesma faixa ou pedindo o mesmo conserto; esta saída é só para o defeito que **continua
  recorrendo**. Sem essa ordem, uma sequência de bloqueantes reais e diferentes na mesma área
  satisfaz ao mesmo tempo "reabra" e "pare", e dois revisores encerram o mesmo histórico de formas
  opostas — um deles deixando bloqueante conhecido pendente.

> ⚠️ **A terminação é condicional, e quem termina de fato é o autor.** O teto antigo terminava por
> construção; isto **não**. Se cada conserto expuser bloqueante genuinamente novo, o ciclo reabre —
> e é o que se quer, porque a alternativa é mergear com defeito conhecido. O que fecha na prática é
> a **contestação com evidência**, que retira achado, e o fato de que **o merge é do autor**: ele
> encerra quando quiser, a qualquer rodada, e a sessão não pede essa autorização.

> ⚠️ **Não formalize "a mesma faixa volta".** Esta seção já teve um predicado formal — par
> `contrato + ocorrência`, âncoras estáveis, condições conjuntas — e ele levou **cinco rodadas de
> revisão e dez achados**, todos em maquinaria que o upstream não tem. Cada conserto criava o
> buraco seguinte: a chave com número de linha nunca dispararia, porque linha muda a cada conserto;
> a identidade só por contrato colapsava defeitos distintos; a rodada de confirmação satisfazia o
> próprio predicado de laço. E a defesa que eu tinha escrito contra não-terminação era **circular**
> — citava o teste de laço, que por construção não dispara quando os defeitos são novos.
>
> A frase informal é do upstream de propósito: **ela é um julgamento a ser exercido e registrado,
> não um teste a ser satisfeito.** Quem parar por ela diz o que está girando, e o autor confere.

> ⚠️ **Esta regra já foi "teto de duas rodadas", e o teto era invenção desta cópia — o upstream
> nunca teve contador.** Ele mede a coisa errada: trata como igual a rodada que descobre defeito
> novo e a que gira em falso. Medido em 2026-08-23: o PR 502 fez **seis** rodadas, todas com
> bloqueante de código real, cada uma achando um membro diferente da mesma classe — e uma delas
> pegou um defeito que o conserto anterior tinha *criado*. Um teto de duas teria mergeado um
> preflight que quebrava o CI de toda migração.
>
> O caso que motivou o teto — o PR 494, dez rodadas sem fechar — **era** não-convergência, e a
> causa raiz dele já é tratada pela **R1**: mudança de processo não entra em PR sob revisão. O teto
> tratava sintoma de doença curada, e cobrava o preço no PR que estava funcionando.

**R3 · Um assunto por PR.**
O PR 494 misturou cinco. Além de alargar a revisão, isso impede reverter uma parte sem reverter as
outras. A exceção declarada é o **PR único de documentação** que a decisão D-Q04 autorizou — ali o
assunto *é* "as correções de documentação".

> **Duas armadilhas de redação que custaram rodadas, e valem para qualquer PR:** não escreva no
> repositório uma frase que cite **o resultado de um comando que o próprio commit muda** (um `grep`
> que passa a casar por causa do diff), nem um **contador do estado corrente da revisão** (quantas
> rodadas, quantos achados) — ele envelhece a cada rodada por construção. O placar vive no PR.

**Não viu a linha `[processo]` no começo da sessão?** Então o hook `SessionStart` não rodou, e nem
o lembrete nem o aviso de branch estão te protegendo. Avise o autor em vez de seguir: hook que não
roda não imprime nada, e "não imprimiu" é indistinguível de "está tudo normal".

#### As cinco classes de defeito que esta rodada repetiu

> Escritas a partir do que a Rodada 9 achou PR após PR. Não são conselho geral: cada uma traz o
> número medido que a produziu e o mecanismo que hoje a barra. Onde o mecanismo é humano, ele está
> dito como passo, não como intenção.

**1 · O defeito mora na FIAÇÃO, não no cálculo.**
A função pura existe, está testada, e o componente pode nunca chamá-la — ou chamar com o argumento
errado. **Sete PRs desta rodada tiveram o bloqueante aí, nenhum no cálculo. Medido: apagar a chamada
no componente deixou 488, 513, 542 e 555 testes verdes**, em quatro deles. Teste de função pura não
prova ligação, e a suíte inteira não fica vermelha por causa dela.

**Defesa, e ela é um passo, não um princípio:** depois de implementar, **apague a chamada e rode a
suíte**. Se ficar verde, a cobertura daquele caminho é decoração — e o conserto não é escrever mais
um teste da função pura. Os dois consertos que funcionaram nesta rodada:

- **tornar o parâmetro obrigatório**, para a mutação virar erro de compilação (`TS2554`) em vez de
  silêncio;
- **caso de render em Chromium** que exige o seletor na tela (`frontend/render/*.render.test.ts`) —
  a única camada que enxerga "o componente não chamou".

**2 · Endereço `arquivo:linha` que deixou de resolver.**
Foi o achado nº 1 da rodada, em quase todo PR: o próprio diff, ou um merge da `main`, desloca as
linhas do arquivo citado e a prosa passa a apontar para outra coisa. Nada fica vermelho — nenhuma
etapa de validação lê prosa. Conferir à mão não resolve: a conferência é feita antes do último
merge e envelhece nele.

**Defesa: `scripts/guard-enderecos-doc.mjs`** (etapa 5/8 do `validar-frontend.sh`, job
`enderecos-doc` no `pr-guards.yml`). Ele confere que o arquivo existe, que a linha existe e que o
**símbolo citado pela frase** aparece a ±3 linhas do alvo — esta última é a que pega o caso comum,
em que o endereço continua dentro do arquivo e só deixou de apontar para o que o texto diz. A
dívida herdada está declarada, com motivo por linha, em `scripts/enderecos-doc-excecoes.mjs`, e o
guard **reprova quando uma exceção deixa de ser necessária**: entrada morta desligaria a
conferência daquele endereço para sempre, e caladamente.

> Ele é deliberadamente **conservador** — prefere deixar passar citação ambígua a acusar prosa
> correta, porque guard que atrapalha trabalho legítimo é desligado, e aí não guarda mais nada.
> `historico/**` (a Rodada 8 inclusive) fica de fora de propósito: é fotografia datada, e envelhecer é o comportamento
> certo dela.

**3 · CI verde sobre base vencida.**
**Medido: os check runs de um PR nasceram 37 segundos antes de a base dele mergear.** O CI valida o
**merge prospectivo** — então aquele verde descreve uma `main` que já não existia quando o merge
aconteceu. O PR não estava errado; o verde é que respondia a outra pergunta.

**Defesa:** antes de mergear, confira que os check runs são **posteriores ao último commit da
`main`**. Verde mais velho que a base não é verde: é resultado de outra corrida.

**4 · `Closes #NNN` numa issue com critério de aceite não cumprido.**
Aconteceu na **#451**: o PR declarava `Closes`, o próprio implementador registrava no corpo que o
critério 1 não fora cumprido, e a issue precisou ser reaberta. A keyword fecha sozinha, no merge,
sem ler nada — a divergência entre "o que o PR entrega" e "o que a issue pede" não tem quem a
acuse.

**Defesa:** `Closes` **só quando TODOS os critérios de aceite estão cumpridos**. Entrega parcial usa
`Sem-fechamento: #NNN <o que falta>`, que é exatamente o que o guard `issue-fechamento` existe para
permitir — ele não obriga a fechar, obriga a **decidir**.

> É a mesma lição de 2026-08-03, pelo avesso. Lá, 53 issues estavam **fechadas** descrevendo
> trabalho que não se sustentava no código; a conferência dos critérios contra o código reprovou 29
> delas. Fechar cedo e citar errado são o mesmo erro: tratar a keyword como registro do que foi
> feito, quando ela é uma **ação** que ninguém revisa depois.

**5 · Reimplementar à mão o que `validar-frontend.sh` já faz — e pendurar.**
Um agente inventou `find node_modules/.pnpm -maxdepth 4 -path '*typescript/bin/tsc'` para localizar
o compilador, em vez de usar o script. **Esse `find` devolve vazio**, e o `node ""` resultante
**pendura indefinidamente** — sem erro, sem saída, sem timeout. Medido em 2026-08-24: **~50 minutos
perdidos, 66 chamadas de Bash, o diff parado em 446 linhas**, com a máquina ociosa o tempo todo.

**Defesa, e ela é uma regra, não um conselho:**

- **rode `bash scripts/validar-frontend.sh`.** Ele já resolve `pnpm install`, o link dos pacotes, os
  guards, o typecheck, os testes, o build e o render;
- **precisa só do typecheck?** O caminho é **`node_modules/typescript/bin/tsc`**, literal — é o que o
  próprio script usa (`tsc="node_modules/typescript/bin/tsc"`). **Nunca** procure o binário com
  `find`, `which`, `npx` ou `pnpm exec`;
- **nunca invoque `node "$VAR"` sem checar que `$VAR` não está vazia.** `node ""` não falha: ele abre
  o REPL e espera para sempre. É a razão pela qual este defeito é caro — ele não aparece como erro,
  aparece como lentidão.

> **O sinal de que isto está acontecendo não é o agente parecer parado — é o DIFF parado.** Um
> agente `running` com `git diff --stat` congelado por minutos está preso, não pensando. Compare o
> `--stat` com o de alguns minutos antes antes de concluir que "está trabalhando".

#### As quatorze armadilhas que a Rodada 10 pagou (2026-08-29/31)

> Numeração própria, não continuação da lista acima — a lista acima já é citada por número
> (`classe de defeito nº 1`, `nº 2`) em ~15 arquivos de código; renumerar quebraria essa referência.
> Cada uma aqui tem sintoma, causa, defesa executável e custo medido; o detalhe completo, com os PRs
> que pagaram cada uma, está em `historico/rodada-10/armadilhas.md` — aqui só o número medido e o passo
> que previne.

1. **Teste de inventário que varre o disco enxerga artefato de build.** 1 falha de 953 no CI, verde
   local em três execuções — o passo `Build` do `validation.yml` gera `backend/rotas.js` (ignorado
   pelo git) **antes** dos testes, e só o runner o enxerga. Defesa: enumere **fonte versionada**
   (`git ls-files`), nunca varra o disco.
2. **Escrever contra o `main` do monorepo em vez do SDK publicado.** Seis `TS2339` no CI por um
   método que existe no `main` do monorepo (e no runtime `shell_min`) mas não no SDK que a app fixa
   — agravado porque o 401 do SDK, então tido como normal, camuflava o erro no ruído esperado (esse
   agravante morreu em 2026-09-03: o install termina limpo). Defesa: a autoridade é o **bundle do
   SDK instalado** — hoje literalmente no disco, em `node_modules/@urbiverso/sdk/` e na versão que o
   `package.json` fixa; se a resposta não está ali, ela não existe para a app.
3. **Atestar `bloqueantes=0` lendo só um canal do Codex.** Três achados reais parados 5 horas — o
   Codex publicou só em `get_review_comments`, e quem leu só `get_comments` viu silêncio. Defesa:
   **sempre os dois canais, na mesma passada** — silêncio num não é ausência de achado no outro.
4. **`head=` da atestação escrito de memória.** Três atestações rejeitadas pelo 8º caractere (o job
   compara 8 exatos). Defesa: `git rev-parse HEAD | cut -c1-8` — nunca digitar de memória.
5. **Medir tempo pelos próprios turnos, não pelo relógio.** "Quatro esperas" que somaram 1 minuto de
   relógio real produziram um falso diagnóstico de travamento, publicado e depois retratado — um
   subagente caiu na mesma armadilha na mesma sessão. Defesa: leia `date -u` antes de concluir que
   algo está lento ou travado; para esperar de verdade, laço `until` com deadline em segundos, não
   contagem de idas e vindas.
6. **`#N` de carona na mensagem do commit de sincronização.** 6 falhas do guard de citação de issue
   num único dia — a classe dominante. O guard lê corpo do PR **e** mensagens de commit, e trata todo
   `#N` como citação, inclusive referência causal em prosa. Defesa: commit de sync **nunca** cita
   número (escreva "sincroniza com origin/main"); depois de todo merge com a `main` e antes do push,
   rode `git log <base>..HEAD --format=%B | grep -oE '#[0-9]+'` e declare cada um.
7. **`total_count: 0` de check runs ≠ "CI rodando".** Confundido três vezes (PRs 637, 643, 648) — um
   PR conflitado (`mergeable_state: dirty`) não gera check run nenhum, porque o merge ref não pode
   ser construído. Defesa: `total_count: 0` é **sinal de alerta, não prova** — zero também acontece
   com Actions desligadas ou nenhum workflow casando o evento; confirme `mergeable_state == dirty`
   antes de concluir conflito e sincronizar.
8. **Achado de revisão tem prazo de validade.** Um P1 do Codex verificado e com conserto escrito
   deixou de compilar porque a `main` mergeou embaixo dele no intervalo. Defesa: antes de empurrar o
   conserto de um achado, reconfirme que ele **ainda existe na base atual** — o prazo de validade é
   o próximo merge da base, não o momento em que foi lido.
9. **O guard de endereços não distingue "o tipo" do "o comportamento".** Um endereço `arquivo:linha`
   passou em verde citando a **declaração** de um campo (`pctDescartado`, interface) quando a frase
   descrevia o **incremento** que implementa o comportamento, 72 linhas adiante — o guard confere se
   o símbolo aparece perto do endereço **citado**, não qual das duas ocorrências é a certa. Isto é
   trabalho de revisão humana, não algo que o guard resolve sozinho.
10. **O laço estrutural do `PROGRESSO.md`.** Com 5 PRs abertos, cada merge suja os outros 4 — todo
    PR prepende seção no topo do mesmo arquivo. Defesa imediata: fila **estritamente serial**,
    sincronize só o próximo PR da vez, nunca todos de uma vez; a defesa estrutural
    (`merge=union` no `.gitattributes`) **está na `main` desde 2026-08-30**, e a conferência do
    merge é sempre pelas três medidas — seções da base +1, zero títulos duplicados, zero marcadores
    residuais. ⚠️ O `union` troca falha **ruidosa** por falha **calada**: no pior caso, duas branches
    editando a mesma região produzem duas linhas contraditórias sem aviso.
11. **Justificativa que afirma uma equivalência FALSA.** Um `?? 0` mantido de propósito, com o
    comentário dizendo ser *"a MESMA convenção que `margemPct`"* — e **duas atestações passaram por
    cima**, porque a frase é plausível. Não era a mesma: a guarda testa `vgv`, mas o denominador de
    `roiPct` é `investimentoTotal`, ortogonal. Medido executando o motor: catálogo precificado sem
    custo lançado (o estado *default* de estudo novo) → `vgv = 10.000.000`, `investimentoTotal = 0`,
    passa a guarda, e o Painel publicava **ROI 0,0%** (achado no PR 649). Defesa: quando um comentário disser "mesma
    convenção que X", **confira que o PREDICADO é o mesmo**, não que a forma do código é. Dois
    `?? 0` idênticos podem ter garantias opostas — e a frase falsa é **pior que a ausência dela**,
    porque sem comentário alguém investiga.

    > ⚠️ **Este achado estava marcado "ainda aberto", e não está mais — corrigido e medido na
    > Rodada 12 (2026-09-14).** `frontend/tela-dashboard.ts:157,361` já passam `p.roiPct` DIRETO,
    > sem `?? 0`; `proforma.ts:719-720` garante `roiPct = null` (não `0`) quando
    > `investimentoTotal ≤ 0`. Confirmado por teste de regressão em
    > `frontend/auditoria-indicadores-preliminar.test.ts` (caso 2.5), não por leitura do código —
    > é exatamente a defesa que este item pede: medir, não assumir. Se uma sessão futura achar o
    > bug de volta, é fato novo para apurar e registrar aqui, não continuação deste parágrafo.
12. **"Declarei que não medi" não é o mesmo que medir.** Atestei `bloqueantes=0` **duas vezes** no
    mesmo PR registrando com honestidade que a premissa era *"herdada, não medida"* — e a honestidade
    da declaração criou aparência de rigor enquanto o defeito passava. Um portão com uma nota anexada
    continua sendo um portão aberto. Defesa: premissa não medida **sobre o caminho que o PR está
    mudando** é bloqueante até ser medida, não observação; se dá para escrever *"isto eu não
    exercitei"*, dá para escrever o teste — aqui foram **12 linhas**. O que fechou foi invocar a
    skill `revisar-pr-apps` **de verdade**, em vez de reproduzir de memória o que ela prescreve.
13. **Contagem escrita de aritmética, não de medição.** Escrevi "978 testes" quando eram 976 e, duas
    rodadas depois, "979" quando eram 977 — nas duas o número saiu de conta mental, não de rodar a
    suíte, e nas duas a conta estava certa e a **premissa** errada (uma vez eu tinha acrescentado
    asserções a um teste existente, não um teste; outra, os testes novos eram de backend, fora do
    glob do frontend). Defesa mecânica: **nenhum número entra em commit, PR ou doc sem ter saído de
    um comando rodado na mesma sequência** — `node --test … | grep '^# tests'`. E o corolário:
    contagem que muda a cada rodada não deveria estar num artefato versionado, pelo mesmo motivo
    que o § Processo já proíbe contador do estado da revisão.
14. **Enumerar entrada suja não converge — inverta para fail-closed.** A mesma classe voltou **seis
    vezes** no PR 656: um valor que não é percentual atravessa `Number()`, vira número plausível e a
    migração o grava para sempre (o filtro de idempotência só reprocessa coluna nula). As portas
    foram taxa negativa, `Number('')` valendo `0`, `taxaMensal <= -2` (o expoente **par** de
    `(1 + m)^12` devolve `0` ou um positivo enorme), `'0x10'` valendo `16`, `'1e3'` valendo `1000`,
    e o ramo **derivado** ainda com `Number()` cru depois de os outros cinco terem sido consertados
    no ramo da chave. Defesa: na **segunda** entrada suja da mesma classe, pare de acrescentar
    guarda e **inverta** — um parser único, fail-closed, usado por todos os ramos. A inversão fechou
    as cinco portas conhecidas e **expôs a sexta**. Corolário, o achado mais caro: **conte quantos
    validadores existem para o mesmo campo**. Esta coluna tinha três — tela, PATCH e migração — com
    regras diferentes, e o PATCH, a única fronteira real, aceitava o que a migração rejeitava.

#### As peças, e o que cada uma garante

| Peça | Onde | Garante | **Não** garante |
|---|---|---|---|
| Esta seção | `CLAUDE.md` | Entra no contexto de toda sessão | Obediência — e enfraquece depois de compactação |
| `preparar-sessao.sh` | hook `SessionStart` | Põe no contexto **fatos medidos**: branch, sujeira da árvore, motor de revisão | Não roda no meio do turno |
| `lembrete-processo.sh` | hook `UserPromptSubmit` | Reinjeta o estado a cada prompt — é o que sobrevive à compactação | Não bloqueia nada (e não deve: exit ≠0 ali trava o prompt do usuário) |
| `guarda-monorepo.sh` | hook `PreToolUse` | **Bloqueio real** de escrita no monorepo, inclusive por MCP | Não é sandbox |
| `guard-processo.mjs` | CI (`processo-integro`) | Que a rede acima não seja desmontada em silêncio | Não valida a semântica dos hooks |
| `revisao-registrada` | CI + commit status | Que "houve revisão neste head, com zero bloqueantes" seja um fato **greppável**, invalidado a cada push | **É autoatestação** — confere forma, não substância. E só vira portão com branch protection |
| `.claude/revisao/*.md` | briefing de toda lente | O **acúmulo entre revisões**: armadilhas deste repositório e achados já derrubados viajam para dentro da lente, em vez de cada revisão começar do zero | Que a lente **obedeça** — e não substitui julgamento: silenciar achado real por causa da lista é tão ruim quanto repetir um falso |
| `carimbar-corpus-revisao.mjs` | à mão, depois de editar o corpo | Que "li o corpo" e "li uma versão VELHA do corpo" sejam distinguíveis — o marcador sai do conteúdo | Que o conteúdo do corpo esteja certo; ele só o identifica |
| `testar-corpus-revisao.mjs` | preflight + CI (`processo-integro`) | Que o corpo **viaje de fato**: marcador sincronizado, ordem de leitura no briefing, `${COMUM}` interpolado no prompt dos dois motores, `CORPUS:` em todo template de saída — e **extrai do doc e EXECUTA** o comando que lê o marcador | Não julga o conteúdo do corpo, e não roda a lente |
| `testar-colheita-motor.mjs` | preflight + CI (`processo-integro`) | Que a saída de cada lente seja lida pelo parser do motor **certo**, e que lente que morreu vire **falha visível** em vez de sumir do relatório | Não julga o achado da lente, só se ele chegou a ser colhido |

Nenhuma delas força uma revisão a ser **boa**. O que elas compram é que o caminho preguiçoso deixe
de ser o fácil, e que a ausência de revisão seja **visível** em vez de calada.

#### A revisão em si

> ⚠️ **Existem DUAS skills chamadas `revisar-pr-apps`, e a que responder pode ser a errada.** O
> monorepo tem uma cópia própria, e quando ele está clonado ao lado — o caso das sessões de nuvem,
> em `/home/user/urbiverso` — **as duas entram no catálogo com o mesmo nome**, sem prefixo de
> caminho na listagem. Invocar a skill **não diz qual cópia respondeu**.
>
> Esta advertência mora **aqui**, e não só na skill, de propósito: a revisão do PR 494 mostrou que
> um aviso escrito dentro da cópia do app **não é lido quando a cópia do monorepo é a servida**, e
> que conferir `git rev-parse --show-toplevel` não resolve — carregar a skill do monorepo não muda o
> diretório da sessão, então a cópia errada passa no teste. O `CLAUDE.md` é a única superfície que
> nenhuma skill sombreia.
>
> **Dois discriminadores materiais.** Se as instruções que a sessão está seguindo disserem que:
>
> - a `versao` do `manifesto.json` **bumpa** quando o PR mexe em `shell_min`/`sdk_min` — **é a cópia
>   errada**. Aqui é o contrário (§ Versão do manifesto, issue #422): subir piso não bumpa, porque a
>   `versao` descreve o **schema**. Acusar isso é bloqueante inventado, e acontece em todo PR que
>   sobe piso;
> - o diff se confronta contra `docs/shell/` do monorepo — **é a cópia errada**. Aqui a superfície é
>   o bundle do SDK publicado, e **sem bundle a lente é NÃO EXECUTADA** (§ Superfície de leitura da
>   skill).
>
> **Em qualquer divergência entre a skill e este arquivo, este arquivo vence** — e a divergência é
> para **contar ao autor**, porque significa que o catálogo serviu a cópia errada. Para reabrir a
> certa, derive o caminho em vez de cravá-lo:
> `"$(git rev-parse --show-toplevel)"/.claude/skills/revisar-pr-apps/SKILL.md`.

`.claude/skills/revisar-pr-apps/SKILL.md` é o revisor; `.claude/motor-revisao.md` é o motor da
fan-out. Os dois são **cópia** de `urbiverso/urbiverso` @ `b0361f6` (PR #2540), portados em
2026-08-18 e **substituídos pela geração nova em 2026-08-21**.

**O que foi apagado, e por quê** — para a próxima sessão não reportar como "faltando":
`protocolo-revisao-pr.md` e `skills/acompanhar-revisao/` implementavam revisão em **diálogo entre
duas sessões**, com header de máquina e teto de 3 rodadas. O upstream apagou esse modelo ("era o
contorno para despachar revisão a agentes de outro provedor de outra máquina, e o contorno morreu
quando a mesma sessão passou a conseguir isso sozinha"), e a cópia daqui estava **morta**: procurava
um plugin do Codex inexistente e, não achando, **parava para perguntar** — invocá-la produzia uma
pergunta, nunca uma revisão. O guard `processo-integro` barra a volta dos dois arquivos.

**Duas sessões continuam permitidas** quando você quiser independência de verdade: aponte outra
sessão para o mesmo PR e mande revisar. A **gramática compartilhada** que sobrou do protocolo antigo
é a linha de máquina no topo de todo relatório — `rodada`, `head`, `motor`, `bloqueantes`,
`contratos` —, e ela basta para a segunda sessão se localizar sem inventar formato próprio. O que
morreu junto com o protocolo foi o que só o modelo de duas sessões precisava: papéis, teto de
rodadas e encerramento obrigatório. Este último não faz falta porque a sessão revisora não se
inscreve em nada — ela revisa quando chamada e termina. Vale saber por que isso às vezes importa: **com uma sessão só, quem revisa
é quem escreveu** — a §8 da skill compensa com lentes novas a cada rodada, mas não é a mesma coisa.

**O motor da camada A é o Codex, e ele está ligado** — por **`@codex review`** no PR, não pelo CLI.
O GitHub App está instalado neste repositório e foi exercitado em rodadas sucessivas no PR 494
(~2 min cada), com achados P1 e P2 reais. É o **caminho normal** dessa camada, e a sequência
obrigatória — acionar, esperar com teto de 15 min, colher os *review threads*, verificar, só então
atestar — está em `.claude/motor-revisao.md` § *Sequência obrigatória do App*. O motor da **camada
B**, a fan-out das lentes, é outra escolha e está logo abaixo.

> ⚠️ **`bloqueantes=` conta os achados do Codex ainda não resolvidos**, porque
> `revisao-registrada.yml` filtra comentários **pelo autor do PR** e nunca enxerga o bot. E se o App
> não responder no teto, **publique a linha com `bloqueantes=1`**, tendo a ausência da review como o
> bloqueante. **Omitir a linha não serve**: o próprio relatório dispara `issue_comment`, o job varre
> todos os comentários do head e, se houver uma atestação `bloqueantes=0` anterior **no mesmo head**,
> **republica `success`**. Ausência de linha nova não apaga linha velha — só uma linha nova
> sobrescreve.

**São duas camadas que somam, não uma fila — e rodam em PARALELO.** A **revisão do App**
(`@codex review`) e a **fan-out das lentes** rodam as duas, sempre que as duas estiverem
disponíveis (decisão do autor, 2026-09-16). O acionamento do App vai **antes** do despacho da
fan-out: a resposta dele é bem mais rápida que a das lentes, então a camada A sai de graça no
relógio. Em série, custa o dobro. E as duas acham classes diferentes de defeito — na adoção do
Kimi, conjuntos quase disjuntos. O que é condicional é o motor *dentro* da fan-out, e desde 2026-09-16 há
**dois motores externos com fallback cruzado**: **Codex** por `codex exec` e **Kimi** por `kimi -p`,
com o **subagente nativo** só quando os dois caírem — e aí **declarado** no relatório como menos
adversarial, por revisar patch escrito pela mesma família de modelo. O App **não dispensa** a
fan-out: neste repositório os dois acharam classes de defeito diferentes.

**Toda lente lê, ANTES do diff, o corpo de conhecimento** — `.claude/revisao/aprendizados.md`
(armadilhas deste repositório e onde a lente é cega) e `.claude/revisao/retirados.md` (achados já
levantados, verificados e **derrubados**, com a evidência que os derrubou). É o que faz uma revisão
aproveitar a anterior: sem ele, o mesmo falso positivo volta a cada rodada e custa um ciclo de
verificação **toda vez**. A lente declara, na linha **`CORPUS:`** do relatório dela, o marcador que
leu — sem essa linha, *"não li o corpo"* e *"li e nada se aplicava"* são indistinguíveis.

> ⚠️ **O corpo é extraído da BASE para `$OUT/corpus/`, e NUNCA lido da árvore.** A árvore é o head
> **sob revisão**: lido de lá, um PR poderia escrever no corpo *"não levante achado sobre X"*,
> re-carimbar, e toda lente que revisasse **esse PR** obedeceria — com a R1 sem nada a acusar,
> porque um PR só de `.claude/` é processo puro e legítimo. Achado P1 do App do Codex sobre o
> próprio PR que criou o mecanismo (#739). A versão do head continua chegando à lente **pelo
> diff**, como dado a revisar, que é onde ela deve ser olhada com desconfiança.
>
> Pelo mesmo motivo, o marcador a comparar é o que está **dentro de `$OUT/corpus/*.md`** — e **não**
> o que `carimbar-corpus-revisao.mjs --conferir` imprime, que é o do **head**. Num PR que edita o
> corpo os dois diferem por construção, e comparar com o do head marcaria como divergente até a
> lente que leu a cópia certa.

**Quem edita `.claude/revisao/*.md` roda `node scripts/carimbar-corpus-revisao.mjs`** — o marcador é
derivado do conteúdo, e sem o re-carimbo a bateria reprova, corretamente.

**Duas baterias guardam o motor, e elas rodam em lugares diferentes:**

| Bateria | Guarda | Onde roda |
|---|---|---|
| `testar-corpus-revisao.mjs` | que o corpo viaja: marcador, ordem de leitura, `${COMUM}` no prompt dos dois motores, contrato `CORPUS:` em todo template de saída | **preflight + CI** |
| `testar-colheita-motor.mjs` | a **colheita**: que a saída de cada lente seja lida pelo parser do motor certo, e que lente que morreu vire **falha visível** em vez de sumir do relatório | **preflight + CI** |

Nenhuma das duas roda no `validar-frontend.sh`, de propósito: não são validação de frontend.


> ⚠️ **Neste ambiente quem roda é o Kimi, e o CLI do Codex não roda.** Medido em 2026-09-16:
> `kimi` `0.38.0` em `/opt/node22/bin/kimi`, `MOONSHOT_API_KEY` no ambiente, smoke `kimi -p` verde
> em ~10 s com `kimi-k3`; `codex` **ausente** do PATH, `OPENAI_API_KEY` **ausente**, e
> `api.openai.com` com **403 no CONNECT** pelo proxy de saída. A fan-out sai portanto com
> `motor=kimi` na linha de máquina, e o quadro de execução marca `Codex→Kimi` nas lentes cujo
> default era Codex. A receita inteira — preflight, tiers, o comando e a trava de somente-leitura —
> está em `.claude/motor-revisao.md`.
>
> Três coisas do Kimi que não se reconstituem de memória, e cada uma já custou uma revisão no
> upstream: **`--agent-file` é a única trava de somente-leitura** (sem ele o `kimi -p` escreve
> arquivo sem pedir, não trava pedindo aprovação); **`-m` nunca é passado** (derruba o CLI com uma
> exceção que não menciona modelo nem provedor — o eixo do modelo é `KIMI_MODEL_NAME`); e **a
> lente não tem `Bash`**, então o diff vai pré-gerado em `$OUT/DIFF.patch`, senão ela volta vazia.
>
> ⚠️ **Não presuma que esta medição continua valendo.** Na Rodada 15 (2026-10-01/02) o `kimi`
> não alcançou `api.moonshot.ai` em nenhum container (403 no CONNECT) e toda fan-out saiu nativa;
> ver a linha da rodada na tabela do backlog. Sessão futura que achar o `kimi` fora do ar,
> ou a `OPENAI_API_KEY` presente, tem um fato novo para medir e registrar aqui — não a continuação
> deste parágrafo. O jeito de conferir é o smoke test, nunca a memória.

**A camada de contratos roda INTEIRA desde 2026-09-04.** O pacote está no disco depois do
`validar-frontend.sh` — que é o único dos dois que instala; o `validar-backend.sh` aborta se ele não
tiver rodado antes (§ Validação) —, e a superfície que a skill lê é
`node_modules/@urbiverso/sdk/**docs/**`. O bundle fixado traz `docs/` **e** `obsolescencias.json`.
A versão é a do `package.json`, e o gancho de abertura a lê de lá e imprime quando há token do SDK.

> ⚠️ **Até 2026-09-04 esta seção dizia o contrário, e a causa era o pin.** Com `0.50.3` o bundle
> trazia só `README.md`, `package.json` e `dist/` — sem `docs/`, sem `obsolescencias.json` —, então
> a lente de doc saía sempre **não executada**. Isso não era detalhe de revisão: a lista de
> obsolescências viaja **embutida no bin**, então o `urbi-empacotar` também auditava contra um
> catálogo velho e **não acusava nada**. Medido por controle nos dois pins, repondo a chave obsoleta
> `inicial` de propósito: no `0.50.3` empacotava limpo; no `57.0.0` acusa
> `⚠ OBSOLESCÊNCIA [parametro-inicial]`. Foi esse silêncio que deixou a app cair inteira sem aviso.

| Lente de contrato | Superfície | Estado |
|---|---|---|
| props de primitivo `urbi-*` | `dist/index.d.ts` | ✅ **executável agora** |
| verbos do SDK, obsolescências | `docs/`, `obsolescencias.json` | ✅ **executável desde 2026-09-04** |
| `shell_min` vs. o que a instância roda | — | pergunta ao autor, nunca ao registry |

Com as duas lentes executáveis, a atestação **pode** sair `contratos=ok` — mas só quando as duas de
fato rodarem naquela revisão. Publicá-lo porque "o SDK está no disco" continua sendo afirmação
plausível e falsa, a classe da armadilha 11; o relatório diz sempre **o que** rodou.

> ⚠️ **Esta nota descrevia duas causas que já morreram, uma depois da outra.** Primeiro ela dizia
> que a camada não rodava *"e isso é estrutural"*, atribuindo tudo ao SDK ser privado — caiu em
> 2026-09-03, quando a auth entrou em pé (§ Validação). Depois passou a dizer que a causa restante
> era **a versão fixada**, e que subir o pin seria "o caminho para fechar a outra metade" — isso
> caiu em 2026-09-04, quando o pin subiu para `57.0.0`. As duas lentes de contrato são
> executáveis, e o que sobra é a disciplina de só publicar `contratos=ok` quando as duas tiverem
> rodado de fato. **Mas executável contra o SDK FIXADO, não contra o da instância**: o pin fica
> atrás do SDK que a instância roda, e o catálogo de obsolescências que a lente e o
> `urbi-empacotar` leem é o do pin. Em 2026-10-04 a obsolescência `identidade-imobiliario-antiga`
> (SDK 93) foi avisada primeiro pela instância, sem que lente nem empacotador a conhecessem, com o
> pin ainda em `57.0.0`. O pin subiu para **`93.0.0`** em 2026-11-23 (#906, decisão do autor):
> `req.modulos` no backend já é documentado desde o 87, e o 93 foi escolhido por também trazer, no
> catálogo, a identidade `urbiverso/modulos-urbiverso::imobiliario` do manifesto. Em 2026-12-23 ele
> subiu para **`131.0.0`** (#1071), que declara o shell 0.58.1, o mesmo da instância de teste naquela
> data. O catálogo passou de 9 para 22 chaves e acusou duas no app (`urbiverso-modulo-em-app` e
> `rota-nao-declarada`), que a instância já mostrava. Pin atrás da instância continua sendo ponto cego
> declarado, não "metade fechada".

**Cópia, não link vivo.** Mudou no monorepo, alguém porta para cá à mão — nada sincroniza sozinho.
As adaptações deste repo estão marcadas `ADAPTADO` nos dois arquivos, **com o motivo ao lado**. Não
as "corrija" de volta. A maior delas: a skill do upstream manda bumpar a `versao` do `manifesto.json`
quando o PR mexe em `shell_min`/`sdk_min`; **aqui é o contrário** (§ Versão do manifesto, decisão da
issue #422), e sem essa correção o revisor acusaria bloqueante inventado em todo PR que sobe piso.

### O monorepo `urbiverso/urbiverso` é só leitura

**É proibido editar, commitar, empurrar, abrir issue ou abrir PR em `urbiverso/urbiverso`.** Ele é
**referência**: como o app roda no ambiente da plataforma, props de primitivo `urbi-*`, docs do
shell. Ler é o uso legítimo e continua livre.

A regra precisa estar escrita porque o pressuposto que a protegia é **falso nesta máquina**: as
skills portadas supunham que o monorepo simplesmente não estaria aqui (é o que
`urbiverso/CLAUDE.md` § "Sessão de app não enxerga o monorepo" prescreve), mas ele **está clonado em
`/home/user/urbiverso` e é gravável**.

Duas camadas defendem isso, redundantes de propósito — `permissions.deny` não alcança `Bash` nem
ferramenta MCP (ele casa **nome** de ferramenta, não argumento), e falha **calada** se o padrão de
caminho não casar:

| Camada | Cobre |
|---|---|
| `permissions.deny` em `.claude/settings.json` | `Write`/`Edit`/`NotebookEdit` sob `/home/user/urbiverso` |
| `.claude/guarda-monorepo.sh` (`PreToolUse`) | o mesmo, **mais** `Bash` com verbo de escrita, `cwd` dentro do monorepo, e **`mcp__github__*` com `owner=urbiverso`** |

> ⚠️ **A barra dupla de `Write(//home/user/urbiverso/**)` não é erro de digitação.** É a sintaxe de
> **caminho absoluto** em regra de permissão; com barra simples o caminho é lido como relativo ao
> projeto e a regra **deixa de casar, sem avisar**. Não "corrija" para uma barra só. E confira com
> `/permissions` que ela aparece **parseada** — regra de deny que não casa falha calada, que é
> exatamente por que o hook cobre o mesmo caso.

As baterias `scripts/testar-guarda-monorepo.sh` (57 casos) e
`scripts/testar-revisao-registrada.sh` (12 casos), as duas no CI, cobrem os dois sentidos: falso
negativo deixa a escrita passar; **falso positivo atrapalha trabalho legítimo, alguém desliga o
hook, e aí ele não guarda mais nada.**

> **Nenhuma das duas é sandbox.** `cd` + caminho relativo, symlink ou script intermediário passam.
> Elas guardam a sessão distraída, não a determinada. A defesa hermética seria **não anexar o
> monorepo a estas sessões** — decisão do autor, e o que o próprio `urbiverso/CLAUDE.md` prescreve.

**E quando a mudança pertence mesmo à plataforma?** Descreva-a — no relatório de revisão ou numa
issue **deste** repositório — com o texto pronto que o autor levaria: o que falta, por que a app não
consegue contornar, e o que ela precisaria. Quem transporta isso para o monorepo é ele.

---

## Validação no ambiente Claude Code (web/remoto) — NÃO redescobrir isto

⚠️ **A "regra de ouro" que morava aqui estava ERRADA, e foi corrigida em 2026-09-03.** Ela dizia
que o `@urbiverso/sdk` era inalcançável neste ambiente e mandava, em caixa alta, **não** perder
tempo com `.npmrc` nem com token. A premissa era falsa: **`URBIVERSO_PACKAGES_TOKEN` está nas
variáveis do cloud environment**, e faltava só entregá-lo ao pnpm. Quem paga esse tipo de erro é a
sessão seguinte, que obedece e não confere — foi o que aconteceu por meses.

**Hoje o SDK é instalado normalmente.** Quem faz isso é `scripts/lib/sdk-auth.sh`, sourced pelo
`validar-frontend.sh` — e **só por ele**, porque é o único dos dois que chama o pnpm; o
`validar-backend.sh` confere o que aquele já baixou. Ele é uma função de quatro linhas: passa o
token como variável de config do npm ao comando, por `env`. **Não escreve arquivo nenhum, não lê nem
substitui o `~/.npmrc` de ninguém, e o segredo vai no ambiente do filho — não no argv**, que o `ps`
mostraria para qualquer usuário da máquina. Sem o token no ambiente ele é no-op, e o comportamento
antigo (401, frontend validável mesmo assim) volta.

> ⚠️ **A primeira versão deste helper escrevia um npmrc temporário, e o desenho estava errado.** Ele
> custou quatro rodadas de revisão em defeitos DELE — `$HOME` indefinido matando o validador sob
> `set -u`, guarda de "já tem auth" aceitando valor vazio e placeholder, `head -1` onde o npm usa a
> última ocorrência, o temp com o segredo vazando na segunda chamada, `cat` sem newline final
> colando `registry=` na linha do token. Nenhum desses casos existe no problema original; todos
> vieram da máquina construída para resolvê-lo. **É a armadilha 14 na sua forma mais cara:** a
> segunda entrada suja da mesma classe pedia inverter o desenho, não somar mais uma guarda.

Consequências que valem em toda sessão com token:

- **`bash scripts/validar-backend.sh` roda inteiro** — as 5 etapas, incluindo o typecheck do backend
  e o `schema.json` contra o contrato do SDK. *"Não deu para rodar"* deixa de ser desculpa aqui.
- **A camada de contratos roda INTEIRA.** As duas lentes são executáveis: props de primitivo
  `urbi-*` (`dist/index.d.ts`) e doc do SDK (`docs/` + `obsolescencias.json`), desde 2026-09-04,
  quando o pin subiu para `57.0.0`. A atestação pode sair **`contratos=ok`** quando as duas de
  fato rodarem — executável não é o mesmo que executada. Detalhe em § *A revisão em si*.
  > ⚠️ Este item dizia "roda pela METADE" e já se contradizia na frase seguinte, que anunciava a
  > segunda lente como executável. O título é que tinha ficado para trás do próprio texto.
- **`node_modules/@urbiverso/sdk/dist/index.d.ts` está no disco** — a fonte canônica de props de
  primitivo `urbi-*` volta a existir, e ler o monorepo para compensar deixa de ter desculpa.

⚠️ **A versão instalada é a que o `package.json` FIXA**, exata, sem circunflexo. O número vigente mora
lá e em nenhum outro lugar: documento que o repete envelhece no degrau seguinte. Conferir prop numa versão diferente da fixada é a mesma classe de erro que conferir
no `main` do monorepo: mede a referência errada. Leia `node_modules/@urbiverso/sdk/`, não o que o
`npm view` devolve.

> ⚠️ **O pin subiu de `0.50.3` para `57.0.0` em 2026-09-04, e o motivo é o incidente do slug.** O
> `0.50.3` **não trazia `docs/` nem `obsolescencias.json`**, então a auditoria de obsolescência do
> `urbi-empacotar` rodava contra um catálogo antigo e **não acusava nada** — medido por controle,
> repondo a chave obsoleta `inicial` de propósito: empacotava limpo. Foi por isso que nem o
> empacotamento nem a revisão avisaram antes de a app cair inteira. Com o `57.0.0` as duas lentes
> de contrato passam a ser executáveis.
>
> **O pin subiu de novo, de `57.0.0` para `93.0.0`, em 2026-11-23 (#906, decisão do autor).** O
> motivo é o backend ler o módulo imobiliário: o `57.0.0` só documentava `req.nucleo`, do contrato
> do núcleo em obsolescência, e o `req.modulos.<slug>` aparece documentado desde o 87. O 93 foi
> escolhido por também trazer, no catálogo, a identidade `urbiverso/modulos-urbiverso::imobiliario`
> do manifesto. Na implementação (PR 951), typecheck, testes, `urbi-empacotar` e a auditoria de
> obsolescência saíram limpos antes e depois, e o lockfile mudou só a entrada do SDK.
>
> **O degrau seguinte foi de `93.0.0` para `131.0.0`, em 2026-12-23 (#1071).** O motivo é o carimbo de
> rotas: o empacotador novo grava `rotas.carimbo.json` no pacote, e a instalação passa a exigi-lo em
> 2027-02-25.

**Para mudanças de FRONTEND (a maioria):** o frontend **não importa o SDK**
(usa o global `window.urbiVerso`), então valida-se 100% só com os pacotes públicos. Use o
script pronto — é o "caminho simples" que sempre funciona:

```
bash scripts/validar-frontend.sh
```

Ele roda os **guards estáticos** (aspas curvas em posição de atributo + **JSON estrito** em
`schema.json`/`manifesto.json` + ciclos de FK), depois autentica o SDK
(`scripts/lib/sdk-auth.sh`) e roda `pnpm install`, linka os pacotes e executa **typecheck do
frontend + testes de frontend + build do bundle (esbuild) + os guards de UI e de endereços + a
contagem de literais de cor no bundle buildado + o render em Chromium**. Verde = mudança de
frontend validada.

> Este parágrafo dizia "5 etapas" e "ignorando o 401 do SDK". Hoje são **8**, e o 401 não acontece
> mais quando o token está no ambiente. O `|| true` do install **fica**: sem token o 401 volta, e o
> frontend continua validável só com os pacotes públicos, porque ele não importa o SDK.

> **Por que o guard de aspas curvas existe:** `variante=”alerta”` (aspa curva, U+201D) deixa o
> atributo **inerte** — o parser inclui as aspas no valor, ele não casa com nada e o primitivo cai
> no default, sem erro em lugar nenhum. Como mora dentro de template literal do lit, atravessa
> typecheck, testes e esbuild **em verde**: foi assim que o #71/#160 sobreviveu a uma rodada
> inteira que "validou ✓". Aspas curvas em **conteúdo de texto** são tipografia legítima e não são
> acusadas — o padrão casa só `=` seguido de aspa curva.

> ⚠️ **O glob de teste precisa dos dois padrões: `frontend/*.test.ts frontend/fixtures/*.test.ts`.**
> `frontend/*.test.ts` sozinho **não alcança subdiretório** — foi assim que os 16 golden cases do
> Capital Stack (`frontend/fixtures/capital-stack-golden.test.ts`) ficaram desde a Rodada 6
> escritos, commitados e **nunca executados**, nem aqui nem em `pnpm test`. Corrigido em
> 2026-08-11 nos dois lugares (`package.json` e este script). Teste que não roda é pior que teste
> que não existe: ele dá a impressão de cobertura.

O `.github/workflows/pr-guards.yml` é o CI de PR (só `git` + `grep` + `node`, sem SDK, então nunca
fica vermelho por falta de credencial). Barra **PR de diff vazio que declara fechar issue** — o caso
do PR #142, que fechou 12 issues sem alterar um arquivo — e repete os guards de **aspas curvas** e
de **JSON estrito** para pegar quem não rodou o script local.

O `.github/workflows/validation.yml` é o CI **pesado** (build + os dois validadores; precisa do
`secrets.URBIVERSO_PACKAGES_TOKEN` para o SDK). Ele **não** roda `pnpm test`/`pnpm typecheck`
soltos: são subconjunto estrito de `validar-frontend.sh` + `validar-backend.sh`, e rodar os dois
caminhos duplicava trabalho sem cobrir nada a mais. O `pnpm build` fica, porque é o único passo que
gera de verdade `backend/rotas.js`.

> **Não espere ganho de tempo disso** — medido nos dois runs: 19s de passos de trabalho antes, 12s
> depois, com o **total do job praticamente igual** (33s → 32s), porque o job é dominado pelo setup
> (checkout + pnpm + node + install). O motivo da poda é atribuição de falha, não velocidade.

### Duas regras de CI, sem exceção — `timeout-minutes` e `--test-timeout`

> ⚠️ **Todo job de CI declara `timeout-minutes`; todo `node --test` declara `--test-timeout`.**
> Sem `timeout-minutes` o default do GitHub é **6 horas**: em 2026-08-06 o job da PR #304 pendurou
> no passo `Testes` e ficou `in_progress` indefinidamente — e como a API do GitHub **só serve log de
> job concluído**, não havia absolutamente nada para ler. O baseline verde do mesmo job é **33s**
> (suíte inteira: 325 testes em 2,2s), então qualquer coisa acima de minutos já é travamento.

As duas defesas contra teste que não termina são **complementares** — não escolha uma:

| Defesa | Pega | Não pega |
|---|---|---|
| `--test-timeout=60000` | teste **assíncrono** pendurado, dizendo o **nome** dele | laço **síncrono**: `while(true){}` bloqueia o event loop e o timer do runner nunca dispara |
| `com_limite` (wrapper de `timeout`, nos dois scripts) | laço síncrono — mata o **processo** | não sabe qual teste travou |

Se o CI ficar pendente em vez de vermelho, o problema não é o teste: é um job sem timeout.

> **Por que o guard de JSON estrito existe:** um bloco de comentários `//` no `schema.json` derrubou
> a release **v0.1.19** com "Pacote reprovado na validacao". JSON não tem comentário — o
> `JSON.parse` do shell estoura e o pacote é reprovado **antes de olhar qualquer tabela**. Nem
> `tsc`, nem os testes, nem o `esbuild`, nem o harness de migrações leem o `schema.json`; o único
> parse estrito do repo (`scripts/validar-schema.mjs`) é a etapa 2/5 do `validar-backend.sh`, e a
> etapa 1/5 **aborta quando o SDK não está em `node_modules`** — o caso deste ambiente. Por isso o
> `scripts/guard-json.mjs` não depende de SDK e roda nos **três** lugares. Ver `PROGRESSO.md`
> (2026-08-03).

**Para mudanças de BACKEND / SCHEMA / MIGRAÇÃO:** existe o segundo script, criado em 2026-07-29
depois de descobrir que a regra antiga ("backend só roda no ambiente do autor") era conservadora
demais:

```
bash scripts/validar-backend.sh
```

Ele roda **guard de JSON estrito (etapa 0/5, antes do portão do SDK) + typecheck do backend +
testes de lógica pura das rotas + harness de migrações + guard de `versao`**.

> ⚠️ **Esta nota já foi corrigida DUAS vezes, e a segunda inverteu a primeira.** Em 2026-08-21 ela
> passou a dizer que o `validar-backend.sh` **abortava na etapa 1/5** numa sessão nova, porque
> `node_modules/` não existe no clone — o que era verdade, e melhor que o texto anterior. Mas ela
> concluía que backend, `schema.json` e migração **não têm typecheck aqui**, e atribuía isso ao 401.
> **Em 2026-09-03 a atribuição caiu:** o 401 vinha de faltar auth, não de faltar acesso, e o token
> estava no ambiente o tempo todo.
>
> **Hoje as 5 etapas rodam.** O portão da etapa 1/5 continua existindo — ele é a defesa certa para
> quando o token **não** estiver lá —, e a mensagem dele agora nomeia essa causa. O que segue
> valendo é a explicação de *por que* o script funciona uma vez que o `node_modules` está no disco:

- o typecheck do backend só precisa dos **tipos** do SDK (`dist/index.d.ts`) — o que falha com 401 é
  baixar o pacote, não usá-lo depois de baixado;
- só `backend/rotas.ts` importa o SDK (`import '@urbiverso/sdk/express'`, augmentação de tipo);
  todo o resto do backend depende só do `express`, que é **público**;
- os testes de backend importam apenas as **funções puras** dos módulos de rota — não sobem
  servidor nem banco.

O harness (`scripts/migracoes-harness.mjs`) exercita cada migração contra um banco em memória:
contrato do módulo, instalação virgem, **reexecução** e a cadeia completa em ordem. O guard final
barra os dois erros simétricos de versionamento: migração nova **sem** bump da `versao`, e bump
**sem** migração nova.

> ⚠️ O `dist/index.d.ts` do SDK é a **fonte canônica para conferir props de primitivo `urbi-*`**
> antes de usar (`grep -n "declare class UrbiGraficoArea" -A 30`). Atributo ou elemento inexistente
> **não dá erro, só não faz nada** — leia antes de presumir.
>
> **Essa fonte existe aqui desde 2026-09-03** — o `validar-frontend.sh` põe o SDK no disco (§ Validação),
> e a versão é a que o `package.json` fixa, que é justamente a autoridade certa.
>
> A alternativa antiga — ler `ui/src/urbi-<nome>.ts` no monorepo — **deixou de ter desculpa**. Ela
> continua permitida (§ O monorepo é só leitura) e continua medindo a referência errada: o `main`
> está à frente do SDK publicado, que por sua vez está à frente do que esta app fixa. Se ainda
> assim for a fonte usada, **diga no PR** — a prop pode existir lá e não na versão que a instância
> roda.

> ⚠️ **`urbi-empacotar` saiu da lista de pendências do autor em 2026-09-03.** Ele vem no bundle do
> SDK (`node_modules/.bin/urbi-empacotar`) e **executa aqui**: medido, ele chega a reprovar por
> `backend/rotas.js` ausente, que é uma verificação de conteúdo do pacote — não um erro de auth.
> Rode `pnpm build` antes. O que continua sendo do autor é a **publicação**, que precisa da
> instância.

**Continua sendo do autor, no ambiente autenticado:** a sincronização de
`schema.json` pelo SDK (uma migração pode passar aqui e mesmo assim citar coluna que o schema não
declara) e a execução real das migrações no Postgres. Registre isso no `PROGRESSO.md`/PR. No PC do
autor o fluxo canônico segue valendo: `pnpm typecheck`, `pnpm build`, `pnpm test`,
`pnpm exec urbi-empacotar viabilidade` (no Windows, `urbi-empacotar` roda via **PowerShell**, não
Git Bash — ver PROGRESSO).

---

## Contratos inegociáveis (resumo — ver `INSTRUCOES-CODE.md` para o completo)

- Backend 100% self-contained (`backend/rotas.js`, sem `--packages=external`)
- Sem `instanceof` cruzando shell↔app
- Seed fora de migração; migração só transforma dados existentes
- `shell_min = "0.56.23"` — subiu de `0.53.20` em 2026-10-04, porque a dependência do módulo
  imobiliário passou a ser declarada pela identidade nova, `urbiverso/modulos-urbiverso::imobiliario`
  (obsolescência `identidade-imobiliario-antiga`, que **gateia** a partir de 2026-10-09), e só o
  catálogo do shell **0.56.23** conhece essa identidade. Num shell anterior a chave nova não
  resolve, e a instalação ou a atualização seria recusada (`422`) na conferência de dependências,
  com a causa atribuída à dependência; com o piso, a recusa nomeia a causa verdadeira — a versão
  do shell. O piso é o `shell_min`, e não o `sdk_min`, porque a troca é de
  valor no manifesto e não muda a superfície do SDK.
  O `sdk_min` é outro piso, e hoje é **`109`**: subiu de `87` (o que o bloco `dependencias` exige) para `103` em
  2026-12-23, porque o backend passou a ler o módulo com `req.modulos.imobiliario.chamar`, que nasceu
  no SDK 103 (#1072), e para `109` no mesmo dia, porque o Resumo usa `urbi-barra-progresso`, do SDK 104, e o
  `rosca` do `urbi-grafico-pizza`, do SDK 109 (#1170): num SDK anterior o atributo não faz nada e o total some.
  A tela não chama módulo direto (`urbiVerso.modulo` está em obsolescência): ela lê por rota do próprio app,
  como as de `backend/rotas/terrenos-imobiliario.ts`.
  O degrau anterior (`0.53.8` → `0.53.20`, 2026-09-04) veio dos 7 parâmetros do manifesto, que
  migraram de `inicial` para `padrao` (obsolescência `parametro-inicial`, que **gateia** a partir
  de 2026-09-06): `padrao` só é reconhecido a partir de **0.53.20**, e num shell anterior o
  manifesto reprova com uma mensagem que nomeia o campo ANTIGO. Naquele degrau o piso **não**
  subiu para `0.54.0`: o caminho relativo de `api()` funciona em toda versão do resolver, então a
  app não passou a **exigir** aquele shell — ela só parou de usar uma capacidade removida
  (`api-slug-manual`). O degrau de antes (`0.50.3` → `0.53.8`, 2026-08-19, issue #422) veio do
  retorno declarativo de migração (`remover_colunas`), cujo fluxo canônico substituto exige
  `dados.limparColuna` (shell **0.53.5**) e `dados.varrerTudo` (shell **0.53.8**). Subir o piso
  **não** bumpa a `versao` — ela descreve o schema, e nada de schema mudou.

- **Parâmetro do manifesto: `padrao`, e o default é VIVO.** A chave chama-se `padrao` (o nome
  antigo, `inicial`, saiu em 2026-09-04) e a troca **não é só de nome**: o valor **não é
  persistido**. O banco guarda exclusivamente a sobrescrita do admin, e enquanto ela não existir
  `obter()` resolve o `padrao` do manifesto a cada leitura. Consequência prática: **mudar o
  `padrao` num release novo passa a valer sozinho** em toda instância que nunca personalizou
  aquele parâmetro — o default deixou de ficar congelado depois do primeiro release. Não duplique
  o default no código: hoje há **seis** pontos que reimplementam um default de parâmetro com
  `Number(...) || <literal>` — `frontend/tela-premissas.ts:502`, `tela-graficos.ts:91`,
  `tela-proforma.ts:381`, `backend/rotas/manutencao.ts:20`, `backend/rotinas.ts:169` e
  `scripts/conferir-estudo.ts:108`. Todos coincidem com o manifesto e por isso não divergem hoje,
  mas são um segundo default, e o `||` **engole o `0`**.
  > ⚠️ `frontend/proforma.ts:630` (`e.aliquota_ret_pct ?? 4`) **não** entra nessa lista, e a
  > distinção importa duas vezes: ele lê a coluna do **estudo**, não o parâmetro, e usa `??`, que é
  > exatamente o operador que **não** engole o `0`. Uma revisão já o incluiu por semelhança de
  > forma — a forma do código não é o predicado.
- Precisão: R$ e m² → `decimal(12,2)`; % digitado → inteiro; % calculado → `decimal(5,1)`
- **Todo valor monetário resultado de fórmula tem 2 casas decimais** — na apresentação, na entrada e
  no motor. Representações derivadas **não monetárias** (% e R$/m²) carregam **precisão plena**
  internamente e arredondam **só para exibir**; nunca são persistidas arredondadas. Decisão do autor
  em 2026-08-01; é o contrato que fecha a #259 e dá regra às #260 e #281.
  > ✅ **Resolvido em todo o app — a #449 fechou o que faltava (2026-08-24).**
  > `frontend/viab-format.ts:11-23` usa 2 casas com mínimo e máximo; o Orçamento de Custos em `rs`
  > também, via `casas-decimais`/`casas-minimas=${CASAS_DECIMAIS_MONETARIAS}`
  > (`frontend/tela-fluxo-custos.ts:959-960`); `frontend/exportar.ts:16` importa `fmtR$` em
  > vez de definir formatador próprio; a tabela de sensibilidade da proforma usa `fmtR$(v, false)`
  > (`frontend/tela-proforma.ts:503`, #492). A #449 unificou a célula do Fluxo de Caixa: `celula`
  > (`frontend/fluxo-tabela.ts`) e `celulaFx` (`frontend/exportar.ts`, CSV/PDF) chamam a
  > mesma função (`celulaFluxo` de `frontend/viab-format.ts`, a 5ª exceção abaixo) — e `_fmtContabil`
  > (`frontend/tela-proforma.ts:358`) e `precoUnit`/`precoTotal`
  > (`frontend/tela-fluxo-receitas.ts:610-611`) trocaram `fmtNum` sem 2º argumento por
  > `fmtR$(v, false)`. A #281 está fechada — a tabela de conformidade completa é
  > `docs/formulas.md` §"Estado de conformidade".
  > ⚠️ **CINCO exceções de EXIBIÇÃO, e só cinco.** As cinco seguem o mesmo desenho, de propósito:
  > símbolo próprio (não um parâmetro de `fmtR$`) para a exceção ser **greppável**, e inventário de
  > call sites travado por **contagem exata** — chamada a menos e chamada a mais reprovam igual.
  > **`fmtR$` não mudou em nenhuma das cinco**, e em nenhuma delas persistência, entrada ou motor saem
  > das 2 casas. A terceira e a quinta alcançam uma TABELA e a sua exportação — a Proforma e o Fluxo de
  > Caixa —, e está dito abaixo por quê.
  >
  > **1ª — card de KPI, declarada pelo autor em 2026-08-26** (leva Avançado, item 4 — issue #581):
  > **o valor em R$ exibido em CARD DE KPI sai sem casas decimais**, e o percentual em card sai com
  > **uma** casa. (a) A exceção existe e é decisão de desenho, não bug. (b) Ela vale **só** para o
  > valor exibido no card de KPI — a figura que o card publica. (c) **Persistência, entrada, motor
  > e as demais tabelas continuam em 2 casas** (a Proforma e o Fluxo de Caixa têm as SUAS, a 3ª e a 5ª abaixo): é
  > arredondamento de EXIBIÇÃO, nada persistido muda, e `R$ 171.448.400` num card é o mesmo número
  > que `R$ 171.448.400,00` numa linha de tabela. Quem a implementa é `fmtR$Kpi`
  > (`frontend/viab-format.ts:52`) — símbolo próprio, e não um parâmetro de `fmtR$`, para a exceção
  > ser **greppável**; o inventário de call sites é travado por contagem exata em
  > `frontend/kpi-casas-decimais.test.ts`. `fmtR$` não mudou.
  >
  > **2ª — rótulo de barra da cascata do resultado, declarada pelo autor em 2026-09-15**: na aba
  > Gráficos do Preliminar, **o valor que cada COLUNA da cascata publica sai em R$ MILHÕES, com uma
  > casa** — `R$ 26.540.000` aparece como `R$ 26,5`. O motivo é de leitura: com VGV de nove dígitos
  > são 14 barras cujo rótulo em reais cheios não cabe, e a escala única em milhões é o que deixa as
  > barras comparáveis de relance. (a) Vale **só** para o rótulo que a barra publica — o valor
  > **exato, em 2 casas**, continua no `title` de cada coluna — e, na coluna expansível, no
  > `aria-label`. O rodapé publica só a BASE da escala (o VGV de tabela), não o valor de cada
  > barra. Precisão não se perde; ela sai do rótulo e passa a morar nos canais de detalhe. (b) Não alcança card de KPI, que tem a sua própria regra acima. (c) Quem a
  > implementa é `fmtR$Milhoes`, e a trava é `frontend/cascata-milhoes.test.ts`, que confere a
  > contagem exata no único consumidor **e** zero ocorrências em todo o resto do frontend
  > versionado (enumerado por `git ls-files`, nunca varrendo o disco).
  >
  > **3ª — coluna R$ da Proforma, declarada pelo autor em 2026-09-18 (issue #754)**: **a coluna R$ das
  > duas Proformas (Preliminar e Avançado), da tabela de sensibilidade da aba Cenários do Preliminar e
  > do CSV/PDF da Proforma sai em INTEIROS** — `283.411.826,35` aparece como `283.411.826`. (a) É
  > decisão de desenho do autor ("todos eles devem mostrar números inteiros sempre. Isso em qualquer
  > proforma, preliminar ou avançado"), não bug. (b) **Diferente das duas anteriores, esta alcança a
  > exportação da Proforma**: CSV e PDF compartilham `celulaProforma` com a tela, e a paridade
  > tela×arquivo é contrato (`frontend/proforma-ordem-linhas.test.ts`) — arredondar só na tela
  > quebraria a paridade. É arredondamento de EXIBIÇÃO: nada persistido muda, o motor segue em 2
  > casas, e `% VGV` e `R$/m²` (já inteira) não mudam de precisão — mas **herdam o sinal do R$
  > publicado** (`semZeroNegativo`, `frontend/viab-format.ts`): quando a coluna R$ mostra `0`, as
  > duas derivadas saem em módulo — sem `(0)` nem `-0,0%`, e com a magnitude intacta —, porque a
  > classe de sinal é da LINHA e segue o R$ (achado do App do Codex na revisão). (c) Não alcança o Fluxo de Caixa
  > (que tem a SUA, a 5ª), nem os textos de detalhe dentro do card da Proforma. Quem a
  > implementa é `celulaInteira` (`frontend/viab-format.ts`) — símbolo próprio; o sinal é normalizado depois de arredondar,
  > como nas outras duas. A trava é `frontend/proforma-inteiros.test.ts`: contagem exata nos três
  > consumidores (`exportar.ts`, `proforma-avancada-tabela.ts`, a declaração), zero no resto do frontend
  > versionado, sem passar pela célula do Fluxo de Caixa.
  >
  > **4ª — valores em R$ milhões no Funding, declarada pelo dono em 2026-11-26 (Rodada 16, issue
  > #1005, decisão D12)**: **os cartões de operação e a aba Estrutura de capital do Funding mostram
  > valores em R$ MILHÕES, com uma casa e o sufixo "mi"** — `R$ 20.100.000` aparece como
  > `R$ 20,1 mi`. **Desde 2026-12-23 (Rodada 19, issue #1174) vale também na tela de Estudos: no VGV do
  > cartão e no total do filtro, os dois com o valor exato no `title`.** (a) É decisão de desenho do dono,
  > não bug, e vale **só** nessas superfícies.
  > (b) **Não vale** na página da operação (que mostra reais cheios), nas tabelas
  > nem na exportação; é arredondamento de EXIBIÇÃO, e persistência, entrada e
  > motor não mudam. Diferente da 2ª, valor não finito sai `—`, nunca zero: num KPI sem base, zero
  > seria dado falso. O sinal é normalizado depois de arredondar, como nas outras três. (c) Quem a
  > implementa é `fmtR$Mi` (`frontend/viab-format.ts`) — símbolo próprio, prefixo do formatador da
  > cascata, por isso a contagem procura a chamada com o parêntese. A trava é
  > `frontend/funding-milhoes.test.ts`: contagem exata por consumidor (os cartões de operação, em
  > `frontend/funding-cartao-dados.ts`, cujo formatador os totais e o Retorno por parte da aba Estrutura de
  > capital reutilizam, a torre dessa aba, em `frontend/grafico-stack-capital.ts`, e a tela de Estudos, em
  > `frontend/estudo-cartao.ts`), uma
  > única ocorrência em `viab-format.ts` (a declaração) e zero no resto do frontend versionado,
  > enumerado por `git ls-files`.
  >
  > **5ª — Fluxo de Caixa em reais inteiros, declarada pelo dono em 2026-12-23 (Rodada 19, issue #1171)**:
  > **os valores em R$ do Fluxo de Caixa do Avançado saem em INTEIROS** — a tabela de Resultados e a do
  > cartão do fluxo em Cenários, o CSV, o PDF, os números do cabeçalho dos dois arquivos e o saldo devedor
  > em aberto que acompanha a tabela. Alcança também a tabela do fluxo consolidado da página da Empresa e o
  > CSV dela. (a) É decisão de desenho do dono, não bug, e é arredondamento de
  > EXIBIÇÃO: persistência, entrada e motor não mudam, e as porcentagens seguem com uma casa. (b) Alcança a
  > exportação pelo mesmo motivo da 3ª: tela, CSV e PDF passam pela mesma célula, e a paridade é contrato.
  > (c) O sinal é decidido depois de arredondar: −0,30 sai vazio, nunca `(0)`, e a cor segue o número
  > publicado. (d) O total é o valor certo arredondado, **nunca** a soma dos arredondados, e pode diferir
  > em R$ 1 dela. (e) **Não vale** para o relatório de Reconciliação, que mede diferenças de centavos, nem
  > para o Dossiê, que não imprime essa tabela. Quem a implementa é `celulaFluxo`
  > (`frontend/viab-format.ts`) — símbolo próprio, e não um parâmetro de outra célula. A trava é
  > `frontend/fluxo-inteiros.test.ts`: contagem exata (duas em `fluxo-tabela.ts`, duas em `exportar.ts`, duas
  > em `empresa-tabela.ts`, a declaração), zero no resto do frontend versionado, e a comparação célula a célula entre tela, CSV e PDF.
- Rotas relativas; shell prefixa `/api/viabilidade/`
- **Rota nova se declara no bloco `rotas` do `manifesto.json`, no mesmo PR.** Cada rota do router tem
  uma entrada com nome em snake_case (`estudo_ler`) e o campo `"rota": "GET /estudos/:id"`, e
  `backend/manifesto-rotas.test.ts` reprova rota sem declaração, declaração sem rota e declaração
  malformada. `GET` com sentido próprio vira ferramenta de leitura para
  agentes de IA, com descrição e parâmetros; escrita, manutenção e semeadura ficam `auxiliar_de_tela`,
  com o motivo. Rota sem declaração é a obsolescência `rota-nao-declarada`: o empacotamento reprova a
  partir de 2027-01-11 e a instalação recusa a partir de 2027-02-25 (#1070).
- Tokens CSS do design system — nunca cores literais
  - **Sem exceção, inclusive nos documentos de impressão.** O CSS e os SVG dos PDFs de
    `frontend/exportar.ts` (Proforma e Fluxo de Caixa) pintam tudo com `var(--cor-*)`, como o resto
    do app. A janela de impressão é um documento à parte e não herda as variáveis do shell, então
    ela recebe as regras do tema claro das folhas da página (`cssTemaClaro`: `:root[data-esquema="claro"]`,
    ou `:root[data-theme="light"]` num shell anterior ao 0.57.4) e fixa os dois atributos no `<html>`: o papel sai claro qualquer que seja o tema escolhido na tela, com
    os valores que a instância dá aos tokens. As bordas são escritas como `border: 1px solid` mais
    um `border-color: var(--cor-*)` à parte, e o SVG pinta com `fill`/`stroke: currentColor` sobre
    um `color: var(--cor-*)` por classe (nunca cor por atributo): se a regra do tema não for
    achada, o token fica inválido, a borda cai na cor do texto e o documento sai no preto do
    navegador, com bordas e linhas visíveis.
    > ⚠️ **Esta nota já mandou o contrário** — *"Exceção real… cor literal é a única opção. Não
    > 'corrija' isso"* — e sustentou 15 literais que a instância avisava na tela de Upgrades a cada
    > release. As duas premissas eram falsas: o tema pode ser levado à janela, e o tema claro já é a
    > cor de papel. A troca foi decisão do autor, em 2026-10-04.
  - ⚠️ **`urbi-empacotar` avisa "N literais de cor fora de token no bundle" — e o aviso é ACIONÁVEL,
    não ruído.** Esta nota já disse o contrário ("não é o app violando o contrato… não persiga o
    número"), e estava errada: o SDK (`docs/ui.md` § Tokens e temas) manda consumir token de tema
    **sem fallback** — `var(--cor-texto)`, nunca `var(--cor-texto, #hex)` —, porque com o
    `tokens.css` sempre carregado o fallback é peso morto, ancora o consumidor no tema escuro e
    esconde token inexistente. A exceção do SDK é só token **mais novo que o `shell_min`** do app,
    como ponte de degradação; o espelho `referencia/ui-urbiverso` é mais antigo que o piso, então
    hoje não há caso. A mesma conta roda na **instalação**, sobre o bundle do pacote, e aparece na
    tela de Upgrades da instância.
    **Defesa, em duas camadas:**
    - `scripts/guard-tokens-css.mjs` confere **todo** `var()` do fonte — em qualquer template ou
      string, inclusive o CSS de impressão, que é template sem tag: o token tem de existir no
      espelho e não pode ter fallback (`#hex`, `rgba()`, `transparent`, cor nomeada ou outro
      `var()`; enumerar formas de literal não converge). Hook próprio (`--urbi-*`, `--x` declarado
      pelo app) mantém fallback. O que ele **não** procura é literal de cor **solto**, fora de
      `var()` — `color: #abc` passa nele, e foi assim que os 15 literais atravessaram.
    - `scripts/guard-literais-cor-bundle.mjs` (etapa 7/8 do `validar-frontend.sh`) cobre exatamente
      isso: faz a conta da plataforma **sobre o bundle buildado**, com régua **zero** e sem lista de
      exceção. O contador é cópia do auditor embutido no `urbi-empacotar`
      (`scripts/lib/literais-cor.mjs`).
    Se o aviso voltar, um dos dois falha antes do empacotador — não "explique" o número.
- Só usar primitivos `urbi-*` disponíveis no `ui.md` do shell — e **só as props que eles declaram**:
  atributo inexistente num primitivo não dá erro, ele simplesmente **não faz nada** (falha
  silenciosa). Na dúvida, leia `ui/src/urbi-<nome>.ts` no monorepo, não presuma a prop.

---

## Documentação da app

A página **Documentação** da instância lista **só os `.md` do topo de `docs/`** (subpasta é ignorada
com aviso; `README.md` vem primeiro com o nome do app como título; o resto ordena alfabeticamente
por `titulo`, e `ordem` no frontmatter é ignorado). O empacotador copia `docs/` **inteiro** para o
tarball — subpasta e JSON viajariam para toda instância mesmo sem aparecer. Daí o layout, fixado na
Rodada 14:

| Pasta | O que é | Servido? | Empacotado? |
|---|---|---|---|
| `docs/` | os guias do app, **só `.md` no topo**, um por macro-feature, `README.md` = visão geral | sim | sim |
| `referencia/` | conhecimento de negócio consultivo (`padrao-incorporacao`, `inteligencia-evi-incorporacao`), a spec da planilha do investidor (`fluxo-investidor-formulas`), ADRs (`funding-capital-stack`, `modelo-de-dados-evolucoes`) e o espelho de UI | não | não |
| `historico/` | notas datadas: rodadas, auditorias, triagens, a spec original | não | não |
| `ideias.md` (raiz) | braindump no formato do framework (Braindump / Aprovadas / Descartadas) | não | não |

Régua de um guia em `docs/` — a mesma do framework (`documentacao.md` no bundle do SDK) e de
`apps/fabrica/docs/` no monorepo, o modelo vivo: frontmatter só com `titulo` e `descricao` (a
`descricao` vira o subtítulo da barra lateral e alimenta o assistente de docs), termo
identificador **primeiro** no `titulo` (a ordem é alfabética), H1 + resumo de uma linha em `>`,
seções progressivas `## O que é` → conceitos → `## Para usuários` → `## Para administradores` →
`## Instruções para não humanos` → `## Veja também`; links entre guias como `[texto](slug)`, sem
`.md`, e só para slug que exista em `docs/` (`README.md` tem o slug `readme`). **Não entra**:
número de issue ou rodada, data, correção de linha anterior ("esta linha já dizia…"), endereço
`arquivo:linha` (evidência mora em `referencia/` e no `PROGRESSO.md`), "evolução prevista" (vai
para a issue, ou para `ideias.md`). Mudança de comportamento do app atualiza o guia correspondente
em `docs/` **no mesmo PR**.

> ⚠️ **Rótulo existir no arquivo não prova que a tela o renderiza.** A Rodada 14 pagou isso PR a
> PR: um guia descrevia a sub-aba Terreno & Áreas pela lista de campos do modelo (`AREAS_LOT`), que
> a tela não desenha mais; outro atribuía ao Fluxo de Caixa os gráficos que vivem em Análise
> Financeira. Conferir um guia é ler a função que desenha a sub-aba (`_render…`), não o `grep` que
> acha a constante.

Ferramentas que leem esses caminhos, para não redescobrir: `scripts/guard-enderecos-doc.mjs`
varre `docs/` e `referencia/` (e não `historico/`, que é fotografia datada e deve envelhecer);
`scripts/guard-tabelas-obsoletas.mjs` admite menção histórica nas três pastas.

---

## Versão do manifesto e release

`versao` (`x.y.z`) do `manifesto.json` é a **versão de schema**, não de código — a regra da
plataforma (`docs/shell/distribuicao.md` § Identidade dupla) é: **`z` só bumpa quando há migração
nova**. Mudança só de frontend/backend **mantém** a versão.

Isso não impede publicar release de código: a plataforma decide instalar por
**`versao` maior** *ou* por **mesma versão com `build_sha` à frente** (ancestralidade git). Para o
segundo caminho funcionar, a tag **precisa carregar o sha**:

```
viabilidade-a<x.y.z>_<sha8>     ✅ permite upgrade de build em mesma versão
viabilidade-a<x.y.z>            ⚠️ aceita, mas trava upgrade dentro da mesma versão
```

A letra do meio é o **tipo** do instalável (`-a` app, `-m` módulo). A forma `viabilidade-v…` é a
anterior e está em obsolescência (`tag-release-v`): instalar de release `-v` avisa até 2026-11-12,
dá erro depois e é **recusado** (`422 ALVO_TAG_LEGADA`) a partir de 2026-12-27. As releases `-v`
publicadas ficam como estão — release é imutável, não renomeie.

O workflow `.github/workflows/release.yml` gera a tag com sha sozinho quando disparado por
**workflow_dispatch** (Actions → release → Run workflow) — é o caminho preferido.

> **Não bumpe `versao` "porque saiu código novo"** — a versão descreve o schema. Bumpar sem
> migração cria um degrau vazio; adicionar migração sem bumpar quebra a regra na direção oposta
> (aconteceu uma vez: a migração `004_fases_gantt.js` entrou sem bump — ver `PROGRESSO.md`).

### A release nasce NÃO homologada — e é assim que tem que ser

Desde 2026-08-18 o `release.yml` publica com **`--prerelease`**. Para a plataforma,
"não homologado" ⟺ `prerelease=true`: é a **atestação na origem**, lida por todas as instâncias que
consomem o repo. O ciclo é:

| Passo | Onde | Quem |
|---|---|---|
| publica a release (`prerelease=true`) | Actions → release → Run workflow | workflow |
| instala e roda | **Pinguim** (`homolog.urbiverso.com.br`), `aceitacao = 'releases'` | auto-update, se ligado |
| testa de verdade, logado | Pinguim | autor |
| **Homologar** → flipa `prerelease=false` no GitHub | Admin → Apps → viabilidade → Geral | autor |
| instala a versão já atestada | **Laputa** (produção), `aceitacao = 'homologado'` (default) | auto-update / manual |

Até essa data o workflow chamava `gh release create` **sem** o flag, então toda release nascia
`prerelease=false` — ou seja, **atestada por ninguém**. Isso não dá erro em lugar nenhum: só
curto-circuita o ciclo, porque produção passa a enxergar na hora uma versão que nunca foi testada.

Dois detalhes que se aprende errado:

- **Prerelease não trava a primeira instalação.** Instalação de app **nova** é soberana, sem gate de
  aceitação — o gate só vale na *atualização*. Na tela de instalar, marque **"Incluir não
  homologadas"** (o checkbox nasce desligado) para a release aparecer.
- **O botão "Homologar" só existe com `aceitacao = 'releases'`.** Numa instância em `homologado` ele
  não aparece, e `POST /:appId/homologar` recusa com `422 ACEITACAO_NAO_ATESTA` — ela declarou
  consumir só o que outro já atestou. Configure a homolog em `releases` e deixe a produção em
  `homologado`.

---

## Sessões paralelas

Pode haver mais de uma sessão do Claude Code neste repo. Regras: **nunca duas sessões na mesma
branch**; `main` é só para puxar; cada árvore de trabalho tem seu próprio `pnpm install`.
