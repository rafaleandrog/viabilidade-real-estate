---
titulo: Benchmarks
descricao: Os valores de referência por tipo de empreendimento — indicadores de meta, faixas do medidor e variações de sensibilidade — e as três coisas que eles fazem nos estudos.
---
<!-- Siga o framework de documentação (docs/shell/documentacao.md) ao editar este arquivo -->

# Benchmarks

> Um conjunto de referências por tipo de empreendimento, mantido pelo administrador e usado por todos os estudos: para colorir os indicadores, para dar as faixas dos cenários e para definir o piso do preço sugerido.

## O que é

Benchmarks são registro geral do app, um conjunto para Loteamento e outro para Incorporação. Cada
registro é um indicador identificado por `campo`, e há duas famílias:

| Família | Indicadores | O que guardam |
|---|---|---|
| **Meta** | `margem_liquida`, `roi`, `custo_obras_vgv`, `resultado_final`, `margem_bruta` e, só no Loteamento, `eficiencia_aproveitamento` | **Meta** e **Regra** (*atingir ou superar* ou *não exceder*), mais os limites do medidor |
| **Sensibilidade** | `preco`, `permuta_fisica`, `permuta_financeira`, `custo_obras` e, para os cenários do Avançado, `velocidade` | **Var + (%)** e **Var − (%)** |

O indicador `margem_bruta` existe no conjunto, mas nenhuma tela o lê hoje: o app não calcula uma
margem bruta, e o medidor correspondente fica declaradamente sem fonte.

## Para usuários

Os benchmarks aparecem em três lugares dos estudos:

1. **Validação de indicadores.** Cada indicador de meta compara o valor calculado com a **Meta**
   pela **Regra**: *atingir ou superar* (Resultado final ≥ 25 %, por exemplo) fica verde quando
   atingido e vermelho quando não; *não exceder* (Custo obras / VGV ≤ 35 %) o inverso. É a cor dos
   cards de KPI da Proforma e do cartão Resumo das Premissas, dos medidores da aba Gráficos do
   Preliminar, e da linha **Indicadores e benchmark** do
   Resumo do Avançado, que também escreve a situação. As faixas vêm de **Mín**, **Faixa 1 até**,
   **Faixa 2 até** e **Máx** — em branco, as faixas saem automaticamente da meta. Valor
   exatamente igual à meta conta como atingido nas duas regras, e valor exatamente num corte de
   faixa fica na mais favorável das duas faixas que se encontram ali; a comparação usa o valor
   completo, sem arredondar antes.
2. **Variações dos cenários.** Na análise de sensibilidade de Cenários, **Var +** e **Var −** do
   indicador de sensibilidade da variável escolhida são as variações de Bull e Bear (10 % quando
   não há benchmark). Não há sobrescrita por estudo. Nos Cenários do Avançado, **Var +** e
   **Var −** de `preco`, `custo_obras` e `velocidade` (velocidade de vendas) são os limites dos
   controles e os valores do otimista e do pessimista (15 % quando não há benchmark; a velocidade
   fica sempre entre −90 % e +500 %).
3. **Piso do preço sugerido.** A **Meta** de `resultado_final` é o piso que o preço sugerido por
   m² precisa atingir (ver [Fórmulas da Proforma](formulas)).

## Para administradores

A tela fica na aba **Benchmark** do Painel e em *Admin → Apps → viabilidade → Benchmarks*. No topo,
**Incorporação** e **Loteamento** escolhem o tipo de empreendimento.

- **Indicador de Benchmark**: um cartão por indicador de meta, com os campos (**Meta**, **Regra**,
  **Mín**, **Faixa 1 até**, **Faixa 2 até** e **Máx**) e, ao lado, o medidor desenhado com o que está
  neles. Aqui a agulha marca a **meta** (o rótulo diz "Meta: 25%"); dentro de um estudo, ela marca o
  valor do estudo. As faixas são as mesmas nos dois lugares. O medidor só aparece com a meta e os
  quatro limites preenchidos, em ordem crescente; sem isso, o cartão mostra só os números. Meta fora
  do intervalo entre **Mín** e **Máx** recebe o aviso **Meta fora da escala**.
- **Indicador de Sensibilidade**: a tabela com **Var + (%)** e **Var − (%)** de cada variável.

Cada campo é gravado assim que muda, e o medidor acompanha o que se digita sem esperar a gravação. Se
o servidor recusar, a tela avisa e o campo volta ao valor gravado.

| Cartão | `campo` |
|---|---|
| Resultado final | `resultado_final` |
| Margem líquida | `margem_liquida` |
| Margem bruta | `margem_bruta` |
| ROI | `roi` |
| Custo obras / VGV | `custo_obras_vgv` |
| Vendável / gleba (só Loteamento) | `eficiencia_aproveitamento` |

Um indicador criado em **Novo indicador** aparece com o identificador digitado.

Na primeira abertura por quem pode escrever, os indicadores
padrão que faltam são semeados nos dois tipos. Numa instância cujos benchmarks já existiam, a
abertura da tela por quem pode escrever semeia só o indicador `velocidade` quando ele falta; os
outros indicadores apagados não voltam, a não ser que a lista de um tipo fique vazia (aí o semear de
sempre recria todos os padrão, nos dois tipos). Apagado, o `velocidade` sai da tabela e volta, com ±15%,
na próxima abertura da tela — o mesmo valor que os Cenários usam sem ele. Só o `admin` do app escreve. Detalhe em
[Administração](administracao).

## Instruções para não humanos

`GET /benchmarks?tipo_empreendimento=…` (leitura para qualquer usuário do app; `400 TIPO_INVALIDO`
para um tipo desconhecido); `POST /benchmarks`, `PATCH`/`DELETE /benchmarks/:id` e
`POST /benchmarks/semear` (idempotente) só `admin`. Único por `[tipo_empreendimento, campo]`.

## Veja também

- [Administração](administracao) · [Fórmulas da Proforma](formulas) · [Estudo Preliminar](preliminar)
