---
titulo: Análise de Mercado
descricao: Como a página Análise de mercado do estudo compara os números do projeto com os do mercado da região monitorada, de onde vem cada lado, o que a coleta guarda e o que a IA pode e não pode fazer.
---
<!-- Siga o framework de documentação (docs/shell/documentacao.md) ao editar este arquivo -->

# Análise de Mercado

> Uma página dos estudos Avançado e Preliminar que põe lado a lado o preço, o custo de obra e a velocidade de vendas do projeto e os do mercado da região monitorada — o lado projeto derivado do próprio estudo, o lado mercado gerado por IA sobre o que foi coletado.

## O que é

A análise de mercado responde "como este projeto se posiciona em relação ao mercado da região?".
A comparação é numérica, e a página recebe dentro dela o essencial do
[Apelo Comercial (IA)](apelo-comercial), que pontua o ativo em seis fatores qualitativos. Os dois
lados da comparação têm origens diferentes, e isso explica quase tudo o que a página faz:

| Lado | De onde vem | Persistido? |
|---|---|---|
| **Projeto** | derivado do próprio estudo ao renderizar (no Preliminar, das premissas e do catálogo: sem velocidade de vendas) | não |
| **Mercado** | um retrato por estudo, gerado pela IA sob demanda e guardado em `analise_mercado` | sim |

O lado projeto não é digitado nem salvo porque todos esses números já existem no estudo (preço nas
tipologias e alocações, custo de obra nas linhas de custo, velocidade na absorção). Uma segunda
cópia envelheceria no instante em que qualquer outra página fosse editada.

## Para usuários

A página **Análise de mercado**, igual nos estudos Avançado e Preliminar, mostra:

- **Frase de leitura** — no topo: o preço do projeto por m², a diferença para o preço de mercado da
  região e a nota do apelo. Só com o que está gravado; sem dado, a frase não aparece.
- **Região monitorada** — o vínculo do estudo com uma das regiões cadastradas pelo administrador
  (**Não vinculada** enquanto não houver); as regiões estão descritas em
  [Administração](administracao).
- **Localidade** — no topo da página: a da análise gravada ou, sem ela, a região monitorada; sem
  região, a localização do terreno do estudo (do cadastro, se o terreno é real; a cidade digitada, se
  não) e, por último, a UF. É a mesma localidade que a IA recebe.
- **Projeto × mercado** — três indicadores, cada um com o valor do projeto, o do mercado e a
  posição (acima, abaixo ou alinhado, com a magnitude): **Preço de venda (R$/m²)**, **Custo de
  obra (R$/m²)** e **Velocidade de vendas (%/mês)**. A página não diz se estar acima é bom ou
  ruim: preço acima pode ser produto premium ou preço irreal; quem interpreta é você.
- **Medidor de preço** — no mesmo cartão: o arco vai do menor ao maior preço por m² coletado na região
  nos últimos 12 meses, e a agulha é o preço do projeto. Preço fora da faixa ganha um aviso e a agulha
  para no extremo. O mesmo anúncio coletado em vários dias conta uma vez, com o preço mais recente. Com
  menos de três itens com preço, o medidor aparece sem faixa e a página diz "amostra insuficiente"; sem
  região vinculada, ela pede o vínculo; se a leitura falha, ela diz que não conseguiu ler a faixa e oferece **Tentar de novo**.
- **Sinais de risco** — ao lado do Projeto × mercado: os riscos que a IA apontou para a região, como
  avisos, classificados nos mesmos seis fatores do Apelo Comercial.
- **Apelo comercial** — a nota geral (de 0 a 100) em medidor e a nota de cada fator, com **Recalcular**
  (a mesma análise por IA do Preliminar, sobre as fontes anexadas; precisa de ao menos uma fonte). Fator
  sem nota mostra `—`. Estudo sem análise de apelo mostra o estado vazio.
