# Rodada 19 — capturas finais

Tiradas em 2026-12-24, depois do último acerto da rodada, com o app inteiro rodando em `scripts/celular/rodar.mjs`:
os primitivos reais da instância de teste e o backend do app sobre banco em memória. O estudo é de exemplo.

Nome do arquivo: `<largura>-<tema>-<tela>.png`, em 1360 e 390 px, tema claro e escuro.

| Prefixo da tela | O que é |
|---|---|
| `estudos`, `terrenos`, `benchmarks`, `curvas`, `regioes` | as abas da entrada do app; `-menu`, `-novo` e `-detalhe` são o que se abre nelas |
| `avancado-…` | o estudo Avançado, etapa por etapa; `obra` é a etapa Custos |
| `preliminar-incorporacao-…`, `preliminar-loteamento-…` | o estudo Preliminar dos dois tipos; `apelo` é a Análise de mercado |
| `receitas-absorcao`, `receitas-pagamento` | as duas janelas de um Grupo |
| `salvar-ligado`, `salvar-pergunta` | o botão com mudança por salvar e a pergunta de quem segue sem salvar |
| `resultados-filtro-de-fase` | Resultados com um só Grupo |
| `pdf-…` | os documentos impressos, só em 1360 (o papel não muda com a tela) |

Os finais `-vazio`, `-prejuizo`, `-zero`, `-leitor`, `-sem-funding`, `-nove-digitos` e `-terreno-real` são o
mesmo lugar com outro dado. "Arquivo indisponível" nas fontes do Apelo é do exemplo, que não guarda o arquivo.
Fica de fora a barra do topo da instância, que só existe nela. O PDF do Fluxo de Caixa está em `../resultados/`.

**O que a conferência achou olhando estas imagens:** no Dossiê, um valor negativo quebrava a linha entre o sinal
e o R$. Foi consertado, e as imagens são de depois do conserto. O smoke de 1360, 900, 390 e 360 px, nos dois temas,
não achou conteúdo cortado.

As 12 imagens de Gráficos do Preliminar e de Viabilidade › Financeiro foram refeitas no mesmo dia, depois do acerto do
espaço entre os cartões.
As 20 de Terrenos, Benchmark, Curvas e Regiões monitoradas também, depois que o título da página passou a ser o nome da aba.

Para refazer: `rodar.mjs` com `--fotos`, sem roteiro, mais os roteiros `janelas.mjs` e `documentos.mjs`.
