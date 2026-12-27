---
titulo: Estudo de Viabilidade
descricao: Estudos de viabilidade econômico-financeira de Loteamento e Incorporação — Proforma automática, fluxo de caixa mensal, cenários, benchmarks e análise de mercado por IA.
---
<!-- Siga o framework de documentação (docs/shell/documentacao.md) ao editar este arquivo -->

# Estudo de Viabilidade

> Análise econômico-financeira de empreendimentos imobiliários (Loteamento e Incorporação), do estudo rápido de uma premissa ao fluxo de caixa mensal com funding.

## O que é

O app substitui as planilhas de viabilidade por estudos guardados na instância, calculados
automaticamente e compartilhados por membros com funções distintas. Um estudo parte de um terreno e
de um conjunto de premissas (áreas, custos, preços, permutas, produtos) e devolve uma **Proforma** —
a tabela de receitas, deduções, custos e resultado — com indicadores comparados a **benchmarks** da
empresa, cenários de sensibilidade e uma leitura do mercado local.

## Conceitos

| Conceito | O que significa |
|---|---|
| **Tipo de empreendimento** | **Loteamento** (venda de lotes de uma gleba) ou **Incorporação** (venda de unidades construídas sobre um ou mais lotes). Define quais premissas, custos e indicadores aparecem. Não muda depois de criado: para outro tipo, cria-se um estudo novo. |
| **Nível de análise** | **Preliminar**: análise estática, sem dimensão temporal — a Proforma sai das premissas na hora. **Avançado**: cronograma, vendas por safra, custos distribuídos no tempo, funding e fluxo de caixa mensal, com TIR, VPL, payback e exposição máxima. Escolhido na criação e imutável depois. As bases dos dois níveis são equivalentes: ver [Fórmulas](formulas). |
| **Terreno** | Vem do **Núcleo** da instância (uma gleba para Loteamento; um ou mais lotes para Incorporação, com a área somada) ou é **inserido manualmente** (nome e área digitados). A origem se escolhe na criação e o vínculo só muda em Rascunho. A área que entra nas contas é sempre a da origem escolhida: o que sobrou da outra origem é ignorado. |
| **Situação do terreno** | O que os estudos fazem com um terreno do módulo imobiliário: Livre, Em estudo, Comprometido ou Usado. O app a mantém sozinho, e ela pode ser marcada à mão. É aviso, não trava. |
| **Empresa** | Um agrupamento de estudos, com o fluxo de caixa dos aprovados somado num calendário só. Ver [Empresas](empresas). |
| **Proforma** | A tabela de resultado do estudo: VGV, deduções da receita, custos diretos e indiretos, resultado e indicadores (margem, ROI, custo de obras sobre VGV). Ver [Fórmulas da Proforma](formulas). |
| **Benchmark** | Valores de referência por tipo de empreendimento, mantidos pelo administrador: validam os indicadores (verde ou vermelho) e dão as faixas padrão dos cenários. Ver [Benchmarks](benchmarks). |
| **Membro e função** | Cada estudo tem os próprios membros. `leitor` vê e exporta; `editor` cria, edita e remove; `aprovador` aprova, reprova e devolve. A função nunca passa do nível no app (`aprovador` exige `admin`). Ver [Permissões e ciclo de vida](permissoes). |

## Para usuários

### O Painel

A tela inicial tem seis abas: **Estudos**, **Empresas**, **Terrenos**, **Benchmark**, **Curvas** e **Regiões
monitoradas**. A aba **Estudos** mostra um cartão por estudo ao qual você tem acesso. No cartão ficam a
foto do estudo (ou o ícone do tipo), o nome e, embaixo dele, tipo, nível, criador, área do terreno (**Terreno
real**, do módulo imobiliário, ou **Terreno digitado**), área
líquida de venda, data da última atualização e a [Empresa](empresas), se o estudo estiver em uma; ao lado, **VGV**, **Margem**, **ROI** e o status. O VGV
sai em R$ milhões, com uma casa; passar o ponteiro mostra o valor exato e a definição usada. Um "—" quer
dizer que o número não existe ou não pôde ser calculado, e o motivo aparece ao passar o ponteiro. Quando
algum estudo não pôde ser calculado, um aviso acima dos cartões diz quantos. Em
tela estreita os números ficam abaixo do nome, à esquerda.

