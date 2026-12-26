---
titulo: Estudo Avançado
descricao: As páginas do estudo Avançado — Resumo, Empreendimento, Custos, Viabilidade, Funding, Resultados, Cenários e Análise de mercado — e como o fluxo de caixa mensal é montado.
---
<!-- Siga o framework de documentação (docs/shell/documentacao.md) ao editar este arquivo -->

# Estudo Avançado

> O estudo com dimensão de tempo: cronograma, vendas por safra, custos distribuídos por curvas, funding e um fluxo de caixa mensal que devolve TIR, VPL, payback e exposição máxima.

## O que é

No Avançado o resultado não sai de uma tabela estática: cada receita e cada custo é posicionado no
calendário do empreendimento, e o app soma tudo mês a mês. As vendas seguem uma curva de absorção e
um fluxo de pagamento (sinal, parcelas, resíduo nas chaves); os custos seguem curvas de distribuição
sobre as fases do cronograma; o funding entra e sai conforme as operações cadastradas. Do fluxo
mensal saem a Proforma do Avançado — a mesma hierarquia de linhas do Preliminar, para os dois níveis
se compararem — e os indicadores do Resumo.

O nível é escolhido na criação e não muda depois. As premissas estáticas do Preliminar não aparecem
aqui: o que existe é o que se descreve abaixo.

## Para usuários

### Cabeçalho

O cabeçalho do estudo traz o nome e, ao lado dele, o **status** (Rascunho, Em análise, Aprovado,
Reprovado ou Arquivado), com o lápis de **Renomear** para quem pode editar. Logo abaixo do nome
ficam o nível, o tipo de empreendimento, a UF (quando informada), a sua função no estudo e a [Empresa](empresas) em que ele está, ou "sem Empresa". À direita, as ações: **Salvar
alterações**, para quem pode editar; os botões do
ciclo de vida (Submeter para análise, Aprovar, Reprovar, Devolver ao rascunho, Reabrir), conforme o
status e a sua função; **Exportar**, que abre o mesmo **Dossiê do projeto** que a página Resultados
oferece; **Duplicar**, a mesma ação do Painel (editor e aprovador), que cria a cópia e a abre;
**Empresa**, que escolhe, troca ou tira a Empresa do estudo (editor e aprovador, em qualquer status); e **Membros**.

### Salvar alterações

Um botão só, no cabeçalho, grava o que mudou em Informações, Cronograma, Tipologias, Receitas (o nome do grupo e as
alocações), Custos (as linhas e o imposto), Financeiro e nos campos do Financiamento à produção, de todas as páginas de uma vez. Ele fica desligado, sem a cor de destaque, quando não há nada por salvar;
mudar um campo o liga, e voltar o campo ao valor original o desliga. Trocar de página do estudo não perde o que foi digitado.

- **Ao salvar**, um aviso na tela diz **Alterações salvas**. Se um item falhar, os outros ficam gravados, o
  que falhou continua por salvar e o aviso diz qual é e por quê. Se a conexão ou o servidor falha, o aviso diz que não deu para
  confirmar: abra o estudo em outra aba e veja o que ficou gravado antes de salvar de novo.
- **O que se digita durante a gravação** não se perde: fica por salvar.
- **Sair com mudança por salvar** (voltar aos estudos, abrir outro estudo, mudar o status,
  **Duplicar**, exportar ou criar o Avançado a partir de um Preliminar) abre a pergunta **Há alterações não
  salvas**, com **Salvar e continuar**, seguir sem salvar ou **Cancelar**. Sair sem salvar descarta as
  mudanças; duplicar, exportar, submeter, devolver, reabrir e criar o Avançado sem salvar usam o que está salvo e as
  mantêm na tela; aprovar e reprovar as descartam, porque o estudo passa a só leitura. Fechar ou recarregar a página pede confirmação do navegador.
- **Gravam na hora**, com aviso: criar e remover linha, anexos, o que se faz numa janela com botão próprio
  e o interruptor do Financiamento à produção. Remover uma linha descarta a mudança que estava nela.
- **Totais da tela e faixa:** em Tipologias, em Custos e em Receitas, as somas, os totais e o R$/m² seguem o que
  está digitado; a **faixa de indicadores** mostra o que está salvo.
- **Linha removida por outra pessoa:** a mudança que estava nela é descartada, e um aviso diz qual linha era.
- As outras operações do Funding se gravam na janela delas.
- Quem só lê o estudo não vê o botão.

### Barra de etapas

As páginas do estudo ficam numa **barra de etapas**, no topo de todas elas, nesta ordem: Resumo,
Empreendimento, Custos, Viabilidade, Funding, Resultados, Cenários e Análise de mercado. A etapa
aberta fica marcada; no celular, a barra rola na horizontal. Cada página abre em
`/viabilidade/detalhe/<id>/<pagina>/<subaba>`, e a sub-aba faz parte da URL.

Cada etapa mostra o que falta nela:

- **✓ (concluída)** — nada pendente, e tudo o que a etapa precisa foi lido. O Resumo é leitura e
  aparece sempre assim; o Funding, sem nenhuma operação, também (funding é opcional).
- **! com um ponto de aviso e a contagem no nome** (por exemplo, "Viabilidade · 2") —
  há coisa a resolver ali. São os mesmos avisos que o app já mostra em cada tela, contados na
  etapa onde se consertam. Por exemplo: data de início ausente ou inválida, falta de janela
  "Durante a obra" e itens do checklist do data room, em Empreendimento; grupo sem a Absorção de
  vendas ou sem o Fluxo de pagamento aplicados, plano no formato antigo, unidades do catálogo sem
  grupo e taxa de desconto vazia, em Viabilidade; região não escolhida e as fontes do apelo que
  faltam (Anúncios, População e Mercado), em Análise de mercado. As divergências da Reconciliação
  do Fluxo de Caixa também acendem a etapa do assunto delas: as de custo (categoria repetida,
  imposto zerado, permuta física), em Custos; as de vendas (absorção, estoque, plano de pagamento, carteira,
  repasse), em Viabilidade; as do funding, em Funding; e as de erro da reconciliação do próprio
  cálculo, em Resultados.
- **Sem sinal (a fazer)** — a etapa ainda não começou (sem tipologia, sem custo com valor, sem
  grupo, sem cenário salvo, análise de mercado nunca rodada) ou algum dado dela não pôde ser lido.

O sinal acompanha o que é gravado: aplicar a Absorção de um grupo e salvar apaga aquela pendência
na hora, sem recarregar a página. O que se grava fora do cálculo — documentos do data room,
cenários salvos e a análise de mercado — é relido ao sair da página onde aconteceu.

Links antigos continuam abrindo a página certa: `…/obra` abre Custos, `…/fluxo` abre Resultados,
`…/fluxo/proforma` e `…/resultados/proforma` abrem a Proforma, no Resumo, qualquer outra sub-aba de Resultados abre o
Fluxo de Caixa, e um endereço de página que não existe mais (como `…/apelo`) abre o Resumo.

### Faixa de indicadores

Entre o nome do estudo e a barra de etapas, em todas as páginas, quatro cartões iguais mostram como o
estudo está: **Resultado final**, **Margem líquida**, **TIR** e **Exposição máxima**. No computador a
faixa fica parada enquanto o conteúdo rola; em telas de até 900 px ela rola com a página, e no celular os
cartões ficam em duas linhas de dois.

