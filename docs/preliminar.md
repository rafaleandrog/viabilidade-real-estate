---
titulo: Estudo Preliminar
descricao: As quatro abas do estudo Preliminar — Premissas, Resultado (Proforma e Cenários), Gráficos e Análise de Mercado — e o que cada campo alimenta.
---
<!-- Siga o framework de documentação (docs/shell/documentacao.md) ao editar este arquivo -->

# Estudo Preliminar

> Análise estática: as premissas entram, a Proforma sai na hora. Sem cronograma, sem fluxo de caixa — é o estudo para decidir em minutos se um terreno merece o estudo Avançado.

## O que é

O estudo Preliminar calcula a Proforma diretamente das premissas: área do terreno e áreas vendáveis,
custos por m² ou por percentual do VGV, permutas, catálogo de produtos e preço de venda. Cada edição
recalcula os KPIs na hora. O que ele **não** tem é a dimensão do tempo: não há cronograma, curva de
vendas, funding nem TIR — isso é o [Estudo Avançado](avancado). O nível é escolhido na criação e
não muda depois — nem na cópia feita por **Duplicar**, que herda o nível; para levar um Preliminar
adiante, use **Criar estudo Avançado a partir deste** (ver abaixo), que gera um estudo Avançado novo
já pré-preenchido.

## Para usuários

O estudo abre em quatro abas: **Premissas**, **Resultado**, **Gráficos** e **Análise de Mercado**.
A barra das abas é a mesma do [Estudo Avançado](avancado), em qualquer largura, e a página aberta
fica marcada. A barra também mostra o que falta, só onde o app já tem regra para isso:

- **Premissas** leva um **!** com o número de pendências no nome (por exemplo, "Premissas · 2")
  quando falta um campo obrigatório (a área do terreno ou o custo de obras), quando as áreas dos
  produtos passam da base do catálogo ou ainda deixam área por alocar, ou quando um produto não forma
  VGV (sem preço de venda, sem unidades ou sem área). Com tudo em ordem aparece um **✓**; sem pendência e com o catálogo vazio, ou
  enquanto ele não foi lido, a etapa fica sem sinal.
- **Análise de Mercado** leva o **✓** quando a análise já rodou e tem região escolhida, e o **!** quando
  rodou e falta a região. Antes da primeira análise não leva sinal.
- **Resultado** e **Gráficos** só leem o cálculo e não levam sinal.

Entre o nome do estudo e a barra de etapas, em todas as páginas, a **faixa de indicadores** mostra o
**Resultado** e a **Margem**, os mesmos da Proforma. Ela mostra o que está **salvo**: o que se digita em
Premissas só entra nela depois de **Salvar alterações**; produto adicionado ou removido entra na hora,
porque se grava sozinho. Sem produto que forme VGV, ou se uma leitura do estudo falhar, os dois saem
como "—", e o motivo aparece ao passar o mouse; nunca como zero. Na falha de leitura, um aviso com
**Tentar de novo** fica logo abaixo. No computador a faixa fica parada
enquanto o conteúdo rola; em telas de até 900 px ela rola com a página. O Preliminar não calcula TIR nem
exposição, que dependem do fluxo de caixa mensal.

Em **Premissas**, cada grupo (**Terreno & Áreas**, **Custos**, **Permutas**, **Produtos**, **Resumo** e a
**Imagem principal**) é um cartão que se recolhe pela seta; o grupo da sub-aba abre expandido, **Resumo** e
**Imagem principal** nascem recolhidos, e o app lembra o que cada pessoa deixou aberto.

O que existe no Avançado e **não se aplica** ao Preliminar: não há **Funding**, **Cronograma** nem
fluxo de caixa mensal (então não há gráfico mensal ou acumulado sob a Proforma), nem **Custos por
grupo**, **Absorção** ou **Fluxo de pagamento**, e por isso não há uma página de **Resumo** — o que
falta aparece na barra. O botão **Exportar** do cabeçalho gera o Dossiê do projeto, o
mesmo do botão **Dossiê do projeto** da Proforma.

As Premissas são editáveis em Rascunho e Em análise por `editor` e `aprovador`. Num estudo
Aprovado ou Reprovado as quatro sub-abas de Premissas ficam em modo de leitura para todos; num
Arquivado só o `aprovador` edita, e para o `editor` elas ficam em modo de leitura (ver
[Permissões e ciclo de vida](permissoes)).

