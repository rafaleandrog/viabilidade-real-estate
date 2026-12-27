---
titulo: Administração
descricao: O que o administrador configura antes e durante o uso do app — permissão do Núcleo, parâmetros, benchmarks, curvas de distribuição, regiões monitoradas, a rotina diária de mercado e a manutenção.
---
<!-- Siga o framework de documentação (docs/shell/documentacao.md) ao editar este arquivo -->

# Administração

> Tudo o que é da instância e não de um estudo: a permissão de leitura do Núcleo, os sete parâmetros do app, as três telas de configuração, a rotina diária de coleta de mercado e o arquivamento de estudos parados.

## O que é

O app funciona com o que vem instalado, mas quatro coisas dependem do administrador: liberar a
leitura de imóveis do Núcleo (sem ela, só o terreno manual funciona), conferir os parâmetros
padrão (alíquotas e percentuais que preenchem os estudos novos), manter os benchmarks de cada tipo
de empreendimento (sem eles a Proforma não valida indicadores nem calcula o preço sugerido) e, se a
análise de mercado for usada, cadastrar as regiões monitoradas.

## Para administradores

### Permissão do Núcleo

Em *Admin → Instaláveis → Apps → viabilidade → Núcleo*, conceda ao app a leitura de **imóveis** e de
**parcelamentos**. Enquanto a de **imóveis** não existir, só o
terreno manual funciona: a aba **Terrenos** do Painel e a busca de terreno dentro do estudo avisam
que falta a leitura. A de parcelamentos tem dois efeitos:

- **Parcelamentos** sustenta o filtro do seletor de lotes da Incorporação: lotes de parcelamento em
  regularização fundiária ou vinculado a um setor habitacional ficam de fora. Sem ela, o seletor
  avisa que a lista não está filtrada e mostra todos os lotes.
- Na aba **Terrenos** do Painel, a mesma leitura separa o que é regularização fundiária: a aba lista as
  glebas de qualquer origem e os lotes cujo parcelamento **não** está marcado como regularização
  (lote sem parcelamento também aparece). Sem a leitura de parcelamentos a aba não sabe quais lotes
  esconder, então oculta todos os lotes e avisa o motivo, em vez de listá-los sem filtro; as glebas
  continuam. Conceder a permissão depois vale na próxima vez que se abre a aba, sem recarregar o app.

O seletor de lotes da Incorporação é mais restrito que a aba Terrenos: além da regularização, exclui
lotes de parcelamento vinculado a setor habitacional.

### Localização dos terrenos

Na aba **Terrenos** do Painel, cada lote e cada gleba pode ter **cidade**, **UF** e **bairro, setor ou endereço**. O
módulo imobiliário não traz esses dados: eles ficam no app, ligados ao imóvel pelo id dele, e nada é gravado no módulo.
Quem tem nível de escrita edita selecionando o terreno e clicando em **Editar localização** (gleba) ou **Editar
localização e parâmetros** (lote). A gravação é na hora.

- **Localização e parâmetros são independentes.** Gravar um não altera o outro, e a localização não mexe no carimbo que
  confere o vínculo do lote. Ela continua editável num lote que mudou no módulo.
- **O imóvel é conferido no módulo antes de gravar.** Com o módulo fora do ar, ou se o imóvel foi removido, a janela
  avisa, mantém o que foi digitado e nada é gravado.
- **Imóvel que sai do módulo.** O cadastro do lote ou da gleba fica guardado e é contado num aviso da aba.

- **O estudo lê daqui.** Um estudo com terreno real mostra a localização e os parâmetros deste cadastro, sem cópia:
  corrigir aqui corrige em todos os estudos do terreno. A exceção são a UF e, na Incorporação, os coeficientes, que o
  estudo recebe ao ser criado pelo terreno e guarda; mudança posterior aparece no estudo como aviso, e quem edita decide.

### Parâmetros urbanísticos dos lotes

