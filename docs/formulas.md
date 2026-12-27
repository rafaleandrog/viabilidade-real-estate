---
titulo: Fórmulas da Proforma
descricao: Como o app calcula áreas, VGV, deduções, custos, resultado e preço sugerido no Preliminar, como a Proforma do Avançado se monta a partir do fluxo mensal, e o contrato de precisão dos valores.
---
<!-- Siga o framework de documentação (docs/shell/documentacao.md) ao editar este arquivo -->

# Fórmulas da Proforma

> As fórmulas rodam no navegador, em tempo real, a cada edição; o servidor guarda só as premissas. Esta página é a referência de cada linha — para conferir um número, não para aprender a usar a tela (isso está em [Estudo Preliminar](preliminar) e [Estudo Avançado](avancado)).

## O que é

A Proforma é a tabela de resultado de um estudo: receita bruta, deduções, custos diretos e
indiretos, resultado e indicadores. No **Preliminar** ela sai diretamente das premissas. No
**Avançado** ela é uma segunda leitura do fluxo de caixa mensal, achatada na mesma hierarquia de
linhas para os dois níveis se compararem. As duas obedecem ao mesmo contrato de precisão, no fim
desta página.

## Áreas

**Loteamento.** A área vendável é a **Área Líquida de Venda (ALV)** de uma tabela em cascata, não
uma soma plana de percentuais. A cascata tem onze linhas e subtrai em três degraus:

```text
Poligonal − APP                                              = Área Parcelável
Parcelável − (ELUP/EPU + EPC + viário público)               = Área Líquida
Líquida − (viário privado + comuns privadas + áreas verdes)  = ALV  ← área vendável
```

Cada uma das sete linhas editáveis é digitada em m², % da Poligonal ou % da Parcelável (esta só
para as linhas posteriores à Parcelável, para não haver circularidade). Nenhuma linha sai negativa:
o piso é zero, aplicado antes de a linha ser lida pelas seguintes, e a tela avisa quando o piso
atuou — enquanto ele atua, as fatias da gleba deixam de fechar na poligonal, e é o número honesto.
Depois da permuta física a ALV vira a **área vendável líquida**.

**Incorporação.** `área vendável = Área PVT R Fechada + Área PVT NR Fechada` (as áreas fechadas);
a `área privativa` soma também as abertas, e a `área construída` soma a área comum.

## VGV

A fonte única do VGV, nos dois tipos, é o catálogo de **Produtos**:

```text
VGV bruto da categoria = Σ (área média × preço de venda/m² × unidades) das linhas daquele tipo
área média da linha    = base × % ÷ unidades   (a área não é digitada; base = ALV no Loteamento,
                         áreas privativas fechadas na Incorporação)
VGV da categoria       = VGV bruto da categoria − permuta física efetiva da categoria
VGV                    = VGV residencial + VGV não residencial
```

Duas regras governam essa fonte:

- **Só compõe catálogo a linha com as três grandezas maiores que zero** (área média, preço e
  unidades). Uma linha recém-adicionada, em branco, não conta. Sem nenhuma linha efetiva o estudo
  está em **estado vazio**: a Proforma, a sub-aba **Cenários** e a aba **Gráficos** não mostram
  tabela, KPI nem gráfico, e nenhuma despesa em % do VGV produz valor. O banner de preço sugerido
  de Premissas pede o cadastro dos produtos em vez de dizer "inatingível". Não há fallback para os campos antigos de área × preço da
  linha do estudo — eles não têm entrada em tela.
- **A permuta física de cada categoria tem dois modos.** Por área (padrão): m² em valor ou em % da
  área da categoria, valorados pelo **preço médio da categoria**. Por produto: se algum produto da
  categoria tem unidades permutadas no catálogo, a permuta é `Σ unidades permutadas × área × preço
  do produto` (m² = `Σ unidades permutadas × área`) e os campos por área daquela categoria são
  ignorados. O fator de sensibilidade de permuta incide uma vez sobre os dois.