O cabeçalho do estudo diz em qual [Empresa](empresas) ele está; quem é editor ou aprovador a troca pelo botão **Empresa**.

### Criar um estudo Avançado a partir deste

No cabeçalho do estudo, ao lado de **Membros**, o botão **Criar estudo Avançado a partir deste** aparece
para quem pode editar o estudo Preliminar. Ele abre uma confirmação que lista o que vai e o que fica a
completar, e o botão **Criar** gera um estudo Avançado **novo**, em Rascunho, com você como editor.

- **O que vai:** o catálogo de produtos, que vira tipologias com um grupo de receita; os custos das
  Premissas; o imposto; a data de início; o retrato de análise de mercado (projeto × mercado),
  quando o estudo tiver um. O resultado da aba Análise de Mercado (o Apelo Comercial) também é
  copiado, mas o Avançado não tem página para ele.
- **O que fica a completar no Avançado:** cronograma, absorção, plano de pagamento, juros de tabela,
  funding e cenários.
- **O Preliminar não muda.** A área privativa aberta fica como referência: continua registrada nas
  Premissas e não entra no valor das tipologias do Avançado.

Ao criar, a tela abre o estudo novo e mostra o **relatório da criação**: o que foi levado e como, com
os **alertas** (o que pede conferência) à frente. O relatório aparece uma vez, ao abrir o estudo novo; depois
de fechado (**Entendi, fechar**) ou ao recarregar a página, ele não volta à tela. Leia-o antes de fechar.

O Avançado nasce do que está **salvo**. Com alterações não salvas nas Premissas, o app pergunta
antes; se você seguir sem salvar, o modal avisa que elas ficam de fora do estudo novo.

### Premissas

Quatro sub-abas, cada uma com os campos que valem para o tipo do estudo (Loteamento ou Incorporação).
No celular, as tabelas de áreas e de produtos mostram cada linha como um bloco, com o rótulo acima de
cada campo, sem rolagem lateral. Nas telas maiores, número e título aparecem sempre inteiros. A coluna
do nome do produto cresce e encolhe com a tela: um nome longo pode aparecer em parte no campo, e
surge inteiro ao parar o cursor sobre ele. Só quando nem assim as colunas cabem a tabela rola de lado,
dentro do cartão.

