---
titulo: Modelo de Dados
descricao: As tabelas do app, o que cada uma guarda, as relações entre elas, o que a duplicação de estudo copia, as referências sem chave estrangeira e as regras de precisão.
---
<!-- Siga o framework de documentação (docs/shell/documentacao.md) ao editar este arquivo -->

# Modelo de Dados

> Todas as tabelas têm `acesso_externo: "restrito"`: a escrita passa pelas rotas do app, que aplicam as regras de negócio e a permissão por estudo. Esta página descreve o que existe no banco hoje.

## Tabelas do estudo

| Tabela | O que guarda |
|---|---|
| `estudos` | O registro central (com `soft_delete`): identidade (`nome`, o identificador interno `id_legivel` e a `sequencia` por tipo), status, `uf`, `matricula` e `descricao`, origem do terreno, nome e cidade do terreno digitado (`terreno_manual_nome` e `terreno_manual_cidade`), área do terreno (`terreno_manual_area` quando manual; `area_terreno_nucleo` como soma das áreas dos imóveis do Núcleo; `origem_terreno` decide qual das duas vale, e a outra é ignorada mesmo preenchida) e todas as premissas do Preliminar (áreas, custos, impostos, permutas). O imposto sobre a receita do Avançado também mora aqui: `considerar_ret` escolhe o regime, `ret_pct` é a alíquota do RET e `imposto_percentual` a do imposto padrão — a mesma coluna que o Preliminar usa fora do RET. Sete colunas antigas de "% da gleba" (`app_pct`, `faixas_nao_edificaveis_pct`, `sistema_viario_pct`, `elup_pct`, `epc_pct`, `epu_pct`, `areas_privativas_nao_vendaveis_pct`) continuam no schema sem escritor em tela nem leitor em fórmula — a cascata de áreas as substituiu; não as leia. |
| `preliminar_produtos` | O catálogo de Produtos do Preliminar — a única fonte do VGV. Só compõe catálogo a linha com `area_media_m2`, `preco_venda_m2` e `unidades` maiores que zero. `tipo` (`residencial` ou `nao_residencial`, exibido como Comercial no Loteamento; linha gravada sem valor conta como residencial; no `POST` e no `PATCH` do produto, `tipo` omitido segue o padrão no `POST` e fica inalterado no `PATCH`, e qualquer outro valor — inclusive `null` — é recusado com `400 TIPO_INVALIDO`, listando os valores válidos) separa o cálculo por categoria na Incorporação e as unidades e o preço médio por tipo no Loteamento. `pct_alv` (decimal 7,4) é a participação do produto na base de área do estudo — a ALV no Loteamento, as áreas privativas fechadas (`area_pvt_r_fechada` + `area_pvt_nr_fechada`) na Incorporação —, e a área média é derivada (`base × pct_alv ÷ 100 ÷ unidades`): `area_media_m2` deixa de ser entrada; linha sem `pct_alv` mantém a área que já tinha. `unidades_permutadas` (inteiro, padrão 0) são as unidades do produto entregues em permuta física: o `POST` e o `PATCH` a aceitam como inteiro de 0 até `unidades` — texto, fração, negativo, `null` e valor acima das unidades (ou `unidades` abaixo do já permutado) são recusados com `400 UNIDADES_PERMUTADAS_INVALIDAS` — e a duplicação do estudo a copia. Com produtos cadastrados, a soma de `pct_alv` tem que ser 100 para o estudo ser submetido (`POST /estudos/:id/status` responde `422 SOMA_ALV_INVALIDA`); o `POST` e o `PATCH` de cada produto aceitam `pct_alv` como número entre 0 e 100 — `null` e o que não for número estrito são recusados (`400 PCT_ALV_INVALIDO`); limpar o campo na tela grava 0. Sem base positiva a regra da soma não se aplica ao salvamento, mas a submissão com produto cadastrado por `pct_alv` responde `422 BASE_PRODUTOS_ZERADA` (catálogo só de linhas sem `pct_alv` não depende da base); produto que não forma VGV (unidades, preço ou área zerados) recusa a submissão com `422 PRODUTO_SEM_VGV`, nomeando o produto. A aprovação (`em_analise → aprovado`) confere as mesmas três regras — o `POST` e o `PATCH` do produto não exigem isso, porque a linha nasce vazia e é preenchida campo a campo. `GET /estudos` devolve a lista em `produtos` de cada estudo, para a listagem calcular VGV, resultado e margem. |
| `estudo_imoveis` | A junção N:M com os imóveis do Núcleo (`imovel_nucleo_id` como referência lógica; `tipo_imovel` gleba ou lote). Único por `[estudo_id, imovel_nucleo_id]`. A listagem `GET /estudos` devolve os vínculos de cada estudo em `imoveis`; é o que o cartão **Estudos neste terreno**, da aba **Terrenos** do Painel, usa. A coluna **Situação** da mesma aba vem de `GET /imoveis/situacao`. |
| `estudo_membros` | A permissão por estudo (`funcao`: leitor, editor ou aprovador). Único por `[estudo_id, usuario_id]`. |
| `estudo_documentos` | Os itens do Data room: `secao`, `nome` e um arquivo (`documento`) ou um `link`, nunca os dois. `categoria` marca a imagem principal (uma por estudo) e os renders e plantas anexados em versões anteriores. Linha sem `secao` é lida como Projeto; sem `nome`, com o nome do arquivo. |
| `apelo_comercial` | O resultado da avaliação por IA: `resultado` JSON, seis scores por fator e `score_geral`. |
| `apelo_comercial_documentos` | As fontes anexadas à avaliação (`documento`, `tipo_dado`, `texto_adicional`). |
| `analise_mercado` | O retrato de **mercado** do estudo: preço e custo por m², velocidade de vendas, macros (IPCA, Selic, INCC e Focus), `riscos` JSON, `abrangencia` (município, UF ou nacional), `origem` e `data_referencia`. Guarda só o lado mercado; o lado projeto é derivado do estudo ao renderizar, nunca persistido. Ver [Análise de Mercado](analise-mercado). |

