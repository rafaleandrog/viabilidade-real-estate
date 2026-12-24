# Tela de Estudos — capturas

Rodada 19, issue 1174, em 2026-12-23. Primitivos reais da instância de teste, leitura de `/estudos` simulada com dados sintéticos e os
números do Avançado fixados. Nome do arquivo: `<largura>-<tema>-<caso>.png`, em 1360×760, 900×760 e 390×844 px, tema claro e escuro;
as `estreito` saem na altura da página inteira.

- `estreito`: 900 e 390 px, com cinco estudos (um de nome longo e números extremos, um cujo cálculo falhou). VGV, Margem e ROI ficam numa
  fileira só, à esquerda, na linha vertical da foto; em 390 px o status vem embaixo.
- `seis`, em 1360 px: os seis estudos da referência (`historico/rodada-18/proposta/G-Estudos.png`). Margem e ROI dos três Preliminares saem do
  motor, com custos aproximados, e por isso não coincidem com os da imagem.
- `vazio`: nenhum estudo.
- `menu`: o menu "⋯" do terceiro cartão aberto; no celular ele é uma folha embaixo, no primeiro cartão (as duas de 390 px foram refeitas em
  2026-12-24, com `scripts/celular/roteiros/janelas.mjs` e os estudos de exemplo dele).
- `extremos`, em 1360 px: nome de 62 caracteres, valores longos e negativos, estudo sem receita e estudo cujo cálculo falhou.

A tela antes desta mudança: `historico/rodada-18/final/Estudos.png`.

O que ficou diferente da referência, por limite da plataforma: as abas ficam abaixo do título, e não no meio do cabeçalho; nome e
valores saem em 14 px, e não 16, porque `urbi-prosa` não tem esse papel. De propósito: a segunda linha traz também as áreas e a data, e
há o "⋯" antes da seta, para nenhuma informação nem ação sumir.
