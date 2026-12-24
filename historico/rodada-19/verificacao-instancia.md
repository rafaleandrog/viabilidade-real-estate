# Rodada 19 — o que conferir na instância de teste

Lista para o dono, tela a tela. Faça logado, no computador e num celular. Se algo falhar, anote a tela, o
aparelho, o tema (claro ou escuro) e o nome do estudo.

**Antes de começar:** esta lista vale com a versão da Rodada 19 já instalada na instância de teste. Em
**Admin → Instaláveis → Apps → viabilidade**, confira que a versão de schema continua **0.1.43** (a rodada não
mudou a versão nem trouxe migração). Para não mexer em estudo de verdade, use **Duplicar** num estudo Avançado
completo e trabalhe na cópia.

## 1. Terreno e estudo

É a parte mais importante. O passo a passo já existe: `estudo-terreno/roteiro-instancia.md`, 15 passos, cerca
de 20 minutos. Ele cobre a aba **Terrenos**, a criação do estudo pelo terreno, a troca de imóveis e o aviso
**Atualizar do terreno**. Além dele:

| Onde | O que fazer | O que tem de aparecer |
|---|---|---|
| **Estudos › Novo estudo**, com a origem **Buscar terreno (Núcleo)** | Procure uma gleba e depois um lote de verdade. | A lista traz os terrenos do módulo imobiliário, com nome e área. Se vier vazia ou com aviso de acesso, o app está sem permissão para ler o módulo. |
| **Terrenos** | Busque por cidade, rua e quadra. | A lista filtra; o detalhe abre ao lado (no celular, embaixo). |

## 2. Estudos

| Onde | O que fazer | O que tem de aparecer |
|---|---|---|
| **Estudos** | Olhe a lista. | Um cartão por estudo: foto ou ícone, nome, tipo, nível, autor, VGV, Margem, ROI, status e seta. O nome é só o que você escreveu, sem sigla, UF nem número. |
| **Estudos**, no alto | Digite parte de um nome e use **Tipo** e **Status**. | A lista filtra, e a contagem e o VGV somado, à direita, acompanham. |
| **Estudos › ⋯** num cartão | Abra o menu. | **Abrir**, mudanças de status, **Duplicar** e **Remover**, conforme a sua função. |

## 3. Em qualquer página do estudo Avançado

| Onde | O que fazer | O que tem de aparecer |
|---|---|---|
| Topo do estudo | Passe por todas as etapas. | Quatro números iguais em todas: **Resultado final**, **Margem líquida**, **TIR** e **Exposição máxima**. No computador a faixa fica parada quando a página rola; no celular ela rola junto. Não há mais o painel "Resultado ao vivo" nem botões no fim da página. |
| **Custos › Obras** | Mude um valor. | **Salvar alterações** acende. O total da tela muda na hora; a faixa do topo, só depois de salvar. |
| **Salvar alterações** | Clique. | O aviso **Alterações salvas**, e o botão apaga. |
| Qualquer campo | Mude um valor e vá para outra etapa sem salvar; depois volte. | O que você digitou continua lá. |
| Voltar aos estudos | Faça isso com uma mudança por salvar. | A pergunta **Há alterações não salvas**, com salvar, sair sem salvar e cancelar. |
| Um estudo em que você só lê | Abra. | Não há **Salvar alterações**, e nenhum campo aceita digitação. |

## 4. Resumo

| Onde | O que tem de aparecer |
|---|---|
| **Resumo › Proforma** | A tabela de resultado, em reais inteiros, sem gráficos embaixo. O resultado é o mesmo da faixa do topo. |
| **Resumo › Indicadores** | Seis cartões do mesmo tamanho; os dois gráficos de fluxo na largura inteira; **Indicadores e benchmark** numa linha; a composição dos custos em anel. |
| **Resumo › Pendências** | O que falta em cada etapa. Clicar numa linha leva à etapa. |

## 5. Empreendimento

| Onde | O que fazer | O que tem de aparecer |
|---|---|---|
| **Empreendimento › Data room** | Em **Projeto**, use o **+** e adicione uma imagem, um PDF e um link, cada um com nome. | Os três na lista, com **Abrir**; os arquivos, também com **Baixar**. |
| **Data room** | Marque a estrela da imagem. | Ela vira a imagem principal em Informações e no cartão de Estudos. |
| **Data room** | Abra e baixe os arquivos. | Eles abrem e baixam. É o que mais depende da instância: fora dela, o arquivo é simulado. |
| **Empreendimento › Informações** | Olhe a página. | A faixa de imagens, que rola de lado; os dados gerais; os projetos e links. |
| **Empreendimento › Tipologias** | Olhe a tabela. | Unidades com número e título inteiros, o nome cabendo no campo, e nenhuma coluna **Área aberta**. |