Acima dos cartões há uma **busca por nome** (sem acento e sem maiúscula: "agua" acha "Água Branca") e
os filtros **Tipo**, **Status** e **Empresa** (este, quando há alguma cadastrada), que combinam com ela. À direita, a contagem e o VGV somado dos estudos
que o filtro mostra; estudo sem VGV fica fora da soma, e o texto diz quantos. Os arquivados não aparecem
até você escolher **Mostrar arquivados** (no menu de Status) ou filtrar por Arquivado. Sem estudos, ou
sem resultado para a busca, a aba mostra um aviso, cada caso com o seu texto.

No estudo Avançado, a área líquida de venda já sai sem a área das unidades da permuta física, e Margem e
ROI são os da Proforma, antes do funding: a Margem é o Resultado dividido pela Receita bruta.

Clicar no cartão abre o estudo; pelo teclado, use a seta no fim dele. O botão **⋯** abre o menu com as
ações que a sua função permite: **Abrir**, as transições de status, **Duplicar** (para `editor` e
`aprovador`) e **Remover** (o `editor` só em Rascunho — nos demais status o item aparece desabilitado,
com o motivo; o `aprovador` em qualquer status). O `leitor` só vê **Abrir**. É no cabeçalho do estudo
aberto que se **renomeia**. O botão **Novo estudo** só aparece para quem tem nível de escrita ou admin
no app.

A aba **Empresas** lista os agrupamentos de estudos, com quantos estudos cada um tem e quantos estão
aprovados. O cartão abre a página da Empresa, com o fluxo de caixa dos aprovados
somado. A Empresa de cada estudo se escolhe no cabeçalho dele. Ver [Empresas](empresas).

A aba **Terrenos** tem a lista à esquerda e o detalhe do terreno selecionado à direita (no celular, o
detalhe fica abaixo da lista, e a tela rola até ele). A lista traz as glebas do Núcleo e os lotes que não
são de regularização fundiária, com filtro por tipo e por situação e busca por nome, rua, número, quadra,
conjunto, cidade, UF, bairro, setor ou endereço.

A coluna **Situação** diz o que os estudos fazem com o terreno: **Livre**, **Em estudo** (há estudo em
Rascunho ou Em análise), **Comprometido** (há estudo aprovado) ou **Usado** (o estudo aprovado está numa
Empresa). Embaixo vêm os estudos que o
citam, cada um com o link, e quantos outros existem **sem acesso para você**. A situação é um aviso: não
impede criar outro estudo no mesmo terreno. Se ela não puder ser lida, a coluna mostra "—", o filtro sai
da tela e um aviso oferece **Tentar de novo**: "—" não quer dizer que o terreno está livre.

Clicar num terreno mostra, sem abrir janela:

- os **dados** dele no Núcleo e a **situação**. Quem tem nível de escrita ou admin pode **Marcar situação**
  à mão, como Comprometido ou Usado, com uma observação, visível a todos que usam o app, inclusive quem não
  tem acesso aos estudos do terreno. A marca aparece com o selo **Manual** e não muda com os estudos, até
  alguém usar **Voltar ao automático**, que pede confirmação antes de apagar a marcação e a observação e
  diz quem marcou, quando foi outra pessoa. Quem só lê vê a marca e a observação;
- a **localização** que o app guarda por conta própria, em lote e em gleba: cidade, UF e bairro, setor ou
  endereço. Na gleba, **Editar localização** abre a janela de edição;