Na aba **Terrenos** do Painel, cada lote tem **coeficiente de aproveitamento mínimo e máximo** e **gabarito máximo**,
guardados no próprio app e ligados ao lote do módulo imobiliário pelo id dele, sem escrever nada no módulo. O id é
único: um lote não pode ter dois registros. Quem tem nível de escrita edita um lote selecionando a linha
e clicando em **Editar localização e parâmetros** no detalhe ao lado, ou importa vários de uma vez em **Importar coeficientes
(CSV)**. A tabela mostra o coeficiente máximo e o vínculo; o detalhe traz os demais valores e a **área máxima construída** do lote: a área
do lote no módulo multiplicada pelo coeficiente máximo (vazia quando não há coeficiente máximo ou quando o lote mudou
no módulo e o vínculo ainda não foi reconfirmado).

- **Planilha de importação.** CSV com `;` ou `,`, com as colunas `logradouro` (ou `rua`) e `numero`, e ao menos uma de
  `cmax`, `cmin` e `gabarito`; opcionais `area_m2`, `uos` e `uso`. Números com ponto ou vírgula decimal e **sem
  separador de milhar**. O lote do módulo é achado pela rua e pelo número (sem distinguir acento ou caixa), e a área
  da planilha, quando vem, é conferida contra a do módulo (tolerância de 0,01 m²). A tela mostra o que vai entrar
  antes de gravar, e **só as linhas que casam com exatamente um lote entram**. Ficam de fora, e a tela lista até as
  doze primeiras: linhas sem lote, com mais de um lote, **repetidas na planilha (nenhuma das ocorrências entra)**, com
  área diferente, **célula numérica com texto que não é número**, sem nenhum valor, ou de um lote que já tem registro e **mudou no módulo** (esse se resolve no modal do
  lote, com *Reconfirmar vínculo*).
  Linha que aponte para uma gleba é recusada: parâmetro urbanístico é só de lote.
- **UOS e uso.** No modal, a **UOS** é escolhida numa lista (as UOS da LUOS do DF: RE, RO, CSIIR, CSII e CSIInd) e o
  **uso** é preenchido sozinho a partir dela: RE e RO dão *Residencial*, CSIIR dá *Misto*, CSII e CSIInd dão
  *Comercial*. O uso não é editável. Um registro antigo com UOS da lista abre com o uso dela (e salvar o grava); com UOS
  fora da lista continua aparecendo, marcado como *fora do catálogo*, com o uso que já tinha. Na importação vale o
  mesmo: uma UOS da lista grava o uso dela; a coluna `uso` da planilha só conta quando nem a linha nem o registro já
  gravado têm UOS da lista.
- **Importar de novo não apaga nada.** Célula vazia ou coluna ausente significam "não mexer": o CSV da etapa 1 traz só
  o coeficiente máximo, e reimportá-lo não apaga o mínimo, o gabarito, a UOS ou o uso já gravados. Só o
  modal limpa um valor. O carimbo do lote é gravado no **cadastro** do registro; importar por cima de um registro que
  já existe não o regrava, a não ser que ele só tenha localização e ainda não tenha carimbo. Planilhas com mais de 300 lotes são enviadas em blocos de 300.
- **Status do vínculo.** Junto dos valores o app guarda um carimbo do lote (parcelamento, rua, número, quadra, conjunto
  e área; o parcelamento pode ser vazio, e lote que ganha ou perde parcelamento depois conta como lote que mudou). A
  coluna **Vínculo** compara o carimbo com o lote de hoje: *Conferido*; *Área mudou* (alerta, os valores
  seguem valendo, pode ser retificação); *Lote mudou* (parcelamento, rua, número, quadra ou conjunto diferentes: a edição
  dos parâmetros fica bloqueada até **Reconfirmar vínculo**). Lote só com localização aparece como *Sem dados*.
- **Etapas sem lote.** Só lotes que já existem no módulo recebem parâmetros: as linhas de uma etapa ainda sem lote
  cadastrado aparecem como "sem lote" e entram quando o lote for criado, importando de novo.

### Parâmetros