**`estudos.corretagem_sobre_permuta_fisica`:** a coluna continua no schema e a API ainda a aceita,
mas nada a lê — a corretagem do Avançado incide sempre sobre o VGV vendável, e a tela não a oferece
mais. Um valor gravado nela não muda custo, resultado nem indicador.

**Colunas aposentadas de `estudos`:** `licenciamento_modo`, `licenciamento_pct` e
`licenciamento_valor_fixo` estão declaradas no schema desde a primeira versão, mas nenhuma tela as
oferece e o motor da Proforma nunca as leu — um valor gravado nelas pela API não entra em custo,
resultado ou indicador nenhum. Continuam no schema porque removê-las é mudança de schema
(migração e `versao`); não as use.

## Tabelas do Avançado

| Tabela | O que guarda |
|---|---|
| `avancado_cronograma` | Os eventos do cronograma por estudo (planejamento, pré-lançamento, lançamento, obra, pós-obra) com `inicio_mes` a partir de zero e `duracao_meses`. Único por `[estudo_id, evento]`. |
| `avancado_tipologias` | O catálogo de tipologias do estudo: nome, tipo de unidade, área privativa, dormitórios, vagas, `quantidade` (total de unidades) e `preco_m2` de referência. Desacoplado da receita. A coluna `unidades_permutadas` continua no schema, mas o app não a lê nem a escreve: a fonte da permuta física do Avançado é a linha de custo Preço / Permuta física. |
| `avancado_fases` | A fase de vendas, dona da **absorção** (`absorcao` JSON) e do **fluxo de pagamento** (`fluxo_pagamento` JSON). |
| `avancado_alocacoes` | A alocação de venda: `unidades` de uma `tipologia_id` numa `fase_id`, a um `preco_m2`. Pode haver várias por tipologia. A trava de saldo vale no estudo inteiro: Σ unidades alocadas da tipologia em todas as fases ≤ `quantidade` do catálogo. Trocar a tipologia de uma alocação segue as regras de criá-la: o saldo conferido é o da tipologia nova, e o `preco_m2` passa a ser o dela, salvo preço informado na mesma edição. A permuta física sai de dentro dessas alocações: Σ unidades em permuta física da tipologia ≤ Σ unidades alocadas, conferido ao gravar a permuta e ao reduzir ou excluir alocação ou grupo. |
| `avancado_linhas_custo` | As linhas de custo, nos cinco grupos (terreno, obra, diretos, indireto, financeiro), com unidade de orçamento, valor canônico e ancoragem ao cronograma. |
| `avancado_funding_operacoes` | As operações de funding: `financiamento_producao` (uma por estudo), `divida`, `equity` e `antecipacao_recebiveis` (quantas quiser). Ver [Funding](funding). |
| `avancado_cenarios` | Os cenários simulados sobre o estudo (`nome`, `preco_venda_pct`, `custo_obra_pct`, `velocidade_vendas_pct`, `ordem`). |
| `avancado_linhas_receita`, `avancado_capital_instrumentos` | Tabelas de modelos anteriores, mantidas no schema sem leitor nem escritor no app. Não copie nem alimente. |

