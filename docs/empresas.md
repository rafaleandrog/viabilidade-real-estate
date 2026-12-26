---
titulo: Empresas
descricao: Como agrupar estudos numa Empresa — criar, editar e excluir, escolher a Empresa de cada estudo, filtrar por ela e quais estudos entram no consolidado.
---
<!-- Siga o framework de documentação (docs/shell/documentacao.md) ao editar este arquivo -->

# Empresas

> Uma Empresa reúne os estudos de um mesmo negócio. Só os aprovados entram no consolidado dela.

## O que é

A Empresa é um agrupamento de estudos do app: tem um nome e uma descrição, e cada estudo escolhe em qual
está. Ela não é o grupo comercial das receitas do estudo Avançado, que divide produtos dentro de um estudo.

## Conceitos

| Conceito | O que significa |
|---|---|
| **Alocar** | Escolher a Empresa de um estudo. Um estudo fica em **no máximo uma** Empresa; escolher outra o tira da anterior. |
| **Estudos** | Quantos estudos estão na Empresa, em qualquer status, nível ou tipo. |
| **Aprovados** | Quantos deles estão aprovados. São os que entram no consolidado. |

As duas contagens incluem os estudos que você não acessa. A Empresa não dá acesso a estudo nenhum: quem vê
cada estudo continua sendo quem é membro dele.

## Para usuários

### A aba Empresas

Na tela inicial, a aba **Empresas** mostra um cartão por Empresa, em ordem de nome, com a descrição, quem
criou e quando, e os números **Estudos** e **Aprovados**. Nome ou descrição que não cabe aparece cortado, e
inteiro ao passar o ponteiro. Sem nenhuma Empresa, a aba explica o que ela é.

Quem tem nível de escrita ou admin no app também vê:

- **Nova Empresa**, que pede o nome (até 200 caracteres) e, se quiser, uma descrição. Dois nomes iguais são
  permitidos: nas listas de escolha, os dois ganham um número para dar para distinguir;
- o botão **⋯** de cada cartão, com **Editar** (nome e descrição) e **Excluir**.

### Escolher a Empresa de um estudo

O cabeçalho do estudo diz, abaixo do nome, em qual Empresa ele está, ou **sem Empresa**. Todos veem.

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

### Excluir uma Empresa

A confirmação diz quantos estudos ficarão sem Empresa. Nenhum estudo é excluído. O administrador
do app pode restaurar a Empresa pela Lixeira da plataforma, mas ela volta sem estudos: é preciso escolhê-la de
novo em cada um.

## Para administradores

Criar, editar e excluir Empresa exige nível `escrita` ou `admin` no app; quem tem `leitura` só vê a lista.
Alocar pede a função `editor` ou `aprovador` no estudo, que por sua vez exige o nível correspondente no app; o
`admin` do app aloca qualquer estudo, mesmo sem ser membro. Ver [Permissões e ciclo de vida](permissoes).

O estudo aprovado e alocado numa Empresa torna **usado** o terreno do módulo imobiliário que ele cita. Tirar o
estudo da Empresa, ou excluí-la, desfaz isso, a menos que outro estudo aprovado e alocado cite o mesmo terreno.
Ver [Modelo de dados](modelo-de-dados).

## Instruções para não humanos

- `GET /empresas` (qualquer nível no app) responde `{ dados, total }`, por nome, com `estudos_alocados` e
  `estudos_aprovados` em cada uma.
- `POST /empresas` e `PATCH /empresas/:id` aceitam `nome` e `descricao`; `PATCH /empresas/:id/remover` responde
  `estudos_desalocados`.
- `PUT /estudos/:id/empresa` recebe `{ empresa_id }`; `null` tira o estudo da Empresa. `POST` e `PATCH /estudos`
  ignoram `empresa_id`, que vem nas leituras de `/estudos`.
- Empresa que não existe ou foi excluída, na alocação: `400 EMPRESA_INVALIDA`.
- A aba tem endereço próprio no app, `/empresas`.

## Veja também

- [Estudo de Viabilidade](readme) · [Permissões e ciclo de vida](permissoes) · [Modelo de dados](modelo-de-dados)