- num lote, os **parâmetros urbanísticos** que o app guarda por conta própria — coeficiente de
  aproveitamento mínimo e máximo, gabarito máximo, UOS e uso —, a **área máxima construída** (área do
  lote × coeficiente máximo) e o status do vínculo com o lote do Núcleo. **Editar
  localização e parâmetros** abre a janela, uma só para os dois; quem só lê vê **Ver localização e
  parâmetros**;
- os **estudos neste terreno**, entre os que você acessa. Clicar num deles abre o estudo. Só conta o
  estudo vinculado ao terreno pelo Núcleo: terreno inserido manualmente não aparece aqui, ainda que
  tenha o mesmo nome;
- **Criar estudo**, para quem tem nível de escrita ou admin: abre a janela de criação com o terreno já
  escolhido.

Quem tem nível de escrita também **importa os coeficientes de uma planilha CSV**. As outras três abas são
telas de configuração: **Benchmark** ([Benchmarks](benchmarks)), **Curvas**
(curvas de distribuição de custos no tempo, usadas pelo estudo Avançado) e **Regiões monitoradas**
([Análise de Mercado](analise-mercado)).

### Criar um estudo

1. Em **Estudos**, clique em **Novo estudo**.
2. Informe o nome, a UF, o **tipo de empreendimento** e o **nível de análise**. O nível não muda
   depois; o tipo também não muda; para outro tipo, cria-se um estudo novo.
3. Escolha a origem do terreno: **Buscar terreno** (Núcleo) ou **Inserir novo** (manual). Se a
   instância ainda não liberou o Núcleo para o app, o modo Núcleo avisa e o manual continua
   disponível.
4. O estudo nasce em **Rascunho**, com você como `editor`.

Pelo **Criar estudo** da aba **Terrenos**, o terreno, a origem e o tipo já vêm definidos (gleba cria
Loteamento; lote cria Incorporação), a UF vem preenchida com a do cadastro do terreno, se houver, e pode
ser trocada, e o estudo nasce com o terreno vinculado e a área dele. Se o
vínculo falhar, o estudo é criado mesmo assim e a tela avisa: refaça o vínculo dentro do estudo.

Na Incorporação, o estudo criado assim nasce também com os **coeficientes mínimo e máximo** cadastrados
no lote. Se o lote está sem coeficiente, sem área ou com o vínculo a conferir, o coeficiente não vai, e a
tela diz o motivo. Lote vinculado depois, dentro do estudo, muda a área; coeficientes e UF diferentes
aparecem num aviso, com **Atualizar do terreno** (com mais de um lote, os coeficientes são a média ponderada
pela área). A cidade e o endereço não são copiados: o estudo os lê do cadastro do terreno.

O cadastro de um terreno tem endereço próprio no app, `/terrenos/{id do imóvel}`: abre a aba
**Terrenos** com ele selecionado.

O estudo aparece em toda parte — Painel, cabeçalho, exportações, Dossiê e notificações — com o
nome que a pessoa escreveu, sem sigla, UF ou número. Tipo e UF são dados do estudo, mostrados junto
do nome e não dentro dele. Nomes repetidos são permitidos.

### Estudo Preliminar

Quatro abas. Em **Premissas** você preenche, em sub-abas, **Terreno & Áreas**, **Custos**,
**Permutas** e **Produtos** (o catálogo de tipologias com preço), e vê os KPIs e o preço sugerido
por m² recalculados a cada edição. Em **Resultado** ficam a **Proforma** completa e a aba
**Cenários** — a sensibilidade Bear, Base e Bull da variável escolhida, em tabela e em faixas —
com exportação para PDF e Excel. **Gráficos** traz a faixa de KPIs, a cascata do resultado, a
cadeia de áreas e os indicadores contra benchmark. **Análise de Mercado** compara o estudo com o
mercado e traz o **Apelo Comercial**, a avaliação qualitativa do imóvel por IA, a partir de
documentos anexados. Para levar o estudo adiante, o botão **Criar estudo
Avançado a partir deste** gera um Avançado novo, pré-preenchido, sem alterar o Preliminar. Ver
[Estudo Preliminar](preliminar).

### Estudo Avançado