- **A permuta física é capada no VGV bruto da própria categoria.** A permuta pedida de cada tipo
  (`área entregue × preço médio daquele tipo`, ou a soma dos produtos no modo por produto) é cortada quando vale mais que o VGV bruto daquele
  tipo; cada categoria capa sozinha, sem corte proporcional entre as duas. O VGV da categoria
  capada para em zero, nunca negativo, e a Proforma avisa o excedente. A permuta que sai no
  resultado é a **efetiva**, e as identidades `VGV R + permuta R = VGV bruto R` (idem NR) fecham.

Cada linha do catálogo tem um `tipo` (residencial ou não residencial; sem tipo conta como
residencial). **A separação em categorias é da Incorporação**: VGV, área total e preço médio
ponderado (`Σ VGV ÷ Σ área`) saem por categoria, e é sobre o total da categoria que as duas
permutas do tipo incidem — a física converte o `% área venda` sobre a área daquele tipo e valora
os m² entregues pelo preço médio daquele tipo; a financeira em `% VGV` incide sobre o VGV daquele
tipo. **No Loteamento as permutas não têm categorias**: o catálogo inteiro é tratado como residencial
para elas (a tela de Permutas só expõe os controles residenciais) — o Tipo de cada produto
separa só o número de unidades e o preço médio por unidade, este sobre o VGV bruto do tipo —, e a permuta física valora pelo preço médio do
catálogo (ou pelo preço de cada produto, no modo por produto) — mas a base do `% área venda` continua sendo a área vendável da cascata. No Loteamento
sem catálogo efetivo a permuta física vale zero; a Incorporação sem catálogo ainda valora a
permuta pelas premissas de preço por m² por uso.

## Deduções da receita

Imposto (a alíquota do RET, parâmetro do app, quando o estudo está **Sujeito a RET**; senão a
alíquota digitada), corretagem, marketing e as permutas financeiras — cada uma em % do VGV da sua
categoria na Incorporação (no Avançado, % do VGV vendável, sem a permuta física); no Loteamento só a residencial existe, sobre o VGV único.

```text
Receita líquida = VGV − deduções
```

## Custos diretos

Terreno (`custo por m² × área do terreno`, zerável pela caixa **Considerar custo de aquisição do
terreno**), projetos (% do VGV, R$ fixo ou % do **custo de obras**, abaixo),
manutenção pós-obra e contingências (% do VGV) e, por tipo:

- **Loteamento** — infraestrutura, em uma de três unidades: % do VGV, R$ fixo ou
  `R$/m² × área vendável bruta` (antes da permuta física).
- **Incorporação** — construção, decoração, gestão da construção, incorporação e registro.

No Loteamento a gestão da construção não incide, e construção, decoração e incorporação e
registro saem zerados: o produto de obra ali é a infraestrutura, que é sozinha o **custo de obras**
(o numerador de **Custo obras / VGV**).

```text
Custo obras                 = construção + decoração + gestão da construção   (Loteamento: infraestrutura)
Projetos em % da construção = custo obras × %
```

Como todo campo multiunidade, o percentual digitado vira um valor canônico em R$ (ver **Valor
canônico dos campos multiunidade**, abaixo).

## Custos indiretos

Stand de vendas (só no Loteamento, em R$) e gestão e outros custos indiretos (em % do VGV).

## Resultado

```text
Receita operacional = Receita líquida − Custo direto total
Resultado           = Receita operacional − Custo indireto total
Margem sobre VGV    = Resultado ÷ VGV × 100
```

A tabela do Preliminar termina em `= Resultado`; as leituras com as permutas somadas de volta
existem só na Proforma do Avançado — ver **O fecho de três linhas**, abaixo.

## Preço sugerido por m²

O menor preço de venda por m² para o resultado atingir o piso do benchmark `resultado_final`,
resolvido numericamente sobre o preço (um valor único, também na Incorporação). Sem esse benchmark
a tela pede que ele seja definido. Ver [Benchmarks](benchmarks).

## Cenários do Preliminar