Em *Admin → Apps → viabilidade*, os parâmetros do app. Cada um tem um valor padrão que vale
enquanto o administrador não o sobrescrever; a sobrescrita é o único valor persistido, e quem lê o
parâmetro lê o valor vigente — mudar o parâmetro vale a partir da próxima leitura (tela reaberta,
próxima execução da rotina ou da manutenção), sem reinstalar.

| Parâmetro | Padrão | Onde é usado |
|---|---|---|
| **Alíquota do RET** | 4 % | a alíquota fixa aplicada na Proforma do Preliminar quando o estudo está **Sujeito a RET**; lida ao abrir Premissas, Resultado e Gráficos. O Avançado não a usa: a alíquota do RET dele é a do próprio estudo, em Custos › Financeiro |
| **Prazo de arquivamento** | 30 dias | dias sem movimentação (exceto Aprovado) até a manutenção arquivar o estudo |
| **Máximo de itens por região** | 10 | teto de itens guardados por região a cada coleta, da rotina ou do botão **Coletar agora** |
| **Alíquota padrão de imposto** (não RET) | 7 % | declarado e devolvido por `GET /config`; nenhuma tela o lê hoje |
| **Corretagem padrão** | 5 % | idem |
| **Marketing padrão** | 1 % | idem |
| **Gestão e outros indiretos padrão** | 1,25 % | idem |

Os quatro últimos existem no manifesto, mas o app ainda não os consome: os campos de imposto,
corretagem, marketing e gestão de um estudo novo nascem com o padrão do modelo de dados (7 %, 5 %,
1 % e 1,25 %), e é lá que o editor os altera — nas Premissas do Preliminar; no Avançado, o imposto
fica em Custos › Financeiro. Sobrescrever esses quatro parâmetros não muda estudo nenhum.

### Benchmarks

Aba **Benchmark** do Painel (também em *Admin → Apps → viabilidade → Benchmarks*). Um conjunto por
tipo de empreendimento, escolhido em **Incorporação** / **Loteamento**, em duas partes:

- **Indicador de Benchmark** — um cartão por indicador de meta (`margem_bruta`, `margem_liquida`,
  `roi`, `custo_obras_vgv`, `resultado_final` e, só no Loteamento, `eficiencia_aproveitamento`), com
  **Meta**, **Regra** (*atingir ou superar* ou *não exceder*) e os limites do medidor: **Mín**,
  **Faixa 1 até**, **Faixa 2 até** e **Máx**. Ao lado, o medidor com essas faixas e a agulha na meta;
  sem os quatro limites em ordem crescente ele não aparece. Com os limites em branco, os medidores dos
  estudos usam faixas automáticas a partir da meta.
- **Indicador de Sensibilidade** — as quatro variáveis que a análise de sensibilidade da Proforma
  estressa (`preco`, `permuta_fisica`, `permuta_financeira`, `custo_obras`) e a velocidade de vendas
  dos Cenários do Avançado (`velocidade`), com **Var + (%)** e **Var − (%)**: as variações padrão dos
  cenários Bull e Bear e os limites dos controles e do otimista e do pessimista nos Cenários do Avançado.

Na primeira abertura por quem pode escrever, o app semeia sozinho, nos dois tipos, os indicadores
padrão que ainda faltam — os de meta e os cinco de sensibilidade. Numa instância cujos benchmarks já
existiam, a abertura da tela semeia só `velocidade`, se ele faltar; os outros apagados não voltam,
salvo se a lista de um tipo ficar vazia (um `velocidade` apagado volta, com ±15%, na próxima abertura). **Novo indicador** cria um com
identificador próprio; **Remover** apaga. Só o `admin` do app escreve; os demais veem a aba do
Painel em modo de leitura. O que cada indicador valida está em [Benchmarks](benchmarks).

### Curvas de distribuição

Aba **Curvas** do Painel (também em *Admin → Apps → viabilidade → Curvas de distribuição*). Uma
curva é um nome e uma lista de percentuais por mês, que somam 100 e repartem um custo do estudo
Avançado ao longo da sua duração.

