# Faixa fixa de indicadores — capturas

Rodada 19, PR 7 da Etapa 2, em 2026-12-23. Tiradas por `scripts/celular/rodar.mjs --fotos <pasta> --rolado`, com dados sintéticos
e os primitivos da instância de teste. Nome do arquivo: `<largura>-<tema>-<nível>-<página>-<topo|rolado>.png`, em 1360×900, 900×900 e
390×844 px, tema claro e escuro. `av` é o Avançado; `pre`, o Preliminar. `rolado` é a mesma tela depois de rolar até 1.000 px (menos,
se a página é mais curta).

O que olhar:

- os cartões têm a mesma altura e largura, começam e terminam na linha do conteúdo, e o espaço até a barra é o mesmo que há entre eles;
- em 1360 px a faixa está no mesmo lugar em `topo` e em `rolado`; em 900 e 390 px ela rola com a página;
- em 390 px os quatro cartões do Avançado ficam em 2 × 2.

`1360x700-…` é a mesma medida numa janela de 700 px de altura.