| Sub-aba | O que se informa |
|---|---|
| **Terreno & Áreas** | A área do terreno vem do Núcleo ou do terreno manual, e a tabela de áreas é uma cascata. Com o terreno do Núcleo, cada imóvel, vinculado ou ainda por escolher, traz a **situação** (Livre, Em estudo, Comprometido ou Usado) e os **outros estudos** que o citam; é aviso, não impede a escolha. A área é a soma dos imóveis vinculados: se algum deles não puder ser lido, ele aparece como **indisponível**, a soma fica marcada como parcial e a área gravada no estudo não muda; um aviso explica e, em **Rascunho** e para quem edita, o botão **Refazer soma** grava o total sem precisar desvincular. Vincular ou remover um imóvel muda só a área. Se o terreno e o estudo diferem na área, na UF ou, na Incorporação, nos coeficientes (média dos lotes ponderada pela área), o estudo não muda sozinho: em **Rascunho** e para quem edita, um aviso mostra o valor do estudo e o do terreno, e **Atualizar do terreno** grava na hora todos eles; o que foi digitado ou salvo depois do clique fica. A UF só é comparada quando todos os imóveis têm a mesma no cadastro; se falta coeficiente ou área em algum lote, ou o vínculo de algum está a conferir, o coeficiente não é levado e um aviso diz por quê. Na Incorporação, o seletor **Buscar lote** lista só os lotes elegíveis: os de parcelamento em regularização fundiária ou vinculado a um setor habitacional ficam de fora — inclusive os vinculados a setor, que a aba Terrenos do Painel lista (ela esconde só a regularização). Se o Núcleo não responder por parcelamentos, o seletor avisa que a lista não está filtrada. Em **Loteamento**: da **Área da Poligonal** menos a APP sai a **Área Parcelável**; dela saem ELUP/EPU, EPC e o sistema viário público até a **Área Líquida**; e desta saem o sistema viário privado, as áreas comuns privadas e as áreas verdes até a **Área Líquida de Venda (ALV)** — cada linha em m², ha, % da poligonal e % do parcelável. A unidade de cada linha editável troca entre m² e % da poligonal (e % do parcelável, nas linhas que o oferecem); sem área da poligonal (ou com a parcelável em zero), a troca para % e de volta fica bloqueada, porque não há base para converter, e o valor digitado é mantido — um aviso abaixo da tabela diz o motivo. Em **Incorporação**: os **Coeficiente mínimo** e **Coeficiente máximo** de aproveitamento e a cascata que parte da **Área do Terreno**: as quatro áreas privativas (residencial e não residencial, fechada e aberta) somadas na **Área Privativa Total**, mais a **Área Comum Total**, até a **Área Construída Total**, com os KPIs de aproveitamento do coeficiente. |
| **Custos** | Três custos têm seletor de unidade — Infraestrutura em R$, R$/m² ou % do VGV; Construção em R$/m² ou R$ total; Projetos em % do VGV, R$ fixo ou % da construção (sobre o custo de obras: construção, decoração e gestão da construção; no Loteamento, a infraestrutura) — e o app converte para a base da Proforma; os demais custos têm unidade fixa. Loteamento: infraestrutura, projetos, stand de vendas. Incorporação: construção, decoração, gestão da construção, incorporação e registro. Comuns: custo do terreno, manutenção pós-obra, contingências, gestão e outros indiretos, corretagem, marketing e o imposto — com a opção **Sujeito a RET**, que troca o imposto pela alíquota fixa do regime. Os interruptores **Considerar…** ligam ou desligam um custo sem apagar o valor. |
| **Permutas** | **Permuta física** (em m² ou em percentual da área de venda; residencial e não residencial na Incorporação — ou, por categoria, declarada em unidades permutadas no catálogo de produtos, que então desabilita os campos por área dela) e **permuta financeira** (percentual do VGV ou valor). A física reduz a área que o incorporador vende; a financeira é dedução sobre a receita. No Loteamento só existe permuta residencial: um valor de permuta financeira não residencial que tenha sobrado de quando o rascunho era Incorporação não conta na Proforma, no CSV/PDF nem na cascata; o tipo do estudo não muda depois de criado, então esse resíduo só existe em estudo antigo. Uma permuta física não residencial que tenha sobrado de quando o rascunho era Incorporação também não conta no Loteamento, nem na área nem no VGV. |
| **Produtos** | O catálogo de tipologias, cadastrado por participação na base de área do tipo de estudo — veja abaixo. O VGV de cada produto aparece na linha, e o total alimenta a Proforma quando o catálogo existe. |

**Salvar alterações.** O que se muda em qualquer campo das quatro sub-abas, os do catálogo de produtos
incluídos, só é gravado pelo botão **Salvar alterações**, no cabeçalho do estudo. O botão fica desligado
quando não há nada por salvar, e voltar um campo ao valor original o desliga. A edição já se reflete em
Resultado e Gráficos, e trocar de sub-aba ou de página não a descarta. O mesmo vale quando o estudo é
relido do servidor (ao vincular o terreno do Núcleo ou ao mudar o status), exceto quando ele passa a
Aprovado ou Reprovado: com as Premissas só de leitura, a alteração não salva é descartada, e a
confirmação de Aprovar ou Reprovar avisa disso antes. Criar e remover um produto grava na hora, com aviso;
remover descarta o que estava por salvar nele. Falha em parte, perguntas ao sair e o resto do
comportamento são os do [Estudo Avançado](avancado), em "Salvar alterações".