A aba mostra a lista de curvas e, ao lado (embaixo, no celular), a curva escolhida: a duração em
meses, a **soma** dos percentuais (com aviso quando não dá 100%), em quantos estudos ela está em uso,
os gráficos **Acumulado** e **Por mês** e a tabela de percentual e acumulado por mês. "Em uso" conta
os estudos não excluídos, inclusive os arquivados, que têm ao menos uma linha de custo com a curva.

**Nova curva** abre o editor (**Nome da curva**, **Adicionar mês**, **Tirar**). Na curva escolhida,
**Editar** abre o mesmo editor, **Duplicar** o abre preenchido como uma curva nova ("nome (cópia)") e
**Excluir** pede confirmação antes de apagar (as linhas de custo que usavam a curva voltam para a distribuição Linear). A **Curva S** padrão, em doze meses, é criada sozinha na primeira leitura do
catálogo e não pode ser excluída; **Criar Curva S padrão** só a recria se por algum motivo ela
faltar. A curva escolhida em cada linha de custo está descrita em
[Estudo Avançado](avancado).

### Regiões monitoradas

Aba **Regiões monitoradas** do Painel (também em *Admin → Apps → viabilidade → Regiões
monitoradas*). No alto ficam cinco números: **Regiões monitoradas**, **Na coleta diária** (as
ativas), **Itens coletados em 30 dias**, **Última coleta** (a mais recente entre as regiões) e **Itens nas
últimas coletas** (a soma do que a última coleta de cada região guardou).

**Itens coletados em 30 dias** conta os itens gravados nos últimos 30 dias, o de hoje incluído.
**Ver coletas** mostra no máximo 50 itens por região, então a lista pode ter menos do que o número
conta. Uma rodada que não encontra nada não grava item e não aumenta o número.
Se a contagem não puder ser lida, o número aparece como `—`.

Cada região é um cartão, com **Ativa** ou **Pausada**, a situação da última coleta (**ok**, **sem
fonte externa**, **IA indisponível**, **erro** ou **ainda não coletada**), as palavras-chave, a data e
o número de itens da última coleta e a mensagem que ela deixou. A região com itens em dois ou mais
dias da janela mostra também a curva **Itens por dia, 30 dias**; dia sem item não é desenhado como
zero. Quem administra cria a região em
**Adicionar região** e, no cartão, usa **Ver coletas**, **Editar região** e **Remover região**. Os
campos são **Nome**, **UF**, **Palavras-chave** (separadas por vírgula) e a caixa **Ativa
(entra na coleta diária)**, que desmarcada também tira o botão **Coletar agora** dos estudos da região.
É a região que um estudo vincula na página **Análise de mercado**. Ver
[Análise de Mercado](analise-mercado).

### Rotina diária de mercado

O manifesto declara a rotina **Coleta diária de mercado**, que o shell dispara uma vez por dia
para cada região ativa. Ela depende de uma fonte externa de busca, e o manifesto **não declara
hoje** os parâmetros dessa fonte: a rotina roda, registra para cada região o estado
`sem_fonte_externa` e **não grava item nenhum** — nada é inventado. A análise de mercado de um
estudo continua funcionando sobre o que existir em coletas e sobre os indicadores macro.

### Manutenção: arquivar estudos parados

O arquivamento **não é automático**. A rotina `POST /manutencao/arquivar-inativos` (só `admin` do
app) arquiva, de uma vez, os estudos sem movimentação há mais dias que o **Prazo de arquivamento**,
poupando os Aprovados, e responde quantos arquivou e o prazo usado. Cabe ao administrador chamá-la
ou agendá-la na instância. Um estudo arquivado pode ser reaberto pelo `aprovador`.

### Níveis de acesso ao app

O nível dado à pessoa em *Admin → Apps → viabilidade* decide o que ela pode fazer fora de um
estudo: `leitura` só vê os estudos de que é membro; `escrita` também cria estudos (e nasce como
`editor` deles), cria, edita e exclui [Empresas](empresas), marca a situação dos terrenos e edita o cadastro deles; `admin` vê e edita todos os estudos, escreve nas três telas de configuração e
dispara a manutenção. Dentro de um estudo, o que vale é a função de membro — ver
[Permissões e ciclo de vida](permissoes).

