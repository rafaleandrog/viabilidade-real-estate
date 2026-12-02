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
| **Preço** | `fipezap_mensal` (R$/m² e yield por localidade, venda e aluguel), `anuncios` (pedido, com ponto) | `/mercado/fipezap`, `/mercado/fipezap/localidades`, `/mercado/fipezap/pareado`, `/anuncios/mapa`, `/anuncios/kpis` | `/terra/lotes-mercado`, `/terra/resumo` (preço de terreno, Terracap) |
| **Concorrência** | `lancamentos` (incorporadora, ponto, segmento, estágio de vendas, unidades, áreas, preço), `empreendimentos` | `/lancamentos/mapa` | `/produto/benchmark?raio_m&quartos&estagio` (comparáveis P25–P50–P75), `/oferta-futura/pipeline` (estoque futuro e meses de absorção) |
| **Infraestrutura e comércio** | `ancoras` (categoria, operador, marca, ponto) | `/ancoras/mapa` | `/equipamentos?bbox` (escolas, saúde), `/comercio/potencial?ponto&raios`, `/comercio/lacunas`, tráfego por trecho |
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
  `propria` são sigilosas e só quem as lê as vê. A rota genérica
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
Loteamento). O app de inteligência liga os objetos dele ao mesmo módulo por `vinculos_nucleo`:
`area_estudo`, `contorno` e `terracap_lote` → imóveis e parcelamentos; `lancamento` e
`empreendimento` → incorporações.

Então a resolução de localização tem uma ordem natural, do mais preciso ao mais largo:

1. **Imóvel do núcleo → área de estudo ou contorno vinculado** no app de inteligência
   (`/vinculos-nucleo?entidade=imoveis&nucleo_id=…`): dá geometria, centroide e localidade.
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
| **A. Módulo** (SDK ≥ 96: autoria e canal de instalação de módulo de terceiro) | O repo de inteligência publica um **módulo** de leitura (`.urbimod.tgz`, tag `<slug>-m<versao>_<sha8>`); este app o declara em `dependencias` e lê por `req.modulos.<slug>` no backend e `urbiVerso.modulo(slug, …)` no frontend, com versão de contrato, flags `ler` e toggle do admin | **É o caminho nativo** para "conteúdo que várias apps consomem" — e é o único em que o **backend** deste app lê o outro lado com a sessão do usuário, o que permite **gravar** o retrato com procedência confiável. Custo: o dado precisa morar no schema do módulo (módulo não lê schema de app), então é uma reorganização do repo de inteligência, decisão do dono. Limite declarado: não há helper de módulo em rotina (contexto de sistema) |
| **B. HTTP direto com a sessão do usuário** | O navegador lê o outro app | Só no **frontend**. Duas formas: `urbiVerso.api('/dados/inteligencia_imobiliaria/<tabela>')` é idiomática (o namespace `dados` não recebe slug) e alcança as tabelas `somente_leitura` — IVV, FipeZap, perfis, PDAD; as rotas próprias (lançamentos, âncoras, anúncios, localidades, vínculos) exigem `fetch` cru para `/api/inteligencia_imobiliaria/…`, que o SDK não documenta e precisa ser medido. Nas duas, o usuário precisa de leitura no outro app e a dependência fica não declarada (o `contas.md` chama acoplamento assim de anti-padrão). Serve para **mostrar ao vivo**, não para gravar: o servidor deste app não teria como saber se o número veio mesmo de lá |
| **C. Token de usuário de serviço** | Parâmetro `secret` (`tipo: "string"`, `secret: true`) com um token somente leitura; o backend chama a API da instância | Funciona no backend e **em rotina** (a coleta diária poderia virar fonte). Mas o token ignora a permissão de quem pediu: o usuário de serviço tem de ser de leitura sem a role `estrategico` do outro app, senão áreas sigilosas vazam para quem não as lê. É uma integração "externa" dentro da própria instância |
| **D. Disparadores** (SDK ≥ 100) | O outro app publica evento; este declara um disparador; os dois admins autorizam | Empurra fatos (ex.: "série do IVV de novembro carregada"), não responde consulta por localização. E o app de inteligência não declara evento nenhum hoje. Complemento futuro, não base |
| **E. Dados públicos do Pages** | O backend deste app baixa `data/public/*.json` do GitHub Pages | Funciona no backend e em rotina, sem credencial, com procedência no `manifest.json`. Cobre só a parte pública (domicílios, empregos, centralidade por RA e por célula), não o dado curado (lançamentos, IVV, FipeZap). A URL do Pages não está escrita no repositório: precisa ser confirmada |

