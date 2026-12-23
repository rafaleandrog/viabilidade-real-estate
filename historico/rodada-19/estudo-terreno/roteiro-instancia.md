# Roteiro de teste na instância: do cadastro do terreno ao resultado

Para depois de a versão estar instalada na instância de teste. Precisa de um usuário com nível de escrita e, no passo 9,
de outro que só leia. Tempo: cerca de 20 minutos. Use lotes e uma gleba de teste e apague os estudos no fim.

| # | O que fazer | O que tem de acontecer |
|---|---|---|
| 1 | Painel › **Terrenos**: escolha dois lotes com área e, em cada um, **Editar localização e parâmetros**. Dê ao primeiro coeficientes 1 e 2 e ao segundo 1 e 4; preencha cidade, UF e endereço nos dois. Faça o mesmo, só com a localização, numa gleba. | O detalhe do terreno mostra o que foi gravado. |
| 2 | No primeiro lote, **Criar estudo**. | A janela traz terreno, tipo Incorporação e a UF do cadastro. O estudo nasce com a área do lote e coeficientes 1 e 2, sem digitar nada. |
| 3 | No estudo, abra a página do terreno (Preliminar: **Terreno & Áreas**; Avançado: **Informações**). | **Terreno real** no título do Preliminar, ou **Terreno: Real** nos Dados gerais do Avançado. O imóvel aparece com área, endereço, cidade, UF e coeficientes. **Ver em Terrenos** abre a aba com ele selecionado. |
| 4 | Ainda em Rascunho, acrescente o segundo lote. | A área vira a soma e o coeficiente do estudo não muda. O aviso mostra o do terreno, em média ponderada: `(2 × área 1 + 4 × área 2) ÷ (área 1 + área 2)`. **Atualizar do terreno** grava. |
| 5 | Digite outro coeficiente máximo no estudo e salve. | O valor digitado fica. Um aviso mostra o valor do estudo e o do terreno, com **Atualizar do terreno**. |
| 6 | Volte a **Terrenos**, mude o coeficiente máximo de um lote e reabra o estudo. | O estudo não mudou sozinho. O aviso traz o valor novo. **Atualizar do terreno** grava, e o aviso some. |
| 7 | Apague o coeficiente máximo de um dos lotes e reabra o estudo. | O número do estudo não muda. O aviso diz qual lote está sem coeficiente. |
| 8 | Na gleba, **Criar estudo**. | Nasce um Loteamento com a área da gleba e sem coeficientes. |
| 9 | Abra o estudo do passo 2 com o usuário que só lê; depois, com o editor, tire o estudo de Rascunho. | Nos dois casos os dados aparecem e **Atualizar do terreno** não. |
| 10 | Crie um estudo com terreno digitado (**Inserir novo**). | **Terreno digitado** (Preliminar) ou **Terreno: Digitado** (Avançado), com nome, cidade e área digitados, e nenhum aviso de cadastro. |
| 11 | Na lista de **Estudos**, compare os cartões dos passos 2 e 10. | Um diz **Terreno real**, o outro **Terreno digitado**, e a área é a mesma de dentro de cada estudo. |
| 12 | No estudo do passo 2, preencha produtos, custos e permuta de terreno. Compare a área e o custo do terreno em Premissas, Proforma, Fluxo de Caixa, Resumo, Dossiê e no CSV da Proforma. | A mesma área em todos. |
| 13 | **Duplicar** o estudo e, no Preliminar, **Criar estudo avançado**. | O novo tem os mesmos imóveis, a mesma área e os mesmos coeficientes. |
| 14 | Na **Análise de mercado** do Avançado, sem região vinculada. | O topo mostra a localização do terreno, não só a UF. |
| 15 | Se for possível, remova um lote de teste no módulo e reabra o estudo que o usa. | O estudo abre e calcula com a área gravada, e o imóvel aparece como **removido**. |