Páginas numa barra de etapas no topo, que mostra em cada uma o que falta preencher (✓ concluída, ! com
a contagem de pendências), nesta ordem: **Resumo** (Proforma, Indicadores e
Pendências); **Empreendimento** (sub-abas Informações — imagens,
dados gerais e projetos e links —, Cronograma, Tipologias e Data room); **Custos** (Terreno, Obras, Diretos,
Indiretos e Financeiro; a distribuição de cada custo no tempo é linear ou por uma curva do
catálogo, o preço do terreno pode também acompanhar a receita das vendas — a que entra em caixa
ou o VGV vendido —, e três linhas não escolhem: a corretagem sai no mês da venda, a permuta física na entrega
das unidades e a permuta financeira conforme a receita entra); **Viabilidade** (Receitas —
absorção de vendas e fluxo de pagamento — e Financeiro); **Funding** (dívida, equity, financiamento
à produção e antecipação de recebíveis); **Resultados** (o Fluxo de Caixa); **Cenários**; e **Análise
de mercado** (os números do estudo contra os do mercado). A avaliação do imóvel por IA, o
**Apelo Comercial**, fica dentro da página de análise de mercado, nos dois níveis. Em todas as páginas do estudo, a
**faixa de indicadores**, entre o nome do estudo e as etapas, mostra Resultado final, Margem líquida,
TIR e Exposição máxima (no Preliminar, Resultado e Margem), e muda a cada gravação. O botão **Salvar
alterações**, no cabeçalho, grava o que se edita nas Premissas do Preliminar e, no Avançado, em Informações,
Cronograma, Tipologias, Receitas, Custos (linhas e imposto), Financeiro e nos campos do Financiamento à produção. Ver
[Estudo Avançado](avancado), [Funding](funding) e [Análise de Mercado](analise-mercado).

### Endereço das telas

Cada estudo abre em `/viabilidade/detalhe/<id>/<pagina>/<subaba>`. A sub-aba faz parte da URL:
um link direto, um refresh ou o voltar/avançar do navegador devolvem exatamente a sub-aba em que
você estava. Sem o último segmento, a página abre na sub-aba padrão.

### Ciclo de vida

`Rascunho → Em análise → Aprovado | Reprovado`. O `editor` envia para análise; o `aprovador` aprova,
reprova ou devolve ao Rascunho. Estudos parados (exceto os Aprovados) há mais tempo que o prazo
configurado pelo administrador são arquivados em lote pela rotina de manutenção — que o app não
agenda sozinho: quem a dispara é o administrador ou o agendador da instância (ver a seção para
administradores). O `aprovador` pode reabrir um Arquivado. Aprovado é estado final. Detalhe em [Permissões e ciclo de vida](permissoes).

### Exportar

No Preliminar, a Proforma sai em PDF e Excel a partir da própria aba. No Avançado, o que se exporta
é o **Fluxo de Caixa** (CSV e PDF), na visão mensal ou anual escolhida; a Proforma do Avançado não
tem exportação própria. Nos dois níveis há ainda o **Dossiê do projeto** (PDF), que o botão
**Exportar** do cabeçalho do estudo abre de qualquer página. A página da Empresa exporta o fluxo de caixa
consolidado em CSV. Ver [Exportação](exportacao).

### Quando a tela não consegue ler

Em qualquer tela, quando uma leitura falha (erro do servidor ou falta de rede), o aviso **Não foi possível ler…** fica
na tela, para quem edita e para quem só lê. Ele diz o que não foi lido e, quando há, o motivo, e tem o botão **Tentar de
novo**, que lê outra vez sem recarregar a página e sem descartar o que ainda não foi salvo.

- Se nada foi lido, o aviso fica no lugar do conteúdo. Não é o mesmo que estar vazio: nada foi apagado, e não é para
  cadastrar outra vez o que parecer ter sumido.
- Se a falha foi ao reler, o que já estava na tela continua, e o aviso diz que são os dados da última leitura.
- Número que depende do que não foi lido sai como “—”, nunca como zero.