- **Análise de sensibilidade** recalcula a Proforma inteira com a variável escolhida em Bear e
  Bull, usando as variações do indicador de sensibilidade do benchmark daquela variável (10 % sem
  benchmark). Para o preço, Bull é preço maior; para custos e permutas, Bull é valor menor.

## A Proforma do Avançado

O Avançado não roda as fórmulas acima. A sua Proforma relê as séries mensais já calculadas pelo
fluxo de caixa — a contratação por safra, os componentes de pagamento, a carteira e o repasse, os
custos distribuídos no tempo — e as achata em linhas de Proforma comparáveis às do Preliminar, para
que os dois níveis se comparem na mesma coluna. As linhas Outorga e Marketing global existem só no
Avançado, onde são categorias de custo.

As fórmulas do fluxo por safras — contratação bruta, desconto e líquido, os componentes de
pagamento (imediato, prazo fixo, até marco, concentrado), a parcela, o primeiro vencimento, a
carteira e o repasse — estão descritas, com os cenários de referência, nos documentos consultivos
do repositório: `referencia/padrao-incorporacao.md` (seções 11 a 14 e o anexo G, os cenários
dourados) e `referencia/inteligencia-evi-incorporacao.md` (o significado econômico). A recorrência da carteira é por safra: com o 1º vencimento no mês seguinte à venda ou depois,
`saldo_s,s = principal_s`, e `saldo_s,t = saldo_s,t−1 + juros_s,t − pagamento_s,t`; o saldo nunca fica negativo e zera no último
vencimento, e a reconciliação acusa quando o saldo de um componente que amortiza volta a crescer. Quando a 1ª
parcela de uma tabela mensal de prazo fixo vence dois ou mais meses depois da venda — a parcela trimestral, semestral
ou anual de um plano aplicado como mensal, por exemplo — e a taxa é maior que zero, a carteira capitaliza os meses de carência, mas a parcela é a de uma
tabela com o 1º vencimento um mês depois da venda e não paga esses juros: o saldo que sobra no último vencimento fica na
carteira, e a reconciliação o acusa como carteira que não zera. Os juros de cada parcela nunca passam do juro total que o
plano paga, então nenhum mês recebe juros negativos. A parcela com calendário próprio — a trimestral, semestral ou anual e
a mensal ao longo da obra de um plano em formato antigo — vence a cada intervalo: **ao longo da obra**, desde o início da
obra e só nos meses iguais ou posteriores à venda; em prazo fixo, a partir da venda. Todas têm o mesmo valor:
`parcela = principal ÷ Σ (1 + taxa)^−(mês do vencimento − mês da venda)`. Ela paga os juros de todos os meses desde a venda, inclusive os
da carência, e a carteira zera no último vencimento; a que vence no mês da venda não tem juros. Quando a 1ª parcela vence no
próprio mês da venda, ela já abate o saldo desse mês: `saldo_s,s = principal_s × (1 + taxa) −
parcela_s,s` — a parcela é a de uma tabela com juros entre vencimentos, então leva um período de
juros, e só a sua amortização sai do saldo (com taxa zero, `principal_s − parcela_s,s`). O repasse
(concentrado) é a exceção à monotonicidade: ele capitaliza até o pagamento único, e o seu saldo
cresce por desenho. Uma venda contratada depois do mês do repasse configurado (e antes da entrega)
recebe o repasse no próprio mês da venda, sem juros e como recebimento à vista — o pagamento nunca
cai antes da contratação, e o repasse do Grupo continua sendo um pagamento único.