Os números são os da Proforma, **antes do funding**, e mostram o que está **salvo**: mudam
ao salvar, sem recarregar. O que ainda está sendo digitado (por exemplo, uma operação aberta
na janela do Funding) não entra. Como em todo cartão de indicador, os valores em R$ saem sem centavos e os
percentuais com uma casa. Número que não existe aparece como "—", nunca como zero, e o motivo aparece ao
passar o mouse: uma leitura do estudo que falhou, um estudo ainda sem receita (sem base para a margem) ou
um fluxo que não permite calcular a TIR.

### Resumo

A página de leitura do estudo, em três abas. Abrir um estudo Avançado cai na primeira.

**Proforma.** A tabela de resultado, com a mesma hierarquia de linhas do Preliminar: as séries mensais
somadas, com os custos itemizados pelo nome dado em Custos e agrupados em blocos. A coluna R$ sai em
inteiros. A permuta física, quando existe, aparece numa linha acima da tabela. Nenhum resultado dela
recebe funding; o serviço da dívida é só uma linha informativa. Ver [Fórmulas](formulas).

**Indicadores.** De cima para baixo:

1. **Seis cartões**, com o que a faixa de indicadores não mostra: **VGV potencial** (todas as unidades a
   preço de tabela, inclusive as permutadas), **VPL**, **Payback**, **ROI** (o Resultado sobre o custo
   total), **Preço médio/m²** (o VGV potencial dividido pela área privativa) e **Área privativa**. São
   **antes do funding**. Número que não existe aparece como **—**, com o motivo ao passar o mouse.
2. **Fluxo de caixa acumulado** e, abaixo, **Fluxo de caixa mensal**, os dois na largura inteira e
   alinhados: a série é o Fluxo de Caixa Livre, antes do funding. Em tela estreita cada gráfico rola de
   lado, dentro do cartão.
3. **Indicadores e benchmark**, numa linha: Resultado final, Margem líquida, ROI e Obras / VGV do
   incorporador. Cada um tem uma barra na escala do [benchmark](benchmarks), com a marca da referência, e
   a situação por extenso (dentro, perto, abaixo ou acima da referência). Resultado final e Margem não
   repetem o número, que está na faixa. Indicador sem benchmark cadastrado diz **Sem referência**, sem
   barra.
4. **Composição dos custos**, em anel, com o seletor "Ver por" grupo, ao lado de **quatro cartões**, que
   levam à etapa onde o número se edita: **Terreno** (o custo e a parte dele no custo total), **Obra** (o
   custo, a duração e o mês de término), **Vendas** (as unidades alocadas nos grupos de Receitas e o preço
   médio por m²) e **Funding** (o total captado de terceiros e o número de fontes).

**Pendências.** O quadro **O que falta em cada etapa**: as oito etapas da barra, cada uma com o estado
(Concluída, Pendente ou A fazer) e a primeira pendência por extenso. O nome da aba leva o total, o mesmo
número que a barra de etapas soma. Clicar numa linha abre a etapa e, quando a pendência mora numa
sub-aba, a sub-aba. Sem nenhuma pendência, uma frase diz isso; se ainda há etapa "A fazer", a frase diz
isso também.

O Resumo mostra o que está salvo e acompanha o que é gravado nas outras páginas. Se as operações de
funding não puderem ser lidas, um aviso diz isso, porque são elas que podem alongar o prazo do fluxo. Se
faltar uma leitura essencial, o aviso diz qual e traz **Tentar de novo**, e nenhum número aparece.

Nas tabelas de preenchimento (Tipologias, Cronograma, Custos e Receitas), número e título aparecem
sempre inteiros, e a tabela ocupa a largura do cartão: a coluna do nome fica com o espaço que sobra.
Um nome muito longo pode aparecer em parte no campo; o nome inteiro surge ao parar o cursor sobre ele.
Em tela estreita a coluna do nome encolhe primeiro, e só depois a tabela rola de lado, dentro do
cartão.

### Empreendimento

