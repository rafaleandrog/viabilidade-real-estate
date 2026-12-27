---
titulo: Empresas
descricao: Como agrupar estudos numa Empresa e ver o fluxo de caixa dos aprovados somado — criar, editar e excluir, escolher a Empresa de cada estudo e ler a página da Empresa.
---
<!-- Siga o framework de documentação (docs/shell/documentacao.md) ao editar este arquivo -->

# Empresas

> Uma Empresa reúne os estudos de um mesmo negócio e soma o caixa dos aprovados num calendário só.

## O que é

A Empresa é um agrupamento de estudos do app: tem um nome e uma descrição, e cada estudo escolhe em qual
está. Ela não é o grupo comercial das receitas do estudo Avançado, que divide produtos dentro de um estudo.

## Conceitos

| Conceito | O que significa |
|---|---|
| **Alocar** | Escolher a Empresa de um estudo. Um estudo fica em **no máximo uma** Empresa; escolher outra o tira da anterior. |
| **Estudos** | Quantos estudos estão na Empresa, em qualquer status, nível ou tipo. |
| **Aprovados** | Quantos deles estão aprovados. |
| **Consolidado** | A soma dos estudos aprovados da Empresa que você pode abrir. Cada estudo entra com os números da própria tela dele. |
| **Exposição máxima** | O pior saldo do caixa somado, mês a mês. Não é a soma das exposições: a sobra de um estudo cobre a falta de outro no mesmo mês. |

As duas contagens incluem os estudos que você não acessa. A Empresa não dá acesso a estudo nenhum: quem vê
cada estudo continua sendo quem é membro dele.

## Para usuários

### A aba Empresas

Na tela inicial, a aba **Empresas** mostra um cartão por Empresa, em ordem de nome, com a descrição, quem
criou e quando, e os números **Estudos** e **Aprovados**. Nome ou descrição que não cabe aparece cortado, e
inteiro ao passar o ponteiro. Sem nenhuma Empresa, a aba explica o que ela é.

