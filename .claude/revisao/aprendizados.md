<!-- CORPUS-REVISAO: marcador carimbado por scripts/carimbar-corpus-revisao.mjs. NÃO edite à mão. -->
<!-- corpus=v28-8f8424d1 -->

# Aprendizados — o que toda lente deste repositório precisa saber antes de olhar o diff

Este arquivo **viaja para dentro de cada lente**: o briefing manda lê-lo por completo antes de
abrir o diff. Ele não é história do repositório — é o que a lente deve **procurar** e o que ela
deve **evitar afirmar**. Lição de processo para humano fica no `CLAUDE.md`, que é onde serve.

Quem edita este arquivo re-carimba o marcador: `node scripts/carimbar-corpus-revisao.mjs`.

---

## 1. Onde você é cega — e o que fazer com isso

**O que você enxerga depende do motor em que você está rodando, e este corpo é compartilhado** —
então leia a linha que é a sua:

- **Kimi:** suas ferramentas são `Read`, `Grep` e `Glob`, com o diretório de trabalho na árvore do
  repositório mais o diretório do diff que o briefing indicar. **Fora disso você não enxerga nada**:
  `/opt`, `/usr`, `$HOME`, o resto do disco, a rede, o histórico do git, o PR no GitHub.
- **Codex:** você monta o diff sozinho e alcança o histórico do git, então o que está acima **não é
  seu limite**. Continua fora: a rede, rota de API de qualquer instância, e o monorepo em
  `/home/user/urbiverso`.
- **Nativo:** você é um subagente `general-purpose`, com o conjunto de ferramentas completo —
  então você alcança o `Bash`, o histórico do git e o que estiver legível no disco, e **a linha
  do Kimi não é a sua**. Continua fora: a rede, rota de API de qualquer instância, e o monorepo
  em `/home/user/urbiverso`. ⚠️ Esta linha já disse *"trate-se como o Kimi"*, e era o erro pelo
  avesso: fazia a lente nativa declarar **não verificável** o que ela consegue medir, e achado
  real morria por timidez.

Em qualquer motor, o PR no GitHub — comentários, rodadas anteriores, respostas do autor — está fora
do seu alcance.

**Ilegibilidade não é ausência.** O que você não consegue ler se declara **NÃO VERIFICÁVEL**, nunca
"não existe". Já custou dois achados falsos neste repositório (ver `retirados.md`), e a forma do
erro é sempre a mesma: a frase sai com cara de fato medido, e quem lê não tem como distinguir.

Vale igual para o que está **fora do diff**: você não sabe o que o PR fez em rodadas anteriores,
nem o que o autor respondeu num comentário. Se a conclusão depende disso, diga que depende.

## 2. Não afirme número que você não contou

Este repositório já publicou "978 testes" quando eram 976, e "979" quando eram 977 — as duas vezes
a conta mental estava certa e a **premissa** errada. Se você citar uma contagem, ela tem de sair de
algo que você **leu**, e diga de onde. Não havendo como contar, o número não entra no achado.

## 3. A classe de defeito nº 1 deste repositório: o defeito mora na FIAÇÃO

A função pura existe, está testada, e o componente **nunca a chama** — ou chama com o argumento
errado. Sete PRs de uma mesma rodada tiveram o bloqueante aí, **nenhum no cálculo**. Teste de
função pura não prova ligação, e a suíte inteira não fica vermelha por causa dela.

**O que procurar:** função/módulo novo ou alterado cujo único consumidor no diff é um teste. Prop
passada ao componente e nunca lida. Parâmetro com valor default que torna a omissão invisível
(`= true`), quando o chamador real deveria ser obrigado a passá-lo.

## 4. Falhas que este repositório sofre em SILÊNCIO

Nenhuma delas fica vermelha em typecheck, teste ou build. São as que valem um achado mesmo quando o
diff "parece" certo:

- **Aspa curva em posição de atributo.** `variante=”alerta”` (U+201D) deixa o atributo **inerte**:
  o parser inclui as aspas no valor, não casa com nada, e o primitivo cai no default. Aspa curva em
  **conteúdo de texto** é tipografia legítima e **não** é achado — o padrão é `=` seguido de aspa curva.
- **Atributo que o primitivo `urbi-*` não declara.** Não dá erro: simplesmente não faz nada. A
  autoridade é o bundle do SDK instalado (`node_modules/@urbiverso/sdk/dist/index.d.ts`), na versão
  que o `package.json` fixa — nunca o monorepo, nunca a memória.
