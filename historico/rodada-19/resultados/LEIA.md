# Resultados só com o Fluxo de Caixa — capturas

Rodada 19, issue 1171, em 2026-12-24. Tiradas por `scripts/celular/rodar.mjs`, com os primitivos reais da instância de teste e dados
sintéticos. Nome do arquivo: `<largura>-<tema>-<tela>.png`, em 1360, 900 e 390 px, tema claro e escuro. O desenho aprovado mais próximo
é o de Resultados em `historico/rodada-18/proposta/`; o que muda dele é o pedido desta issue.

| Tela | O que olhar |
|---|---|
| `resultados` | com funding: seis cartões em duas linhas, quatro com "depois do funding", e a tabela mensal em reais inteiros |
| `resultados-anual` | as mesmas linhas por ano |
| `resultados-sem-funding` | quatro cartões, sem Resultado e Exposição, que repetiriam a faixa, e a tabela com um fecho só |
| `resultados-prejuizo` | custos triplicados: negativos, a dívida que não quita e o aviso de saldo devedor em aberto |
| `resultados-vazio` | estudo sem nada preenchido |
| `cenarios-fluxo` | a tabela do cenário, em inteiros, com o cartão aberto |
| `loteamento` | um estudo de Loteamento, aberto pela troca de estudo |
| `pdf-mensal` · `pdf-anual` | a primeira página do PDF (só em 1360; o papel é igual nos dois temas) |