| Sub-aba | O que se informa |
|---|---|
| **Informações** | A página para ver o estudo: as imagens, os dados gerais e os projetos e links. Ver [Informações](#informações). |
| **Cronograma** | No cartão, de cima para baixo: a **Data de início do projeto** e a caixa **Este empreendimento tem Pré-lançamento**; o **Gantt do cronograma**; e as fases — Planejamento, Pré-lançamento, Lançamento, Obra e Pós-obras, mais as fases que você acrescentar — cada uma com início e duração em meses. A duração de uma fase mudada na tabela aparece no Gantt na hora, antes de salvar; nome de fase muito longo sai nele com reticências, e inteiro ao parar o mouse; tudo isso é gravado em **Salvar alterações**. Acrescentar e remover fase grava na hora. Os campos que o app calcula sozinho mostram um cadeado. As fases são o calendário sobre o qual custos e vendas se distribuem. |
| **Tipologias** | O catálogo de unidades: nome, tipo de unidade (apartamento, cobertura, loja ou outro), área privativa, dormitórios, vagas e unidades, com a área total calculada. No Loteamento não há as colunas de tipo, dormitórios e vagas. Os preços ficam em Viabilidade → Receitas. |

#### Informações

De cima para baixo:

- **Imagens do projeto**: as imagens de todas as seções do Data room numa faixa que rola de lado, a
  imagem principal primeiro. Clicar numa imagem a amplia, com o botão **Baixar**. Imagem que não carrega
  aparece com o nome e o aviso de indisponível. Sem imagem, a página diz isso e oferece o atalho para o
  Data room.
- **Dados gerais**: os campos **Nome**, **Matrícula**, **UF** e **Descrição**, que gravam
  em **Salvar alterações**; e, só para leitura, o tipo, o terreno, os coeficientes (Incorporação), as unidades e a área privativa (do catálogo de Tipologias), o
  início do projeto, o lançamento e a entrega, que é o fim da obra (do Cronograma). Dado que o estudo não
  tem aparece como "—". Quem só lê o estudo vê os campos como texto. O dado
  **Terreno** diz se ele é **Real** ou **Digitado**. Do digitado aparecem nome, cidade e área; do real, os imóveis vinculados, a
  área somada e a cidade que está no cadastro de cada imóvel.
- **Alterar terreno**: o botão abre os campos do terreno (nome, cidade, área e, na
  Incorporação, coeficientes). Com o terreno vindo do módulo imobiliário, abre a escolha dos imóveis, só em
  Rascunho, e os coeficientes da Incorporação. Os valores digitados aparecem nos dados
  gerais com a marca **(por salvar)** até a gravação. Com o terreno do módulo imobiliário, o cartão
  **Imóveis vinculados** mostra, de cada imóvel, o nome, a área, o endereço, a cidade, a UF e, do lote, os
  coeficientes, o gabarito, a UOS e o uso, com o atalho **Ver em Terrenos**; no fim, a soma das áreas. Cada
  imóvel, vinculado ou ainda por escolher, traz a **situação** (Livre, Em estudo, Comprometido ou Usado) e os
  **outros estudos** que o citam. É aviso: não impede a escolha. Os
  avisos e os botões são os das [Premissas do Preliminar](preliminar): **Refazer soma** e **Atualizar do
  terreno**.
- **Projetos e links**: os arquivos e os links das seções Projeto e Comercial do Data room que não são
  imagens da faixa, com **Abrir** ou **Baixar**, inclusive os arquivos das fontes do Apelo Comercial. Se a
  releitura da lista falhar, a página mantém a anterior, com um aviso e **Tentar de novo**. Arquivo e link se acrescentam e removem só no Data room.

O lápis do cabeçalho também renomeia o estudo e grava na hora; o nome que já estava digitado em Informações
e por salvar é descartado.

#### Data room

A sub-aba **Data room** guarda os documentos do estudo em cinco seções: **Terreno**, **Jurídico**,
**Projeto**, **Comercial** e **Financeiro**. Em cada uma você põe quantos arquivos e links quiser, cada
um com o seu nome.

- O botão **+**, na linha do título de cada seção, abre uma janela com a escolha entre **Arquivo** e **Link**. O arquivo pode ser PDF,
  imagem (PNG, JPG ou WebP), Word, Excel ou PowerPoint, com até 25 MB; o nome vem do arquivo e você
  pode trocar. O link precisa ser um endereço completo, começando com `http://` ou `https://`; só números não são um endereço. O nome é
  obrigatório e vai até 120 caracteres.
- Cada item mostra o ícone do tipo, o nome, o tipo e a data em que entrou. PDF, imagem e link têm
  **Abrir**, em outra aba do navegador; todo arquivo tem **Baixar**.
- O lápis muda o **nome** e a **seção**. Para trocar o arquivo ou o endereço, remova o item e adicione
  outro. A lixeira **remove**, depois de confirmar.
- A estrela marca uma imagem como a **imagem principal** do estudo, que aparece em Informações
  e no Painel. Só existe uma: marcar outra desmarca a anterior, que continua no Data room.

Tudo isso grava na hora, com um aviso. Se a gravação falhar, a janela continua aberta, com o motivo e o
que você preencheu.

Arquivos anexados como imagem principal, render ou planta em versões anteriores aparecem aqui também. Documento
guardado sem seção fica em **Projeto**, com o nome do arquivo. As fontes do Apelo Comercial aparecem em
**Comercial**, ou em **Outros** quando o tipo é outro ou não foi informado, só para leitura: elas se anexam e removem em
**Análise de mercado › Fontes do apelo**. A seção Outros só aparece
quando há alguma, ou quando essas fontes não carregaram.

**Projeto** mostra o que a etapa Empreendimento cobra: a **imagem principal**, em qualquer seção, e um
**documento de projeto**, que é qualquer outro arquivo ou link da seção Projeto. As demais seções não
cobram nada.

Um arquivo pode deixar de estar disponível, porque a plataforma apaga os anexos do app depois de um
prazo, contado de quando o arquivo foi gravado: 90 dias, se o administrador da instância não mudar em
**Admin → Instaláveis → Apps → Viabilidade → Arquivos**. O item continua na lista, com o aviso
**Arquivo indisponível**, até alguém o remover. Links não vencem. O aviso **Não abriu agora** é outra
coisa: o arquivo continua guardado, e recarregar a página tenta de novo.

Adicionar, editar e remover seguem a permissão de editar o estudo. Quem só lê vê a lista, abre e baixa.
Se uma das fontes não carregar, a tela avisa que pode faltar documento, e o que depende dela aparece
como "não verificado", e não como pendente. O acesso do Data room para avaliadores externos ainda não existe.

#### Loteamento no Avançado

O Avançado serve os dois tipos de empreendimento, e no Loteamento quatro coisas mudam:

- **Tipologia é lote.** A tipologia nova de um estudo Loteamento nasce com o tipo de unidade **lote**; a área privativa é a área de cada lote, e a quantidade é o número de lotes.
- **Infraestrutura é a Construção.** Não há categoria própria de infraestrutura: o custo dela entra na linha **Construção** do grupo Obras, a mesma linha semeada da Incorporação (no Preliminar ela se chama Infraestrutura).
- **Terreno em R$/m².** A linha de custo nova de um estudo Loteamento nasce em **R$/m² do terreno**, sobre a área do terreno informada em Informações; é a unidade natural do **Preço** do terreno.
- **Sem cascata de áreas.** O Avançado não tem a cascata do Preliminar (poligonal, APP, áreas públicas e privadas, até a ALV) e não confere a soma da área dos lotes contra a ALV: essa consistência fica com quem cadastra as tipologias.

### Custos

Cinco sub-abas, uma por grupo: **Terreno**, **Obras**, **Diretos**, **Indiretos** e **Financeiro**.
Cada linha de custo tem uma **categoria** — no Terreno, o preço e o registro; nas Obras, construção,
outorga, decoração, gestão da obra e contingência; nos Diretos, marketing e publicidade, corretagem
de vendas, projetos, licenças e aprovações e manutenção pós-obra (que já nasce ancorada no
evento Pós-obras: escolher a categoria substitui o início que a linha já tinha); nos Indiretos, marketing global, stand de vendas e
gestão; no Financeiro, juros de financiamento, taxas bancárias, estruturação de dívida e
investidores; e em todo grupo a categoria **Outro**. Só o Terreno tem a coluna **Subcategoria**:
para o preço, à vista, parcelado, permuta física ou permuta financeira; para Outro, o texto de
**Descreva…**. O orçamento é lançado na unidade escolhida (R$, R$/m² privativo, R$/m² de terreno, %
do VGV, % da receita, % da obra, % do recebido ou % da construção) e a **distribuição no tempo** diz o início (uma fase do
cronograma, ou **Customizado** para um mês), a duração e a forma — **Linear** ou uma **curva** do
catálogo do Painel (aba **Curvas**), que reparte o valor pelos meses. O preço do terreno pode, em
vez disso, acompanhar a receita das vendas: **Unit Delivery** o distribui na proporção da receita
que entra em caixa (sinal, parcelas e repasse) e **Sales Revenue** na proporção do VGV vendido pela
curva de absorção; três linhas não escolhem — a corretagem sai no mês da venda, a permuta física na
entrega das unidades e a permuta financeira conforme a receita entra. Abaixo da tabela, cada sub-aba
mostra o cartão **Consolidado** do grupo (por exemplo, "Consolidado — Obras"), só de leitura: o **total do grupo**, a fração que ele
representa do **custo total** do estudo, o **custo do grupo sobre o VGV** (o VGV potencial) e o **R$ por m²
privativo**. As frações das cinco sub-abas somam 100%, porque todas usam o custo dos cinco grupos como
base; sem custo lançado, sem VGV ou sem área privativa, o número que depende dessa base aparece como
traço. Mudar o orçamento de uma linha atualiza o cartão na hora e, depois de salvo, a **faixa de
indicadores** do topo. Nas Obras, o **Avanço da obra** fica ao lado do consolidado (embaixo, em tela
estreita), com os gráficos **Custo mensal da obra (R$ milhões)** e **Desembolso acumulado (R$ milhões)**;
a tabela logo abaixo deles segue em reais. A caixa **Incluir Gestão da obra** soma essa linha aos dois gráficos:
as colunas saem empilhadas ou, se houver valor negativo, como um estorno, lado a lado.

As unidades em % diferem na base. **% do VGV** incide sobre o VGV **vendável** — o VGV potencial
menos as unidades da permuta física, que são entregues e não vendidas —, e a **corretagem** de vendas
usa sempre essa mesma base: não existe controle para cobrá-la também sobre a permuta física.
**% da receita** é o VGV vendável (sem as unidades da permuta física) líquido do imposto, sem juros; **% do
recebido** é o que de fato entra em caixa, com os juros de tabela — oferecido no marketing, na
manutenção pós-obra, no marketing global, na gestão e no Outro dos custos diretos e indiretos. **% da obra** é o grupo Obras inteiro, outorga
e contingência inclusas; **% da construção** é só construção, decoração e gestão da obra — oferecido
em Projetos, que também aceita **% do VGV**. As bases estão em [Fórmulas](formulas).

O **imposto sobre a receita** tem dois regimes, escolhidos na sub-aba Financeiro dos Custos, no
campo **Imposto sobre a receita**: o **Imposto padrão do estudo** (a mesma alíquota que o Preliminar
usa fora do RET, 7% por padrão) ou o **RET** (patrimônio de afetação, 4% por padrão). Ao lado vem a
alíquota do regime escolhido, de 0 a 100%; trocar de regime não apaga a alíquota do outro.
**Salvar alterações** grava o que mudou nas duas: uma alíquota fora da faixa não é gravada, e quando ela é
a do regime que não está à vista um aviso abaixo diz qual corrigir. O fluxo sempre deduz a alíquota do regime escolhido da receita recebida,
mês a mês. A unidade da permuta física não gera recebido, então não paga imposto; a permuta
financeira não reduz a base do imposto, porque a incorporadora recebe tudo e paga ao terrenista a
parte dele. Com alíquota zero no regime escolhido, o fluxo sai sem imposto e a reconciliação avisa.

Três linhas são **semeadas** no estudo novo: ao abrir um estudo editável que ainda não tem nenhuma linha de
custo, a aba Custos cria o **Preço** no Terreno,
a **Construção** nas Obras e a **Corretagem de vendas** nos Diretos (em % do VGV). Cada uma é criada uma
única vez por estudo, mesmo que o estudo seja aberto em duas abas ao mesmo tempo. Depois de criadas são
linhas comuns, que se editam como as outras, e a que for removida não volta. Estudo que já tem alguma linha
de custo não recebe nenhuma: abrir Custos não grava nada nele. Uma segunda linha de Preço com subcategoria (a permuta
física ou financeira) continua sendo uma linha nova.

A **permuta física** aponta uma tipologia do catálogo e a quantidade entregue, e essas unidades
saem das que já estão **alocadas** em Viabilidade → Receitas — não se somam a elas. O saldo de uma
tipologia para alocar é o catálogo menos o alocado, e o catálogo não pode ser reduzido abaixo do
alocado nem abaixo da quantidade permutada. A quantidade permutada não pode passar do alocado: nem ao gravar a permuta, nem depois, ao
reduzir ou excluir uma alocação ou um grupo de Receitas. Com um catálogo de 200 unidades e 20
permutadas, alocam-se as 200 em Receitas: o VGV total conta as 200, o VGV da permuta física as 20 e
o VGV vendável as 180. Em Viabilidade → Receitas, o rodapé de cada Grupo que tem unidades em
permuta mostra o **alocado**, o que vai **em permuta física** (com o VGV), o que fica **à venda** e o
**VGV à venda**, e a célula de unidades da alocação diz quantas estão **em permuta**; a reserva segue a ordem dos Grupos e é a mesma que o fluxo de caixa usa. Se os Custos do estudo não
puderem ser lidos ao abrir a aba, um aviso no topo diz que a permuta física não está descontada dos
Grupos, e o rodapé mostra só o VGV do Grupo. Com o filtro
por Grupo do Fluxo de Caixa e dos Cenários, cada Grupo leva só a permuta que a reserva do estudo
inteiro pôs nele, e a soma dos Grupos filtrados fecha com o estudo inteiro. Enquanto sobrar catálogo sem alocar, a reconciliação e a aba Tipologias
avisam a tipologia com unidades ainda não alocadas; permuta acima do alocado é erro na
reconciliação.

### Viabilidade

| Sub-aba | O que se informa |
|---|---|
| **Receitas** | A **absorção de vendas** — quanto do estoque se vende em cada mês, em percentual acumulado, a partir de uma curva que pode ser substituída — e o **fluxo de pagamento** de cada safra de vendas: **Sinal**, **Nº parcelas**, o que é pago **Ao longo da obra**, o **Desconto**, o **Resíduo sem prazo** (o que o parcelamento ao longo da obra não alcança: caixa imediato, o padrão, ou rolando para o repasse) e o **Saldo de chaves** — o que restar após entrada e parcelamento, dividido entre o **Repasse bancário** (% do saldo, pago de uma vez no 1º mês após o fim da obra) e a **carteira própria** (o restante, financiado direto ao comprador em **Nº parcelas** mensais após uma **Carência (meses)** contada da entrega). |
| **Financeiro** | Os parâmetros financeiros do estudo: a **Taxa de desconto p/ VP** (usada no VPL; `0` é uma taxa válida e não desconta nada, de modo que o VPL iguala a soma do fluxo; estudo sem taxa gravada usa 12% a.a.) e os **Juros de tabela** padrão aplicados às parcelas. A alíquota do **Imposto (se não RET)** aparece aqui só para leitura; ela é editada em Custos › Financeiro e é a que o fluxo deduz da receita quando o regime é o imposto padrão. Os campos são gravados em **Salvar alterações**. |

Cada **Grupo** é um cartão com o nome, as unidades alocadas, o VGV e a tabela de tipologias. O nome e as
alocações (tipologia, unidades e preço) são gravados em **Salvar alterações**; criar e remover grupo ou
tipologia grava na hora. Trocar a tipologia de uma linha traz o preço por m² da tipologia escolhida, e o preço digitado depois da troca vale.
Levar unidades de um Grupo para outro, ou diminuir a tipologia, a alocação e a permuta física juntas, pode ser salvo
de uma vez, em qualquer ordem.

No topo do cartão ficam dois botões, cada um com uma bolinha: **vermelha** enquanto a janela nunca foi
aplicada naquele Grupo, **verde** depois. Parar o cursor sobre o botão mostra o mesmo estado em texto. As
janelas gravam no **Aplicar** delas, na hora, e não mexem no que está pendente em Salvar alterações; quem só
lê o estudo as abre sem poder aplicar.

- **Absorção de Vendas** — o mês em que as vendas começam e por quantos meses, o percentual de cada
  período, o acumulado, as vendas por mês e a correção de estoque. Ela avisa quando a absorção ainda não foi
  aplicada, quando as vendas são distribuídas por igual em toda a janela, quando o Grupo tem uma curva
  própria que a janela não sabe desenhar e quando há percentual de Pré-lançamento gravado sem essa fase no
  Cronograma (ele não entra nas vendas).
- **Fluxo de Pagamento** — os campos da entrada, do parcelamento e do saldo de chaves, com os juros de tabela
  do estudo. Ela avisa quando o plano ainda não foi aplicado ou está num formato antigo. Quando o plano tem
  algo que esses campos não mostram, a janela abre com **Plano gravado**: a divisão do preço e o que cada
  parte carrega, num plano gravado de fora desta janela, e as parcelas que não são mensais. Parcela
  trimestral, semestral ou anual vence a cada intervalo, contado do início da obra quando é **ao longo da
  obra** e da venda quando não é, e continua assim depois de aplicar o plano. Num plano que já tinha sido
  aplicado como mensal, ela é mensal; a janela mostra **Mensal** na parcela ao longo da obra e, na outra,
  diz que ela está gravada como trimestral, semestral ou anual e só a primeira espera esse intervalo.
  Aplicar um plano em formato antigo sem mudar nada mantém os meses em que o dinheiro entra; a exceção é a
  venda feita depois da obra, que passa a ser paga à vista.

Um Grupo sem absorção ou sem fluxo de pagamento aplicado conta como pendência da etapa Viabilidade. Até lá
ele entra no cálculo com os valores iniciais: vendas por igual em toda a janela e o plano com que nasceu.

Depois do último Grupo, o **Resumo das vendas** soma todos eles, já com o que está digitado e ainda não foi
salvo (a faixa de indicadores mostra o salvo):

- as unidades vendidas em cada período — Pré-lançamento, quando o Cronograma tem a fase, Lançamento, Obra e
  Pós-obra, os 12 meses depois da entrega —, em quantidade e percentual, o total vendido e, se houver, as
  unidades do catálogo **Sem alocar**. Unidade em permuta física não conta como vendida;
- como os compradores pagam, em R$ e percentual do total recebido, juros incluídos: **Sinal e entrada**,
  **Parcelas** (com as da carteira própria), **Reforços** (parcelas trimestrais, semestrais ou anuais, que a
  janela não cria e só existem em planos gravados assim) e **Repasse**;
- o gráfico das unidades vendidas acumuladas, mês a mês, que termina no total vendido.

As unidades de cada período são arredondadas para inteiros de modo que a soma feche com o total.

A **Absorção de vendas** de cada Grupo distribui o percentual vendido em até quatro períodos que vêm
do Cronograma: **Pré-lançamento** (quando o estudo tem essa fase), **Lançamento**, **Durante a
obra** e **Pós-chaves** — este último é o que sobra para fechar 100% e é calculado sozinho; o
percentual gravado do Pós-chaves, inclusive num Grupo criado por API, é sempre esse valor derivado. Cada
período espalha o seu percentual por igual pelos meses que tem. O Pós-chaves começa no mês seguinte
à entrega e dura **12 meses fixos**, em todos os Grupos — não há campo para alterar esse prazo, e ele
não depende da duração da fase Pós-obras do Cronograma, que é de custo. A venda feita depois da
entrega é recebida à vista com o plano de pagamento do Grupo já aplicado — exceto a parte da
**carteira própria**, quando o plano tem uma, que continua financiada.

### Funding

As operações que financiam o projeto, cada uma independente das outras: **Dívida** (ou capital de
giro), **Equity**, **Financiamento à produção** e **Antecipação de recebíveis**. Dívida e Equity pedem nome, valor, o início (uma
fase do cronograma ou um mês específico) e a taxa ou o retorno — o Equity pode ser remunerado como
percentual do resultado final ou como permuta financeira sobre a receita líquida. O Financiamento à
produção não tem valor nem início digitados: a janela vem do Cronograma e o principal, da base
financiável; é a única operação que liga e desliga, por um interruptor. A Antecipação de recebíveis cede, num
mês escolhido, um percentual do que as vendas já feitas ainda vão pagar, e recebe à vista o valor
presente dessas parcelas à taxa de desconto. A página tem três abas:
**Operações** (quatro indicadores, a tabela das operações e, ao clicar numa linha, o cartão dela),
**Financiamento à produção** (o formulário dele, com o liga/desliga, os indicadores e o gráfico) e
**Estrutura de capital** (os totais, a visão do investidor, o retorno por parte e as camadas por
senioridade). **Nova operação** e **Editar** abrem a janela com etapas onde a operação é criada ou editada. As regras de cada tipo estão em
[Funding](funding).

**Visão do investidor.** Três indicadores, todos do projeto inteiro e sem valores em R$. **Equity Multiple** é o retorno total pago ao equity ÷ os aportes de equity (1,00× é empatar; **—** sem equity). **Yield a.a.** é o Fluxo de Caixa Livre médio por ano, do início do estudo ao último mês com fluxo livre, ÷ a exposição máxima: o app não modela o capital próprio do incorporador, então o denominador é o caixa que o projeto de fato precisou (**—** quando o acumulado nunca fica negativo). **LTV** é o principal liberado de cada dívida ÷ o VGV potencial, uma linha por dívida ou financiamento à produção (**—** sem dívida, ou quando o VGV potencial é zero). O filtro de fase do Fluxo de Caixa não muda os três.

### Resultados

A página abre direto no **Fluxo de Caixa**. De cima para baixo:

- **Cartões**, que não repetem os da faixa de indicadores. Com funding são seis: **Resultado**, **Exposição**, **VPL** e
  **Payback**, lidos na última linha da tabela, o caixa depois das despesas financeiras e do funding, e marcados **depois
  do funding**; e **Juros de clientes** e **Carteira máxima**, que não dependem dele. Sem funding são quatro: Resultado e
  Exposição seriam os mesmos da faixa. Com o filtro de uma fase são sempre seis, os daquela fase. O peso da Exposição, dos Juros de clientes e da Carteira máxima sobre a Receita
  Bruta e, quando há, o mês deles aparecem ao passar o mouse.
- **Saldo devedor em aberto**, um aviso que só aparece quando as operações chegam ao fim do prazo sem quitar: Resultado,
  VPL e Payback depois do funding não descontam essa dívida.
- A **tabela mensal ou anual** de todas as entradas e saídas, com as operações de funding dentro dela e o filtro por
  fase. Os valores em R$ saem inteiros; as porcentagens, com uma casa. Mês sem movimento, ou com menos de cinquenta
  centavos, fica em branco. O total é o valor exato arredondado, e por isso pode diferir em R$ 1 da soma das parcelas
  arredondadas.
- A **Reconciliação do estudo**, recolhida, com o resumo sempre à vista; ela se abre sozinha quando há divergência de
  erro.
- A tabela da **permuta física**, quando há permuta.

Na barra da tabela, **Recolher tudo** e **Expandir tudo** fecham e abrem os grupos; **CSV** e **PDF** exportam a tabela
na visão escolhida, com os mesmos números da tela; e **Dossiê do projeto** gera o PDF para o investidor. O endereço antigo com
sub-aba (`…/resultados/<qualquer coisa>`) abre a mesma página, menos o da Proforma, que abre o Resumo.

**Exposição máxima e payback.** A **exposição máxima** é o pior ponto do fluxo acumulado livre, com piso em zero: um projeto cujo acumulado fica sempre em zero ou acima mostra **0**, e o mês da exposição não aparece. O **payback** é o primeiro mês em que o acumulado volta a ser maior ou igual a zero depois de ter ficado negativo; sem trecho negativo, ou se o acumulado nunca se recupera, o app mostra **—**. As duas grandezas leem a mesma série, a do Fluxo de Caixa Acumulado livre; nos cartões de **Resultados**, a mesma regra é aplicada ao Fluxo de Caixa Acumulado depois do funding, e o cartão diz **Exposição depois do funding**.

**Antes e depois do funding.** Resultado, Margem, ROI, TIR, VPL, Payback e Exposição máxima do estudo, onde cada tela os mostra, são **antes do funding** na faixa de indicadores, no Resumo, no Painel de estudos, nos Cenários e no dossiê. O **depois do funding** aparece em Resultados (e no CSV e no PDF dela), na página Funding, no cartão do fluxo de caixa dos Cenários e na seção de funding do dossiê, sempre com o aviso. Uma operação que termina devendo deixa o caixa mais alto do que o projeto gerou: por isso o **Saldo devedor em aberto** (a soma do que as operações ainda devem no último mês) aparece ao lado do resultado depois do funding.

A **carteira de clientes** é o saldo a receber das vendas já contratadas, somado safra a safra
(cada mês de venda decai isolado, com a sua taxa e o seu principal): ela sobe com as parcelas da
tabela e o saldo a repassar e zera no último vencimento de cada safra; o pico é a **carteira
máxima**. A exceção é a tabela mensal de prazo fixo cuja 1ª parcela vence dois ou mais meses depois da venda (a
parcela trimestral, semestral ou anual de um plano aplicado como mensal, por exemplo) com juros: a parcela não paga os juros desses meses de
carência, o saldo deles fica na carteira — e entra na carteira máxima — no mês do último vencimento,
e a reconciliação acusa que a carteira não zera. Quando o plano paga a 1ª parcela no próprio mês da venda, essa parcela já abate a
carteira daquele mês: os juros dela são reconhecidos nesse mês e só a amortização sai do saldo. O
que entra em caixa é o mesmo; a carteira e a carteira máxima desses planos já descontam essa
parcela. Uma venda contratada depois do mês do repasse do Grupo (e antes da entrega) recebe o
repasse no próprio mês da venda, sem juros, como recebimento à vista (fora da série de repasse), e
a reconciliação avisa, porque o mês configurado não é o que o fluxo usa.

A **carteira própria** é a parte do saldo de chaves que não vai ao banco: a empresa fica com o
contrato e financia o comprador direto — o caso comum de loteamento, que costuma ter 0% de repasse
bancário e o saldo inteiro em 120 ou mais parcelas. Os juros de tabela do estudo correm do mês da
venda até o mês anterior ao 1º vencimento (que é o 1º mês após o fim da obra mais a carência), e
dali o saldo amortiza em parcelas iguais (tabela Price). Ela entra na carteira de clientes e na
carteira máxima, e não na série de repasse. Com carteira própria no plano, a venda contratada
**depois da entrega** também é financiada nessa parte, a partir do mês seguinte à venda; o
restante dela continua chegando à vista no mês da venda. Sem carteira própria (repasse bancário de
100%, o padrão), toda venda depois da entrega é recebida à vista. O **Resíduo sem prazo** "Rola
para o Repasse" rola só para a parte bancária: com repasse bancário de 0% não há repasse, e esse
resíduo é recebido à vista. Num plano gravado só como componentes (sem linhas de entrada e de
parcelamento), o destino do saldo de chaves não é editável no modal.

A **reconciliação** confere o fluxo contra regras que o cálculo deve respeitar: a venda bruta
contratada recomposta linha a linha, mês a mês, com o mesmo arredondamento do fluxo; os
componentes de pagamento somando 100% em cada safra; a carteira de cada componente zerando no
último vencimento; e a carteira dos componentes que amortizam nunca voltando a crescer — o saldo a
repassar fica fora desta última, porque capitaliza até o repasse, e a carteira própria e os
parcelamentos com 1º vencimento dois ou mais meses depois da venda (o parcelamento periódico do
legado) só entram nela a partir do 1º vencimento, porque até ali também capitalizam. Cada aviso aparece uma vez por
componente, na primeira safra em que acontece, e um aviso numa safra não esconde os das safras
seguintes. Ela também avisa o estudo **sem imposto declarado**: o regime escolhido com alíquota
zero deixa o resultado superestimado pela alíquota inteira.

### Comparar com a planilha EVI

Quem põe um estudo ao lado da planilha EVI Urbitá (aba **Incorp Individual**) encontra quatro
indicadores com definições diferentes das do app. Nenhum é defeito: o app usa as definições abaixo, e
a tabela traz o caminho para chegar ao número da planilha. A conversão do VPL e do Resultado está em
[Fórmulas da Proforma](formulas).

| Indicador | No app | Na planilha | Para comparar |
|---|---|---|---|
| **Resultado** | Desalavancado: não deduz os juros do financiamento à produção. A linha informativa **Serviço da dívida do funding** é o total das saídas de todas as operações de funding (principal, juros e retorno), não só os juros; o valor dos juros está no **Total de juros** do resumo do Financiamento à produção, na página Funding. | Deduz esses juros no Resultado. | Subtraia do Resultado do app o **Total de juros** do financiamento à produção. |
| **Exposição máxima** | O pior ponto do fluxo acumulado **livre** (desalavancado), com piso em zero, em todo o período — inclusive nos meses anteriores ao lançamento. | O pior ponto do caixa **alavancado**, só nos meses a partir do lançamento. | Na tabela mensal de Resultados, leia o menor valor da linha **Fluxo de Caixa Acumulado** (a última linha da tabela, depois do funding) a partir do mês do lançamento. Os KPIs e gráficos de fluxo livre não servem para esta comparação. |
| **VPL** | O início do planejamento é o mês de índice 0: o fluxo do mês de índice `i` é descontado `(1 + tm)^(i + 1)`. | A origem do tempo é o lançamento (mês 0). | Multiplique o VPL do app por `(1 + tm)^(n + 1)`, com `n` o número de meses entre o início do planejamento e o lançamento. A **TIR** não depende da origem. |
| **Séries mensais** | O VPL total e por linha, sem a série de FC descontado mês a mês. Não há um endividamento total consolidado de todas as operações de funding; para o financiamento à produção, o resumo da página Funding traz o **Pico do saldo devedor** e o mês em que ocorre. | **FC descontado** mês a mês e **Endividamento total**. | Para um estudo cuja única dívida é o financiamento à produção, leia o **Pico do saldo devedor** na página Funding; fora disso não há equivalente. |

Duas convenções do fluxo de recebíveis também diferem da versão mais recente da planilha, e o app
mantém as suas:

- **Juros do repasse.** O app capitaliza o saldo concentrado por `mês do pagamento − mês da venda`
  períodos: os juros começam no mês **seguinte** ao da venda. A planilha capitaliza um mês a mais, e já
  rende juros no próprio mês da venda. Um estudo com repasse a juros maior que zero recebe, no app,
  um mês de juros a menos do que na planilha.
- **Primeira parcela da tabela longa.** O app paga a primeira parcela no mês seguinte ao da venda; a
  planilha paga no mês da venda. O motor aceita a primeira parcela no mês da venda (`defasagemMeses`
  igual a `0` no componente de pagamento), que reproduz o valor e o mês do recebimento da planilha; a
  tela de Receitas não tem controle para isso. A carteira de clientes já abate essa parcela
  no mês da venda (ver acima).

### Cenários

Cenários simulados sobre o estudo real. No alto, os controles ficam à esquerda e o gráfico à direita,
com a mesma altura; no celular e em tela estreita, o gráfico fica abaixo dos controles.

- **Parâmetros do cenário:** três controles deslizantes — preço de venda, custo de obra e velocidade
  de vendas, em % —, cada um com o valor ao lado. Os limites vêm da faixa de sensibilidade dos
  benchmarks (passo de 1%) e os três começam em 0. **Zerar** leva os três de volta a 0. Quem pode
  escrever dá um nome e usa **Salvar cenário**, uma ação própria: grava só o cenário, e não o
  estudo.
- **Gráfico:** **Fluxo acumulado — cenário real × cenário simulado (R$ milhões)**, as duas curvas em
  cores diferentes. O eixo vertical é fixo: ele cobre o fluxo acumulado da base e o de todas as
  posições dos três controles, então mover um controle move a curva, não a escala. Abaixo do gráfico
  ficam os marcos do cronograma.
- **Cenários salvos:** tabela com os três ajustes, **Resultado**, **Margem**, **TIR**, **VPL**,
  **Exposição** e **Payback** de cada linha. A primeira é o **Cenário real**, com os mesmos números da
  faixa de indicadores do topo; a segunda é a **Simulação atual**, que acompanha os controles; depois
  vêm os cenários salvos. Quando os controles saem de 0%, a Simulação atual mostra embaixo de cada
  número a variação relativa ao real (em % do valor, também na Margem e na TIR), em verde quando melhora e em vermelho quando piora, pelo sentido do
  indicador: exposição maior é piora, e o payback varia em meses. Quando o cenário real não tem
  exposição (exposição máxima 0), a variação da exposição aparece como **n/d**; o mesmo vale
  para a TIR e o payback que só um dos dois cenários tem. Um número que não
  existe aparece como "—", com o motivo ao passar o cursor; um estudo sem data de início mostra o
  payback como mês relativo (M+20). O botão **Carregar** leva os ajustes do cenário para os controles
  (não grava nada, e vale também para quem só lê); o de excluir remove o cenário e só aparece para
  quem pode escrever.
- **Fluxo de caixa do cenário:** no fim da página, a tabela completa do fluxo do cenário, com os
  mesmos controles do Fluxo de Caixa, num cartão **recolhido** ao abrir a página. O filtro de fase vale só
  para essa tabela: os indicadores e o gráfico são sempre do estudo inteiro. **Mostrar o fluxo do
  cenário** abre o cartão. A tabela é **depois do funding**; quando o cenário termina com saldo
  devedor em aberto, um aviso no alto do cartão diz o valor.

A faixa de indicadores do topo continua mostrando o estudo salvo, e não a simulação. O gráfico e a
tabela **Cenários salvos** são antes do funding, como os números do topo: um cenário que perde
dinheiro mostra o prejuízo, mesmo quando uma operação de funding cobre o caixa. Os cenários ficam
salvos no estudo.

A **velocidade de vendas** encolhe ou alonga a curva de vendas de cada receita sem mudar a forma
dela nem o mês da primeira venda: com velocidade **+v**, vende-se `(1 + v)` vezes mais por mês e o
prazo de vendas vira `prazo ÷ (1 + v)`. Uma curva de 10 meses a 10% ao mês vira, com +50%, 6,7 meses
a 15% ao mês; com −50%, 20 meses a 5% ao mês. As unidades vendidas e o valor contratado são os
mesmos; muda quando o dinheiro entra (e, com ele, juros de carteira, repasse e corretagem, que
acompanham as vendas). Alongada, a venda pode passar do fim da janela de vendas do Cronograma: no
cenário ela continua valendo, e o fluxo se estende até a última venda. A velocidade aceita de −90%
(prazo dez vezes maior) a +500%.

O botão **Gerar otimista, base e pessimista** cria de uma vez os três cenários clássicos. Ele abre
um diálogo com os três já preenchidos, editáveis antes de salvar:

| Cenário | Preço de venda | Custo de obra | Velocidade de vendas |
|---|---|---|---|
| Otimista | limite de alta da faixa de preço | limite de queda da faixa de custo | limite de alta da faixa de velocidade |
| Base | 0% | 0% | 0% |
| Pessimista | limite de queda da faixa de preço | limite de alta da faixa de custo | limite de queda da faixa de velocidade |

As faixas são as dos benchmarks de sensibilidade de preço, de custo de obra e de velocidade (as
mesmas que limitam os controles); sem benchmark configurado, ±15%. O Base reproduz o estudo real. **Salvar os três**
grava os três como cenários comuns, que podem ser removidos como qualquer outro. Se um deles falhar,
o diálogo continua aberto só com os que faltam e o botão passa a dizer **Salvar os que faltam**:
tentar de novo não regrava os que a tela recebeu como gravados. Se a conexão cair depois de o
servidor gravar e antes de a resposta chegar, a tela não tem como saber, e esse cenário pode
aparecer em dobro — confira a lista antes de tentar de novo. Enquanto uma gravação está em andamento, **Salvar
cenário** e **Gerar otimista, base e pessimista** ficam desabilitados.

Salvar, gerar e remover cenário seguem a régua de escrita do estudo — `editor` em Rascunho e Em
análise, só `aprovador` em Aprovado, Reprovado e Arquivado; para quem não pode, a simulação e a
tabela continuam disponíveis, sem os botões **Salvar cenário**, **Gerar otimista, base e
pessimista** e **Excluir**.

### Análise de mercado

**Análise de mercado** abre com uma frase de leitura (preço do projeto por m², a diferença para o
mercado da região e a nota do apelo) e traz **Projeto × mercado** (preço de venda e custo de obra
por m², velocidade de vendas) ao lado dos **Sinais de risco**; o **Apelo comercial** (a nota geral
e a de cada fator, com **Recalcular**) ao lado das **Fontes do apelo** (com **Adicionar fonte**); os
**Indicadores macro** (IPCA, Selic, INCC e o Focus) e o que foi **Coletado sobre a região**. O lado
"projeto" é derivado do próprio estudo (ver [Análise de Mercado](analise-mercado)). O Avançado não
tem página própria para o Apelo: ele mora dentro desta (ver [Apelo Comercial (IA)](apelo-comercial)).

## Instruções para não humanos

As rotas com `/estudos/:id/` exigem membro do estudo — ou `admin` do app —, e as de escrita seguem
a alçada do estudo (ver [Permissões e ciclo de vida](permissoes)). O catálogo de curvas é global: `GET` para qualquer
usuário do app, escrita e `semear` só para o `admin` do app.

| Recurso | Rotas |
|---|---|
| Cronograma e fases | `GET`/`PATCH /estudos/:id/avancado/cronograma` · `GET`/`POST /estudos/:id/avancado/fases` · `PATCH /estudos/:id/avancado/fases/:fid` · `PATCH …/fases/:fid/remover` · alocações: `POST /estudos/:id/avancado/fases/:fid/alocacoes`, `PATCH …/alocacoes/:aid`, `PATCH …/alocacoes/:aid/remover` |
| Tipologias | `GET`/`POST /estudos/:id/avancado/tipologias` · `PATCH /estudos/:id/avancado/tipologias/:tid` · `PATCH …/:tid/remover` |
| Receitas | `GET /estudos/:id/avancado/receitas` |
| Custos | `GET`/`POST /estudos/:id/avancado/custos` · `PATCH /estudos/:id/avancado/custos/:cid` · `PATCH …/:cid/remover` |
| Parâmetros financeiros | `GET`/`PATCH /estudos/:id/avancado/parametros` |
| Funding | `GET`/`POST /estudos/:id/avancado/funding` · `PATCH /estudos/:id/avancado/funding/:oid` · `PATCH …/:oid/remover` |
| Cenários | `GET`/`POST /estudos/:id/avancado/cenarios` · `PATCH /estudos/:id/avancado/cenarios/:cid` · `PATCH …/:cid/remover` |
| Curvas (catálogo do app) | `GET`/`POST /avancado/curvas` · `PATCH`/`DELETE /avancado/curvas/:cid` · `POST /avancado/curvas/semear` |
| Data room e anexos do empreendimento | `GET`/`POST /estudos/:id/empreendimento/documentos` · `PATCH …/documentos/:docId` · `PATCH …/documentos/:docId/remover` |

O `POST /estudos/:id/avancado/custos` com `"semeadura": true` no corpo é idempotente para as três
linhas semeadas: com `categoria` `Preço` em `terreno`, `Construção` em `obra` ou `Corretagem de
vendas` em `diretos`, **sem** `subcategoria` (ausente, vazia ou só com espaços), e o estudo já tendo
uma linha assim, a rota devolve a existente (`200`, a de menor `id`) em vez de criar outra; a criação
de verdade responde `201`. É o que a aba Custos manda ao semear. Sem `"semeadura": true`, ou com
qualquer outra combinação — inclusive a mesma categoria com subcategoria —, a rota cria sempre.

Numa linha de custo **ancorada** — a uma fase do cronograma (`fase_ancora_id`) ou a um evento
(`cronograma_evento` diferente de `customizado`) —, início e duração são calculados pela âncora. Um
`PATCH …/custos/:cid` que envie `inicio_mes` ou `duracao_meses` sem trazer a âncora recebe **422**
`CAMPO_TRAVADO` e nada é gravado; com a âncora no corpo, os dois são recalculados a partir dela e os
valores enviados são ignorados. Para editar à mão, solte a âncora antes (`fase_ancora_id: null` ou
`cronograma_evento: "customizado"`). Remover uma fase (`PATCH …/fases/:fid/remover`) solta as linhas de
custo e as operações de Funding presas a ela: elas passam a `customizado` com o início (e, no custo, a
duração) que já tinham, e a resposta traz `linhas_soltas` e `operacoes_soltas` com quantas foram soltas.

**Estudo Avançado criado só pela API nasce sem as três linhas semeadas.** Quem as cria é a aba
Custos, ao abrir um estudo editável sem nenhuma linha de custo; o servidor não as semeia no `POST /estudos`. Um cliente de API
que crie o estudo e calcule sem abrir a tela precisa criar as três antes, com o `POST
/estudos/:id/avancado/custos` acima e os mesmos corpos que a aba manda:

- `{"grupo": "terreno", "categoria": "Preço", "cronograma_evento": "customizado", "ordem": 0, "semeadura": true}`;
- `{"grupo": "obra", "categoria": "Construção", "cronograma_evento": "obra", "ordem": 0, "semeadura": true}` —
  o `cronograma_evento` `obra` é o que prende a Construção ao evento Obra; sem ele a linha nasce
  `customizado`, no mês 0 e com duração de 1 mês, o fluxo põe a obra inteira no início e a aba Custos mostra
  esse prazo, para editar;
- `{"grupo": "diretos", "categoria": "Corretagem de vendas", "orcamento_unidade": "pct_vgv", "cronograma_evento": "customizado", "ordem": 0, "semeadura": true}`.

Sem elas o fluxo sai sem custo de terreno, de construção e de corretagem, e nada acusa a falta.

O plano de pagamento de um grupo de receita (`fluxo_pagamento`) só gera juros de tabela, carteira de clientes e repasse
quando está no formato canônico, a lista `componentes`. Por isso a API o normaliza na escrita: o grupo novo nasce com
`componentes`, e um `PATCH …/fases/:fid` cujo `fluxo_pagamento` traga só `entrada` e `parcelas` é convertido para `componentes` com a
taxa de tabela do estudo (`juros_tabela_aa_padrao`). Quando `componentes` já vem no corpo, é gravado como veio.

Quando o `componentes` do corpo não bate com as linhas `entrada` e `parcelas` que vêm junto (por exemplo, componentes de 10%,
20% e 70% com entrada e parcelamento de 50% cada), o plano é gravado como veio e a resposta traz `espelho_divergente: true`;
nada é recusado. No modal **Fluxo de pagamento**, um plano assim aparece só para leitura: um aviso diz que o cálculo usa os
componentes gravados, as linhas de entrada, parcelamento e saldo de chaves ficam desabilitadas e **Aplicar** mantém o plano
como está, sem descartar componentes. Isso vale só para o plano gravado pela API com esse descompasso; um plano criado pela tela não é tratado assim, mesmo depois de o Cronograma mudar. Para editar um plano divergente, monte-o de novo pela API com linhas coerentes. As datas que vêm do Cronograma, o mês do repasse e o marco das parcelas ao longo da obra, não contam como descompasso: um plano cujos componentes tragam um mês de repasse ou um marco diferente do que o Cronograma dá segue editável, e **Aplicar** o regrava com as datas do Cronograma vigente.

**Criar um Avançado a partir de um Preliminar.** `POST /estudos/:id/derivar-avancado` gera um estudo
Avançado **novo**, pré-preenchido com o que o Preliminar já sabe, e deixa o Preliminar como está. Exige
editor do estudo de origem e nível `escrita` ou `admin` no app. A origem tem de ser um Preliminar de
`loteamento` ou `incorporacao`: um Avançado de origem recebe **422** `NIVEL_INVALIDO`, e um tipo
desconhecido, **422** `TIPO_INVALIDO`. O corpo é vazio; a resposta é **201** com `{ estudo, relatorio }`,
e o estudo nasce em `rascunho`, com o criador como editor, na mesma transação que grava o resto — se
qualquer passo falhar, nada fica gravado.

O que a rota leva:

- as colunas do estudo (menos as de permuta física, que não viajam), o catálogo de produtos, a análise
  de mercado, o resultado do apelo comercial (guardado, sem página no Avançado) e os imóveis
  vinculados, como na duplicação;
- **uma tipologia por produto** do catálogo efetivo (`apartamento` ou `loja` na Incorporação, `lote` no
  Loteamento), com a área por unidade em 2 casas. A área privativa aberta do Preliminar é só informação de
  referência: não vira área de tipologia e continua registrada nas Premissas do estudo;
- **um grupo de receita** com 100% das unidades e o plano de absorção e de pagamento com que um grupo
  novo nasce, mais o cronograma padrão do Avançado;
- as **linhas de Custos** equivalentes aos custos do Preliminar, com a unidade de cada uma: R$ para o
  valor fixo, **R$/m²** só quando a conta com a área do Avançado reproduz o valor do Preliminar ao
  centavo, e **percentual vivo** (`% do VGV`, `% das Obras`, `% da construção`) para os custos que o
  Preliminar guarda em percentual;
- a **permuta física** como linhas de Preço › Permuta física: por produto, as unidades declaradas no
  próprio produto; por área, a tipologia da família cuja conta de unidades inteiras deixa o menor
  resíduo, com o resíduo declarado;
- a **permuta financeira** como uma linha em R$ com a soma residencial e não residencial;
- o regime do imposto: RET com a alíquota do parâmetro do app para o estudo sujeito ao RET, imposto
  padrão do estudo nos demais.

O `relatorio` é a lista de `{ origem, destino, regra, nota?, alerta? }` que diz, em português, o que foi
levado e como — e **o que não foi ou mudou de valor**: cada diferença entre o VGV bruto do Preliminar e
o do Avançado (por arredondamento das áreas), cada custo percentual cuja base própria
do Avançado dá outro valor, cada permuta que não coube em unidades inteiras, a área privativa aberta do Preliminar mantida como referência, sem
alerta, e a permuta financeira sem VGV vendável. Os itens com `alerta: true` são os que pedem
conferência. O mesmo relatório é gravado no campo `notas` do estudo novo, depois das notas da origem; a tela não exibe esse campo, então ele só é lido pela API. Ficam de
fora, e o relatório diz: documentos, membros, cenários de sensibilidade, a cascata de áreas do
Loteamento, a data de início (quando o Preliminar não tem) e os juros de tabela (0% até preencher).

O fluxo de caixa não é persistido: o cliente o calcula a partir desses dados, e a listagem do
Painel refaz o mesmo cálculo para mostrar VGV, margem e ROI de cada estudo Avançado, antes do
funding. As operações de funding entram só porque podem alongar o prazo do fluxo.

## Veja também

- [Funding](funding) · [Fórmulas da Proforma](formulas) · [Exportação](exportacao)
- [Estudo Preliminar](preliminar) · [Análise de Mercado](analise-mercado) · [Modelo de Dados](modelo-de-dados)
