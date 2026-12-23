# Criar um estudo a partir de um formulário simplificado

Os formulários de `referencia/formularios/` têm uma aba só (Campo · Valor · Unidade · Chave técnica). Preenchido, o `.xlsx`
vira um estudo da instância com **um comando**, e o resultado é conferido antes de você dar o estudo por bom.

## Uso

```
python3 -I scripts/formularios/importar_formulario.py <preenchido.xlsx> --nome-estudo "qa-..." --executar --relatorio saida.json
```

Com `--executar`, o id do estudo sai **assim que ele é criado** (`estudo criado: id <N>`), antes de qualquer outra escrita, e vai também para o arquivo de `--relatorio`; se a execução cair depois, o id já está lá. Se a API recusar alguma escrita, ou a rede cair, depois de o estudo existir, o importador **tenta remover o estudo** que acabou de criar e sai com 1 (`--manter-em-falha` mantém o estudo para diagnóstico, com o id na mensagem de saída). Se a própria remoção falhar, ele avisa com o id (`ATENÇÃO: não consegui remover o estudo <N>`). As únicas janelas sem id são a rede cair **durante o `POST` que cria o estudo** e o `POST` voltar sem id: o estudo pode ter sido criado, e o importador avisa para conferir a lista de estudos do app contra a de antes de rodar. Os demais campos do estudo (o que não vai no `POST`) são gravados depois, já com o id impresso e dentro da limpeza. Sem `--executar` só valida a planilha e mostra o plano. Ambiente: `URBIVERSO_QA_URL` (com `--executar`, precisa começar com `https://`; o importador não segue redirect) e `URBIVERSO_QA_TOKEN_PCPAL` (o token nunca é
impresso), `python3` com `openpyxl`, e `pnpm install` feito no repositório (os passos 3 e 5 usam o motor do app).

## O que ele faz, nesta ordem

1. **Valida a planilha, lista todos os problemas de uma vez e para antes de escrever.** Barra: duas unidades preenchidas no mesmo campo; Σ % dos
   produtos ≠ 100; grupo ou tipologia que não existe; alocado acima do catálogo; Σ do pagamento acima de 100; categoria de custo com
   unidade que a tela não aceita; custo obrigatório ausente; valor na linha errada; item com dados e sem nome (tipologia, grupo, fase, dívida, equity, antecipação, cenário); nome repetido; permuta com valor zero;
   repasse bancário abaixo de 100% sem o nº de parcelas da carteira própria; antecipação sem % cedido ou sem mês da cessão.
2. **Cria o estudo** pelas rotas do app, na ordem que o app exige (parâmetros antes do cronograma, tipologias antes das alocações…).
3. **Leva o pagamento ao formato canônico** (`aplicar-pagamento-canonico.ts`). Em instância com a normalização na API é um passo sem efeito.
4. **Relê** o que foi gravado e compara com a planilha (estudo, parâmetros, cronograma, produtos, tipologias, absorção e pagamento de cada grupo, alocações, custos, funding, cenários). Campo que a API não devolve conta como divergência, não como silêncio.
5. **Roda o motor do repositório** (`conferir-estudo.ts`) e separa defeito do estudo de achado conhecido do app (cada um com o número da issue).

Saída 0 = sem erro de preenchimento, sem divergência na releitura, sem falha HTTP e sem problema novo no motor. Saída 1 = planilha com erro
(nada foi escrito) ou falha ao criar o estudo (o `POST /estudos` não devolveu 201), inclusive URL ou token ausentes ou fora do https com `--executar`. Saída 2 = o estudo foi criado, mas há pendência a olhar:
falha HTTP em alguma chamada, conversão do pagamento que falhou, divergência na releitura, o motor do app que não rodou ou saiu com erro, ou problema novo no motor.

## Regras de preenchimento que o importador assume

- **Percentual:** o Excel guarda fração (4% = 0,04) e a API espera pontos (4). O importador converte pelo **formato da célula** — não troque o formato.
- **Uma unidade por campo:** nas linhas "— em m²", "— em % da poligonal"… preencha uma só.
- **Nomes que se referenciam** (grupo no pagamento e na alocação, tipologia na alocação e na permuta) têm de ser idênticos aos da seção de origem.
- **Distribuição de custo:** `Linear`, o nome de uma curva do catálogo da instância (ex.: `Curva S`), `unit_delivery` ou `sales_revenue`.
- **Cronograma do custo:** um evento (`planejamento`, `obra`…), `customizado` (com início e duração) ou `fase: <nome da fase>`.
- **Base financiável** do financiamento à produção: linhas de custo separadas por `;`, como `Categoria` ou `Categoria / Subcategoria`.

## O que NÃO é enviado (sempre listado como aviso, nunca calado)

Região de mercado, apelo comercial (texto e tipo), imagem principal e vínculo com imóvel do Núcleo (a origem do terreno tem de ser `manual`).
Esses vão pela tela.

Formulário Avançado preenchido antes da retirada da área aberta das tipologias: o valor dela sai na lista de não enviados. O preço/m²
passou a valer só sobre a área privativa; se o da planilha foi pensado sobre privativa + aberta, ajuste-o antes de importar.

## Saldo de chaves e antecipação de recebíveis (formulário Avançado)

- **Seção 6, por grupo:** `grupos[n].repasse_banco_pct` (% do saldo de chaves pago pelo banco; vazio = 100%, como
  antes), `grupos[n].carteira_parcelas` (nº de parcelas da carteira própria, obrigatório com repasse < 100%) e
  `grupos[n].carteira_carencia_meses` (meses após a entrega até a 1ª parcela; vazio = 0). O importador grava os três em
  `fluxo_pagamento.repasse` (`pct_banco`, `carteira_parcelas`, `carteira_carencia_meses`), e a conversão canônica gera o
  componente `carteira_pos_marco`. A taxa da carteira é o campo Juros de tabela do estudo.
- **Seção 10, até três antecipações:** `funding.antecipacao[n].nome`, `.aporte` (mês da cessão: evento, `fase: <nome>` ou
  `customizado` com `.mes`), `.pct_cedida`, `.taxa_anual` (taxa de desconto), `.estruturacao_pct`, `.administracao_mensal`
  e `.outros_encargos`. Viram uma operação `antecipacao_recebiveis`. Não há campo de valor: o app calcula o valor
  presente das parcelas cedidas.

## Chaves técnicas

`estudos.<coluna>`, `parametros.<campo>`, `cronograma.<evento>.<campo>`, `<coluna>_modo = <modo> → <coluna>_valor` (unidades alternativas) e
`<lista>[n].<campo>` (`custos[3].unidade`, `pagamento[2].sinal_pct`, `funding.divida[1].taxa_anual`). Chave sem tratamento no importador vai
para a lista de ignorados.

## Para uma sessão de QA

O roteiro é: receber o `.xlsx` preenchido, rodar o comando acima, e reportar o resultado dos passos 1, 4 e 5. Os estudos criados levam o nome
que a pessoa deu; use o prefixo `qa-`.