**Recomendação: A como destino; B como ponte de leitura ao vivo, sem gravar.**

- A é o único desenho em que o retrato gravado no estudo tem a mesma garantia de hoje — *número sem
  procedência não entra* — porque quem lê é o servidor deste app, com o usuário do request, por um
  contrato versionado que a instalação confere.
- B permite começar sem esperar a reorganização do outro repo, desde que a tela deixe claro que é
  leitura ao vivo do outro app e nada vire número gravado nem entrada de IA gravada.
- C só se o dono quiser a coleta diária automática antes do módulo existir (D3).
- E é um ganho barato e independente: os dados públicos por RA entram no retrato gravado com
  procedência, já na primeira fase, sem depender do outro app.

## 6. Desenho proposto

### 6.1 Localização do estudo (este app)

- Novo vínculo do estudo com o recorte do app de inteligência: `inteligencia_area_id` (área de
  estudo) **ou** `inteligencia_localidade_id`, mais `latitude`/`longitude` opcionais do terreno.
  Referências **lógicas** (id inteiro), como `imovel_nucleo_id` — o app de inteligência não é módulo
  hoje, e `tabela_ref` só alcança tabela exposta por módulo.
- Sugestão automática a partir do imóvel do núcleo (§ 4, passo 1), com confirmação do usuário.
- A região monitorada (`regiao_mercado_id`) continua existindo; ela é da coleta de notícias, não do
  recorte de dados.
- Mudança de `schema.json` com colunas novas → precisa da decisão de `versao` e da regra de migração
  do repositório (só bumpa com migração; colunas novas nulas não pedem migração de dado).

### 6.2 A página Análise de mercado do Avançado, reorganizada por blocos

Mantém o que existe (projeto × mercado, macros, coletas) e soma blocos, cada um com **fonte, recorte
e data de referência** visíveis:

| Bloco | Conteúdo | Origem (implementado hoje → spec) |
|---|---|---|
| **Projeto × mercado** | os três indicadores de hoje, com o lado mercado passando a vir de dado medido: preço do projeto × FipeZap da localidade e × IVV regional (preço de venda/m²); velocidade do projeto × IVV regional por faixa de quartos | `/mercado/fipezap`, `/mercado/ivv-regional` |
| **Demanda** | população, domicílios e crescimento, empregos, renda, pirâmide etária e aluguel × próprio (PDAD) da localidade; posição dela no ranking da cidade | `/diagnostico/perfil`, `/diagnostico/ranking`, `ra_aggregates.json` → `/produto/demanda`, `/produto/capacidade` |
| **Oferta e concorrência** | lançamentos próximos (nome, incorporadora, estágio de vendas, unidades, estoque, área, preço), anúncios ativos na localidade com mediana e P25–P75 do R$/m², contra o preço do projeto | `/lancamentos?bbox`, `/anuncios/kpis` (distância calculada aqui) → `/produto/benchmark`, `/oferta-futura/pipeline` |
| **Infraestrutura e entorno** | âncoras (escola, saúde, mobilidade, parque, shopping, supermercado, universidade) por distância; centralidade viária | `/ancoras?bbox`, `ra_aggregates.json` → `/equipamentos`, `/comercio/potencial` |
| **Terreno e regulação** | zoneamento e restrições do sítio | só na spec (`/estudos/:id/sitio`) — aparece quando existir |
| **Macro** | IPCA, Selic, INCC, Focus | hoje vem da IA; passa a `/mercado/macro` quando existir |