**Absorção** (`avancado_fases.absorcao`): modo distribuído em até quatro períodos —
`blocos: [{evento, pct}]` para `pre_lancamento` (só quando o Cronograma tem essa fase),
`lancamento`, `obra` e `pos_obra`. O percentual de pós-chaves é sempre derivado
(`100 − Σ dos três primeiros`), e o bloco `pos_obra` gravado é um espelho do valor efetivo, com
precisão plena; nada o relê. A janela Pós-chaves dura 12 meses fixos em todos os Grupos: não há campo
para ela, e um `pos_chaves_meses` que um estudo antigo ainda traga no JSON é ignorado.

**Fluxo de pagamento** (`avancado_fases.fluxo_pagamento`): o JSON legado mantém `comissao`,
`entrada` e `parcelas` como listas de linhas e `repasse: { apos_entrega_meses, pct_banco,
carteira_parcelas, carteira_carencia_meses }` — os três últimos opcionais: `pct_banco` (0 a 100) é a
fatia do saldo de chaves que vai ao banco, ausente vale 100, e com ele abaixo de 100 o restante vira
carteira própria em `carteira_parcelas` (inteiro ≥ 1) parcelas depois de `carteira_carencia_meses`
(inteiro ≥ 0) meses da entrega. Esses três, quando presentes, precisam ser números nessas faixas, e
`pct_banco` abaixo de 100 exige `carteira_parcelas`: fora disso o salvamento é recusado com
`400 FLUXO_PAGAMENTO_INVALIDO`, e o modal confere a mesma regra antes de aplicar. Quando o plano tem
`componentes` com saldo de chaves, o modal lê o destino deles (a fatia do `concentrado` sobre
`concentrado + carteira_pos_marco`), e não destes campos. O percentual do
saldo de chaves é derivado (`100 − Σ entrada − Σ parcelas`) e não é persistido — quem somar `entrada` e
`parcelas` pela API não fecha 100 % por construção. O mesmo campo aceita o contrato canônico
`componentes`: lista não vazia dos tipos `imediato`, `prazo_fixo`, `ate_marco`, `concentrado` ou `carteira_pos_marco`,
cujas `participacaoPct` fecham 100 %, com `taxaMensal` e `sinalPct` por componente. Cada componente
traz, como número, os campos que o cálculo lê: `participacaoPct` (0 a 100) em todos; `descontoPct`
(0 a 100) no `imediato`; `sinalPct` (0 a 100) e `defasagemMeses` (inteiro ≥ 0) no `prazo_fixo` e
no `ate_marco`, mais `prazoMeses` (inteiro ≥ 1) no primeiro, que aceita ainda `intervaloMeses` (3, 6 ou 12) quando a
parcela é trimestral, semestral ou anual — sem ele, é mensal —, e `marcoMes` (inteiro ≥ 0) no
segundo, que aceita ainda, sempre juntos, `intervaloMeses` (1, 3, 6 ou 12) e `inicioMes` (inteiro ≥ 0 e até o
`marcoMes`, o início da obra) quando a parcela vence a cada intervalo desde o início da obra — sem os dois, é todo mês a
partir do seguinte à venda; `mesPagamento` (inteiro ≥ 0) no `concentrado`; `marcoMes` e `carenciaMeses` (inteiros ≥ 0) e
`prazoMeses` (inteiro ≥ 1) na `carteira_pos_marco` — o `marcoMes` dela é gravado, mas o cálculo
usa sempre o fim da obra vigente no Cronograma, para a carência continuar contada da entrega. Componente sem algum deles, com texto no
lugar do número ou fora da faixa é recusado com `400 FLUXO_PAGAMENTO_INVALIDO`, e a mensagem nomeia
o campo recusado. O modal de pagamento confere a mesma regra antes de aplicar. `taxaMensal` é opcional: o cálculo usa a taxa de tabela do estudo. A tela grava os
componentes em toda escrita e preserva taxa e sinal que o espelho legado não sabe representar. Um
sub-objeto `ret` por linha pode existir em JSON antigo e está morto: o imposto é global do estudo
(`estudos.considerar_ret`, `estudos.ret_pct` e `estudos.imposto_percentual`), e nada lê o `ret` do blob.

