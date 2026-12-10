---
name: escrever-estado-da-arte
description: Escreve, revisa ou propõe mudança no documento de Estado da Arte de qualquer app ou módulo UrbiVerso — de qualquer ramo, não só imobiliário — pelo roteiro genérico do guia (estrutura obrigatória, as dimensões que todo app considera, onde o documento mora, com que arquivos conversa, como se atualiza e o que sempre espera o dono). Use quando o pedido for montar o primeiro Estado da Arte de um app, conferir se um Estado da Arte está completo e bem escrito, redigir a proposta de um item novo ou de uma referência de mercado, ou explicar a outra sessão como esse documento funciona. Só redige e propõe, sempre por PR que o dono mergeia; não roda a rotina diária. Para a rotina (PREPARAR, TRIAGEM, EXECUCAO, MERGE) e o painel, use rumo-ao-estado-da-arte, que tem precedência sobre esta onde as duas divergirem.
---

# Escrever o Estado da Arte

Esta skill é o **método de redação** do documento de Estado da Arte, para qualquer app ou módulo
UrbiVerso. O conteúdo inteiro está em [`guia.md`](guia.md), nesta pasta; este arquivo diz qual parte
dele usar em cada pedido.

**Precedência.** O processo do repositório (`CLAUDE.md`, `KIT.md`) manda sobre tudo. A skill
`rumo-ao-estado-da-arte`, quando o repositório a tiver, manda sobre esta: ela é a dona da rotina, do
painel e dos modelos (`modelos/`); esta skill só ensina a escrever bem o que a rotina usa.
Divergência entre as duas é para contar ao dono, não para escolher sozinho.

## Regras que valem em todo modo

- **O documento só muda por PR que o dono mergeia.** Esta skill nunca edita o Estado da Arte direto
  na branch principal, e nunca mergeia o PR dele, em nenhuma autonomia.
- **Mora em `.claude/estado-da-arte/`** (`estado-da-arte.md`, ou `<appId>.md` num repositório com
  vários apps), nunca em `docs/` (guia § 3). Confira com o empacotador.
- **Não invente regra de negócio.** Leitura sua leva **(?)** e vira pergunta ao dono.
- **Evolui, não substitui.** Nenhum item ou referência troca o que o app já faz.
- **Pergunta vai na conversa**, completa e respondível ali; o documento só registra.
- **O contrato é o SDK fixado e instalado**, não o monorepo nem outra versão.
- **Siga o processo do repositório** para o PR: branch, validação, preflight, revisão. Mudança só
  em `.claude/` é PR de processo e não se mistura com código do app.

## Os modos

Identifique o modo pelo pedido e leia, **por inteiro**, as seções do guia indicadas.

### 1. Escrever a primeira versão

O app ainda não tem `.claude/estado-da-arte/estado-da-arte.md`.

1. Se o repositório tiver a skill `rumo-ao-estado-da-arte`, **use a etapa PREPARAR dela**: ela cria
   também os arquivos da rotina e a issue-painel. Esta skill entra como o método de redação dentro
   dela: faça também a passagem pelas dimensões do guia § 7 (passo 3 abaixo), que o modelo da rotina
   não traz.
2. Sem ela, siga o guia (e crie só o que o § 8, passo 4, manda criar sem a rotina): § 1 e § 2 (o que é, que papel o app tem), § 3 e § 4 (onde mora, com que
   arquivos conversa), § 6 (a estrutura), § 7 (o roteiro das dimensões), § 8 (os passos da
   construção) e § 15 (o modelo em branco).
3. Passe por **cada uma das dimensões** do § 7 e anote o destino de cada uma: item, "Fora do
   Estado da Arte" ou "não se aplica".
4. Feche com a lista de conferência do § 14, abra o PR e faça as perguntas na conversa.

### 2. Revisar um Estado da Arte existente

O pedido é conferir se o documento está completo, atual e bem escrito.

1. Leia o documento, o `aprendizados.md` e o `config.md` da mesma pasta.
2. Confira contra o guia § 6 (estrutura e os campos de cada item), § 7 (dimensões esquecidas),
   § 13 (armadilhas) e § 14 (lista de conferência).
3. Meça a "Situação" de cada item contra a branch principal de agora, pelo código e pelo registro
   de entregas, nunca pelo título da issue.
4. Devolva os achados na conversa, agrupados em: estrutura, dimensões ausentes, situação
   desatualizada, interpretações sem (?), itens que substituiriam algo existente. **Não edite**: o
   conserto vira o modo 3, se o dono pedir.

### 3. Propor uma mudança

Um item novo, um item alterado, uma referência de mercado trazida pelo dono, uma situação que mudou,
respostas do dono a aplicar, uma exclusão a registrar.

1. Leia o guia § 10 (como se atualiza) e, para referência de mercado, § 6.4.
2. **Um item por PR**, citando a entrada que o originou e o que muda na prática. No máximo dois PRs
   de proposta abertos ao mesmo tempo.
3. Atualize o cabeçalho (versão, data, commit de medição) e, se for o caso, "Respostas do dono".
4. Abra o PR e pare. O merge é do dono.

### 4. Explicar o modelo

Outra sessão, ou o dono, quer entender como o documento funciona. Responda a partir do guia, citando
a seção, sem repetir o arquivo inteiro; para quem vai escrever, aponte o modo 1 ou 3.

## O que esta skill não faz

- Não roda a TRIAGEM, a EXECUCAO nem o MERGE, e não escreve o painel: isso é da
  `rumo-ao-estado-da-arte`.
- Não implementa itens: isso é da `implementar` (ou do fluxo de EXECUCAO da rotina).
- Não cria release, tag nem muda a `versao` do manifesto.
- Não escreve na instância.
