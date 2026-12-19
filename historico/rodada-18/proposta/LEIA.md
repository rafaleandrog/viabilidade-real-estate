# Rodada 18 — a proposta aprovada pelo dono

Capturas da "Proposta — padrão único (definitivo)", tiradas do canvas privado do dono
("Viabilidade — 3 padrões de interface", faixa de cima), em 1360 px de largura, tema escuro.
São a **referência visual** das fases da Rodada 18 (guarda-chuva #1080). As decisões D1 a D16 de
lá valem sobre estas imagens. Os números são de exemplo.

O mock-up foi desenhado à mão, com HTML e CSS próprios. A versão que vai para o app usa os
primitivos `urbi-*` da plataforma: mesma estrutura, mesmo conteúdo, mesma ordem e mesmos
comportamentos, mas o desenho de cada peça é o da plataforma. Como cada tela fica com os
primitivos de verdade está em `../prototipo/capturas/`, e a comparação elemento a elemento em
`../fidelidade.md`.

## Quais imagens valem

| Arquivo | Tela | Situação |
|---|---|---|
| `G-Estudos.png` | Painel · Estudos | vale |
| `G-Terrenos.png` | Painel · Terrenos | vale |
| `G-Benchmark.png` | Painel · Benchmark | vale |
| `G-Curvas.png` | Painel · Curvas | vale |
| `G-Regioes.png` | Painel · Regiões monitoradas | vale |
| `G-Resumo.png` | Estudo · Resumo | vale |
| `G-Empreendimento.png` | Estudo · Empreendimento (sub-aba Cronograma) | vale |
| `G-Custos.png` | Estudo · Custos (sub-aba Obras) | vale |
| `G-Viabilidade.png` | Estudo · Viabilidade (sub-aba Receitas) | vale |
| `G-Funding.png` | Estudo · Funding (versão das três abas) | **substituída** por `X-FundingProposta` e `X-FundingJanela` (D12) |
| `X-FundingProposta.png` | Estudo · Funding, página única | vale |
| `X-FundingJanela.png` | Estudo · Funding, janela de operação aberta | vale |
| `X-FundingHoje.png` | Estudo · Funding como era (cartões e três abas) | só registro do estado anterior |
| `G-Resultados.png` | Estudo · Resultados (sub-aba Proforma) | vale |
| `G-Cenarios.png` | Estudo · Cenários | vale |
| `G-Mercado.png` | Estudo · Análise de mercado | vale |

## Elementos comuns

**Painel (as cinco telas gerais).** Barra do topo da instância (marca, busca, sino, avatar). Título
da aba à esquerda; no centro, as abas gerais em pílulas: Estudos, Terrenos, Benchmark, Curvas,
Regiões monitoradas; à direita, a ação principal da aba (Novo estudo, Novo indicador, Nova curva,
Nova região; em Terrenos, "Abrir no Núcleo").

**Estudo Avançado (as oito páginas).** De cima para baixo:

1. **Cabeçalho** com a faixa de imagem (skyline) atrás do título. Trilha "‹ Estudos · Incorporação ·
   Avançado", nome do estudo, selo de status ("Em análise") e as ações Exportar, Duplicar e "⋯".
   No Resumo a faixa é mais alta e traz o rótulo "Imagem principal".
2. **Barra de etapas** em pílulas, na ordem de D1: Resumo, Empreendimento, Custos, Viabilidade,
   Funding, Resultados, Cenários, Análise de mercado. Cada etapa tem um sinal: ✓ concluída,
   ! pendente com a pílula "1 pendência", ou o número da etapa quando está a fazer (Cenários, 7).
   A etapa ativa fica destacada.
3. **Sub-abas** da etapa, em pílulas (Informações/Cronograma/Tipologias/Data room;
   Terreno/Obras/Diretos/Indiretos/Financeiro; Receitas/Financeiro; Fluxo de Caixa/Proforma/Análise
   Financeira).
4. **Painel "Resultado ao vivo"** à direita, nas páginas de preenchimento (Empreendimento, Custos,
   Viabilidade, Funding — D2), com o botão "Recolher": margem de caixa, mini-gráfico do fluxo
   acumulado, VGV potencial, TIR, VPL, payback, exposição máxima, um aviso com as pendências e o
   botão "Ver resultados".
5. **Rodapé de passo**: etapa ou sub-aba anterior à esquerda ("‹ Informações") e "Salvar e seguir
   para …" à direita.

## Tela a tela

### G-Estudos — Painel · Estudos (combinação D)
- Linha de filtros: busca "Buscar estudo", botões de filtro Tipo e Status; à direita, o resumo
  "6 estudos · R$ 599,9 mi de VGV".
- Um estudo por linha, em cartão: ícone do tipo (prédio para Incorporação, mapa para Loteamento),
  nome, linha de apoio "tipo · nível · responsável", três números (VGV, Margem, ROI), selo de status
  (Em análise, Aprovado, Rascunho, Arquivado) e a seta para abrir.

### G-Terrenos — Painel · Terrenos (combinação B)
- Busca e filtros, como em Estudos.
- Cartão "Terrenos (via Núcleo)" com a tabela: Imóvel, Tipo (selo Gleba/Lote), Área, Coef. mín.,
  Coef. máx., Gabarito máx., Área máx. construída, Vínculo (selo com o estudo vinculado, ou o botão
  "Criar estudo").
- Painel de detalhe à direita do terreno selecionado: croqui do lote, Área, Coeficiente (mín. –
  máx.), Gabarito máximo, Área máx. construída, o aviso "Este imóvel ainda não tem estudo." e os
  botões "Criar estudo Preliminar" (principal) e "Criar estudo Avançado" (D15).

### G-Benchmark — Painel · Benchmark (combinação B)
- Alternância Incorporação / Loteamento.
- Cartão "Indicador de Benchmark": uma linha por indicador (Resultado final, Margem líquida, ROI,
  Custo obras / VGV) com o campo Valor (≥ 25%…), o seletor Regra ("atingir ou superar", "não
  exceder") e uma barra horizontal vermelho/amarelo/verde com um marcador.
- Cartão "Indicador de Sensibilidade" à direita: Preço de venda, Custo de obras, Velocidade de
  vendas e Permuta física, cada um com "Var + (%)" e "Var − (%)".

### G-Curvas — Painel · Curvas (combinação F)
- Lista "Curvas de distribuição" à esquerda: nome, mini-gráfico da forma e a duração (Linear 24m,
  Curva S 24m selecionada, Antecipada 18m, Postergada 12m, Curva S 36m, Linear 12m).
- À direita, a curva aberta: Nome da curva, Meses, gráfico de área do acumulado com o eixo de
  datas, e a tabela Mês · % do total · Acumulado.

### G-Regioes — Painel · Regiões monitoradas (combinação E)
- Quatro números: Regiões monitoradas, Na coleta diária, Última coleta, Itens coletados (30 dias).
- Um cartão por região: nome, selo Ativa/Pausada, os termos da coleta, mini-gráfico da série e a
  "Última coleta".

### G-Resumo — Estudo · Resumo (D5: base E com as ferramentas do B)
- Faixa de quatro selos grandes: VGV potencial, resultado com a margem, TIR do projeto, exposição
  máxima.
- Quatro cartões de leitura com ícone: Terreno (valor e % do custo), Obra (valor, duração, término),
  Vendas (unidades e R$/m²), Funding (valor e número de fontes).
- Gráficos "Fluxo de Caixa Acumulado" (área) e "Fluxo de Caixa Mensal" (colunas, negativas em
  vermelho e positivas em verde).
- Cartão "O que falta em cada etapa" com a pílula "2 pendências": uma linha por etapa com o selo
  Concluída/Pendente/A fazer e o motivo.
- "Composição dos custos" (rosca com o total no centro e a legenda em %) e "Indicadores vs.
  benchmark" (uma barra por indicador, com "valor / meta").

### G-Empreendimento — Estudo · Empreendimento, sub-aba Cronograma (combinação B)
- Cartão "Cronograma do empreendimento": Data de início do projeto, a caixa "Este empreendimento
  tem Pré-lançamento", o Gantt das cinco fases com as durações e o eixo de datas.
- Uma linha por fase (Planejamento, Pré-lançamento, Lançamento, Obra, Pós-obras), com a cor da
  fase, o seletor "Início" (âncora) e "Duração (meses)".
- Painel ao vivo e rodapé "‹ Informações" / "Salvar e seguir para Tipologias".

### G-Custos — Estudo · Custos, sub-aba Obras (combinação B)
- Cartão "Orçamento de Obras" com "Adicionar custo": uma linha por custo (Construção, Outorga,
  Decoração, Gestão da obra, Contingência) com descrição, Orçamento, Unidade, a janela e a curva
  ("Obra · 18 m · Curva S 24m") com uma barrinha de posição, e o total à direita.
- Embaixo: "Consolidado — Obras" (total do grupo, % do custo total, custo obras / VGV, R$/m²
  privativo) e "Avanço da obra" (curva acumulada).
- Painel ao vivo.

### G-Viabilidade — Estudo · Viabilidade, sub-aba Receitas (combinação B, D4)
- Aviso no topo: falta a taxa de desconto (o VPL usa 12% a.a.).
- "2 grupos · cada grupo tem a sua absorção de vendas e o seu fluxo de pagamento" e "Novo grupo".
- Um cartão por grupo, recolhível: tabela de tipologias (Unidades, Área privativa, Preço/m², Preço
  unitário, VGV, total do grupo) e dois blocos: "Absorção de vendas deste grupo" (barra empilhada
  colorida Pré/Lanç./Obra/Pós e os quatro campos) e "Fluxo de pagamento deste grupo" (barra Sinal /
  Obra / Repasse / restante e os campos Sinal, Nº parcelas, Ao longo da obra, Repasse).
- Rodapé "‹ Custos" / "Salvar e seguir para Funding".

### X-FundingProposta — Estudo · Funding, página única (D12)
- Quatro números: Capital total (4 fontes), Dívida / total, TIR alavancada (e "sem funding"),
  Exposição após funding (e "antes").
- Cartão "Operações de funding" com "Nova operação": uma linha por operação com a cor do tipo,
  nome, "tipo · início", Valor, Taxa/retorno e o indicador do tipo (Prazo, MOIC, Deságio), e o
  botão Mostrar/Recolher. A linha aberta (Capital de giro — Banco A) mostra os Parâmetros, a
  "Prévia — entradas e pagamentos da operação" e as ações Subir, Descer, Excluir, Editar.
- Financiamento à produção é a última linha, com Principal, Taxa, Liberação e a caixa "Ligado".
- Cartão "Estrutura de capital": a torre colorida e a tabela "Sequência de entrada".
- Painel ao vivo e rodapé "‹ Viabilidade" / "Seguir para Resultados".

### X-FundingJanela — a janela de operação aberta sobre a página
- "Nova operação — Dívida", etapas numeradas (Tipo ✓, Valor e início, Custo e prazo, Revisão).
- Campos Nome da operação, Início (âncora), Valor (R$), Liberação em; aviso "O tipo não pode ser
  trocado depois de criada a operação."
- "Resumo ao vivo" à direita (Valor, Entra em, Custo total, Exposição após e mini-gráfico).
- Voltar, Cancelar, Continuar.

### X-FundingHoje — registro do estado anterior
Três abas internas (Operações, Financiamento à produção, Estrutura de capital), um cartão por
operação com "Abrir operação". É o que D12 substitui.

### G-Resultados — Estudo · Resultados, sub-aba Proforma (combinação B, D3)
- Sem painel ao vivo. Aviso de que os indicadores leem o fluxo depois do funding.
- Cinco números: Resultado, TIR, VPL, Payback, Exposição máxima, cada um com a nota de base.
- Cartão "Proforma" com CSV e PDF: Linha, R$, % VGV, R$/m².
- "Fluxo de Caixa mensal" e "Fluxo de Caixa Acumulado", cada um com "Recolher"; "Reconciliação"
  fechada, com "Mostrar".

### G-Cenarios — Estudo · Cenários (combinação E)
- "Parâmetros do cenário": nome e três sliders (Preço de venda, Custo de obra, Velocidade de
  vendas), "Salvar cenário" e os atalhos Otimista e Pessimista.
- Seis números do cenário com a variação contra o real (VGV, Resultado, Margem, TIR, VPL,
  Exposição máx.).
- Gráfico do fluxo acumulado real × simulado, com legenda.
- Tabela "Cenários salvos".

### G-Mercado — Estudo · Análise de mercado (combinação D, D6, D11)
- Frase-resumo no topo (preço/m² contra a mediana, apelo, ponto de atenção).
- "Projeto × mercado": barras do preço do projeto, mediana, faixa alta e faixa baixa da região.
- "Sinais de risco": avisos e um sinal positivo.
- "Apelo comercial" (D11): nota geral em anel (78), notas por fator em barras (Localização,
  Demanda, Concorrência, Produto) e "Recalcular".
- "Fontes do apelo" (D11): tabela Fonte, Tipo, Arquivo e "Adicionar fonte".
- "Indicadores macro": Selic, INCC, IPCA, Financiamento PF.
- "Coletado sobre a região": tabela Item, Tipo, Preço/m², Coleta e "Coletar agora".