A **carteira própria** (componente `carteira_pos_marco`) é a parte do saldo de chaves que não vai
ao banco. Com `p` o repasse bancário em % do saldo, o saldo de chaves `S = 100 − Σ entrada − Σ
parcelas` se divide em `S × p/100` no concentrado e `S × (1 − p/100)` na carteira própria. Para a
safra `s`, o 1º vencimento é `v = max(fim da obra + 1 + carência, s + 1)`; o principal capitaliza
até `v − 1`, `P' = principal_s × (1 + taxa)^(v − 1 − s)`, e paga `n` parcelas `PMT(taxa, n, P')`
de `v` a `v + n − 1`. Com uma parcela só, o pagamento é o mesmo de um concentrado pago em `v`. Cada
parcela abate primeiro os juros acumulados até ali e só depois o principal. Antes do 1º vencimento
o saldo cresce por desenho, então a reconciliação só confere a monotonicidade dali em diante. Venda
depois da entrega com carteira própria no plano: a parte da carteira vence a partir de `s + 1`, e o
restante (`100 − participação da carteira`) é recebido à vista no mês da venda.

- **Itemizada por linha de custo, em blocos canônicos.** Cada linha cadastrada em Custos aparece
  pelo nome que o usuário deu (fora do Terreno, o nome é a categoria escolhida), na ordem: Terreno
  → Projetos e aprovações → Outorga → Incorporação e registro → Construção → Gestão da construção →
  Decoração → Manutenção pós-obra → Despesas Financeiras → Contingências no bloco direto; Marketing global → Stand e
  estrutura de vendas → Gestão e outros custos indiretos no bloco indireto — independentemente do
  grupo em que a linha foi classificada na aba Custos. Corretagem de vendas e Marketing &
  Publicidade saem do custo direto para a dedução de receita, ao lado do imposto e da permuta
  financeira, como no Preliminar. Item sem categoria canônica cai no bloco do seu grupo original;
  item com valor zero não aparece.
- **Desalavancada.** Nenhum lado do funding entra: nem as saídas (parcelas, retorno ao investidor)
  nem as entradas (liberações, aportes). É a visão econômica do empreendimento, antes de decidir
  como ele é capitalizado, e é o que mantém TIR, VPL e ROI comparáveis entre estudos com e sem
  funding. O efeito do funding se lê em **Resultados**, no Fluxo de Caixa. Por isso **Despesas Financeiras** aqui
  é só o custo que o usuário classificou como financeiro — o rótulo diz "exclui serviço da dívida"
  —, enquanto no Fluxo de Caixa "Custos Financeiros" inclui as duas pontas do
  funding. São visões diferentes de propósito.
- **Investimento total e ROI** são a mesma fórmula do Preliminar, somando todo o custo do motor.
- **TIR.** Calculada sobre o fluxo mensal desalavancado, pelo método de Newton-Raphson. Quando ele
  não converge, o cálculo busca a raiz por bisseção sobre a taxa mensal, entre −99,9% e 1000% ao
  mês, e só a acha se o VPL mudar de sinal nesse intervalo. Com várias trocas de sinal no fluxo pode
  haver mais de uma raiz, e o cálculo devolve uma delas. Em prejuízo grande a TIR sai negativa.

### Conversão para a planilha EVI

Os indicadores do Avançado têm três definições que diferem das da planilha EVI Urbitá. A conversão é
sempre feita por quem compara; o app não publica as duas versões.

```text
Resultado da planilha = Resultado do app − Total de juros do financiamento à produção
VPL na origem do lançamento = VPL do app × (1 + tm)^(n + 1)
Exposição máxima da planilha = mín.(Fluxo de Caixa Acumulado, depois do funding), meses ≥ lançamento
```

`tm` é a taxa de desconto mensal, `(1 + taxa a.a.)^(1/12) − 1`, e `n` o número de meses entre o início
do planejamento e o lançamento. A diferença que sobra depois da conversão do VPL é efeito dos fluxos,
não da convenção. A exposição máxima do app, por sua vez, olha o fluxo livre de todo o período; a
da planilha olha o caixa depois do funding, só a partir do lançamento. Tomar o mínimo da linha
**Fluxo de Caixa Acumulado** a partir do lançamento muda só a janela de observação: o saldo
acumulado vem do primeiro mês, e os custos anteriores ao lançamento continuam dentro dele. Uma
diferença que sobrar depois disso vem do calendário dos custos, não da definição.