### 6.3 O retrato congelado

Cada "Atualizar dados de mercado" grava um **retrato** no estudo (a tabela `analise_mercado` ganha
um JSON por bloco, ou uma tabela-filha), com a versão do contrato lido, o recorte e a data. O estudo
**Aprovado** mostra o retrato da aprovação, não o dado de hoje — o princípio do item 6 do Estado da
Arte ("é o número que a diretoria viu"). Com a via B, não há retrato gravado; com A (ou C), há.

### 6.4 A leitura subjetiva

A IA deixa de responder "o que você sabe do mercado" e passa a **interpretar o retrato**: recebe os
blocos como texto estruturado e devolve, para cada um dos seis fatores que o app já usa
(localização, infraestrutura, vetor de crescimento, concorrência, demanda, segurança jurídica), uma
nota, a justificativa e **qual indicador do retrato a sustenta**. Nota sem indicador citado é
descartada pelo servidor, a mesma trava de hoje. É o papel que o Apelo Comercial tinha no Avançado
(#1049), agora sobre dado medido em vez de documento anexado; e vale também para o Preliminar
depois.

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
| 0 | este repo | Medir na Pinguim: o app de inteligência instalado e o que de fato foi importado nele (volumes por tabela), o `fetch` cru do navegador para a API dele com a sessão do usuário (via B), as roles necessárias e a URL do Pages (via E) | — |
| 1 | este repo | Localização do estudo (§ 6.1) e sugestão pelo imóvel do núcleo | D1 |
| 2 | este repo | Blocos ao vivo pela via B, sem gravar (§ 6.2), com o que já está implementado lá | Fase 0, D2 |
| 3 | repo de inteligência | Módulo de leitura com as consultas por recorte (e as rotas de raio/benchmark) | D2 |
| 4 | este repo | Troca B → A; retrato congelado (§ 6.3); leitura subjetiva da IA (§ 6.4) | Fase 3 |
| 5 | este repo | Coleta diária com fonte (via C ou disparador), se o dono quiser | D3 |

## 8. Decisões do dono

- **D1.** O recorte do estudo é a **área de estudo** do app de inteligência (o mesmo conceito, já com
  geometria e vínculo ao imóvel) ou só a **localidade** + ponto? Recomendação: área de estudo quando
  houver, localidade como mínimo.
- **D2.** Reorganizar o repo de inteligência para publicar um **módulo** de leitura (via A)?
  É o que permite gravar o retrato com garantia. Sem isso, a integração fica só como leitura ao vivo.
- **D3.** Vale um **usuário de serviço** somente leitura (via C) para a coleta diária deixar de rodar
  sem fonte, antes do módulo?
- **D4.** A página vale também para o **Preliminar** (hoje ele só tem o Apelo)?
- **D5.** Rotas que só existem na spec do outro app (benchmark por raio, demanda/capacidade, sítio,
  equipamentos) entram como pedido para lá, ou a página espera?
- **D6.** O app de inteligência é só do DF hoje (`cidades` com uma entrada ativa). Estudo fora do DF
  mostra a página como hoje, sem os blocos?
- **D7.** Com 22 lançamentos sem preço e 35 âncoras, a concorrência e a infraestrutura vão aparecer
  quase vazias. A curadoria desses dados no app de inteligência entra no mesmo plano, ou a página
  nasce mostrando o que houver, com o tamanho da amostra visível?

## 9. Achado de passagem

O comentário de `backend/rotinas.ts` diz que `mercado_busca_url`/`mercado_busca_chave` saíram do
manifesto porque não se sabia o vocabulário de `parametros`. O SDK fixado documenta: os tipos são
`numero`, `bool`, `string` e `texto_longo`, e chave vai em `string` com `secret: true`, sem `padrao`
(`config-app.md`). O `"tipo": "texto"` era mesmo inválido. Registrado como observação no painel, não
consertado aqui.
