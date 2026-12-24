# Gráficos em R$ milhões e texto do payback — capturas

Geradas por `scripts/celular/roteiros/graficos-em-milhoes.mjs`, com os primitivos `urbi-*` reais, em
1360, 900 e 390 px, claro e escuro. As séries foram forçadas a nove dígitos e a valores negativos, e o
payback foi desenhado sem data de início.

Para refazer: `pnpm build` e depois
`PASTA_GRAFICOS=historico/rodada-19/graficos node scripts/celular/rodar.mjs https://homolog.urbiverso.com.br --larguras 1360,900,390 --tema escuro,claro --roteiro scripts/celular/roteiros/graficos-em-milhoes.mjs`

As fotos `*-gantt-nomes.png` são do Gantt do Cronograma com nome de fase curto, longo e muito longo, em 1360
e 390 px (roteiro `scripts/celular/roteiros/gantt-nomes.mjs`).