Clicar no cartão, ou na seta dele, abre a [página da Empresa](#a-página-da-empresa).

Quem tem nível de escrita ou admin no app também vê:

- **Nova Empresa**, que pede o nome (até 200 caracteres) e, se quiser, uma descrição. Dois nomes iguais são
  permitidos: nas listas de escolha, os dois ganham um número para dar para distinguir;
- o botão **⋯** de cada cartão, com **Editar** (nome e descrição) e **Excluir**.

### Escolher a Empresa de um estudo

O cabeçalho do estudo diz, abaixo do nome, em qual Empresa ele está; sem Empresa, não diz nada. Todos veem.
O nome longo é cortado com reticências e aparece inteiro na dica do botão **Empresa**.

Quem é `editor` ou `aprovador` do estudo (ou administrador do app) tem ali o botão **Empresa**. Ele abre uma
janela com a lista: escolha uma Empresa, troque por outra, ou escolha **Sem Empresa** para tirar o estudo.
O botão **Salvar** da janela grava na hora, sem depender de **Salvar alterações**, e o que estiver por salvar
no estudo continua por salvar.

Vale em qualquer status, inclusive Aprovado, em que o resto do estudo está travado para o editor. Se o estudo
não está aprovado, a janela avisa que ele só entra no consolidado depois de aprovado.

Duplicar um estudo, ou criar um Avançado a partir de um Preliminar, cria o estudo novo sem Empresa.

### Ver os estudos de uma Empresa

Na aba **Estudos**, o cartão do estudo alocado traz o nome da Empresa. O filtro **Empresa**, ao lado de Tipo
e Status, mostra só os estudos de uma delas, ou os que estão **Sem Empresa**; ele aparece quando há alguma
Empresa cadastrada. A lista mostra só os estudos que você acessa, então pode ter menos estudos que a contagem
do cartão da Empresa.

### A página da Empresa

Só estudo **aprovado** soma. A página calcula cada um com os dados atuais dele, pelo mesmo caminho da tela do
estudo, e soma no calendário: o primeiro mês de cada Avançado é a data de início do projeto dele.

A linha do tempo, o gráfico e o fluxo de caixa, com o botão **CSV**, só aparecem quando há ao menos um Avançado
aprovado na soma. Sem nenhum aprovado na soma, os cartões em R$ mostram “—”. Se os
aprovados são todos Preliminares, só a exposição máxima e o mês dela mostram “—”.

O custo é o total do estudo. Num Avançado, isso é o custo direto, o indireto, a corretagem e o marketing: na Proforma,
esses dois últimos aparecem antes, como deduções da receita.

De cima para baixo:

- **Cartões:** VGV, custo e resultado, somados da Proforma de cada estudo; a exposição máxima e o mês dela; e
  quantos estudos estão aprovados. "4 de 5" quer dizer que você acessa quatro dos cinco. Resultado e exposição
  são antes do funding. O valor com centavos aparece ao passar o ponteiro.
- **Avisos** do que ficou de fora, descritos abaixo.
- **Linha do tempo dos estudos:** uma barra por Avançado da soma, do primeiro ao último mês do fluxo dele.
- **Caixa mensal por estudo, antes do funding:** as colunas empilham os estudos, com entrada acima do zero e saída
  abaixo; a linha é o acumulado do conjunto, no eixo da direita, com um ponto vermelho no mês da exposição máxima.
- **Fluxo de caixa consolidado:** receita, custo, fluxo e acumulado, em reais inteiros. **Anual** e **Mensal** trocam a
  visão, e cada linha abre por estudo. As linhas de depois do funding aparecem quando algum estudo tem funding.
  **CSV** baixa a visão da tela com todos os estudos abertos, os mesmos valores e os totais.
- **Estudos da Empresa:** todos os que você acessa, com nome (abre o estudo), tipo, status, terreno e a situação
  dele, e a coluna **No consolidado**: Soma, Só nos totais ou Não soma.

O que cada aviso diz:

| Aviso | O que significa |
|---|---|
| **Só nos totais** | Estudo Preliminar aprovado: entra no VGV, no custo e no resultado. Como não tem fluxo mensal, não entra na exposição, nos gráficos nem na tabela. |
| **Fora da soma** | Avançado aprovado sem a data de início do projeto, ou Preliminar aprovado sem produto com preço. |
| **Não entra na sua visão** | Quantos estudos da Empresa você não acessa. Por isso duas pessoas podem ver totais diferentes. |
| **Terreno citado por mais de um estudo** | Dois ou mais aprovados citam o mesmo terreno. Se são alternativas, a soma conta todos. |
| **Saldo devedor em aberto** | Algum estudo da tabela termina o prazo devendo. O valor é informado à parte e não entra nas linhas. |

Se um estudo aprovado não puder ser lido ou calculado, um aviso diz qual. Os outros continuam somados, os cartões,
o gráfico e a tabela passam a dizer **(parcial)**, e o CSV não sai enquanto faltar um. **Tentar de novo** resolve a falha
de leitura; a de cálculo só se resolve corrigindo os dados do estudo.

### Excluir uma Empresa

A confirmação diz quantos estudos ficarão sem Empresa. Nenhum estudo é excluído. O administrador
do app pode restaurar a Empresa pela Lixeira da plataforma, mas ela volta sem estudos: é preciso escolhê-la de
novo em cada um.

## Para administradores

Criar, editar e excluir Empresa exige nível `escrita` ou `admin` no app; quem tem `leitura` vê a lista e a
página de cada uma.
Alocar pede a função `editor` ou `aprovador` no estudo, que por sua vez exige o nível correspondente no app; o
`admin` do app aloca qualquer estudo, mesmo sem ser membro. Ver [Permissões e ciclo de vida](permissoes).

O estudo aprovado e alocado numa Empresa torna **usado** o terreno do módulo imobiliário que ele cita. Tirar o
estudo da Empresa, ou excluí-la, desfaz isso, a menos que outro estudo aprovado e alocado cite o mesmo terreno.
Terreno com a situação marcada à mão não muda em nenhum dos dois casos. Ver [Modelo de dados](modelo-de-dados).

## Instruções para não humanos

- `GET /empresas` (qualquer nível no app) responde `{ dados, total }`, por nome, com `estudos_alocados` e
  `estudos_aprovados` em cada uma.
- `POST /empresas` e `PATCH /empresas/:id` aceitam `nome` e `descricao`; `PATCH /empresas/:id/remover` responde
  `estudos_desalocados`.
- `PUT /estudos/:id/empresa` recebe `{ empresa_id }`; `null` tira o estudo da Empresa. `POST` e `PATCH /estudos`
  ignoram `empresa_id`, que vem nas leituras de `/estudos`.
- Empresa que não existe ou foi excluída, na alocação: `400 EMPRESA_INVALIDA`.
- A aba tem endereço próprio no app, `/empresas`, e cada Empresa também: `/empresas/<id>`.
- Não há rota que devolva o consolidado: a conta é feita na tela, com as leituras de cada estudo.

## Veja também

- [Estudo de Viabilidade](readme) · [Permissões e ciclo de vida](permissoes) · [Modelo de dados](modelo-de-dados)