**Produtos: cadastro por % da base.** Cada linha tem **Nome**, **Tipo**, **%**, **Unidades** e
**Preço de venda** (R$/m²) — os campos que se preenchem. O **Tipo** é Residencial ou Comercial no
Loteamento, e Residencial ou Não Residencial na Incorporação. A **base** do percentual é a **ALV**
no Loteamento e, na Incorporação, a soma das **áreas privativas fechadas** (residencial e não
residencial) de Terreno & Áreas — as áreas abertas ficam fora. A **Área total** da linha (base × %)
e a **Área média** (área total ÷ unidades) são calculadas, e o **VGV** é a área total × o preço.
Como a área vem da base, mudar a Terreno & Áreas recalcula área média e VGV sem tocar nos
percentuais. O percentual é guardado com **4 casas decimais**, e a tela mostra no máximo 2: quando a
participação real não fecha em 4 casas (864 m² de uma base de 10.400 m² são 8,307692…%, guardados
como 8,3077%), o VGV pode diferir em centavos de uma planilha que usa a fração exata — nesse
exemplo, R$ 0,78 num VGV de R$ 139,7 milhões. A soma dos percentuais tem que ser **100% da base**: o indicador abaixo da tabela
mostra quanto está alocado e quanto resta, o produto novo já nasce com o que falta, e com a soma
diferente de 100% o app não grava as premissas e recusa **Submeter para análise**; o que mudou nos
produtos é gravado, e o aviso diz por que as premissas ficaram de fora.
Uma linha só compõe o catálogo, e só entra no VGV, com **área, preço e unidades** maiores que zero:
com **Unidades** vazio ou zero a linha é ignorada no cálculo, e o estudo pode ficar com VGV zerado.
Por isso **Submeter para análise** recusa o estudo que tenha um produto com zero unidades, sem preço
de venda ou com 0% da base, nomeando cada produto e o motivo, e **Aprovar** confere o mesmo catálogo
(um produto pode ser zerado enquanto o estudo está em análise). A aba Produtos mostra o mesmo aviso,
calculado sobre as áreas já salvas, sem impedir o salvamento. Para reproduzir uma planilha que traz só áreas e preços, lance **1 unidade** por
produto — o VGV não muda, porque ele é a base × o percentual × o preço, mas os indicadores por
unidade (**Nº de unidades**, **Preço médio/unid.**) deixam de ter sentido. Catálogo vazio não
bloqueia. Sem base (Terreno & Áreas ainda em branco) o salvamento das premissas segue liberado —
é ele que grava a base —, mas **Submeter para análise** é recusado enquanto houver produto
cadastrado por percentual: sem base, os percentuais não têm como somar 100%. Um catálogo só de linhas
antigas, com área própria, não depende da base. O salvamento
espera o catálogo terminar de carregar. Numa linha antiga, a primeira edição de qualquer campo fixa
a área total dela: mudar as unidades passa então a mudar a área média, não o VGV. Estudos
anteriores a esta forma de cadastro abrem com a mesma área e o mesmo VGV, mas, se a soma das suas
áreas não for a base, ficam sem salvar premissas até os percentuais somarem 100% — e repartir a
base muda a área de ao menos um produto. O tipo do estudo (Loteamento ou Incorporação) não muda depois de criado: para o outro tipo,
cria-se um estudo novo. Na Incorporação, o Tipo separa o cálculo por categoria (VGV, permutas e unidades por tipo);
no Loteamento ele separa só o número de unidades e o preço médio por tipo, e não muda o VGV nem as
permutas.

A tabela tem ainda a coluna **Unidades permutadas**: quantas unidades do produto são entregues em
permuta física (inteiro, de 0 até as unidades do produto). Quando alguma linha de uma categoria tem
unidades permutadas, a permuta física **daquela categoria vem do catálogo**: os m² entregues são
`Σ unidades permutadas × área do produto` e o valor é `Σ unidades permutadas × área × preço do
produto` — cada produto pelo seu próprio preço. Na sub-aba Permutas, os campos de permuta física
por área dessa categoria ficam desabilitados, com um aviso dizendo onde editar, e o que estiver
neles não entra no cálculo. A outra categoria, sem unidades permutadas, segue pelo modo por área, com
o preço médio da categoria. Baixar as unidades de um produto abaixo do que está permutado leva as
unidades permutadas junto. No Loteamento todos os produtos valem como residenciais para a permuta.
O preço médio por unidade da categoria por produto desconta as unidades permutadas, que foram
entregues e não vendidas.

Na sub-aba Produtos, abaixo do catálogo, o card **Resumo** mostra os KPIs do tipo. No Loteamento:
**Área da gleba**, **Área vendável**, **Vendável / gleba** (contra o benchmark), **VGV**, **Nº de
lotes** e **Margem sobre VGV**. Na Incorporação: **Área privativa total**, **Área construída**,
**Nº de unidades**, **Preço médio/unid.**, **Custo obras / VGV** e **Margem sobre VGV** (os dois
últimos contra o benchmark). Abaixo deles, o preço sugerido por m² — o preço que faria o resultado
bater o piso definido no benchmark `resultado_final`; sem produtos cadastrados, o banner pede o
cadastro (área, preço e unidades) em vez de dizer que o preço é inatingível. Tudo recalculado a cada
edição.