### Quando falta conexão

O aviso diz o que aconteceu, e não repete o texto técnico do navegador:

| O que houve | O que a tela diz |
|---|---|
| A internet caiu, ou o servidor não foi alcançado | **Sem conexão com o servidor**, com o pedido de conferir a internet |
| O servidor está fora do ar | **O servidor não respondeu**, para tentar de novo em instantes |
| O servidor respondeu com um erro que o app não previu | **Não foi possível concluir o pedido**, para tentar de novo e, se continuar, avisar quem cuida da plataforma |
| A sessão venceu | **Sua sessão terminou**: entre de novo em outra aba e repita a ação, sem perder o que está na tela |
| O app recusou o pedido | A mensagem do próprio app, com o motivo |

Se a resposta se perde ao criar, duplicar, remover ou salvar, o aviso diz que **não deu para confirmar**: o pedido pode ter
chegado. Antes de repetir, abra a tela de novo e veja se a ação já foi feita. Em **Salvar alterações**, o que você digitou
continua na tela e por salvar. Um arquivo cujo envio caiu não foi anexado: envie de novo.

Durante um reinício, a plataforma mostra a própria faixa e refaz as leituras sozinha; se ela não volta em cerca de um minuto,
aparece o aviso do app.

### Números que não saem

Em Estudos, o estudo cujos números não saem mostra “—”, e um aviso acima da lista diz o motivo: se faltou ler os
dados, **Tentar de novo** relê; se a conta não fecha com os dados informados, confira os dados do estudo.

## Para administradores

Antes do primeiro estudo: conceda ao app a leitura de **imóveis** (sem ela, só o terreno manual funciona), de
**parcelamentos** (filtra o seletor de lotes e a aba **Terrenos** do Painel) do Núcleo em *Admin → Instaláveis → Apps → viabilidade → Núcleo*; crie os
**benchmarks** de cada tipo de empreendimento; revise os **parâmetros** do app (alíquotas e
percentuais padrão, prazo de arquivamento, limite da coleta de mercado) em *Admin → Apps →
viabilidade*; e, se for usar a análise de mercado, cadastre as **regiões monitoradas**
na aba do Painel. O arquivamento de estudos parados **não é automático**: a rotina
`POST /manutencao/arquivar-inativos` (só `admin` do app) arquiva os que passaram do prazo, e cabe
ao administrador chamá-la ou agendá-la na instância — o manifesto do app declara só a rotina de
coleta de mercado. Tudo isso, parâmetro a parâmetro e tela a tela, em [Administração](administracao);
ver também [Benchmarks](benchmarks) e [Análise de Mercado](analise-mercado).

## Instruções para não humanos

Rotas relativas; a instância as expõe sob `/api/viabilidade/`. A permissão dos estudos é por estudo: quem não
é membro (nem `admin` do app) recebe `403`, e um `leitor` não vê estudos em Rascunho ou Arquivado. Os parâmetros dos lotes não são de um estudo: qualquer usuário do app lê, e só o nível de escrita ou admin grava.