## 6. Custos e Viabilidade

| Onde | O que fazer | O que tem de aparecer |
|---|---|---|
| **Custos**, as cinco abas | Compare **Início** e **Duração** numa linha **Customizado** e em outra ligada a uma fase. | A mesma largura nas duas, com o título numa linha só. |
| **Viabilidade › Receitas** | Olhe o topo de um grupo. | Os botões **Absorção de Vendas** e **Fluxo de Pagamento**, com bolinha vermelha (nunca aplicado) ou verde (aplicado). |
| **Fluxo de Pagamento › Aplicar** | Aplique num grupo com a bolinha vermelha. | Ela fica verde, e a pendência da etapa some. |
| **Fluxo de Pagamento**, num estudo antigo com parcelas trimestrais, semestrais ou anuais | Numa cópia, aplique sem mudar nada. | As parcelas continuam no mesmo intervalo. A TIR só muda, e pouco, se houver venda depois da obra: ela passa a ser à vista. |
| Fim de **Receitas** | Role até o fim. | **Resumo das vendas**: unidades por período, como os compradores pagam e o gráfico acumulado, que termina no total vendido. |

## 7. Funding

| Onde | O que fazer | O que tem de aparecer |
|---|---|---|
| **Funding › Operações** | Olhe a tabela. | Uma tabela só, com o Financiamento à produção na primeira linha, quando ligado. |
| **Operações** | Clique numa linha. | O cartão da operação embaixo, na mesma aba. O payback dela nunca vem antes do mês em que o dinheiro entra. |
| **Operações › Nova operação** | Crie uma dívida e depois exclua. | A janela com etapas e a prévia; a linha entra na tabela e depois sai. |
| **Funding › Financiamento à produção** | Desligue e ligue. | O estado escrito ao lado muda, com aviso. Desligado, ele some da tabela de Operações e volta ao religar, com os mesmos valores. |
| **Funding › Estrutura de capital** | Olhe a página. | O resumo, a visão do investidor, o retorno por parte e a barra das camadas. |

## 8. Análise de mercado

| Onde | O que fazer | O que tem de aparecer |
|---|---|---|
| **Análise de mercado › Fontes do apelo** | Clique em **Abrir** num PDF ou numa imagem. | O arquivo abre noutra aba. Um Word ou Excel mostra **Baixar**. O mesmo no Data room. |

## 9. Resultados e Cenários

| Onde | O que fazer | O que tem de aparecer |
|---|---|---|
| **Resultados** | Abra. | Direto o Fluxo de Caixa, sem abas e sem centavos. Os cartões dizem **depois do funding** quando é o caso. |
| **Cenários** | Arraste os três controles. | O gráfico fica ao lado deles e a curva se move. Na tabela, a linha **Simulação atual** acompanha, com a diferença para o **Cenário real**. **Zerar** volta a zero. |

## 10. PDFs

| Onde | O que fazer | O que tem de aparecer |
|---|---|---|
| **Resultados › PDF** | Gere com o tema escuro ligado. | Papel claro, **com cores** (faixas dos grupos, valores negativos). Eles estavam saindo sem cor. Os números são os da tela. |
| **Exportar**, no topo do estudo | Gere o **Dossiê do projeto**. | Papel claro, com rótulos em cinza e linhas finas entre as linhas da tabela. Ele não usa outras cores. |
| Estudo Preliminar, **Resultado › Proforma** | Exporte o PDF. | Igual ao Dossiê. |

## 11. Preliminar

Abra um estudo Preliminar. A faixa do topo tem só **Resultado** e **Margem**; **Salvar alterações** grava as
quatro abas de Premissas; não há painel lateral nem botões no fim da página.

## Números que mudam de propósito

Se um número estiver diferente do que você lembra, confira primeiro se é um destes:

- **Resultado, Margem, TIR, VPL, payback, ROI e exposição** são agora antes do funding em todas as telas. O
  efeito do funding aparece em Resultados e em Funding, sempre com "depois do funding" escrito.
- **VGV** de estudo que tinha **Área aberta** nas tipologias: ela saiu do cálculo.
- **Payback de uma operação** do Funding que dizia "mês 0".

## O que não dá para testar ainda

- **Coleta de mercado:** continua sem fonte de busca configurada. "Sem fonte externa" é o esperado.
- **Avisos do Pinguim na tela de Upgrades:** só somem depois que esta versão estiver instalada. Confira lá.