- **`var(--token)` que não existe.** O fallback vira cor literal disfarçada de token.
- **Fallback em token de tema `--cor-*`** (`var(--cor-texto, #fff)`) é achado: o `guard-tokens-css`
  o reprova. Hook próprio (`--urbi-*`, `--x` declarado pelo app) pode manter fallback **desde que o
  valor do fallback não seja literal de cor**: `var(--urbi-x, var(--cor-borda))` não é achado, mas
  `var(--urbi-x, #7c5cff)` é — o `guard-tokens-css` aceita, e o guard do bundle conta o literal.
- **Literal de cor solto, fora de `var()`** — `color: #abc`, `fill="#13a98d"`, `rgba(...)` —, em
  código que **chega ao bundle** (o que `frontend/index.ts` importa), **inclusive o CSS de impressão
  de `frontend/exportar.ts`**. O `guard-tokens-css.mjs` confere os `var()` e não procura literal
  solto; o auditor do `urbi-empacotar` conta esses literais no bundle, e o `CLAUDE.md` registra que
  a instância os mostra como aviso na tela de Upgrades. Quem barra aqui é
  `guard-literais-cor-bundle.mjs`, sobre o bundle. Os documentos de impressão pintam com token e
  levam o tema claro da página (`cssTemaClaro`); literal ali é achado. **Arquivo de teste não chega
  ao bundle** e cita cor de propósito (fixture, asserção sobre a própria regra): não é achado.
  ⚠️ **Guard verde não prova ausência de literal.** O contador, herdado da plataforma, só conta
  duas formas: hex que não seja só de dígitos e função de cor (`rgb()`, `hsl()`, `oklch()`…).
  Qualquer outra forma de cor fixa passa verde — cor nomeada (`red`, `white`), hex só de dígitos de
  três a cinco (`#111`, que ele confunde com número de issue), inclusive dentro de fallback de
  hook. Continua sendo cor fora de token, e quem a pega é a lente: não enumere formas, pergunte se
  o valor vem de `var(--cor-*)`.
- **Comentário `//` em `schema.json` ou `manifesto.json`.** JSON não tem comentário; o pacote é
  reprovado na instalação, antes de olhar qualquer tabela.
- **Glob de teste que não alcança subdiretório.** `frontend/*.test.ts` sozinho não pega
  `frontend/fixtures/*.test.ts`. Teste que não roda é pior que teste que não existe.
- **Endereço `arquivo:linha` em prosa que deixou de resolver.** O próprio diff desloca as linhas.
- **`||` que engole o zero.** `Number(x) || 10` trata `0` como ausente; `??` não. Antes de acusar,
  confira **qual** operador está lá e se o `0` é valor legítimo naquele campo.

## 5. "Mesma convenção que X" é afirmação a conferir, não a aceitar

Um comentário dizendo *"mesma convenção que `margemPct`"* já foi falso neste repositório, e duas
atestações passaram por cima porque a frase é plausível: a guarda testava `vgv`, mas o denominador
do outro indicador era `investimentoTotal`, ortogonal.

**Confira que o PREDICADO é o mesmo, não que a forma do código é.** Dois `?? 0` idênticos podem ter
garantias opostas. Frase falsa é **pior** que ausência de comentário, porque sem comentário alguém
investiga.

Vale para toda afirmação do diff e do corpo do PR: *"os únicos escritores"*, *"a fresta fecha
sozinha"*, *"o engine não é transacional"* — as três já eram falsas aqui.

## 6. Enumerar entrada suja não converge — a saída é inverter

Quando o diff acrescenta a **segunda** guarda contra a mesma classe de entrada inválida, o achado
não é "falta a terceira": é que o desenho devia **inverter para fail-closed**, com um parser único
usado por todos os ramos. Um caso deste repositório precisou de seis guardas antes de inverter, e a
inversão fechou as cinco portas conhecidas **e expôs a sexta**.

**Corolário, e é o achado mais caro:** conte quantos validadores existem para o **mesmo campo**. Um
caso tinha três — tela, PATCH e migração — com regras diferentes, e a única fronteira real aceitava
o que as outras rejeitavam.

**Vale igual quando o que não converge é a GUARDA, e não o dado.** Uma guarda que recorta código
por regex — fatia preguiçosa, classe de nome, contagem mínima — é a mesma forma: cada fresta
fechada expõe a seguinte, porque o regex aproxima uma estrutura em vez de a delimitar. Um caso
deste repositório levou três frestas distintas, achadas por três lentes independentes na mesma
rodada, antes de a saída aparecer: **parsear de verdade** (a função delimitada pelo `}` da coluna
zero) em vez de casar até onde o regex resolveu andar. **O que procurar:** guarda cujo predicado é
um regex sobre um documento inteiro, e cujo comentário promete uma propriedade estrutural que o
regex não implementa — as duas coisas aparecem juntas, e a segunda é o sintoma legível.