### Exposição máxima e payback

Duas grandezas lidas do **Fluxo de Caixa Acumulado livre** (antes do funding) — nos cartões de
**Resultados** do Avançado, a mesma regra lê o Fluxo de Caixa Acumulado depois do funding:

```text
Exposição máxima = menor valor do acumulado, com piso em zero
Payback          = primeiro mês em que o acumulado volta a ≥ 0, depois de ter ficado negativo
```

A exposição máxima é o pior ponto do caixa acumulado e nunca é positiva: um projeto cujo acumulado
fica sempre em zero ou acima mostra exposição **0**, sem mês de ocorrência. O payback só existe
quando o acumulado chegou a ficar negativo e depois se recuperou; sem trecho negativo, ou se o
acumulado nunca volta a zero, o app mostra **—**. A conferência é sempre pela série acumulada, não
pelo sinal do fluxo de cada mês.

Com data de início do projeto, o payback sai como o mês do calendário; sem ela, como o mês relativo
(**M+20**). Vale nas telas, no CSV, no PDF e no dossiê; o gráfico da tela, quando há data, traz os dois.

### O fecho de três linhas

A tabela fecha com três leituras do mesmo projeto, cada uma com a sua base — a base acompanha a
grandeza: quando a linha soma a permuta física ao numerador, soma também ao denominador; a permuta
financeira não entra na base, porque já está dentro do VGV.

| Linha | Fórmula | Denominador do % |
|---|---|---|
| `= Resultado + Permutas` | `resultado + permuta financeira + permuta física` | VGV + permutas físicas |
| `= Resultado + Perm. Financ.` | `resultado + permuta financeira` | VGV |
| `= Resultado` | `resultado` | VGV |

A leitura mais inclusiva vem primeiro e a última linha é o resultado efetivo. As três linhas
aparecem sempre; sem permuta física, a primeira perde a nota de denominador e passa a se chamar
`= Resultado`, e com as duas permutas zeradas as três coincidem em valor. O Painel e os KPIs usam
a leitura `= Resultado`.

## Funding

As fórmulas de dívida, equity, financiamento à produção e antecipação de recebíveis estão em
[Funding](funding). Duas coisas
que o fluxo de caixa mantém: `fluxo depois do funding = fluxo livre do projeto + entradas de funding −
saídas de funding`, conferido pela reconciliação da página Resultados — que também acusa saldo de
dívida negativo, dívida que não zera no horizonte e caixa acumulado negativo depois do funding; e
**funding nunca integra a Receita bruta (VGV)**: liberações e aportes aparecem só no bloco de
funding, e o repasse continua sendo recebimento do cliente.

## Imposto do Avançado

O imposto do Avançado incide sobre a receita **recebida**, mês a mês, com a alíquota do regime
escolhido em Custos › Financeiro: o **imposto padrão** do estudo ou o **RET**.

```text
Imposto do mês = recebimento bruto do mês (com juros de tabela) × alíquota do regime
```

A unidade da permuta física não gera recebimento, então não entra na base. A permuta financeira não
reduz a base: ela é calculada depois. Em % do VGV, ela incide sobre o recebido menos o que a linha
escolhe deduzir (o imposto, a corretagem ou os dois); em valor fixo, o total é rateado pelo
recebido, sem dedução. O resultado fecha como recebido − imposto − permuta financeira − custos.

## Bases dos custos em % do Avançado

Nos Custos do Avançado, cada unidade percentual aplica o % sobre uma base própria:

| Unidade | Base |
|---|---|
| % VGV | VGV vendável (VGV potencial menos as unidades da permuta física), somado das linhas de receita |
| % Receita | receita líquida do imposto (RET ou imposto padrão do estudo) sobre o VGV vendável, sem juros |
| % Obra | o grupo Obras inteiro (construção, outorga, decoração, gestão da obra, contingência e outros), menos as linhas em % Obra |
| % Recebido | receita **recebida**: a soma do recebimento bruto do fluxo, com os juros de tabela — a mesma Receita Bruta da Proforma |
| % Construção | custo de construção: as linhas de Construção, Decoração e Gestão da obra, em qualquer grupo (a gestão já resolvida sobre o grupo Obras), sem Outorga, Contingência ou Outro |