Quando o `componentes` gravado não bate com as linhas `entrada` e `parcelas` do mesmo plano, a resposta do
`PATCH` da fase traz `espelho_divergente: true`; o plano é gravado como veio, e a tela o mostra só para leitura.

Integridade: excluir uma tipologia com alocações é recusado (`422 TIPOLOGIA_EM_USO`); reduzir a
`quantidade` do catálogo abaixo do já comprometido (alocações mais permuta física) é recusado
(`422 SALDO_EXCEDIDO`); editar nome ou área da tipologia reflete ao vivo nas alocações, que guardam
só unidades e preço.

## Tabelas da instância

| Tabela | O que guarda |
|---|---|
| `benchmarks` | Os valores de referência por tipo de empreendimento (`campo`, `valor`, `regra_comparacao`, `variacao_positiva_pct`, `variacao_negativa_pct`, `medidor_min`, `medidor_max`, `medidor_faixa1_ate`, `medidor_faixa2_ate`). Único por `[tipo_empreendimento, campo]`. Ver [Benchmarks](benchmarks). |
| `avancado_curvas` | As curvas de distribuição, globais da instância (a Curva S padrão e as criadas pelo administrador). |
| `mercado_regioes` | As regiões monitoradas (`nome`, `uf`, `palavras_chave`, `ativa`) e o estado da última coleta (`ultima_coleta_em`, `_status`, `_itens`, `_msg`). |
| `lote_parametros` | O cadastro do **terreno** (lote ou gleba do módulo imobiliário) no schema do app, sem escrever nada no módulo. Um registro por imóvel, ligado pelo `imovel_nucleo_id` — o id do imóvel no módulo, numeração que lote e gleba dividem —, **único**. Localização, em lote e gleba: `cidade` (até 100 caracteres), `uf` (sigla) e `localizacao` (bairro, setor ou endereço, até 200). Parâmetros urbanísticos, só em lote: `coef_minimo`, `coef_maximo` (decimal 6,2), `gabarito_maximo` (decimal 8,2), `uos` e `uso` (texto, informativos; na tela a UOS é escolhida numa lista e o uso sai dela) e `origem` (de onde veio o dado, por exemplo o nome do arquivo importado). **Carimbo** do lote no momento do cadastro dos parâmetros (registro só com localização não tem): `parcelamento_id`, `rua`, `numero_lote`, `quadra`, `conjunto` e `area_m2`, tirados dos campos do lote — nunca do nome legível. A aba Terrenos compara o carimbo com o lote de hoje: parcelamento, rua, número, quadra ou conjunto diferentes marcam o vínculo como "Lote mudou" e bloqueiam a edição dos parâmetros até reconfirmar; só a área diferente alerta (pode ser retificação) e o registro segue valendo. `carimbo_chave` é mantida pelo servidor (um resumo de tamanho fixo da identidade do lote) e serve só para a gravação conferir, num único comando, que ninguém reconfirmou o vínculo no meio; não é editável; `conteudo_chave` faz o mesmo para o conteúdo editável (localização, coeficientes, gabarito, UOS, uso e origem). Registro geral da instância, não de um estudo; editável por quem tem nível de escrita no app. |
| `terreno_situacoes` | A situação de cada **terreno** do módulo imobiliário, no schema do app, sem escrever nada no módulo. Único por `[tipo_imovel, imovel_nucleo_id]`: gleba e lote podem ter o mesmo id. `situacao` (`em_estudo`, `comprometido`, `usado`), `origem` (`automatica` ou `manual`), `observacao` e `autor_id`. Terreno sem linha é **livre**. Ver [Situação do terreno](#situação-do-terreno). |
| `empresas` | As **Empresas**, que agrupam estudos: `nome` (obrigatório, até 200 caracteres), `descricao` e `autor_id`, com `soft_delete`. O nome pode se repetir. Um estudo fica em no máximo uma, em `estudos.empresa_id`. Ver [Empresas](#empresas). |
| `mercado_coletas` | O que a coleta (rotina diária ou **Coletar agora**) guardou por região (`tipo`, `titulo`, `resumo`, `url`, `fonte`, `publicado_em`, `relevancia`, `preco_m2`, `bruto`). `preco_m2` (decimal 12,2) é opcional: o preço de venda por m², só quando o item o traz. |

## Situação do terreno

A situação diz o que os estudos fazem com um terreno. É aviso, não trava: o mesmo terreno pode estar em
vários estudos, inclusive em mais de um aprovado.

| Situação | Quando |
|---|---|
| `usado` | há estudo aprovado que cita o terreno e está alocado a uma [Empresa](#empresas) |
| `comprometido` | há estudo aprovado que cita o terreno |
| `em_estudo` | há estudo em Rascunho ou Em análise que cita o terreno |
| sem linha (livre) | nenhum dos casos acima |

Vale a situação mais forte, na ordem da tabela. Estudo reprovado, arquivado ou excluído não conta.

O app refaz a situação dos terrenos afetados na mesma transação de cada escrita que a muda: vincular ou
desvincular terreno, mudar o status, excluir ou duplicar o estudo, criar um Avançado a partir de um
Preliminar, arquivar os parados, alocar ou desalocar o estudo e excluir a Empresa. Se a situação não puder ser gravada, a escrita também não é. Restaurar
um estudo pela Lixeira da plataforma não passa pelo app: `GET /imoveis/situacao` já responde a situação
certa, e a linha gravada é corrigida na leitura seguinte de quem tem nível de escrita no app, ou por
`POST /imoveis/situacao/recalcular`. Quem tem só leitura, inclusive por
token somente leitura, recebe a mesma situação certa, mas a leitura dele não corrige a tabela.

Quem tem nível de escrita pode marcar o terreno à mão como `comprometido` ou `usado`, com observação: a
linha passa a `origem` `manual` e guarda o autor. Ela nunca é alterada nem apagada pela regra. **Voltar ao
automático** apaga a observação e o autor e refaz a situação pelos estudos na mesma transação; a tela pede
confirmação antes. `GET /imoveis/situacao` devolve a observação e o autor a qualquer nível de acesso ao app.

## Empresas

`estudos.empresa_id` aponta para a Empresa do estudo; vazio quer dizer que ele não está em nenhuma. Estudo de
qualquer status, nível ou origem de terreno pode ser alocado, mas só o **aprovado** conta em
`estudos_aprovados` e torna `usado` o terreno que cita.

A Empresa de um estudo se escolhe só por `PUT /estudos/:id/empresa`: `POST` e `PATCH /estudos` a ignoram, e o estudo criado por
duplicação ou a partir de um Preliminar nasce sem Empresa. Excluir a Empresa é reversível pela Lixeira da
plataforma, mas os estudos dela ficam sem Empresa na mesma transação, inclusive os que estão na Lixeira:
restaurada, ela volta sem estudos.

## O que a duplicação de estudo copia

`POST /estudos/:id/duplicar` cria o estudo novo com as colunas de `estudos` (menos as geradas pelo
shell e `empresa_id`) e depois copia as estruturas filhas e vincula o criador como editor, tudo numa única
transação: se qualquer passo falhar, nada é gravado, e um clone pela metade é pior que nenhum.
`POST /estudos` grava o estudo e o vínculo do criador do mesmo jeito, e o salvamento do
cronograma do Avançado grava o cronograma e a reancoragem dos custos numa só transação.

| Estrutura | Copiada | Como |
|---|---|---|
| `estudo_imoveis` | sim | o vínculo com o imóvel do Núcleo |
| `preliminar_produtos`, `analise_mercado`, `apelo_comercial` | sim | linha a linha (o apelo leva scores e laudo, sem os documentos) |
| `avancado_cronograma`, `avancado_tipologias`, `avancado_fases`, `avancado_alocacoes`, `avancado_linhas_custo`, `avancado_cenarios`, `avancado_funding_operacoes` | sim | só quando o estudo é Avançado |
| `estudo_documentos`, `apelo_comercial_documentos` | não | o binário pertence ao shell; duas linhas sobre o mesmo arquivo deixariam a exclusão de uma levar o arquivo da outra; os links do Data room também não são copiados |
| `estudo_membros` | não | é controle de acesso, não dado do estudo — o criador da cópia entra como `editor` |
| `avancado_linhas_receita`, `avancado_capital_instrumentos` | não | tabelas de modelos anteriores |

Nenhuma referência viva aponta para o original: `fase_ancora_id` (custos e operações de funding),
`tipologia_id` das alocações, `permuta_tipologia_id` das linhas de custo e a lista
`custo_linha_ids` das operações de funding são reapontados para a linha correspondente da cópia. Um
id sem correspondência é descartado enquanto sobrar id vivo na lista; uma lista inteira órfã volta
como veio, porque uma lista vazia ativaria a base financiável padrão e a cópia financiaria o que o
original não financia. `curva_id` copia direto, porque curvas são globais da instância.

## O que a criação de um Avançado a partir de um Preliminar copia

`POST /estudos/:id/derivar-avancado` cria um estudo **Avançado novo** a partir de um Preliminar do mesmo
`tipo_empreendimento` e deixa o Preliminar intacto. Como na duplicação, o estudo, as estruturas filhas
e o vínculo do criador como editor gravam numa única transação, na ordem das dependências: estudo,
imóveis, catálogo e demais filhas simples, tipologias, grupo de receita, alocações, linhas de custo e
membro.

| Estrutura | Levada | Como |
|---|---|---|
| `estudos` | sim | as colunas do Preliminar, menos as geradas pelo shell, `empresa_id` e **menos as doze colunas de permuta física** (o par residencial e o par `_nr_`); `nivel_analise` vira `avancado` e `considerar_ret` e `ret_pct` seguem o regime de imposto do Preliminar |
| `estudo_imoveis`, `preliminar_produtos`, `analise_mercado`, `apelo_comercial` | sim | como na duplicação |
| `avancado_tipologias` | gerada | uma por produto do catálogo efetivo; produto sem área, preço ou unidades não vira tipologia |
| `avancado_fases` e `avancado_alocacoes` | gerada | um grupo de receita com uma alocação por tipologia, com 100% das unidades |
| `avancado_linhas_custo` | gerada | os custos do Preliminar com a unidade equivalente; a permuta física aponta para a tipologia criada |
| `avancado_cronograma` | não gravada | o cronograma padrão vale por leitura, até alguém editá-lo |
| `estudo_documentos`, `apelo_comercial_documentos` | não | os arquivos e os links continuam só no Preliminar |
| `estudo_membros` | não | o criador entra como `editor` |
| cenários de sensibilidade | não | o Avançado não tem equivalente |

As referências entre as linhas novas são montadas pelos ids criados: `tipologia_id` e `fase_id` das
alocações e `permuta_tipologia_id` das linhas de permuta física apontam para as linhas do estudo novo,
nunca para o Preliminar. O que mudou de valor na passagem — o VGV bruto por
arredondamento de área, e os custos percentuais cuja base é outra no Avançado — vai no relatório da
resposta e nas notas do estudo novo.

## Referências lógicas — colunas de id sem chave estrangeira

Cinco colunas guardam id de outra linha sem FK no banco, cada uma por um motivo, e nenhuma deve ser
"corrigida" para `referencia`:

| Coluna | Por quê |
|---|---|
| `estudo_imoveis.imovel_nucleo_id` | o alvo vive no Núcleo, fora do schema do app; ao vincular, a rota confere no módulo imobiliário que o imóvel existe (`404 IMOVEL_NAO_ENCONTRADO` se não existir, `502` se o módulo não responder) |
| `lote_parametros.imovel_nucleo_id` | idem — e é o que garante que o dado de um terreno não seja confundido com o de outro |
| `terreno_situacoes.imovel_nucleo_id` | idem, sempre junto de `tipo_imovel` |
| `estudos.permuta_fisica_produto_id` | quebra do ciclo com `preliminar_produtos` (abaixo) |
| `estudos.permuta_fisica_nr_produto_id` | idem |

`preliminar_produtos.estudo_id` aponta para `estudos` (obrigatório, em cascata). Se os dois
`permuta_fisica_*_produto_id` apontassem de volta, haveria um ciclo — e ciclo quebra a instalação
numa instância virgem: o sincronizador do shell emite a FK inline no `CREATE TABLE`, e num ciclo
não existe ordem de criação que satisfaça as duas pontas. A instalação virgem não roda migrações;
materializa tudo pelo `schema.json`, e é o único caminho que exercita essa ordem. A saída foi
soltar o lado fraco: os dois `*_produto_id` são inteiros. Eles são inertes hoje — a seleção de
produto saiu da sub-aba **Permutas**, que só aceita m² e % da área de venda, e o motor sempre consumiu
o canônico em m². Um guard no repositório impede a volta do ciclo.

## Regras de precisão

**Persistência** — o que a coluna guarda: R$ e m² em `decimal(12,2)` (o orçamento das linhas de
custo do Avançado e o valor das operações de funding em `decimal(15,2)`); percentuais de entrada em
`decimal(5,2)`; scores do apelo comercial em `decimal(3,1)`.

**Resultado** — o que o cálculo produz: todo valor monetário resultado de fórmula tem duas casas
decimais. `decimal(12,2)` já permitia centavos; a regra diz que o cálculo também é quantizado a
duas casas. O valor canônico de uma premissa multiunidade é o monetário; `% do VGV` e `R$/m²` são
representações derivadas, com precisão plena internamente e arredondamento só na exibição, nunca
persistidas arredondadas. As cinco exceções de exibição estão em
[Fórmulas da Proforma](formulas), na seção Estado de conformidade.

**Entrada pela API** — a escrita de colunas numéricas em `/estudos` e nas rotas do Avançado de
tipologias, linhas de custo, operações de funding e cenários, e nos produtos do Preliminar, aceita número ou string decimal
estrita (`"12.5"`) e grava sempre um número. Recusa com `400 CAMPO_INVALIDO`, nomeando o campo, o
que não for decimal estrito — `"abc"`, `"12,5"`, `"1e3"`, `"0x10"`, `""` — e, em coluna inteira, o
valor fracionário. `null` é aceito e grava vazio em coluna opcional. A `quantidade` de uma
tipologia tem uma regra a mais no `PATCH`: o que não for número (`null`, `""`, `"abc"`, `"12,5"`)
responde `400 QUANTIDADE_INVALIDA`, e só o que é número mas não é decimal estrito ou inteiro
(`"1e3"`, `"0x10"`, `2.5`) responde `400 CAMPO_INVALIDO`; no `POST` ela segue a regra geral. Fases,
alocações, cronograma e curvas têm validação própria e não usam essa coerção.

## Nome e identificador

O nome do estudo é o campo `nome`: o texto que a pessoa escreveu, e é ele que telas, exportações,
notificações, eventos e ferramentas mostram. Nomes repetidos são permitidos. A coluna
`nome_exibicao` não é lida pelo app (estudos antigos guardam nela um rótulo com sigla, UF e número).

`id_legivel` é o identificador interno e único do estudo, montado na criação com sigla, nome, UF e
`sequencia` (que incrementa por tipo), sem espaços nem acentos (`inc_patiourbita1_df_002`). Tem até 100 caracteres: se o nome é comprido, só o trecho do nome é cortado
aqui, e o `nome` do estudo fica inteiro. Ele não
muda quando o estudo é renomeado e não serve de nome.

## Núcleo

O app declara, no bloco `dependencias` do manifesto, uma dependência do módulo imobiliário da
plataforma (`urbiverso/modulos-urbiverso::imobiliario`), com leitura de `imoveis` e `parcelamentos`:
glebas e lotes vêm de `imoveis`; `parcelamentos` exclui do seletor de terreno da Incorporação os
lotes de parcelamento em regularização fundiária ou vinculado a um setor habitacional e tira da aba
Terrenos do Painel os lotes de regularização (o lote herda isso pelo parcelamento). As telas não chamam o módulo: leem pelas rotas do próprio app
(`GET /terrenos/glebas`, `/terrenos/lotes`, `/terrenos/parcelamentos` e `/terrenos/imoveis/:id`), e o
backend busca no módulo e devolve a resposta dele sem mudança. O backend também confere, ao vincular e ao gravar o cadastro do terreno, que o imóvel existe no módulo. O app não consulta o
banco do módulo: guarda o id e o tipo do imóvel como referência lógica, sem FK, e a área somada no
próprio estudo (abaixo). A permissão é ligada pelo
administrador da instância, na aba Núcleo do app; sem ela os endpoints respondem 403 e
a interface degrada com aviso, sem quebrar — ver [Administração](administracao).

Do módulo, o estudo consome apenas a área do imóvel (e o `id_legivel`, para exibir). Ao vincular ou desvincular
imóveis (só em Rascunho), a área somada é persistida em `estudos.area_terreno_nucleo`, para a
Proforma calcular sobre o próprio estudo em todas as telas. A soma só é gravada quando todos os
imóveis vinculados foram lidos: se a leitura de qualquer um falhar, o total gravado antes permanece.
Imóvel lido sem área cadastrada conta como zero. Localização e parâmetros do terreno vêm de
`lote_parametros`, lidos pelo id do imóvel: só a `uf` e, na Incorporação, os coeficientes são gravados no estudo
(`coef_aproveitamento_basico`, o mínimo, e `coef_aproveitamento_maximo`), na criação pelo terreno e em
**Atualizar do terreno**.
Áreas dedutíveis e demais parâmetros continuam premissas do estudo.

## Instruções para não humanos

As rotas estão descritas por recurso em [Estudo de Viabilidade](readme) e por página em
[Estudo Avançado](avancado), [Funding](funding) e [Administração](administracao). Três regras
transversais: um `PATCH /estudos/:id` que tente mudar `tipo_empreendimento` em qualquer status recebe
`422 TIPO_TRAVADO` (o tipo não muda depois de criado; para outro tipo, cria-se um estudo novo), e `nivel_analise` nunca muda (`422 NIVEL_IMUTAVEL`); campos exclusivos do
Avançado são ignorados num Preliminar; e todo valor monetário e de área é gravado com duas casas.

## Veja também

- [Fórmulas da Proforma](formulas) · [Funding](funding) · [Benchmarks](benchmarks)
- [Estudo Preliminar](preliminar) · [Estudo Avançado](avancado) · [Administração](administracao)