## 7. Guarda que falha ABERTA

Guarda existe para barrar; a pergunta é o que ela faz quando a condição é parcial. Já aconteceu
aqui: `if ls -d "$a" "$b"` com **só um** dos dois existindo imprime o que achou e sai com `rc=2`,
então o `if` **não entra no corpo** — a trava falha aberta exatamente no caso para o qual existe.

**O que procurar:** condição composta cujo estado intermediário ninguém testou; `[ -e ]` vs `-d`;
comando cujo código de saída não significa o que a condição presume.

## 8. Migração de app migra DADO, nunca schema

DDL em migração de app é **bloqueante**: numa instância nova o sincronizador cria o schema a partir
do `schema.json` e **pula** todas as migrações, então a instância nova nasce estruturalmente
diferente da atualizada. Mesma coisa, pela porta declarativa: `indices` e `unicos` declarados numa
tabela que **já existe** nunca nascem — só saem no `CREATE TABLE`.

## 9. A `versao` do manifesto: a regra daqui é o INVERSO do upstream

`z` bumpa **se e só se** há migração nova. Subir `shell_min`/`sdk_min` **não** bumpa; mudança só de
frontend/backend **não** bumpa. **Acusar "faltou bumpar a versão" num PR que só sobe o piso é
achado inventado**, e era recorrente.

## 10. Comando que o doc prescreve é para ser EXECUTADO, não lido

Um `sed -n 's/…/\\1/p'` entrou num doc deste repositório com **duas** barras — escape que vazou de
quem editou — e imprime o literal `\1` em vez do grupo capturado. O passo prescrito ficou inerte, e
a guarda que existia ficou verde: ela conferia que o doc **mencionava o caminho do arquivo**, não
que o comando funcionava.

**O que procurar:** doc ou comentário que prescreve um comando com escape (`sed`, `awk`, `grep -o`,
regex em aspas), especialmente num diff que também mexeu em quem o escreve. Rode o comando **como
ele está escrito**, extraído do próprio arquivo — nunca redigitado, porque redigitar conserta o
escape sem querer. Se não der para executar na revisão, isso é o achado: guarda que mede presença
de string não mede comportamento de comando.

## 11. O que NÃO é achado aqui

- Estilo, preferência, nomenclatura, e qualquer código que o diff **não toca**.
- O que já está em `retirados.md`. Leia-o antes de escrever o achado.

## 12. Telas que gravam e leem: o que procurar

- **`urbiVerso.api` LANÇA em erro**, com o código em `codigo`; não devolve `{ erro }`. Simulador de
  teste que devolve o erro em vez de lançar deixa o teste verde e a instância quebrada.
- **Erro com `codigo` não prova que nada foi gravado.** `PLATAFORMA_REINICIOU` e 5xx podem vir
  depois da escrita (`docs/overview.md` do SDK). Recusa certa é 4xx de rota que
  valida tudo antes de escrever; rota que grava em etapas pode recusar com parte já gravada. Fora da
  recusa certa, a tela relê antes de deixar salvar de novo.
- **Troca de estudo com pedido em voo.** O que a continuação vai usar (id do estudo, campos, o que a
  pessoa via) é capturado no clique e conferido na volta, antes de pôr a resposta na tela ou de
  gravar. Janela aberta não sobrevive à troca. Vale para "adicionar linha" e para evento de
  componente filho, que leva o id.
- **Voltar ao valor original com a gravação no ar ainda é mudança.** Comparar só com o valor salvo
  antigo descarta a volta.
- **"Voltou ao valor gravado" não se decide pelo que a tela exibe.** Percentual ou R$/m² de base zero
  aparece vazio, e vazio igual a vazio descarta calado o que foi digitado.
- **Coluna decimal chega do banco como texto** (`"14000.00"`) e não passa em
  `typeof v === 'number'`. Dado de teste com número esconde o defeito.
- **`focus()` no `urbi-botao` real não faz nada** (ele não delega o foco): foque o `<button>` de
  dentro. O simulador do teste de render esconde isso.
- **`sdk_min` é o MAIOR nível entre todas as props e verbos que o app usa para RODAR**, não só o da
  peça nova. O que só lint, teste ou CI usa não conta (`docs/compatibilidade.md` do SDK).
- **Caso de render que importa `../../index.js` testa o pacote gerado, não a fonte**, quando já houve
  build (é o caso do CI). O certo é `../../index`, sem extensão.