```text
Marketing em % Recebido  = Σ recebimento bruto (com juros) × %
Projetos em % Construção = (construção + decoração + gestão da obra) × %
```

% Recebido é oferecido no marketing e publicidade, na manutenção pós-obra, no marketing global, na
gestão e em Outro dos Diretos e Indiretos; % Construção, em Projetos. Sem juros de tabela, a receita
recebida é o VGV vendável contratado no horizonte, líquido dos descontos comerciais.

## Valor canônico dos campos multiunidade

Todo campo que aceita mais de uma unidade (R$, R$/m², % do VGV; m² ou % da área nas permutas
físicas) guarda uma quantidade **canônica**: R$ a duas casas para custos e permutas financeiras, m²
a duas casas para a permuta física. A unidade exibida é apresentação, e toda fórmula — Proforma,
fluxo, Resumo, benchmarks, sensibilidade, cenários e exportações — consome o valor resolvido.
Trocar a unidade não muda o canônico. Nas Premissas do Preliminar, a troca grava só o canônico e
o modo: a coluna por unidade é um valor histórico que só muda quando você digita. Nos Custos do
Avançado, que têm uma coluna única de orçamento, a troca a regrava na unidade nova com o número que
a tela mostra. Estudos antigos continuam legíveis: o valor ativo vira canônico na primeira edição
deliberada. Nas linhas em % do VGV do Avançado, depois da atualização do app que mudou a base do
VGV para a vendável, o valor em R$ deixa de ser o congelado e passa a ser recalculado do
percentual gravado sobre o VGV vendável; a tela volta a congelá-lo na próxima edição da linha.

## Precisão

**Persistência** — o que a coluna guarda: R$ e m² em `decimal(12,2)`; percentuais de entrada em
`decimal(5,2)`; scores do apelo comercial em `decimal(3,1)`, de 1 a 5, mostrados de 0 a 100 por
`(nota − 1) × 25`, em inteiro (ver [Apelo Comercial](apelo-comercial)).

**Resultado** — o que o cálculo produz: **todo valor monetário resultado de fórmula tem duas casas
decimais**, na apresentação, na entrada e no motor. `% do VGV` e `R$/m²` são representações
derivadas: carregam precisão plena internamente e arredondam só para exibir, nunca são persistidas
arredondadas. É o que permite R$ 10.000.000 atravessar um percentual com dízima e voltar ao mesmo
canônico.

```text
canônico (R$, 2 casas)  ──derivação exata──▶  % do VGV, R$/m²   (exibidos com arredondamento)
        ▲                                              │
        └──────── só muda por edição deliberada ───────┘
```

No fluxo de caixa, as séries mensais são quantizadas a duas casas a cada depósito, e os agregados
escalares (VGV total, VPL, VGV da permuta física, receita bruta) na saída; a origem que rateia os
custos em % do VGV segue com precisão plena, de propósito. A visão anual soma as séries mensais sem
requantizar — a célula sai em reais inteiros, mas o número bruto agregado por período pode
carregar mais casas. Os três campos de VGV fecham a identidade
`VGV vendável = VGV total − VGV da permuta física` porque o terceiro é derivado dos dois já
publicados.

### Estado de conformidade

Cinco exceções de **exibição**, e só cinco — nenhuma muda o que é persistido, o motor ou a entrada:

| Onde | Casas | Regra |
|---|---|---|
| Card de KPI (Resumo, Gráficos, Premissas) e faixa de indicadores | 0 em R$, 1 em % | a figura grande do card; o detalhe e as tabelas seguem em 2 casas |
| Rótulo das colunas da cascata do resultado (aba Gráficos) | R$ milhões, 1 casa | o valor exato fica no detalhe de cada coluna |
| Coluna R$ da Proforma (Preliminar e Avançado, tabela de sensibilidade, CSV e PDF) | 0 (inteiros) | tela e arquivo compartilham a mesma célula; `% VGV` e `R$/m²` não mudam de precisão, mas herdam o sinal do R$ publicado |
| Resumo do cartão da operação e aba Estrutura de capital do Funding; VGV do cartão e total do filtro na tela de Estudos | R$ milhões, 1 casa, com "mi" (`R$ 20,1 mi`) | o valor exato, em 2 casas, fica no detalhe de cada valor (no cartão e no total de Estudos, ao parar o mouse); valor sem base sai "—", nunca zero; no Funding, a tabela de Operações, os termos por etapa e os painéis do cartão seguem em reais cheios |
| Fluxo de Caixa do Avançado (tabela de Resultados e de Cenários, CSV, PDF e os números que os acompanham) e fluxo consolidado da página da Empresa (tabela e CSV) | 0 (inteiros) | tela e arquivos compartilham a mesma célula; o sinal é decidido depois de arredondar, e o que arredonda a zero fica em branco; o total é o valor exato arredondado, e pode diferir em R$ 1 da soma das parcelas arredondadas; as porcentagens seguem com uma casa |

À parte delas, há a **escala dos gráficos**: Avanço da obra (Custos), Alavancagem mês a mês (Funding) e a
comparação de Cenários desenham as séries em R$ milhões, com "(R$ milhões)" no título, porque o eixo não
comporta reais cheios. O valor só é dividido, e sai com até três casas; as tabelas seguem em reais.

Tudo o mais — orçamento de custos, tipologias, parâmetros financeiros, preço unitário e total das
alocações, o relatório de reconciliação — sai em duas casas, e cada função de formatação monetária é única entre tela e exportação. Na tabela da
Proforma, linha de custo sai entre parênteses; linha de receita ou resultado, só quando o valor é
de fato negativo; e o valor que se mostra como zero sai `0`, sem parênteses, em qualquer linha.

**Campos de formulário** mostram no máximo duas casas decimais, em qualquer unidade (R$, R$/m²,
% VGV, m², % da área de venda), tanto em repouso quanto ao receber o cursor para edição. Quando o
valor exibido é derivado de outra unidade — um % VGV que vem de um custo em R$, por exemplo — o
campo mostra o arredondamento, e o cálculo segue com o valor exato. Clicar no campo e sair sem
digitar não altera nada; só o número digitado substitui o valor guardado.

## Preliminar × Avançado

O mesmo projeto, estudado nos dois níveis com os mesmos custos de obra, fecha nas mesmas bases.
Esta seção lista, tema a tema, a base que cada nível usa. As diferenças que restam vêm do tempo
(o Avançado tem juros de tabela e desconto comercial; o Preliminar não), do horizonte do fluxo (no Avançado, o recebido e a corretagem contam só o que cai dentro do horizonte; o Preliminar incide sobre o VGV vendável inteiro) e do controle de deduções
da permuta financeira, que só o Avançado tem.

| Tema | Base |
|---|---|
| Custos em % do VGV | VGV vendável, nos dois níveis |
| Valoração da permuta física | preço da unidade de fato permutada, nos dois níveis |
| Projetos | R$, % do VGV ou % da construção, nos dois níveis |
| Corretagem | VGV vendável, nos dois níveis |
| Imposto e permuta financeira | Avançado: receita recebida (com os juros de tabela); Preliminar: VGV vendável |

### Custos em % do VGV

Em % do VGV, o custo incide sobre o **VGV vendável**: o VGV potencial menos a permuta física. A
unidade permutada não gera venda, então o custo proporcional ao VGV não incide sobre ela. Quais
custos aceitam essa unidade depende do nível.

```text
VGV vendável = VGV potencial − permuta física
Custo em % do VGV = VGV vendável × %
```

- **Preliminar:** marketing, manutenção, contingência, gestão dos indiretos, incorporação e registro
  (só na Incorporação), infraestrutura (só no Loteamento, no modo % do VGV) e Projetos (quando em
  % do VGV). A gestão da construção não entra aqui: incide sobre o custo de obras.