| Recurso | Rotas |
|---|---|
| Estudos | `GET /estudos` · `POST /estudos` · `GET /estudos/:id` · `PATCH /estudos/:id` · `PATCH /estudos/:id/remover` · `POST /estudos/:id/duplicar` · `POST /estudos/:id/status` |
| Produtos do Preliminar | `GET`/`POST /estudos/:id/preliminar/produtos` · `PATCH /estudos/:id/preliminar/produtos/:pid` · `PATCH …/:pid/remover` |
| Membros | `GET /estudos/:id/membros` · `POST /estudos/:id/membros` · `PATCH /estudos/:id/membros/:usuarioId` · `PATCH /estudos/:id/membros/:usuarioId/remover` |
| Terreno (Núcleo) | `GET /estudos/:id/imoveis` · `POST /estudos/:id/imoveis` · `PATCH /estudos/:id/imoveis/:vinculoId/remover` |
| Situação dos terrenos | `GET /imoveis/situacao` (por terreno: `situacao`, nula quando livre, `origem`, `observacao`, `autor_id` e `autor_nome` na marcada à mão, os `estudos` que o citam e `estudos_sem_acesso`, a contagem dos que a pessoa não pode abrir) · `PUT /imoveis/situacao/:tipo/:id` (marca à mão; `tipo` é `gleba` ou `lote`) e `PATCH /imoveis/situacao/:tipo/:id/remover` (volta ao automático), com nível de escrita · `POST /imoveis/situacao/recalcular` (só `admin` do app) |
| Empresas | `GET /empresas` (cada uma com `estudos_alocados` e `estudos_aprovados`, contando também os estudos que a pessoa não pode abrir) · `POST /empresas` · `PATCH /empresas/:id` (`nome`, `descricao`) · `PATCH /empresas/:id/remover` (responde `estudos_desalocados`) · `PUT /estudos/:id/empresa` (`{ empresa_id }`; `null` tira o estudo da Empresa) |
| Apelo comercial | `GET`/`POST /estudos/:id/apelo-comercial` · `POST /estudos/:id/apelo-comercial/documentos` · `PATCH …/documentos/:docId/remover` |
| Análise de mercado | `GET`/`POST /estudos/:id/analise-mercado` · `PATCH /estudos/:id/analise-mercado/regiao` · `POST /estudos/:id/analise-mercado/coletar` · `GET`/`POST /mercado/regioes` · `PATCH`/`DELETE /mercado/regioes/:rid` · `GET /mercado/regioes/:rid/coletas` · `GET /mercado/coletas-recentes` |
| Cadastro do terreno (localização e parâmetros) | `GET /lote-parametros` (`?imoveis=3,7` traz só os desses imóveis, até 200) · `PUT /lote-parametros/:imovelId` (id do lote ou da gleba no módulo, conferido lá antes de gravar; gleba aceita só `cidade`, `uf` e `localizacao`; os primeiros parâmetros de um lote exigem número e área dele; a atualização do modal leva `base`, o registro que a pessoa viu, e é recusada com `400` se outra pessoa o alterou antes (o cadastro, se alguém já cadastrou o terreno); `403` sem nível de escrita) · `POST /lote-parametros/importar` (até 300 lotes, resultado por lote) |
| Benchmarks | `GET /benchmarks` · `POST /benchmarks` · `PATCH`/`DELETE /benchmarks/:id` · `POST /benchmarks/semear` |
| Configuração e manutenção | `GET /config` · `POST /manutencao/arquivar-inativos` |
| Avançado — cronograma e fases | `GET`/`PATCH /estudos/:id/avancado/cronograma` · `GET`/`POST /estudos/:id/avancado/fases` · `PATCH /estudos/:id/avancado/fases/:fid` · `PATCH …/fases/:fid/remover` · `POST /estudos/:id/avancado/fases/:fid/alocacoes` · `PATCH …/alocacoes/:aid` · `PATCH …/alocacoes/:aid/remover` |
| Avançado — tipologias, receitas, custos | `GET`/`POST /estudos/:id/avancado/tipologias` · `PATCH …/tipologias/:tid` · `PATCH …/tipologias/:tid/remover` · `GET /estudos/:id/avancado/receitas` · `GET`/`POST /estudos/:id/avancado/custos` · `PATCH …/custos/:cid` · `PATCH …/custos/:cid/remover` |
| Avançado — parâmetros, funding, cenários | `GET`/`PATCH /estudos/:id/avancado/parametros` · `GET`/`POST /estudos/:id/avancado/funding` · `PATCH …/funding/:oid` · `PATCH …/funding/:oid/remover` · `GET`/`POST /estudos/:id/avancado/cenarios` · `PATCH …/cenarios/:cid` · `PATCH …/cenarios/:cid/remover` |
| Avançado — curvas e anexos | `GET`/`POST /avancado/curvas` · `PATCH`/`DELETE /avancado/curvas/:cid` · `POST /avancado/curvas/semear` · `GET`/`POST /estudos/:id/empreendimento/documentos` · `PATCH …/documentos/:docId` · `PATCH …/documentos/:docId/remover` |

