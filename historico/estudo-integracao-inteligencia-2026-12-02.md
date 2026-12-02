# Estudo — Análise de mercado alimentada pelo app Inteligência Imobiliária (2026-12-02)

> Nota datada. É um **estudo de desenho**, não uma spec aprovada: nada aqui está implementado, e as
> decisões marcadas **D1–D7** são do dono. Item do Estado da Arte que avança: **7 (Mercado e Apelo
> Comercial por IA que de fato produzem leitura)**. Toca de leve o **0.5** (risco) e o **0.11**
> (potencial do terreno), sem pretender cumpri-los.

## 1. A pergunta

Pedido do dono: conectar a seção **Análise de mercado** dos estudos ao app **Inteligência
Imobiliária** (`rafaleandrog/inteligencia-real-estate::inteligencia_imobiliaria`) para trazer tudo o
que ajuda a avaliar, de forma subjetiva, a viabilidade de cada estudo a partir da localização dele:
demanda, oferta, concorrência, infraestrutura e o resto. No mesmo pedido, a página Apelo Comercial
sai do Avançado (issue #1049), o que deixa a Análise de mercado como o lugar único da leitura de
mercado no Avançado.

O que foi lido: o código e o `schema.json` deste app; o app de inteligência no `main` em `c6a37f2`
(manifesto `0.1.3`, `schema.json`, rotas em `apps/inteligencia_imobiliaria/backend/rotas/`,
`docs/SPEC_URBIVERSO.md`); e a documentação do SDK `93.0.0` (o pin deste app) e do `100.0.0` (o
piso do app de inteligência).

## 2. O que existe hoje deste lado

**A página Análise de mercado (Avançado).** Compara três números do projeto, derivados do estudo
(preço R$/m², custo de obra R$/m², velocidade %/mês) com um **retrato de mercado** gerado pela IA e
gravado em `analise_mercado` (preço, custo, VSO, IPCA, Selic, INCC, Focus, riscos nos seis fatores
do Apelo). A IA do UrbiVerso não navega: sem fonte, ela só tem a memória do modelo, e a normalização
do servidor descarta número sem origem. A coleta diária das regiões monitoradas roda
`sem_fonte_externa` em toda instância — nunca gravou nada.

**Onde o estudo diz que está.** Pouco, e nada geográfico:

| Campo | O que é | Serve para cruzar com o outro app? |
|---|---|---|
| `estudos.uf` | sigla | só para escolher cidade |
| `estudos.regiao_mercado_id` | região monitorada: nome, UF e palavras-chave em texto | não — não tem código nem geometria |
| `estudo_imoveis.imovel_nucleo_id` | id de lote ou gleba do módulo imobiliário | **sim** (ver § 4) |

Não há latitude, longitude, polígono, código IBGE nem localidade (RA/bairro) no estudo.

## 3. O que o app de inteligência tem

É um app UrbiVerso de verdade (manifesto, `schema.json`, backend próprio, `sdk_min: 100`,
`shell_min: 0.56.37`), focado no Distrito Federal, com dado rastreável (`procedencias`,
`importacoes`, `achados_qualidade`). A **spec** dele descreve muito mais do que o código entrega
hoje; a coluna "implementado" diz o que há rota no `main`.

| Dimensão | Dado (tabela) | Implementado hoje (rota de leitura) | Só na spec |
|---|---|---|---|
| **Território** | `cidades` (código IBGE, centro), `localidades` (RA/bairro, código, área, ponto de referência), `contornos` (geometria, bbox, centroide) | `/cidades`, `/localidades`, `/localidades/:id`, `/contornos?bbox` | `/territorio/enriquecer?ponto=lat,lng&raios=` (métricas por anel em volta de um ponto) |
| **Demanda** | `localidade_perfis` (população, densidade, renda per capita, faixas etárias, domicílios), `pdad_observacoes` (PDAD/DF), `celula_metricas` (grade H3) | `/diagnostico/perfil`, `/diagnostico/comparar`, `/diagnostico/ranking`, `/celulas/mapa` | `/produto/demanda` (déficit, coabitação, crescimento domiciliar), `/produto/capacidade` (domicílios por faixa de preço alcançável) |
| **Velocidade de vendas** | `ivv_mensal` (cidade: oferta, vendas, lançamentos, distratos, preço pedido e de venda/m²), `ivv_regional` (por localidade e faixa de quartos) | `/mercado/ivv`, `/mercado/ivv-regional`, `/mercado/ivv/acumulado`, `/periodo`, `/sazonalidade` | — |
| **Preço** | `fipezap_mensal` (R$/m² e yield por localidade, venda e aluguel), `anuncios` (pedido, com ponto) | `/mercado/fipezap`, `/mercado/fipezap/localidades`, `/mercado/fipezap/pareado`, `/anuncios?bbox&localidade&…`, `/anuncios/mapa`, `/anuncios/kpis` | `/terra/lotes-mercado`, `/terra/resumo` (preço de terreno, Terracap) |
| **Concorrência** | `lancamentos` (incorporadora, ponto, segmento, estágio de vendas, unidades, estoque, áreas, preço) | `/lancamentos?bbox&localidade&estagio_vendas&…`, `/lancamentos/:id`, `/lancamentos/mapa` | `/produto/benchmark?raio_m&quartos&estagio` (comparáveis P25–P50–P75), `/oferta-futura/pipeline` (estoque futuro e meses de absorção); a tabela `empreendimentos` |
| **Infraestrutura e comércio** | `ancoras` (categoria, operador, marca, ponto) | `/ancoras?bbox&categoria&…`, `/ancoras/mapa` | `/equipamentos?bbox` (escolas, saúde), `/comercio/potencial?ponto&raios`, `/comercio/lacunas`, tráfego por trecho |
| **Regulação e sítio** | — | — | `/estudos/:id/sitio` (zonas do PDOT, restrições, área líquida estimada), `/territorio/restricoes` |
| **Macro** | — | — | `/mercado/macro` (`series_macro`) |
| **Leitura qualitativa** | `areas_estudo` (área com geometria, estágio, decisão) | `/estudos`, `/estudos/:id` | `/estudos/:id/dossie` (quatro escalas: regional, urbana, entorno, sítio), `/analises/area` (IA sobre a área), `/achados` |
| **Vínculo com o núcleo** | `vinculos_nucleo` | `/vinculos-nucleo?entidade&nucleo_id` | — |

Além do app, o repositório publica no GitHub Pages, sem autenticação, os **dados públicos**
derivados pelo `pipeline/` (IBGE, Ipea, OSM, GeoPortal): `data/public/ra_aggregates.json` (por RA:
domicílios 2010/2022, empregos, centralidade viária, km de via), a grade de domicílios (200 m e
1 km), empregos e renda em hexágonos H3 e a centralidade viária, com `manifest.json` de procedência.

Observações que pesam no desenho:

- **Consulta por raio não existe ainda.** O recorte espacial que há é por `bbox` (em `/anuncios`,
  `/lancamentos`, `/ancoras` e `/contornos`) e por localidade; "concorrentes a 3 km do terreno" é
  um `bbox` mais a distância calculada deste lado, só com coordenada de precisão `exata_fonte` ou
  `manual`. A rota `/produto/benchmark` com raio é da spec.
- **O volume de dado é pequeno hoje.** Pelos números do contrato de dados do site (a importação na
  instância não foi medida): 22 lançamentos, nenhum com preço preenchido; 35 âncoras curadas;
  cerca de 158 anúncios, a maioria com coordenada aproximada; IVV regional de um único mês; renda
  per capita em 0 de 35 perfis. **Só o DF** (`cidades` tem uma entrada, código IBGE 5300108).
- **Ainda não há no app:** macro (IPCA, Selic, INCC, CUB), zoneamento, déficit habitacional,
  crédito, IA, eventos e rotinas. O dado entra por importação de CSV e cadastro manual.
- **Permissão.** Todo `GET` exige só nível `leitura` no app de inteligência; áreas de estudo do tipo
  `propria` são sigilosas: só as veem o admin do app, quem tem a role `estrategico` ou `curador` e o responsável da área. A rota genérica
  `/api/dados/inteligencia_imobiliaria/<tabela>` está aberta (só leitura) nas tabelas
  `somente_leitura`: `cidades`, `localidade_perfis`, `ivv_mensal`, `ivv_regional`,
  `fipezap_mensal`, `pdad_observacoes`, `pdad_figuras`, `procedencias`, os eventos de anúncio e
  lançamento e `coletas`. `anuncios`, `lancamentos`, `ancoras`, `localidades`, `contornos` e
  `celulas` estão `restrito`: só pelas rotas próprias.
- **O app de inteligência tem a própria "viabilidade expedita"** (`/viabilidade/simular`, método
  residual) **na spec**. Não é o motor deste app e não deve ser consumida como resultado; o que
  interessa aqui é o dado de mercado e de território.

## 4. A chave comum: o imóvel do módulo imobiliário

Os dois apps declaram dependência do mesmo módulo, `urbiverso/modulos-urbiverso::imobiliario`. Este
app guarda o terreno do estudo em `estudo_imoveis.imovel_nucleo_id` (lote na Incorporação, gleba no
Loteamento). O app de inteligência liga os objetos dele ao mesmo módulo por `vinculos_nucleo`. Hoje
a rota de vínculo só aceita os tipos cuja tabela já existe: `area_estudo` → imóveis, parcelamentos e
matrículas; `contorno` → imóveis e parcelamentos; `lancamento` → incorporações. O vocabulário já
prevê `terracap_lote` e `empreendimento`, mas as tabelas deles são de fase futura.

Então a resolução de localização tem uma ordem natural, do mais preciso ao mais largo:

1. **Imóvel do núcleo → área de estudo ou contorno vinculado** no app de inteligência
   (`/vinculos-nucleo?entidade=imoveis&nucleo_subtipo=lote|gleba&nucleo_id=…`): dá geometria,
   centroide e localidade. O `nucleo_subtipo` é obrigatório na consulta: o id de imóvel é por
   subtipo (lote e gleba têm sequências próprias), e sem ele o mesmo número pode trazer o vínculo
   de outro imóvel. Lote na Incorporação, gleba no Loteamento.
2. **Área de estudo escolhida à mão** (quando o terreno não tem vínculo): o estudo guarda o id.
3. **Localidade (RA/bairro) escolhida à mão**: dá demanda, IVV regional e FipeZap, sem raio.
4. **Cidade/UF**: só série municipal (IVV da cidade) — a mesma abrangência que o retrato de hoje
   já declara em `abrangencia`.

O estudo passa a guardar o recorte resolvido (§ 6.1), para a análise não mudar de lugar sozinha.

## 5. Como dois apps conversam no UrbiVerso

O SDK é taxativo: apps não importam código uma da outra, não leem o schema da outra e **"se
comunicam exclusivamente via API"**, com o middleware checando permissão como para qualquer cliente
(`overview.md` § Comunicação entre apps). O que a plataforma oferece de fato, medido nos dois SDKs:

| Via | Como | Serve aqui? |
|---|---|---|
| **A. Módulo de terceiro** (contrato de autor desde o SDK 96; o canal que instala módulo de pacote está documentado no 100 e não existe no 93, o pin deste app) | O repo de inteligência publica um **módulo** de leitura (`.urbimod.tgz`, tag `<slug>-m<versao>_<sha8>`); este app o declara em `dependencias`, com versão de contrato, flags `ler` e toggle do admin | **É o caminho nativo** para "conteúdo que várias apps consomem". Pelo **backend**, `req.modulos.<slug>` tem os quatro métodos do contrato: `batch` e `buscarPorChave` (servidos pela fatia do módulo, `batch` e `chave`), `chamarSubrecurso` (POST) e `atualizar` (PATCH). `buscarPorChave` lê por chave natural, uma linha por chave, pelo `buscar` que a fatia do próprio módulo implementa: uma série por localidade e mês sai enumerando as chaves (em `ivv_regional`, também a faixa de quartos), se o módulo as declarar. Para recorte espacial, o `chamarSubrecurso` faz *"fetch HTTP interno … com cookie do request original propagado"* em qualquer caminho do módulo e devolve a resposta: um módulo com rotas `POST` de consulta deixaria o servidor deste app ler o `bbox` — com nível `escrita` neste app (o gate de todo POST) e a flag que a rota do módulo exigir, que pode ser só `ler`. Isso está documentado para os módulos da plataforma, não para módulo de terceiro: **a medir**. Custo: o dado precisa morar no schema do módulo, então é uma reorganização do repo de inteligência; e este app teria de subir o pin do SDK. Não há helper de módulo em rotina |
| **B. HTTP com a sessão do usuário, pelo navegador** | O navegador lê o outro app | Só no **frontend**. O SDK diz para apps usarem a API uma da outra (`/api/outra-app/...`) e avisa que `fetch` cru *"perde o auto-prefix e a autenticação"*; `urbiVerso.api()` injeta o slug deste app nas rotas próprias, e o exemplo de `api('/dados/…')` do SDK é da própria app. Se `api('/dados/inteligencia_imobiliaria/<tabela>')` alcança as tabelas `somente_leitura` de outro app, e como chamar as rotas próprias dele (lançamentos, âncoras, vínculos) com a sessão, é coisa a **medir na Fase 0**, não fato. O usuário precisa de leitura no outro app. Serve para **mostrar ao vivo**, não para gravar: o servidor deste app não saberia se o número veio mesmo de lá |
| **C. Token de usuário de serviço** | Parâmetro `secret` (`tipo: "string"`, `secret: true`) com um token somente leitura; o backend chama a API da instância | É o caso que o SDK nomeia: *"App chamando app \| Token de serviço Bearer \| Backend de uma app acessando API de outra"* (`autenticacao.md`, SDK 100). Funciona no backend, **em qualquer rota** (inclusive `bbox`) e **em rotina** (a coleta diária poderia virar fonte). Mas o token ignora a permissão de quem pediu: o usuário de serviço tem de ser só de leitura, sem a role `estrategico` nem a `curador` do outro app e sem ser responsável de área, senão áreas sigilosas vazam para quem não as lê. É uma integração "externa" dentro da própria instância |
| **D. Disparadores** (piso `sdk_min: 95` e `shell_min: "0.56.26"`; o doc não existe no SDK 93) | O outro app publica evento; este declara um disparador; os dois admins autorizam | Empurra fatos (ex.: "série do IVV de novembro carregada"), não responde consulta por localização. E o app de inteligência não declara evento nenhum hoje. Complemento futuro, não base |
| **E. Dados públicos do Pages** | O backend deste app baixa `data/public/*.json` do GitHub Pages | Funciona no backend e em rotina, sem credencial, com procedência no `manifest.json`. Cobre só a parte pública (domicílios, empregos, centralidade por RA e por célula), não o dado curado (lançamentos, IVV, FipeZap). A URL base aparece nos `$id` dos schemas públicos (`https://rafaleandrog.github.io/inteligencia-real-estate/data/public/…`); falta confirmar que está publicada |

**Nenhuma via sozinha cobre o retrato gravado inteiro.** O que o servidor deste app consegue ler e
gravar com procedência:

| Parte do retrato | A (módulo) | C (token) | E (Pages) |
|---|---|---|---|
| Séries por localidade e mês (IVV, FipeZap, perfil, PDAD) | sim, pela chave natural que o `buscar` da fatia do módulo aceitar | sim | — |
| Recorte espacial (lançamentos, âncoras, anúncios por `bbox`) | a medir: rota `POST` de consulta via `chamarSubrecurso`, não documentada para módulo de terceiro | sim | — |
| Dados públicos por RA e célula | — | — | sim |

**Recomendação: B para mostrar ao vivo desde já; C + E para o retrato gravado; A só se o dono quiser
o módulo para outros apps também.**

- B começa sem mudar o outro repo, desde que a tela deixe claro que é leitura ao vivo e nada vire
  número gravado nem entrada da IA.
- C é a via que o SDK nomeia para o backend de um app ler outro (a emissão do token, somente leitura, é a de `tokens-api.md`, para um usuário de `natureza: servico`), lê tudo o que a página mostra,
  inclusive o recorte espacial, e funciona em rotina. O preço é um usuário de serviço sem acesso às
  áreas sigilosas (D3).
- E é barato e independente: os dados públicos por RA entram no retrato com procedência.
- A é o desenho mais limpo da plataforma, mas pede reorganizar o repo de inteligência e subir o pin
  do SDK deste app, e a leitura de recorte espacial pelo servidor depende de um uso de
  `chamarSubrecurso` que o SDK não documenta para módulo de terceiro (D2).

## 6. Desenho proposto

### 6.1 Localização do estudo (este app)

- Novo vínculo do estudo com o recorte do app de inteligência: `inteligencia_area_id` (área de
  estudo) **ou** `inteligencia_localidade_id`, mais `latitude`/`longitude` opcionais do terreno.
  Referências **lógicas** (id inteiro), como `imovel_nucleo_id` — o app de inteligência não é módulo
  hoje, e `tabela_ref` só alcança tabela exposta por módulo.
- Sugestão automática a partir do imóvel do núcleo (§ 4, passo 1), com confirmação do usuário.
- **O recorte resolvido (centroide, localidade, `bbox`) é gravado no estudo na confirmação**, e a
  origem dele depende da área:
  - área de estudo **não sigilosa** ou localidade: o **servidor** relê o recorte pela via C a partir
    do id, e grava com procedência;
  - área **`propria`**: só a leem, no app de inteligência, o admin, quem tem a role `estrategico` ou
    `curador` e o responsável da área — o token de serviço da via C não a lê. O recorte vem então do navegador
    de quem confirma (via B, a medir na Fase 0) e é gravado como **escolha declarada pelo usuário**,
    com quem e quando, não como dado lido pelo servidor. É a mesma ressalva de procedência que a via
    B tem no §5, aceita aqui só para a localização, nunca para número de mercado.
  - a contrapartida também é do dono: gravar o recorte de uma área sigilosa o expõe a todos os
    membros do estudo, que podem não ler aquela área (D1).
- A região monitorada (`regiao_mercado_id`) continua existindo; ela é da coleta de notícias, não do
  recorte de dados.
- Mudança de `schema.json` com colunas novas toca uma divergência já registrada no `CLAUDE.md` como
  pendência do dono: pela regra deste repositório, a `versao` só sobe com migração (e colunas novas
  nulas não pedem migração de dado); pelo SDK (`distribuicao.md`), *"A `versao` avança a cada mudança
  de `schema.json`, migração ou piso"*, *"inclusive para `schema.json` alterado **sem migração**"*. A
  Fase 1 precisa dessa resposta (D1).

### 6.2 A página Análise de mercado do Avançado, reorganizada por blocos

Mantém o que existe (projeto × mercado, macros, coletas) e soma blocos, cada um com **fonte, recorte
e data de referência** visíveis:

| Bloco | Conteúdo | Origem (implementado hoje → spec) |
|---|---|---|
| **Projeto × mercado** | os três indicadores de hoje. Dois passam a ter o lado mercado medido: preço do projeto × FipeZap da localidade e × IVV regional (preço de venda/m²); velocidade do projeto × IVV regional por faixa de quartos. O **custo de obra** não tem fonte no app de inteligência (nem CUB nem outra série de custo de construção): segue vindo do retrato da IA, com a trava de origem que já existe, e passa a ser rotulado como estimativa da IA (hoje a tela mostra só a confiança e a origem), até haver fonte (D5) | `/mercado/fipezap`, `/mercado/ivv-regional`; custo de obra sem rota |
| **Demanda** | população, domicílios e crescimento, empregos, renda, pirâmide etária e aluguel × próprio (PDAD) da localidade; posição dela no ranking da cidade | `/diagnostico/perfil`, `/diagnostico/ranking`, `ra_aggregates.json` → `/produto/demanda`, `/produto/capacidade` |
| **Oferta e concorrência** | lançamentos próximos (nome, incorporadora, estágio de vendas, unidades, estoque, área, preço), anúncios ativos na localidade com mediana e P25–P75 do R$/m², contra o preço do projeto | `/lancamentos?bbox`, `/anuncios/kpis` (distância calculada aqui) → `/produto/benchmark`, `/oferta-futura/pipeline` |
| **Infraestrutura e entorno** | âncoras (escola, saúde, mobilidade, parque, shopping, supermercado, universidade) por distância; centralidade viária | `/ancoras?bbox`, `ra_aggregates.json` → `/equipamentos`, `/comercio/potencial` |
| **Terreno e regulação** | zoneamento e restrições do sítio | só na spec (`/estudos/:id/sitio`) — aparece quando existir |
| **Macro** | IPCA, Selic, INCC, Focus | hoje vem da IA; passa a `/mercado/macro` quando existir |

### 6.3 O retrato congelado

Cada "Atualizar dados de mercado" grava um **retrato novo** — uma linha por retrato, sem
sobrescrever o anterior —, com a via de leitura (e, quando houver, a versão do contrato: só a via A
tem uma; pela C e pela E fica a data e o `manifest.json` de procedência), o recorte, a data e quem
pediu.
Hoje a página não garante isso: o `POST` da análise sobrescreve a única linha de `analise_mercado`
do estudo, e o aprovador continua podendo escrever em estudo Aprovado.

Por isso o desenho precisa **congelar na aprovação**: a transição para `aprovado` grava no estudo
qual retrato vale, e a leitura de um estudo Aprovado mostra esse retrato, não o dado de hoje. O
retrato congelado é **o que o aprovador estava vendo**, não "o mais recente": a ação de aprovar envia
o id do retrato exibido, e o servidor recusa a transição se ele já não for o vigente (outro membro
pediu um retrato novo no meio), pedindo que a tela seja recarregada. Um retrato novo pedido depois disso fica como "atualização posterior",
lado a lado, sem tomar o lugar do aprovado. É o item 6 do Estado da Arte: o estudo aprovado
*"precisa ser o número que ela viu"*.

Com a via B não há retrato gravado; com C e E, há; com A, haveria, se o dono a escolher (D2). Os
números que ainda não têm via de leitura — custo de obra e macro — entram no retrato como hoje: do
retrato da IA, com a origem que ela declarou e a trava do servidor, marcados como estimativa da IA.

### 6.4 A leitura subjetiva

Onde há dado medido, a IA deixa de responder "o que você sabe do mercado" e passa a **interpretar o
retrato** (custo de obra e macro seguem vindo dela até haver fonte): recebe os
blocos como texto estruturado e devolve, para cada um dos seis fatores que o app já usa
(localização, infraestrutura, vetor de crescimento, concorrência, demanda, segurança jurídica), uma
nota, a justificativa e **qual indicador do retrato a sustenta**. Nota sem indicador citado, ou
citando indicador que o retrato não tem, é descartada pelo servidor.

Essa trava **é trabalho novo de backend**, com schema de resposta e testes próprios. A de hoje não
serve: a normalização do Apelo aceita qualquer nota válida de 1 a 5 sem cobrar fonte, e a da Análise
de mercado cobra origem só dos indicadores numéricos.

É o papel que o Apelo Comercial terá deixado no Avançado quando a #1049 for entregue, agora sobre
dado medido em vez de documento anexado; e vale também para o Preliminar depois (D4).

### 6.5 Regras que não mudam

- Número sem procedência não entra (normalização no servidor).
- O lado projeto continua derivado do estudo, nunca digitado.
- Sem dado, `—`; nunca zero.
- Ausência do outro app (não instalado, sem permissão, fora do ar) degrada a página para o que ela
  é hoje, com o motivo dito — nunca derruba a página.
- Nenhum número do app de inteligência entra no motor de fluxo ou na Proforma: a análise é
  comparativa e subjetiva, não premissa.

## 7. Fases

| Fase | Onde | O quê | Depende de |
|---|---|---|---|
| 0 | este repo | Medir na Pinguim: o app de inteligência instalado e o que de fato foi importado nele (volumes por tabela); se o navegador, de dentro deste app, lê o outro com a sessão do usuário (`api('/dados/…')` e as rotas próprias, via B); as roles necessárias; e se a URL do Pages está publicada (via E) | — |
| 1 | este repo | Localização do estudo (§ 6.1) e sugestão pelo imóvel do núcleo. Sem a via C (D3 recusada ou pendente), todo recorte entra como escolha declarada pelo usuário, como o da área `propria` | D1, D3, Fase 0 |
| 2 | este repo | Blocos ao vivo pela via B, sem gravar (§ 6.2), com o que já está implementado lá | Fase 0 |
| 3 | este repo | Retratos gravados pelo servidor (via C e E), um por pedido, e o congelamento na aprovação (§ 6.3) | D2, D3 |
| 4 | este repo | Leitura subjetiva da IA sobre o retrato, com a trava nova de nota com indicador (§ 6.4) | Fase 3 |
| 5 | repo de inteligência | Rotas e séries que faltam (raio, benchmark, demanda, sítio, equipamentos, séries macro com o custo de construção) e, se o dono quiser, o módulo de leitura (via A) | D2, D5 |

## 8. Decisões do dono

- **D1.** O recorte do estudo é a **área de estudo** do app de inteligência (o mesmo conceito, já com
  geometria e vínculo ao imóvel) ou só a **localidade** + ponto? Recomendação: área de estudo quando
  houver, localidade como mínimo. Junto: as colunas novas sobem a `versao` (regra do SDK) ou não
  (regra deste repositório)? E, para área `propria`, aceitar que o recorte gravado no estudo fique
  visível a todos os membros dele, ou exigir que o estudo use a localidade nesse caso?
- **D2.** Reorganizar o repo de inteligência para publicar um **módulo** de leitura (via A)? Ele é o
  desenho nativo e serve a outros apps; o servidor deste app leria por chave natural, e o recorte
  espacial dependeria de rotas de consulta via `chamarSubrecurso`, uso que o SDK não documenta para
  módulo de terceiro e que teria de ser medido. Sem ele, o retrato gravado vem da via C.
- **D3.** Vale um **usuário de serviço** somente leitura do app de inteligência, sem as roles
  `estrategico` e `curador` e sem ser responsável de área (via C), para o servidor gravar o retrato e a coleta diária deixar de rodar sem fonte?
- **D4.** A integração vale também para o **Preliminar**? Lá a aba chamada "Análise de Mercado" é o
  Apelo Comercial (análise do imóvel por IA sobre documentos anexados), não a comparação com o
  mercado que o Avançado tem.
- **D5.** Rotas e séries que só existem na spec do outro app (benchmark por raio,
  demanda/capacidade, sítio, equipamentos, séries macro com o custo de construção, como o CUB-DF)
  entram como pedido para lá, ou a página espera? Até a série de custo existir, o custo de obra de
  mercado continua vindo da IA.
- **D6.** O app de inteligência é só do DF hoje (`cidades` com uma entrada ativa). Estudo fora do DF
  mostra a página como hoje, sem os blocos?
- **D7.** Com 22 lançamentos sem preço e 35 âncoras, a concorrência e a infraestrutura vão aparecer
  quase vazias. A curadoria desses dados no app de inteligência entra no mesmo plano, ou a página
  nasce mostrando o que houver, com o tamanho da amostra visível?

## 9. O que a spec de cada fase precisa resolver

O estudo fixa o desenho; os pontos abaixo são de implementação e ficam para a spec da fase, onde
cabem critérios de aceite e testes:

- **Fase 1 — distinguir área sigilosa de id inválido.** Para um token sem role, o app de inteligência
  responde `404` à área `propria`, a mesma resposta de id inexistente ou removido. A spec diz como o
  servidor decide que um recorte declarado pelo navegador é aceitável, sem gravar id inválido.
- **Fase 3 — aprovação atômica.** Conferir que o retrato exibido ainda é o vigente e passar o estudo
  a `aprovado` têm de acontecer na mesma transação ou por atualização condicional; senão uma
  atualização entra entre as duas e a aprovação congela um retrato que já não é o vigente. É a mesma
  classe da #865 (checagem e escrita não atômicas na mudança de status).
- **Fase 3 — duplicação e derivação.** Hoje a duplicação copia toda coluna do estudo fora da lista de
  não copiáveis e trata `analise_mercado` como uma linha por estudo. Com retratos múltiplos e um
  retrato congelado, a spec define o que a cópia leva: nenhum retrato congelado (a cópia nasce em
  Rascunho) e quais retratos, se algum.
- **Fase 3 — retratos múltiplos no schema.** `analise_mercado` deixa de ser uma linha por estudo; a
  spec escolhe entre tabela-filha nova e mudança da existente, com a regra de `versao` da D1.

## 10. Achado de passagem

O comentário de `backend/rotinas.ts` diz que `mercado_busca_url`/`mercado_busca_chave` saíram do
manifesto porque não se sabia o vocabulário de `parametros`. O SDK fixado documenta: os tipos são
`numero`, `bool`, `string` e `texto_longo`, e chave vai em `string` com `secret: true`, sem `padrao`
(`config-app.md`). O `"tipo": "texto"` era mesmo inválido. Registrado como observação no painel, não
consertado aqui.