### Resultado

Duas sub-abas.

**Proforma.** Acima da tabela, os cards **Área vendável**, **Nº de unidades**, **Custo obras / VGV**
e **Margem sobre VGV** — mais **Vendável / gleba** no Loteamento e **Área permutada** quando há
permuta. Com permuta física, o card mostra os m² entregues; com **só permuta financeira** (sem área
entregue) o valor do card é "—", e uma nota abaixo dos cards diz que a permuta é só financeira, com o
montante em R$ (2 casas); sem permuta nenhuma o card não aparece. A tabela, de cima para baixo: **Receita bruta (VGV)** (precedida de **VGV sem
permuta física** e das permutas quando há permuta física); **= Deduções sobre VGV**, que abre
imposto, corretagem, marketing e permuta financeira; **= Receita líquida**; **= Custo direto total**,
que abre os custos diretos; **= Receita operacional**; **= Custo indireto total**, que abre os
indiretos; e **= Resultado**. A primeira linha da receita (**VGV sem permuta física** quando há
permuta, **Receita bruta (VGV)** quando não há) e os três totais de grupo são cabeçalhos que
mostram ou escondem as linhas do grupo, e linha de grupo zerada não aparece. Cada linha traz R$, percentual do VGV e R$/m²; a coluna R$ sai em inteiros. No celular a
tabela mostra R$ e percentual do VGV, e a fórmula de cada linha vai em letra menor embaixo do nome;
o R$/m² fica no tablet, no computador e na exportação. O bloco
**Unidades e preço médio por tipo** resume o catálogo. Os botões **Exportar Excel** e **Exportar PDF** geram a mesma
tabela (ver [Exportação](exportacao)). As fórmulas de cada linha estão em [Fórmulas da Proforma](formulas).

**Comparar com a Proforma da EVI.** A Proforma do Preliminar não tem as linhas **Outorga** e
**Marketing global**, que a Proforma da EVI Urbitá traz: elas existem só no Avançado, como categorias
de custo. Para comparar os dois resultados, some essas duas linhas à parte ao custo do Preliminar.
Outras diferenças vêm da natureza estática do nível, e não são defeito: o VGV do Preliminar não tem
juros de tabela (não há tempo) e o resultado não deduz despesas financeiras (não há funding). As
áreas abertas ficam fora da base do catálogo, como descrito em Produtos.

**Cenários.** A aba responde "o que acontece com o resultado se esta premissa errar?". Os controles ficam num cartão à esquerda e o
resultado deles noutro, à direita; em tela estreita, o resultado fica abaixo. Nos controles,
o seletor **Variável estressada** escolhe a premissa, e dois controles deslizantes — **Variação do
cenário Bear** e **Variação do cenário Bull**, em % — ajustam o tamanho do estresse de cada lado (nascem
com as variações do benchmark da variável; trocar a variável volta a elas) — **Preço de venda** (**Preço/m² de venda** no
Loteamento), **Custo de obra** (**Custo de infraestrutura** no Loteamento), **Custo indireto**,
**Custo do terreno**, **Permuta física** ou **Permuta financeira** — e o próprio rótulo diz a variação
aplicada. Na Incorporação, **Custo de obra** estressa construção e decoração, e a gestão da
construção acompanha por incidir sobre as duas: o custo de obras do estudo (construção, decoração e
gestão) varia exatamente o percentual aplicado. No cartão do resultado:

- **Tabela de sensibilidade** — a variável escolhida em **Bear**, **Base** e **Bull**. O cabeçalho
  traz o nome do cenário e, embaixo, o percentual aplicado (por exemplo **Bear** e **−10%**); cada linha traz o **Δ%** do Bear
  e do Bull contra a Base — variação relativa, também nas duas linhas em % (uma margem de 20 % que
  cai a 15 % mostra −25,0 %) —, colorido por melhora ou piora conforme a linha seja receita ou
  despesa, e a **Amplitude** — (Bull − Bear) ÷ |Base|, com sinal: numa despesa estressada para cima
  no Bear ela sai negativa —, cujo cabeçalho ordena a tabela monetária ao clicar. As linhas que
  não se movem com a variável ficam recolhidas num grupo **N linhas não afetadas por esta variável**,
  expansível. No celular a tabela mostra a linha, o **Bear**, a **Base** e o **Bull** (este na
  rolagem lateral), com só o nome de cada cenário no cabeçalho; o **Δ%** e a **Amplitude** ficam no
  tablet e no computador. Os dois indicadores em % — **Custo obras / VGV** e **Margem sobre VGV** — saem abaixo
  como uma **faixa** cada: o benchmark ao fundo, nas cores da regra de comparação (verde na região
  baixa quando a regra é *não exceder*), o valor Base como marcador cheio, Bear e Bull como
  marcadores finos ligados por um segmento, numa escala única, e os três valores à direita; se um
  cenário não tem o indicador (VGV zerado), o marcador dele não é desenhado, e sem benchmark válido
  o indicador continua como badges. As variações para cima e para baixo vêm do indicador de
  sensibilidade do benchmark daquela variável; sem benchmark, 10 %.

### Gráficos

Faixa de cinco KPIs com o denominador visível (VGV do incorporador, Resultado final, Margem sobre
VGV de tabela, Margem sobre receita líquida, Custo obras / VGV); a **cascata do resultado**, do VGV
ao resultado, barra a barra (os rótulos saem em R$ milhões, o valor exato fica no detalhe de cada
barra; num projeto deficitário o resultado é desenhado abaixo de uma linha do zero, e o rodapé diz a
escala; clicar em **Custo direto total** abre o detalhe por categoria, com a caixa **Excluir custo de
aquisição do terreno**); a **cadeia de áreas**, do terreno à área vendida, em barras proporcionais; e os indicadores
contra benchmark. Um aviso aparece quando a área do catálogo de produtos não fecha com a base
informada em Terreno & Áreas (a ALV, ou as áreas privativas fechadas) — a mesma falta de
fechamento que, no cadastro por %, é a soma dos percentuais diferente de 100% e impede salvar as
premissas. Sem nenhum produto com área, preço e unidades cadastrados, a aba mostra só o aviso de
estado vazio, com a orientação de preencher as três colunas em Premissas → Produtos.

### Análise de Mercado

A mesma página de [Análise de Mercado](analise-mercado) do Avançado, com o Apelo Comercial dentro:
a região monitorada, o **Projeto × mercado**, os sinais de risco, a nota geral e a de cada fator do
apelo (com **Recalcular**) e as **Fontes do apelo** (com **Adicionar fonte**). A aba continua com o
nome **Análise de Mercado**, e um link antigo com `apelo` no endereço continua abrindo a aba. No
Preliminar o lado do projeto sai das premissas e do catálogo de produtos: o **Preço de venda** é o VGV
de tabela sobre a área vendável e o **Custo de obra**, o custo de obras sobre a mesma área; não há
**Velocidade de vendas**, porque o Preliminar não tem cronograma. Ver também
[Apelo Comercial (IA)](apelo-comercial).

## Instruções para não humanos

O estudo Preliminar é um registro de `estudos` com `nivel_analise = 'preliminar'`; as premissas são
colunas desse registro e o catálogo de produtos é lido junto. As rotas são as gerais do app (ver a
seção correspondente em [Estudo de Viabilidade](readme)): `GET /estudos/:id` devolve o estudo com
`membros`, `imoveis` e `_permissao` (o catálogo vem por `GET /estudos/:id/preliminar/produtos`);
`PATCH /estudos/:id` grava premissas — campos exclusivos do Avançado são ignorados num
Preliminar, `tipo_empreendimento` nunca muda — repetir o valor gravado é aceito, outro valor é recusado
com `422 TIPO_TRAVADO` em qualquer status; para outro tipo, cria-se um estudo novo — e `nivel_analise` nunca
muda (`422 NIVEL_IMUTAVEL`). A Proforma não é persistida: o cliente a calcula com o mesmo motor da
tela, e o `GET /estudos` anexa `produtos` a cada estudo para a listagem calcular VGV, resultado e
margem do mesmo jeito.

## Veja também

- [Fórmulas da Proforma](formulas) · [Benchmarks](benchmarks) · [Exportação](exportacao)
- [Estudo Avançado](avancado) · [Apelo Comercial (IA)](apelo-comercial) · [Modelo de Dados](modelo-de-dados)