Em `POST`/`PATCH /estudos`, `/mercado/regioes` e `/empresas` e em `PUT /estudos/:id/empresa`, valor que o campo não guarda (opção fora da lista, texto
acima do limite, número além do teto, sim/não que não é `true`/`false`) responde `400` e nada é gravado; a
mensagem nomeia o campo como a tela o chama. O código é `CAMPO_INVALIDO`, salvo `NOME_INVALIDO`,
`NOME_OBRIGATORIO`, `CAMPOS_OBRIGATORIOS` (falta o nome), `TIPO_INVALIDO`, `ORIGEM_INVALIDA`, `TAXA_INVALIDA` (juros de tabela), `REGIAO_INVALIDA` (região que não
existe) e `EMPRESA_INVALIDA` (Empresa que não existe ou foi excluída).

Toda rota responde o erro como `{ erro: true, codigo, mensagem }`, com a mensagem pronta para mostrar à pessoa.
Pedido de escrita que precisa de dados e chega sem corpo, ou com corpo que não é um objeto, recebe `400` (em geral
`CORPO_INVALIDO`); ação que não recebe dados, como duplicar um estudo, dispensa o corpo. A falha que a
rota não previu sai assim, e o texto técnico fica só no log do servidor:

| Causa | Resposta |
|---|---|
| Valor que o banco não aceita | `400 VALOR_RECUSADO` |
| Item escolhido que não existe mais ou não pôde ser conferido | `404 REFERENCIA_INVALIDA` |
| Cadastro repetido, como o mesmo nome | `409 JA_EXISTE` |
| Item ligado a outro que não existe mais ou que depende dele | `409 REGISTRO_LIGADO` |
| Duas gravações ao mesmo tempo | `409 GRAVACAO_SIMULTANEA` |
| Arquivo recusado pela plataforma | o status e o código `ARQUIVOS_…` dela |
| Módulo imobiliário fora do ar | `502 MODULO_INDISPONIVEL` ou `502 MODULO_FALHOU` |
| IA não configurada, material grande demais, ou IA sem resposta | `503 IA_INDISPONIVEL`, `413 IA_MATERIAL_GRANDE`, `502 IA_FALHOU` |
| Qualquer outra | `500 ERRO_INTERNO` |

As rotas do Avançado estão descritas por página em [Estudo Avançado](avancado); as regras de
cálculo por trás delas, em [Funding](funding) e em [Fórmulas da Proforma](formulas). As transições de status são validadas no servidor: uma transição inválida
responde `422 TRANSICAO_INVALIDA`, e uma sem alçada `403 SEM_PERMISSAO`. Submeter um Preliminar confere também o catálogo de Produtos: base de área zerada (`422 BASE_PRODUTOS_ZERADA`), soma diferente de 100% (`422 SOMA_ALV_INVALIDA`) ou produto que não forma VGV (`422 PRODUTO_SEM_VGV`) recusam a submissão, e a aprovação confere o mesmo catálogo — ver [Estudo Preliminar](preliminar).

O app publica três eventos no barramento da instância: `estudo_criado`, `estudo_status_alterado` e
`apelo_comercial_concluido`. Os membros do estudo são inscritos automaticamente.

## Veja também

- Telas: [Estudo Preliminar](preliminar) · [Estudo Avançado](avancado) · [Empresas](empresas) · [Administração](administracao)
- Regras: [Fórmulas da Proforma](formulas) · [Funding](funding) · [Benchmarks](benchmarks) · [Permissões e ciclo de vida](permissoes)
- Mercado: [Análise de Mercado](analise-mercado) · [Apelo Comercial (IA)](apelo-comercial)
- Dados: [Modelo de Dados](modelo-de-dados) · [Exportação](exportacao)
