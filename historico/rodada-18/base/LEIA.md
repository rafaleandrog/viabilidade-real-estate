# Rodada 18 — linha de base (fase 1)

O "antes" de cada fase de tela da Rodada 18: como o app está na `main` de 2026-12-19 (`4fe6fdf6`),
antes de qualquer mudança de interface. Toda fase de tela compara as próprias capturas com estas, e
a conferência de números compara as próprias linhas com `conferencia.txt`.

## O que tem aqui

| Arquivo | O que é |
|---|---|
| `capturas/` | 336 fotos: as 42 rotas do smoke em 1360, 900, 390 e 360 px, nos esquemas escuro e claro. Nome `<largura>-<esquema>_<rota>.png` (a rota com `/` trocada por `_`; `_` sozinho é o Painel) |
| `resultado.txt` | a saída da ferramenta que tirou as fotos, com o veredito de corte de cada rota |
| `conferencia.txt` | `scripts/conferir-estudo.ts` no estudo 82 da instância de homologação (Avançado, Incorporação), só leitura |

As rotas: o Painel e as quatro abas dele; as oito páginas de um Preliminar de Incorporação (estudo 1)
e de um de Loteamento (estudo 6); e as 21 do Avançado derivado (estudo 10), com as três abas do
Funding. Os dados são os sintéticos de `scripts/celular/rodar.mjs`.

## Como foi tirada

```
pnpm build
node scripts/celular/rodar.mjs https://homolog.urbiverso.com.br --fotos historico/rodada-18/base/capturas
```

Com o shell público da instância de homologação (bundle `/assets/index-D7HARjjq.js`), o backend do
app sobre um banco em memória e o tema da plataforma (`data-theme="urbiverso"`) com
`data-esquema="escuro"` e `"claro"`. Cada foto é a tela inteira: a janela é esticada até o fundo do
conteúdo antes da foto. Depois, as fotos foram reduzidas a uma paleta de 256 cores (sem pontilhado),
para caberem no repositório: de 50 MB para 13 MB. Muda o tom de um gradiente, não a leitura.

Fora do medido: a barra do topo da instância (só o `urbi-shell-page` aparece), os ícones do Font
Awesome e a fonte Montserrat (as fontes externas não carregam neste ambiente), teclado virtual e os
outros temas da instância.

## O que a linha de base mostrou

- **Um corte real, anterior à rodada — consertado:** em **900 px**, nos dois esquemas, a página Premissas › Custos
  dos dois Preliminares tem a terceira coluna de campos passando da borda da tela, sem rolagem: no
  de Incorporação (`/detalhe/1/premissas/custos`; Custo do terreno, Incorporação e registro, Gestão e
  outros custos indiretos) até 904 px, 4 px além; no de Loteamento (`/detalhe/6/premissas/custos`;
  Custo do terreno e Stand de vendas) até 949 px, 49 px além. Em 1360, 390 e 360 px a mesma página
  está inteira. Era a primeira vez que a ferramenta media 900 px; o defeito não veio da fase 1.
  A causa: a grade de 3 colunas da faixa de Custos (`frontend/tela-premissas.ts`, `.grid.grid-3col`)
  usava colunas `auto`, cujo mínimo é a largura fixa dos campos, e era ligada pela largura da janela
  (≥ 700 px), não do cartão. O conserto deixa as colunas encolherem (`minmax(0, auto)`), mantendo 3
  campos por linha; um caso de render (`frontend/render/premissas-custos-tres-colunas.render.test.ts`)
  trava em 1280, 900, 760 e 700 px. As 16 medidas das duas rotas foram regravadas depois do conserto: as
  quatro de 900 px mudaram e saíram sem corte; as das outras larguras saíram idênticas.
- Hoje as 336 medidas saem sem nenhum conteúdo cortado.

## Números de referência

`conferencia.txt` é o estudo 82 — o mesmo que a Rodada 16 conferiu —, rodado com o motor da `main`
de hoje. A guarda-chuva pede a mesma conferência antes da fase 4 e depois da 16: as linhas têm de sair
iguais. O comando está no cabeçalho do arquivo; o token vem do ambiente e nunca é impresso.