- **Fontes do apelo** — ao lado do Apelo: a lista das fontes anexadas (fonte, tipo e arquivo; "Só
  texto" quando não há arquivo), com **Abrir** ou **Baixar** no arquivo, e **Adicionar fonte** (arquivo PDF, Word ou Excel com o tipo, ou
  um texto adicional). Quem edita também remove uma fonte.
- **Indicadores macro** — IPCA (12 meses), Selic, INCC (12 meses) e as projeções Focus para IPCA e
  Selic, do retrato de mercado, com a fonte de cada um. O que não tem valor com fonte mostra `—`.
- **Coletado sobre a região** — o material guardado pela coleta: item, tipo, preço por m² e
  data. O preço por m² só aparece quando o item o traz; sem ele a coluna mostra `—`. No topo do cartão
  ficam a data e a hora da última coleta da região e o resultado dela: quantos itens entraram ou por que
  nenhum entrou.
- **Coletar agora** — no mesmo cartão: roda na hora a coleta da região do estudo, sem esperar a rotina
  diária, e atualiza a lista, a data e a faixa de preço. Pode levar alguns minutos. Enquanto uma coleta
  da região está em curso, outro pedido é recusado. O botão não aparece sem região vinculada nem quando
  o administrador desligou a coleta da região (a página avisa).

Quem só lê o estudo vê tudo isso, sem o seletor **Região monitorada** e sem os botões **Analisar
mercado**, **Coletar agora**, **Recalcular**, **Adicionar fonte** e **Remover**.

**Analisar mercado** gera o retrato (e **Refazer análise** o substitui). A análise é sempre sob
demanda, nunca ao abrir a página, porque custa IA. Um aviso fixo lembra que a página não é
recomendação de investimento.

Como o lado projeto é derivado no Avançado (no Preliminar, o preço é o VGV de tabela sobre a área
vendável, o custo de obra é o custo de obras sobre a mesma área e não há velocidade de vendas):

| Indicador | Fórmula | Observação |
|---|---|---|
| **Preço de venda (R$/m²)** | `VGV total ÷ área privativa total` | média ponderada pela área, não a média aritmética dos preços por tipologia |
| **Custo de obra (R$/m²)** | `Σ das linhas do grupo Obras ÷ área privativa total` | usa as linhas já resolvidas pelo motor do fluxo, na unidade certa |
| **Velocidade de vendas (%/mês)** | por linha de receita, `Σ da absorção nos meses com venda ÷ meses com venda`; a média entre linhas é ponderada pelo VGV de cada uma | lê a absorção como velocidade de vendas |

Sem dado para derivar (sem tipologia, sem linha de obra, sem cronograma) o indicador sai como `—`,
nunca como zero — zero é um valor, e diria outra coisa.

Três ausências são tratadas separadamente: **sem retrato de mercado**, a página mostra o lado
projeto e avisa que a comparação aparece quando a análise for gerada; **sem série do município**,
a coluna `abrangencia` do retrato (município, UF ou nacional) diz o alcance real do dado e a
página avisa que a referência é mais ampla; **sem dado do projeto**, o indicador isolado sai como
`—` sem derrubar os outros.

## Para administradores

As **Regiões monitoradas** (nome, UF, palavras-chave e a caixa **Ativa**) ficam na aba do
Painel e em *Admin → Apps → viabilidade → Regiões monitoradas*; o botão **Ver coletas** mostra o
que foi coletado para cada uma, até 50 itens. Excluir uma região apaga também as coletas dela, e os estudos
que estavam vinculados a ela ficam **Não vinculada**; os retratos já gerados permanecem. Para só
parar a coleta sem perder o histórico, desmarque a caixa **Ativa** em vez de excluir. Ver
[Administração](administracao).

**A rotina diária.** O manifesto declara a rotina **Coleta diária de mercado**, que o shell dispara
uma vez por dia; o app não agenda nada por conta própria. Para cada região ativa ela monta os termos
de busca (nome, UF e palavras-chave), consulta uma fonte externa de busca, manda o bruto para a IA
no slot barato — que resume cada item e pontua a relevância (de 0 a 5) — e
grava o resultado em `mercado_coletas`, registrando o estado da última coleta na própria região.