- **Avançado:** marketing, manutenção pós-obra, stand de vendas, gestão e outros indiretos,
  contingência, outorga, Projetos, os custos Financeiro (juros de financiamento, taxas bancárias, estruturação de dívida, investidores e Outro) e as linhas Outro dos grupos Terreno, Obra, Diretos e Indiretos.
  Incorporação e registro em % do VGV é, no Avançado, uma linha Outro do grupo Terreno: a categoria
  Registro só aceita R$ e R$/m². A gestão da obra é em % Obra.

### Valoração da permuta física

A permuta física vale o preço da unidade que de fato é entregue.

- **Avançado:** a tipologia reservada para a permuta, com o preço dela.
- **Preliminar:** o produto do catálogo com unidades permutadas, com o preço dele. Quando a categoria
  não indica produto, o Preliminar usa a área permutada com o preço médio da categoria no catálogo.
  Sem catálogo, a Incorporação usa a premissa de preço por m² e o Loteamento vale zero, como descrito em
  "VGV".

### Projetos

Projetos aceita as mesmas unidades nos dois níveis: R$, % do VGV (sobre o VGV vendável) e % da
construção. O Avançado aceita ainda R$/m² privativo.

### Corretagem

A corretagem incide sobre o VGV vendável nos dois níveis. A permuta física não gera venda
contratada, então não gera comissão. No Avançado, ela acompanha as vendas que caem dentro do
horizonte do fluxo; no Preliminar, que não tem tempo, incide sobre o VGV vendável inteiro.

### Imposto e permuta financeira

- **Avançado:** o imposto incide sobre a receita recebida, o recebimento bruto de cada mês, com os
  juros de tabela. A permuta financeira em % do VGV incide sobre esse recebido, menos o imposto
  e/ou a corretagem quando a linha marca as deduções ("Deduzir das permutas financeiras"); por
  padrão, nenhuma é deduzida.
- **Preliminar:** não tem tempo nem esse controle; imposto e permuta financeira incidem sobre o VGV
  vendável da categoria.

Por isso o que separa os dois níveis aqui é o juro de tabela (e o imposto sobre ele), o desconto
comercial e, quando marcada, a dedução na base da permuta financeira.

### Exemplo

Um loteamento com VGV de tabela de R$ 232,5 milhões, dos quais R$ 22,5 milhões em lotes de permuta
física, estudado nos dois níveis:

| Linha | Preliminar | Avançado |
|---|---:|---:|
| VGV vendável | R$ 210.000.000 | R$ 210.000.000 |
| Marketing (2% do VGV) | R$ 4.200.000 | R$ 4.200.000 |
| Corretagem (5%) | R$ 10.500.000 | R$ 10.500.000 |

O exemplo pressupõe a venda inteira dentro do horizonte do fluxo. Marketing e corretagem saem iguais ao centavo, porque as duas bases são o VGV vendável e a permuta
é valorada pelo preço do lote entregue. No Avançado, o imposto e a permuta financeira incidem sobre
o recebido, que traz os juros de tabela; o Preliminar não os tem.

Numa incorporação, as bases desses temas também coincidem.

## Interpretações

Onde a especificação original era ambígua, o app segue o protótipo e o bom senso: o custo do
terreno incide sobre a área do terreno; "obras" é infraestrutura no Loteamento e construção,
decoração e gestão na Incorporação; projetos em % incidem sobre o VGV, ou sobre o custo de obras
quando a unidade é % da construção. (A especificação previa
uma linha de licenciamento ao lado de projetos; ela nunca foi construída — ver as colunas
aposentadas em [Modelo de Dados](modelo-de-dados).)

## Veja também

- [Estudo Preliminar](preliminar) · [Estudo Avançado](avancado) · [Funding](funding)
- [Benchmarks](benchmarks) · [Modelo de Dados](modelo-de-dados) · [Exportação](exportacao)