## Instruções para não humanos

| Recurso | Rotas | Quem |
|---|---|---|
| Parâmetros | `GET /config` — devolve `{ parametros }` com seis valores vigentes (todos menos o máximo de itens por região, que a coleta lê no servidor) | qualquer usuário do app |
| Benchmarks | `GET /benchmarks?tipo_empreendimento=…` · `POST /benchmarks` · `PATCH`/`DELETE /benchmarks/:id` · `POST /benchmarks/semear` (idempotente) | leitura para todos; escrita e semear só `admin` |
| Curvas | `GET /avancado/curvas` (cria a Curva S se faltar; com `?com_uso=1`, cada curva traz `estudos_em_uso`) · `POST /avancado/curvas` · `PATCH`/`DELETE /avancado/curvas/:cid` · `POST /avancado/curvas/semear` | escrita só `admin` |
| Regiões | `GET`/`POST /mercado/regioes` · `PATCH`/`DELETE /mercado/regioes/:rid` · `GET /mercado/regioes/:rid/coletas` · `GET /mercado/coletas-recentes` | escrita só `admin` |
| Cadastro do terreno | `GET /lote-parametros` (`?imoveis=3,7` filtra por imóvel, até 200) · `PUT /lote-parametros/:imovelId` (o imóvel é conferido no módulo: `404 IMOVEL_NAO_ENCONTRADO`, `502` com o módulo fora do ar, `422 CAMPO_SO_DE_LOTE` para parâmetro em gleba; o corpo da atualização leva `base`, o registro visto; alterado por outra pessoa no intervalo, `400`) · `POST /lote-parametros/importar` (`{ itens }`, até 300, resultado por lote) | leitura: qualquer usuário do app; escrita: `escrita` ou `admin` (`403 SEM_PERMISSAO`) |
| Situação dos terrenos | `GET /imoveis/situacao` · `PUT /imoveis/situacao/:tipo/:id` (`{ situacao, observacao }`: `comprometido` ou `usado`, observação opcional; o imóvel é conferido no módulo: `404 IMOVEL_NAO_ENCONTRADO`, `422 TIPO_IMOVEL_INVALIDO`, `502` com o módulo fora do ar) · `PATCH /imoveis/situacao/:tipo/:id/remover` (volta ao automático; `DELETE /imoveis/situacao/:tipo/:id` faz o mesmo, e a plataforma só o aceita de `admin`) · `POST /imoveis/situacao/recalcular` → `{ ok, alterados }`, refaz todas e não toca nas marcadas à mão; ver [Modelo de Dados](modelo-de-dados) | leitura: qualquer usuário do app; marcar e voltar ao automático: `escrita` ou `admin`; recalcular só `admin` (`403 SEM_PERMISSAO`) |
| Empresas | `GET`/`POST /empresas` · `PATCH /empresas/:id` · `PATCH /empresas/:id/remover` (ou `DELETE /empresas/:id`, só `admin`) → `{ ok, estudos_desalocados }`; ver [Modelo de Dados](modelo-de-dados) | leitura: qualquer usuário do app; escrita: `escrita` ou `admin` (`403 SEM_PERMISSAO`) |
| Manutenção | `POST /manutencao/arquivar-inativos` → `{ ok, arquivados, prazo_dias }` | só `admin` (`403 SEM_PERMISSAO`) |

Eventos publicados no barramento da instância: `estudo_criado`, `estudo_status_alterado` e
`apelo_comercial_concluido`, cada um com link para o estudo. Os membros do estudo são inscritos
automaticamente.

## Veja também

- [Benchmarks](benchmarks) · [Análise de Mercado](analise-mercado) · [Empresas](empresas) · [Permissões e ciclo de vida](permissoes)
- [Estudo de Viabilidade](readme) · [Estudo Avançado](avancado)