**Coletar agora.** O botão da página do estudo roda a mesma coleta da rotina, só para a região do
estudo, e consome IA como ela. As duas não coletam a mesma região ao mesmo tempo: a rotina pula a região
que alguém está coletando pelo botão. Repetir a coleta no mesmo dia não guarda de novo o anúncio já
guardado, reconhecido pelo endereço e pelo título, salvo se o preço por m² for diferente do último; com o
título reescrito, ele entra como item novo.

**O preço por m² da coleta.** O item guarda `preco_m2` só quando o conteúdo traz o preço de venda por
m² pronto, ou o preço e a área do mesmo imóvel (aí o valor é a divisão dos dois). Sem isso, ou com um
valor que não seja número positivo, o campo fica vazio: nada é estimado.

**O limite que define o desenho: a IA do UrbiVerso não navega na web.** Ela recebe texto e devolve
JSON estruturado. Por isso, sem fonte externa configurada, a coleta **não** pergunta à IA o que ela
sabe sobre a região: registra `sem_fonte_externa` e não grava item nenhum. Conteúdo vindo da
memória do modelo entraria no app com aparência de notícia apurada. Hoje o manifesto não declara os
parâmetros da fonte de busca, então a rotina roda nesse modo em toda instância.

**A trava contra número inventado.** O prompt pede que a IA não invente valores; o que vincula é a
normalização no servidor, que descarta o indicador — vira "sem dado" — quando o valor não é número
finito ou é negativo, quando vem sem origem, ou quando vem com confiança "sem dado" e valor
preenchido. Número sem procedência não chega à tela.

## Instruções para não humanos

| Rota | O que faz |
|---|---|
| `GET /estudos/:id/analise-mercado` | devolve `{ analise, regiao, coletas, faixa_preco, localidade }`; `analise` é `null` (não 404) enquanto o retrato não existir; `faixa_preco` é `{ menor, maior, itens }` da região em 12 meses, com `menor` e `maior` nulos abaixo de três itens, e `null` sem região vinculada |
| `PATCH /estudos/:id/analise-mercado/regiao` | vincula a região monitorada, ou a desvincula com `regiao_mercado_id: null` (função de `editor`) |
| `POST /estudos/:id/analise-mercado` | gera o retrato pela IA (função de `editor`); `422 IA_INDISPONIVEL` quando o framework de IA não está habilitado para o app na instância; `503 IA_INDISPONIVEL` sem modelo configurado, `413 IA_MATERIAL_GRANDE` e `502 IA_FALHOU` quando a chamada à IA falha |
| `POST /estudos/:id/analise-mercado/coletar` | coleta agora a região do estudo (função de `editor`) e devolve `{ status, itens, msg }`; `status` é `ok`, `sem_fonte_externa`, `sem_ia` ou `erro`, todos com 200, porque a coleta rodou. `409 COLETA_EM_CURSO` se a região já está sendo coletada; `422 SEM_REGIAO` ou `REGIAO_PAUSADA` se não há o que coletar |
| `GET`/`POST /mercado/regioes` · `PATCH`/`DELETE /mercado/regioes/:rid` | as regiões monitoradas (escrita só `admin`) |
| `GET /mercado/regioes/:rid/coletas` | o que a coleta guardou para a região |

O retrato (`analise_mercado`) guarda `abrangencia`, `localidade`, `preco_medio_m2`,
`custo_obra_m2`, `vso_pct`, `ipca_pct`, `selic_pct`, `incc_pct`, `focus_ipca_pct`,
`focus_selic_pct`, `riscos` (JSON), `resultado` (o payload bruto da IA), `origem` e
`data_referencia`. A classificação dos riscos usa os mesmos seis fatores do Apelo Comercial —
um único vocabulário para "região boa".

## Veja também

- [Apelo Comercial (IA)](apelo-comercial) · [Administração](administracao) · [Estudo Avançado](avancado)
- [Modelo de Dados](modelo-de-dados)
