# PROGRESSO — App `viabilidade`

Memória entre sessões. Uma etapa por sessão. Atualizar ao fim de cada etapa.

---

## 2026-12-27 — Confirmação no "Voltar ao automático" do terreno e aviso de visibilidade da observação (issue 1239)

- **Voltar ao automático** abre uma janela antes de apagar a marcação e a observação, e diz quem marcou quando não é a própria pessoa. Se quem marcou
  não puder ser identificado, a janela diz que a marcação pode ser de outra pessoa. A recusa do servidor aparece na janela, e não mais num aviso solto.
- **Marcar situação** avisa, embaixo da observação, que ela é visível a todos que usam o app.
- **Backend:** `GET /imoveis/situacao` passa a devolver `autor_id` e `autor_nome` na marcação à mão. O nome já vinha do `campos_incluir` da coluna. Sem
  migração, sem `schema.json`, sem `versao`.
- **Só no Painel:** o terreno do estudo mostra a situação e não oferece a marcação nem a volta.
- **Limite conhecido:** editar a marcação troca o autor, e a janela cita o último que a gravou, como estava na última leitura da lista.
- **Fica para o dono:** conferir na instância, depois da release.

---

## 2026-12-27 — A tabela do Fluxo de Caixa cabe abaixo do topo do estudo (issue 1237)

- **Defeito:** com o botão e o texto da Empresa, o topo do estudo passou a duas linhas em 1360px, e a tabela, que descontava uma altura fixa da janela,
  ficou com 562px numa área de 535px: o cabeçalho dos meses e a barra horizontal não apareciam juntos.
- **Altura:** a tabela mede a barra de etapas, dona da área que rola, com um `ResizeObserver` (`caberNaArea`, em `fluxo-tabela.ts`). A unidade de
  contêiner do CSS mede o mesmo, mas em navegador que ainda aplica contenção de layout ela prenderia as janelas (`urbi-modal`) dentro da página. Na
  página da Empresa, e até 900px, os limites são os de antes.
- **Subtítulo:** estudo sem Empresa não fala dela; o nome longo é cortado em 40 caracteres, como no cartão, e sai inteiro na dica do botão **Empresa**.
- **Limite conhecido:** quem só lê o estudo não tem o botão, e vê o nome inteiro na dica do cartão em Estudos.
- **Documentação que sobrou da issue 1233:** `docs/exportacao.md` diz o sinal do custo no resumo do CSV da Empresa, e o `CLAUDE.md` inclui a página da
  Empresa na exceção do Fluxo de Caixa em inteiros.

---

## 2026-12-26 — Acabamento visual da página da Empresa (issue 1233)

Só aparência: nenhuma conta, `schema.json`, migração, `versao`, manifesto ou backend.

- **Tabela do fluxo consolidado e o CSV dela em reais inteiros**, pela `celulaFluxo` do Fluxo de Caixa de Resultados, com a mesma regra de cor e
  de célula vazia. Os totais do rodapé do CSV também. As séries somadas seguem em 2 casas.
- **16px entre os blocos** (eram 8), com a pilha que Cenários e Resultados usam; o nome do estudo na lista começa na borda da coluna; a legenda do
  gráfico diz o ponto da exposição máxima; e o nome de linha que quebra na tabela continua embaixo do texto, não da seta.
- **O aviso de terreno repetido** diz "a soma conta todos" quando são três ou mais estudos.
- **Roteiro novo**, `scripts/celular/roteiros/empresa-pagina.mjs`: um estudo, quatro de datas diferentes com quatro avisos, tudo aberto em Mensal, e "(parcial)".
- **Fica para o dono:** conferir na instância, depois da release.

## 2026-12-26 — Fechamento do arco Terrenos e Empresas (issue 1224, fase 7; guarda-chuva 1099)

O app passa a dizer o que os estudos fazem com cada terreno do módulo imobiliário e a somar o caixa dos estudos aprovados por Empresa. Nada é
gravado no módulo, nenhum número que já existia mudou, e a `versao` foi de 0.1.43 para 0.1.45 pelas migrações `045` e `046`.

| Fase | PR | O que entrou |
|---|---|---|
| 1 | 1225 | Tabela `terreno_situacoes`, regra automática, migração `045` e rotas |
| 5 | 1226 | `frontend/empresa-consolidado.ts`, o módulo puro que soma os estudos no calendário |
| 3 | 1227 | Tabela `empresas`, `estudos.empresa_id`, migração `046`, rotas; o terreno passa a poder ficar Usado |
| 2 | 1228 | Situação na aba Terrenos e no terreno do estudo; marcação à mão |
| 4 | 1229 | Aba Empresas, escolha da Empresa no cabeçalho do estudo, nome no cartão e filtro |
| 6 | 1231 | Página da Empresa: cartões, avisos, linha do tempo, gráfico, tabela e CSV |

- **Guias, conferidos nesta fase contra a função que desenha cada tela:** `empresas`, `exportacao`, `permissoes`, `readme`, `administracao` e
  `modelo-de-dados` ganharam o que faltava. O principal: `permissoes` dizia que toda escrita em estudo aprovado é do aprovador, e o editor escolhe a
  Empresa em qualquer status. `avancado` e `preliminar` batiam com as telas.
- **Revisão:** 15 rodadas nos seis PRs e 15 bloqueantes, todos consertados antes do merge (1, 1, 0, 1, 9 e 3, na ordem da tabela). Cinco deles eram frase
  falsa ou faltando em guia, e dois PRs foram abertos com a suíte vermelha. O bloqueante de celular da fase 2 só apareceu com os componentes reais: o
  teste de geometria não via o corte.
- **Motores:** o App do Codex respondeu nos seis PRs e achou um P2, que ficou como observação. O Kimi rodou nas fases 1, 5 e 3 e ficou sem saldo durante a
  revisão da fase 2; dali em diante as lentes foram nativas, declaradas em cada relatório como menos adversariais.
- **Não conferido:** nada disto rodou na instância. Faltam a sincronização do `schema.json`, as duas migrações num Postgres, a restauração pela Lixeira, a
  lista real de lotes e "Sem Empresa" no seletor de verdade.
- **Fora desta contagem, só aparência, de outra sessão:** PR 1232 (telas das fases 2 e 4) e o PR da issue 1233 (página da Empresa).
- **Sobras de revisão, sem conserto:** com a gravação da Empresa incerta, reabrir a janela não relê o estudo; trocar de estudo no meio dessa gravação engole
  o aviso; na página da Empresa, o CSV manda "Tentar de novo" também quando a falha é de cálculo; e do nono estudo em diante as cores do gráfico incluem a de
  erro.
- **Fica para o dono:** a release, o roteiro de teste (no PR desta fase) e duas perguntas. "Voltar ao automático" apaga a observação de outra pessoa sem
  confirmar: pede confirmação? A janela de marcar deve avisar que todos do app leem a observação? O item do Estado da Arte vai em PR próprio.
## 2026-12-26 — Alinhamentos das telas de Terrenos e Empresas (issue 1230)

Só aparência: sem migração, `versao`, `schema.json`, manifesto ou backend. Nenhum número nem texto muda.

- **Detalhe do terreno:** "Marcar situação", "Editar marcação" e "Voltar ao automático" ocupam a largura toda, como os outros botões do painel.
- **Tabela de terrenos:** o link do estudo começa na borda do selo. No celular, todas as células da linha ficam na mesma borda; no computador, os
  números seguem à direita. O `urbi-tabela` empilhado mantém o alinhamento da coluna, então a tela só o declara acima de 600px.
- **Filtros:** "Importar coeficientes (CSV)" termina na linha dos campos.
- **Cartão da Empresa:** Estudos e Aprovados no desenho do cartão de estudo, à direita no computador e em três colunas no celular.
- **Terreno do estudo:** respiro de 8px entre nome, selo, textos e botões, e de 16px entre um terreno e outro.
- Cada geometria tem teste de render (`painel-terrenos-alinhamento`, `empresas-lista` e `terreno-nucleo-situacao`), conferido por mutação.
- **Fica para o dono:** conferir na instância, depois da release. As tabelas de Cenários, Funding, Análise de mercado e Benchmark têm o mesmo
  desalinho no celular e não foram tocadas.

## 2026-12-26 — Página da Empresa com o fluxo consolidado (issue 1223, fase 6 de Terrenos e Empresas)

Só frontend, documentação e smoke: sem migração, `versao`, `schema.json`, rota de backend ou dependência. Nenhum número existente muda.

- **Rota `/empresas/<id>`** (`frontend/tela-empresa.ts`), aberta pelo cartão da aba Empresas: cartões, avisos, linha do tempo, caixa mensal por
  estudo com o acumulado, tabela anual e mensal com CSV, e a lista dos estudos com terreno e situação.
- **A carga é de `frontend/empresa-carga.ts`:** lê os estudos aprovados quatro por vez e calcula cada um por `fluxoAoVivo` e `proformaAvancado`, os
  da tela do próprio estudo; o Preliminar, por `calcularProforma`. A soma é de `consolidarEmpresa`, sem mudança.
- **Estudo que falha é dito pelo nome**, todo total passa a dizer "(parcial)", e o CSV não sai, porque o arquivo não levaria o aviso.
- **O gráfico é SVG do app** (`frontend/empresa-graficos.ts`): o `urbi-grafico-colunas` empilhado não aceita valor negativo.
- **Provas:** `frontend/tela-empresa.test.ts` percorre carga, soma, falha, acesso e CSV contra as rotas do app sobre um banco em memória;
  `frontend/render/empresa-pagina.render.test.ts` mede em 1360, 390 e 360px.
- **Smoke com os primitivos reais** (`scripts/celular/rodar.mjs`, que ganhou a rota): sem conteúdo cortado em 1360, 900, 390 e 360px, nos dois temas.
- **Fica para o dono:** conferir na instância, depois da release.

## 2026-12-26 — Aba Empresas e alocação pela tela (issue 1221, fase 4 de Terrenos e Empresas)

Só frontend, documentação e a entrada Empresas no menu (`nav` do manifesto): sem migração, `versao`, `schema.json` ou backend. Nenhum número muda.

- **Aba Empresas** no Painel (`frontend/tela-empresas.ts`, rota `/empresas`): cartões, criar, editar e excluir com a contagem dos estudos que
  ficam sem Empresa. O cartão ainda não abre nada; a página da Empresa é a fase 6.
- **No estudo**, a Empresa vai no subtítulo para todos, e o botão "Empresa" (editor e aprovador, em qualquer status) abre a janela que grava na
  hora, fora do rascunho, com o aviso de que só o aprovado entra no consolidado.
- **Na tela de Estudos**, o nome da Empresa no cartão e o filtro. Os nomes são lidos à parte: se falharem, a lista de estudos segue na tela.
- As regras puras ficam em `frontend/empresas.ts`. `frontend/empresas.test.ts` percorre criar, alocar, ver, tirar e excluir com as telas contra as
  rotas do app sobre um banco em memória; o roteiro `scripts/celular/roteiros/empresas.mjs` cria, aloca, filtra e exclui com os primitivos reais.
- **Fica para o dono:** conferir na instância, depois da release.

## 2026-12-26 — Situação do terreno nas telas e marcação à mão (issue 1219, fase 2 de Terrenos e Empresas)

Sem migração, `versao`, `schema.json`, dependência ou mudança de conta. O manifesto só ganhou as rotas novas.

- **Painel, aba Terrenos:** coluna Situação com selo, os estudos que citam o terreno com link, a contagem dos que a pessoa não pode abrir e
  filtro por situação. O tipo (gleba ou lote) saiu de coluna própria para baixo do nome: com a coluna nova, a tabela não cabia em meia tela.
- **Terreno do estudo:** cada imóvel, vinculado ou candidato, traz a situação e os outros estudos que o citam. É aviso, não trava.
- **Marcação à mão:** nível de escrita marca Comprometido ou Usado com observação e volta ao automático, no detalhe do terreno. O imóvel é
  conferido no módulo antes de gravar. A plataforma só deixa `admin` usar `DELETE`, então a tela usa `PATCH …/remover`.
- **Leitura que falha** mostra "—" e o aviso com "Tentar de novo", nunca "Livre". A situação é relida a cada entrada na aba.
- `GET /imoveis/situacao` lê a tabela antes dos estudos: quem só lê não recebe mais metade de antes e metade de depois de uma gravação.
- **Celular, medido com os componentes reais** (`scripts/celular/rodar.mjs`, 390 e 360px): `colapsarMobile` numa coluna só da `urbi-tabela` põe
  as outras lado a lado, e o nome do imóvel saía cortado. A prop saiu e o teste recusa que volte.
- **Fica para o dono:** a conferência visual na instância.

## 2026-12-26 — Empresas e alocação de estudos no servidor (issue 1220, fase 3 de Terrenos e Empresas)

Migração `046`, sem dado a transformar, e `versao` 0.1.45. Só servidor: nenhuma tela, dependência ou conta alterada.

- **Tabela `empresas`** (exclusão reversível) e coluna `estudos.empresa_id`: um estudo fica em no máximo uma Empresa.
- **Rotas em `backend/rotas/empresas.ts`:** listar com as contagens, criar, renomear, excluir e `PUT /estudos/:id/empresa`. Quem tem escrita
  exclui por `PATCH …/remover`, porque o shell reserva `DELETE` ao administrador.
- **Usado** passa a ocorrer: alocar, desalocar e excluir Empresa refazem a situação do terreno na mesma transação.
- Excluir a Empresa anula `empresa_id` pela rota, inclusive em estudo na Lixeira, porque o banco só anula na exclusão definitiva. Restaurada,
  a Empresa volta sem estudos.
- A cópia de um estudo nasce sem Empresa, e `PATCH /estudos/:id` ignora `empresa_id`.
- **Fica para o dono:** sincronizar o schema e rodar a migração na instância.
## 2026-12-26 — Consolidação do fluxo de caixa por Empresa, sem tela ainda (issue 1222)

Fase 5 do arco Terrenos e Empresas. Sem migração, `versao`, `schema.json`, manifesto, rota ou tela: nada muda para o usuário.

- `frontend/empresa-consolidado.ts` é um módulo puro. A tela (fase 6) monta a lista com a linha de cada estudo e o que o motor já calculou;
  `consolidarEmpresa` devolve a visão mensal e a anual (total e por estudo), os totais, a exposição do conjunto com o mês e as listas do que
  ficou de fora, com o motivo.
- O mês 0 de cada Avançado é a `data_inicio_projeto` dele ("mmm/AAAA", lida por `parseMesAno`, como no motor).
- VGV, custo e resultado são os da Proforma de cada estudo, antes do funding: os mesmos da tela de Estudos. A exposição sai antes e depois
  do funding, do acumulado do conjunto, nunca da soma das exposições.
- Além dos três motivos da issue, há dois: aprovado cujos números não chegaram, e Preliminar sem produto com preço, que não publica número.

## 2026-12-26 — Situação do terreno gravada no app (issue 1218, fase 1 de Terrenos e Empresas)

Migração `045`, `versao` 0.1.44. Só servidor: nenhuma tela, dependência, permissão ou conta alterada.

- **Tabela `terreno_situacoes`**, por tipo e id do imóvel: Em estudo, Comprometido e Usado; sem linha é livre. Nada vai ao módulo imobiliário.
- **Uma regra só**, em `backend/terreno-situacao.ts`. O recálculo roda na transação de cada escrita que muda a resposta: vincular, desvincular,
  status, excluir, duplicar, criar Avançado e arquivar parados. Linha manual não é tocada.
- **Restaurar estudo** é da Lixeira da plataforma, que não avisa o app: `GET /imoveis/situacao` confere a tabela, responde a situação certa
  e grava o que falta quando quem lê tem nível de escrita. Quem tem só leitura, inclusive por token somente leitura, recebe a
  situação certa e não corrige a tabela. Por gravar, a rota não é ferramenta de agente de
  IA, como a leitura das curvas.
- `GET /imoveis/situacao` traz os estudos que citam cada terreno, de qualquer status; de quem a pessoa não pode abrir, só a contagem.
- **Usado** só passa a ocorrer com as Empresas: a fase 3 liga `estudoAlocado`, que hoje responde sempre não.
- **Fica para o dono:** rodar a migração na instância e conferir a restauração pela Lixeira de lá.

## 2026-12-26 — Erro inesperado do servidor vira frase em português (issue 1212)

Sem migração, `versao`, `schema.json`, manifesto, dependência ou mudança de conta.

- `backend/rotas/resposta-erro.ts` é o único lugar que responde o erro que a rota não previu. A pessoa lê uma frase; o erro original vai para
  o log, com o método e o padrão da rota, sem credencial, e-mail, CPF nem a linha recusada pelo banco.
- Causas reconhecidas por código do SDK ou do PostgreSQL, nunca por texto: a tabela está em `docs/README.md`. O que o SDK lança sem código
  ("Erros de validação: …") continua 500, com a frase genérica.
- Rota de escrita com corpo ausente, nulo, lista ou texto responde 400. `PATCH …/analise-mercado/regiao` sem a chave deixou de apagar a região.
- A falha de um documento do Apelo e a de um lote da importação também não levam mais o texto interno.
- `backend/resposta-erro.test.ts` chama todas as rotas com tudo fora do ar e varre o código versionado: rota nova que devolva o texto reprova.
- **Fora:** o motivo da falha que a coleta de mercado registra (`backend/rotinas.ts`) e a recusa do módulo imobiliário seguem como estavam.
## 2026-12-26 — Falha de leitura fica na tela, com "Tentar de novo" (issue 1153)

Só tela. Sem migração, `versao`, `schema.json`, permissão, dependência ou conta alterada.

- **Uma regra só no app:** quando uma leitura falha, o aviso fica na tela, diz o que não foi lido e o motivo, e oferece **Tentar de novo**,
  que relê sem recarregar a página. Vale para quem edita e para quem só lê. A peça é `avisoLeitura`, em `frontend/leitura.ts`.
- **Onde passou a valer:** Custos, Cronograma, Tipologias, Receitas, Informações, Data room, Funding, Resultados, Cenários, Resumo, Análise
  de mercado e Apelo; no Preliminar, Premissas, Proforma e Gráficos; no Painel, estudos, benchmarks, curvas e regiões; e as listas de
  usuários e de membros do estudo.
- **O que não foi lido não vira zero nem lista vazia:** o indicador do topo sai "—", o Dossiê diz qual seção faltou, e o que gravaria por
  cima fica desligado (salvar cenário, importar regularização do terreno).
- Reler não apaga o que a pessoa digitou e não salvou. Resposta atrasada de outro estudo ou de outra região é descartada.
- Cada tela tem caso de render com a leitura caindo. As capturas foram olhadas em 1360, 390 e 360px, nos dois temas, com desenho aproximado
  dos componentes da plataforma: a instância não foi usada, então falta conferir lá.

## 2026-12-26 — Queda de internet e servidor fora do ar têm aviso próprio (issue 1213)

Sem migração, `versao`, `schema.json`, manifesto, permissão, dependência ou número novo.

- **Um ponto único:** todo pedido sai por `chamar` ou `enviarArquivo`, em `frontend/viabilidade-api.ts`, e a falha vira frase em português
  ali (`frontend/erro-api.ts`). O compilador e um teste recusam pedido por fora. `codigo`, `status` e a mensagem do app passam intactos.
- **Ao gravar sem resposta**, o aviso diz que não deu para confirmar e manda conferir antes de repetir. Em Salvar alterações o rascunho
  fica, e o que foi recusado sai separado do que ficou sem confirmação.
- **Defeito no código** não é dado como queda de internet: só vale como queda o erro de rede que os navegadores usam (pelo texto ou pelo nome), e só depois de o
  pedido sair. O erro do navegador que não se reconhece vai ao console.
- **Sessão vencida:** o SDK não documenta aviso do shell para ela, então a frase é do app.

## 2026-12-26 — Valor inválido em estudo e região responde 400, não 500 (issue 1156)

Sem migração, `versao`, `schema.json`, permissão ou dependência. Nenhuma conta mudou.

- `POST`/`PATCH /estudos` e `/mercado/regioes`: opção fora da lista, texto acima do limite, número além da precisão
  e booleano que não é booleano voltam `400` com o nome do campo na tela. Tipos, opções e tamanhos vêm do
  `schema.json`; `backend/rotas/validacao-campos.ts` guarda só os nomes, e um teste reprova se faltar coluna ou opção.
- Vazio e nulo que a tela usa para limpar continuam gravando. A UF segue sem lista de estados: só o tamanho é
  conferido, como o banco já fazia.
- `PATCH /estudos` confere também se a região monitorada existe.
- Suposição não medida: o shell recusa, por tipo, número em coluna de texto e texto em coluna de sim/não, como já
  recusa texto em coluna numérica. A conferência na instância fica por fazer.

## 2026-12-24 — O título da página acompanha a aba do Painel (Rodada 19)

Só texto de tela. Sem migração, `versao`, `schema.json`, permissão, dependência ou número novo.

- Nas abas Terrenos, Benchmark, Curvas e Regiões monitoradas a página dizia "Painel de estudos". Agora o título é o nome da aba aberta, como
  no desenho aprovado (`historico/rodada-18/proposta/`). Rótulo da aba e título saem da mesma lista.
- **Regiões monitoradas:** saiu o título de dentro, que repetiria o da página. "Curvas de distribuição" e "Indicador de Benchmark" ficam.
- Um caso de render confere as cinco abas; com o título antigo, ou com o título de dentro de volta, ele reprova.
- As 20 capturas dessas abas em `historico/rodada-19/final/` foram refeitas.

## 2026-12-24 — Respiro entre cartões em Gráficos e em Financeiro (Rodada 19)

Só espaçamento. Sem migração, `versao`, `schema.json`, permissão, dependência, número ou texto novo.

- **Preliminar, Gráficos** (Incorporação e Loteamento): "Indicadores vs. benchmark" estava colado em "Cadeia de áreas". O espaço passou de
  0 para 16px, igual ao dos outros cartões.
- **Avançado, Viabilidade › Financeiro:** o aviso sobre o Funding estava colado em "Custos Financeiros". Passou de 0 para 16px. Os 12px que
  a mesma regra somava acima do aviso saíram, e o erro dos juros de tabela, depois do último cartão, foi de 12 para 16px.
- As medidas são as mesmas em 1360 e 390px, no app inteiro e no teste. Três casos de render medem o espaço entre todos os blocos das duas
  telas; sem o conserto, os três reprovam.
- As 12 capturas dessas telas em `historico/rodada-19/final/` foram refeitas.

## 2026-12-24 — Conferência final da Rodada 19 (issue 1176)

Sem migração, `versao`, `schema.json`, permissão ou dependência nova.

- **Os 43 pedidos do dono, um a um**, com o lugar no código, o teste e a captura, em `historico/rodada-19/conferencia.md`: 39 entregues,
  4 com diferença que vem de decisão registrada, nenhum faltando.
- **Funding, aba Operações:** uma tabela só. O Financiamento à produção, quando ligado, é a primeira linha dela, pela ordem de senioridade.
- **Payback de cada operação do Funding** saía "mês 0" quando o dinheiro entrava depois do primeiro mês: agora só conta depois do primeiro
  desembolso. Em 3.000 estudos sorteados mudou só o payback que caía antes dele. O payback do projeto não mudou.
- **Abrir um estudo com o servidor em erro** dizia "não encontrado ou sem acesso". Agora diz que não foi possível abrir, com **Tentar de
  novo**, e o estudo anterior não fica na tela com o endereço do outro.
- **Estudo só para leitura:** as unidades do orçamento em Custos e a Correção de estoque aparecem como etiqueta, e não como botão.
- **Sobras:** a tabela de Produtos do Loteamento rolava de lado antes da hora, por usar o mínimo da Incorporação; o PATCH do estudo
  devolvia o `nome_exibicao` antigo; a trava de `fmtR$Kpi` enumera o frontend por `git ls-files`; três baterias de `scripts/` perdiam caso
  certo às vezes, por `printf | grep -q` com `pipefail`.
- **Tela de Estudos:** o aviso de estudo sem número só manda recarregar quando faltou ler os dados. Se a conta falhou, pede para conferir os
  dados do estudo, porque recarregar daria no mesmo.
- **Arquivo recusado** por ter sido enviado por outra pessoa ou para outro lugar do app: a mensagem diz o que fazer, e não o texto da
  plataforma.
- **Dossiê:** valor negativo não quebra mais a linha entre o sinal e o R$ (visto só na foto).
- **Smoke e fotos:** app inteiro em 1360, 900, 390 e 360 px, nos dois temas, sem conteúdo cortado; as imagens finais estão em
  `historico/rodada-19/final/`. Roteiros novos: `scripts/celular/roteiros/janelas.mjs` e `documentos.mjs`.
- **Regra que já existia e continua:** aplicar um plano antigo de parcelas periódicas de prazo fixo ainda muda pouco a TIR quando há venda
  depois da obra, porque o plano aplicado trata essa venda como à vista.
- **O estudo 82** da instância de teste, só com leitura, saiu idêntico a `historico/rodada-18/base/conferencia.txt`.
- **Para o dono:** `historico/rodada-19/verificacao-instancia.md`, e as perguntas do fim de `historico/rodada-19/planejamento.md`.

## 2026-12-24 — Acertos finais da Rodada 19

Sem migração, `versao`, `schema.json`, permissão ou dependência nova. São sobras das revisões da rodada.

- **Aplicar um plano antigo sem mudar nada não muda mais o calendário do caixa.** A parcela trimestral, semestral ou anual virava mensal,
  e a mensal ao longo da obra ia para o mês seguinte à venda. O `ate_marco` passa a guardar `intervaloMeses` (1, 3, 6 ou 12) e `inicioMes`,
  sempre juntos, e o `prazo_fixo` aceita `intervaloMeses` (3, 6 ou 12). Sem os campos, vale a regra de sempre: todo plano já aplicado, o
  Grupo novo e o plano gravado pela API sem eles seguem como estavam, medido contra a `main` em milhares de planos sorteados, sem diferença.
  O que ainda muda ao aplicar: a venda feita depois da obra passa a ser à vista, como em todo plano aplicado.
- **Tela de Estudos**: com a leitura das curvas (ou de outra parte do estudo) falhando, o Avançado que depende dela sai sem número, e um
  aviso acima dos cartões diz quantos. Quem não usa curva mantém o número.
- **Faixa de indicadores**: a falha só da releitura da linha do estudo não apaga os indicadores já calculados.
- **Fontes do Apelo**: a leitura devolve o endereço do arquivo, e as fontes abrem na Análise de mercado, em Informações e no Data room.
- **Nome do estudo**: criar com mais de 200 caracteres é recusado com mensagem clara; o identificador corta só o trecho do nome.
- **Data room**: endereço só de números é recusado; "Não abriu agora" (falha passageira) se separa de "Arquivo indisponível"; a mensagem de
  arquivo e a de imagem inexistentes dizem o que houve; a releitura com erro avisa que a lista pode estar velha.
- **Obras e Receitas**: valor negativo põe as colunas lado a lado (a plataforma recusa negativo empilhado); dois cliques em "Adicionar
  Grupo" criam um; o aviso de uma ação não aparece depois da troca de estudo (`frontend/aviso-estudo.ts`).
- **"Sair sem salvar"** com pedido já enviado diz que parte foi salva, em vez de "Alterações salvas"; a leitura antiga que chega depois da
  releitura não desenha mais o valor de antes na Análise de mercado, em Resultados e em Cenários.
- **Análise de mercado**: a falha ao ler o Apelo aparece nos dois cartões, com "Tentar de novo", em vez de "Nenhuma fonte anexada"; a
  coluna Arquivo das fontes não repete o nome que já está na coluna Fonte.
- Roteiro `scripts/celular/roteiros/acertos.mjs`; capturas em `historico/rodada-19/acertos/`.

## 2026-12-24 — Resultados só com o Fluxo de Caixa, em reais inteiros (issue 1171)

Sem mudança em rota, `schema.json`, migração, `versao` ou dependência. Nenhum número do motor muda: 300 estudos sorteados com semente
fixa (75 com prejuízo, 200 com funding) dão o mesmo resumo criptográfico na `main` e aqui.

- **A Análise Financeira saiu** e Resultados abre direto no Fluxo de Caixa, sem sub-abas. O endereço antigo abre a mesma página, e o da
  Proforma continua abrindo o Resumo. Retorno por parte e Visão do investidor ficam em Funding e no Dossiê; ROI e os dois gráficos, no Resumo.
- **Sem outro lugar na tela**: os cartões Receita Bruta e VGV Vendável, a TIR depois do funding, a conta aberta do ROI, o gráfico
  Contratação, Receita, Carteira e Repasse e a versão anual dos gráficos. A TIR depois do funding e a venda bruta, o desconto e a venda
  líquida contratada continuam no CSV e no PDF.
- **Seis cartões com funding**: Resultado, Exposição, VPL e Payback "depois do funding", Juros de clientes e Carteira máxima. **Sem
  funding são quatro**: Resultado e Exposição repetiriam a faixa do topo (com filtro de fase voltam, porque a faixa é do projeto inteiro). O saldo devedor em aberto virou um aviso abaixo deles, que diz
  quais números não descontam a dívida.
- **Os três PDFs (Proforma, Fluxo de Caixa e Dossiê) saíam sem cor na instância**: o shell 0.57.4 trocou `:root[data-theme="light"]` por
  `:root[data-esquema="claro"]`, e `cssTemaClaro` só procurava o antigo. Agora aceita os dois, e o roteiro do smoke confere as cores do PDF.
- **Exposição máxima sem sinal** no CSV e no PDF, como na tela. Na versão anterior os dois arquivos a mostravam negativa.
- **Quinta exceção de exibição**: os valores em R$ do Fluxo de Caixa saem inteiros na tela, em Cenários, no CSV e no PDF, por
  `celulaFluxo` (`frontend/viab-format.ts`). O sinal é decidido depois de arredondar. A trava é `frontend/fluxo-inteiros.test.ts`, que
  compara as três superfícies célula a célula. O relatório de Reconciliação continua com centavos: é a diferença que ele mede.
- O fluxo do cenário só é calculado com o cartão aberto, e o voltar do navegador até a página sem sub-aba abre a primeira dela.
- A foto mostrou os botões da tabela colados nos cartões, com todos os testes verdes: agora há 16px, e o smoke mede.
- A página do smoke não avisa o app quando o endereço muda pelo navegador. Quem testar o voltar precisa ouvir `hashchange`, como faz
  `scripts/celular/roteiros/resultados.mjs`; sem isso a tela fica parada e o roteiro não mede nada.

Capturas em `historico/rodada-19/resultados/`.

## 2026-12-23 — Gráficos em R$ milhões e um só texto de payback (issues 1141 e 1147)

Sem motor, rota, migração, `schema.json` ou `versao`. Nenhum número muda, só a forma de mostrar.

- Os dois gráficos do Avanço da obra (Custos) e a Alavancagem mês a mês (Funding) saem em R$ milhões, com a unidade no título e
  `formato="numero"`, pela mesma divisão de Cenários (`valoresEmMilhoes`). Os da Análise Financeira saem em PR próprio.
- O texto do payback é um só (`textoPayback`, em `fluxo-shared.ts`): a data; sem data de início, `M+N`; sem payback, `—`.
  Vale também no Resumo e em `scripts/conferir-estudo.ts`.
  Na visão anual o índice é o do ano, e o mês do projeto viaja em `paybackMesDoProjeto`. Busca em `payback-texto.test.ts`
  reprova texto próprio em tela, exportação ou dossiê.
- Sobras da rodada: o Grupo novo nasce com o cronograma e os juros do estudo do clique; o servidor falso do "Salvar alterações"
  lança no erro, como a plataforma.
- Gantt do Cronograma: a margem dos nomes acompanha o nome de fase mais longo, até um teto; acima dele, reticências e o nome
  inteiro ao parar o mouse (`frontend/gantt-rotulos.ts`). Antes o nome longo saía cortado à esquerda. Roteiro `gantt-nomes.mjs`.
- Roteiro `scripts/celular/roteiros/graficos-em-milhoes.mjs`; capturas em `historico/rodada-19/graficos/`.

## 2026-12-23 — O estudo criado a partir de terreno real recebe os dados do terreno (issue 1200)

Sem migração, `versao`, `schema.json`, permissão ou dependência nova. Nenhum número muda em estudo de terreno digitado (congelado em
`frontend/terreno-digitado-numeros.test.ts`) nem em estudo que exista hoje na instância de teste: medido só por leitura, os 15 visíveis
são todos de terreno digitado, sem sobra da outra origem.

- **Uma função diz a área**: `areaDoTerreno` (`frontend/terreno-estudo.ts`), pela `origem_terreno`. A expressão antiga preferia uma das
  colunas conforme o arquivo, e a sobra da outra origem entrava na conta. `frontend/terreno-estudo.test.ts` reprova a expressão em
  qualquer arquivo versionado e trava a contagem de chamadas por arquivo.
- **Coeficientes e UF**: ao criar pelo terreno, a UF vem do cadastro e a Incorporação recebe coeficiente mínimo e máximo. Falta em qualquer
  lote, ou lote a conferir: não leva, e a tela diz por quê. Vincular ou desvincular dentro do estudo muda só a área, e o resto vai para o
  aviso (vários lotes: média ponderada pela área). O máximo 3 com que todo estudo nasce não se distingue de um 3 escolhido pela pessoa,
  por isso nenhum coeficiente é trocado sozinho depois da criação.
- **Terreno que muda depois**: aviso com os dois valores e "Atualizar do terreno", só em Rascunho e para quem edita. Grava na hora, como
  "Refazer soma", troca só o que a pessoa via ao clicar e descarta do que está por salvar só esses campos: o digitado ou salvo depois fica.
- **Localização não é copiada**: lida do cadastro pelo vínculo. A Análise de mercado e o Apelo usam região, depois terreno, depois UF.
- A importação de coeficientes recusa gleba (com o módulo fora do ar, segue como era). O vínculo repetido é conferido além da primeira página.
- Rota nova na tela: `/terrenos/<id do imóvel>`, usada por "Ver em Terrenos".
- `frontend/tela-terreno-nucleo.ts`: os detalhes e o "Remover" de cada imóvel ficam abaixo da linha do nome. Ao lado, em 390px, saíam espremidos, e o
  smoke não acusa isso: só a foto mostrou.
- Capturas, e o roteiro de teste na instância, em `historico/rodada-19/estudo-terreno/`; smoke em `scripts/celular/roteiros/estudo-terreno.mjs`.

## 2026-12-23 — Resumo do Avançado em três abas (issue 1170)

Sem mudança em motor, `schema.json`, migração, `versao` ou rota. Nenhum número muda. O `sdk_min` sobe de 103 para 109: o
`urbi-barra-progresso` é do SDK 104, e o anel da composição de custos (`rosca`, no `urbi-grafico-pizza`) é do 109.

- O Resumo virou três abas, na URL: **Proforma** (a que abre), **Indicadores** e **Pendências** (`frontend/resumo-abas.ts`). A Proforma
  saiu de Resultados; `…/fluxo/proforma` e `…/resultados/proforma` abrem a do Resumo. A tabela vive em
  `frontend/proforma-avancada-tabela.ts`, com as mesmas linhas de antes.
- Indicadores: seis cartões que não repetem a faixa fixa, os dois gráficos na largura inteira, o quadro de benchmark numa linha
  (`frontend/benchmark-linha.ts`) e, abaixo, a composição em anel com os cartões de leitura. Saíram os selos com a margem no rótulo, a
  frase acima deles, a imagem principal e os gráficos e a nota longa que ficavam sob a Proforma.
- Os rótulos dos gráficos do Resumo ganharam uma faixa própria, acima e abaixo do desenho (`rotulosFora`, `frontend/fluxo-graficos.ts`):
  sobre as barras e as linhas eles ficavam ilegíveis. Os mesmos gráficos em Resultados não mudaram de desenho; ali o
  rótulo que passaria da borda direita recua, e deixa de sair o número do eixo que caía em cima do zero.
- Seis cartões de KPI numa linha partiam `R$ 127.007.700` em 1360 px, e nenhum teste via: a foto viu. A fileira com mais de quatro
  cartões passa por três por linha antes de dois.
- Estudo vazio tem zero pendências porque nada começou: a frase de zero distingue esse caso do estudo pronto.
- Zero sai sem parênteses em toda linha da Proforma, inclusive a de custo: nas duas Proformas, na sensibilidade, no CSV e no PDF
  (`negativoNaProforma`, `frontend/viab-format.ts`). Antes, "= Custo indireto total" sem custo publicava `(0)`. O Fluxo de Caixa não muda.
- Pedido à plataforma: casas decimais configuráveis no `formato="moeda"` dos gráficos. O total no centro do anel sai sempre com
  centavos (`R$ 80.177.717,50`), e o app não tem como mudar isso sem arredondar o valor das fatias.
- O smoke do celular ganhou as três abas e os estados vazio, prejuízo e zero pendência, e mede os gráficos e o benchmark com os
  primitivos reais.

Capturas em `historico/rodada-19/resumo/`.

## 2026-12-23 — Terrenos: cidade, UF e localização no app, para lote e gleba (issue 1199)

Sem migração, `versao`, permissão ou dependência nova. `schema.json`: `lote_parametros` ganhou `cidade`, `uf` e `localizacao`.

- O cadastro do terreno vale para lote e gleba, na mesma tabela e pela mesma chave. Medido na instância de teste, só leitura: os dois
  dividem a numeração de `imoveis` (nenhum id em comum), então o tipo não é guardado. O módulo não devolve cidade nem UF.
- O carimbo que confere o lote é dos **parâmetros**: gravar só a localização não o exige, não o confere e não o regrava. Registro só com
  localização não tem carimbo (vínculo "Sem dados"), e os primeiros parâmetros, pela janela ou pela planilha, o gravam.
- O `PUT` confere o imóvel no módulo antes de gravar. Módulo fora do ar, imóvel removido ou parâmetro em gleba: recusa, e nada é gravado.
  A importação por planilha segue como era, sem consultar o módulo.
- Uma janela para tudo, com duas seções no lote. "Lote mudou" trava só os parâmetros. A recusa mantém o que foi digitado: a API lança
  com o código em `codigo`, e antes disso o conflito com outra pessoa caía no caminho de resposta perdida.
- Busca por cidade, UF e localização, sem acento. O aviso de cadastro sem imóvel conta glebas, e gleba existente não entra nele.
- Para o estudo criado a partir do terreno: `cadastrosDosImoveis(dados, ids)` no backend e `GET /lote-parametros?imoveis=ids` na tela.
- Roteiro `scripts/celular/roteiros/terrenos.mjs`; capturas em `historico/rodada-19/terrenos/`.

## 2026-12-23 — Informações vira uma página para ver (issue 1173)

Sem mudança em motor, rota, migração ou `versao`. Nenhum número muda. **Uma coluna nova em `schema.json`**: `terreno_manual_cidade`
(texto, 100, em `estudos`), a cidade do terreno digitado.

- A página é: imagens do Data room (todas as seções, a principal primeiro, clicar amplia), Dados gerais (editáveis só nome,
  matrícula, UF e descrição, pelo "Salvar alterações"; o resto em leitura) e Projetos e links (seções Projeto e Comercial).
- Saíram os envios de imagem principal, renders e plantas. Os arquivos antigos aparecem no Data room e na própria página.
- O terreno continua editável atrás do botão **Alterar terreno**: é o único lugar do Avançado que muda a área, o nome, os
  coeficientes e os imóveis vinculados.
- O lápis do cabeçalho espera a gravação em curso, grava e descarta o nome que já estava por salvar. O título e a UF do cabeçalho
  mostram o gravado.
- **Cidade é dado do terreno** (decisão do dono em 2026-12-23), não do estudo: só o terreno digitado a tem, em "Alterar terreno". O terreno
  do módulo imobiliário mostra os imóveis e a área somada; a cidade dele virá do cadastro do terreno no app, em outra entrega. O ponto
  único é `cidadeDoTerreno`, em `frontend/informacoes-dados.ts`.
- Os arquivos das fontes do Apelo aparecem só pelo nome: a rota delas não devolve o endereço do arquivo.
- Trocar de estudo fecha a janela do lápis, e o "Salvar alterações" espera a renomeação em curso.
- Unidades e área privativa vêm de `frontend/tipologias-totais.ts`, a mesma conta da página de Tipologias.

Capturas em `historico/rodada-19/informacoes/`.

## 2026-12-23 — Receitas: os dois botões no topo do Grupo e o Resumo das vendas (issue 1168)

Sem rota, `schema.json`, migração, `versao` ou manifesto. Nenhum número calculado mudou: o motor só passou a contar também de que
forma cada real é recebido (`recebidoPorForma`, em `frontend/fluxo-caixa-motor.ts`).

- Os dois blocos de leitura sob o Grupo saíram. No lugar, os botões "Absorção de Vendas" e "Fluxo de Pagamento", com a bolinha
  vermelha (nunca aplicada) ou verde e o estado em texto. O que os blocos mostravam e a janela não tinha passou para a janela.
- **Resumo das vendas**, depois do último Grupo (`frontend/receitas-resumo.ts`): unidades por período, formas de pagamento e a linha
  acumulada. Segue o digitado; a faixa de indicadores segue o salvo. As partes são repartidas para fechar com o total e com 100%.
- Nome do Grupo e alocações entraram no "Salvar alterações": tipo de registro `alocacao`, com `pai` (o Grupo). Alocação recusada por
  falta de saldo volta para o fim da fila, porque a que libera as unidades pode estar depois dela. A plataforma lança a recusa, com
  o código em `codigo`, e a fila trata as duas formas. Vale também para tipologia e permuta recusadas por saldo.
- Na troca de tipologia o preço vai sempre no pedido (`presoA`, em `mudar`), enquanto a troca estiver pendente: sem ele o servidor grava o preço do catálogo.
- A forma de recebimento vem dos campos do componente (`formaPrazoFixo`), porque o rótulo é texto livre na API.
- "Plano gravado", na janela de pagamento, só aparece quando diz algo que os campos não dizem.
- Criar, remover e aplicar as janelas gravam na hora e não tocam no que está pendente.
- **Reforços** são as parcelas trimestrais, semestrais e anuais, que a janela de hoje não cria: plano novo mostra zero.
- Total e Saldo com separador de milhar; o campo do nome do Grupo usa a largura do cartão.
- Limite: para adicionar uma tipologia cujo saldo só existe no que está digitado, é preciso salvar antes.
- Roteiro `scripts/celular/roteiros/receitas.mjs`; capturas em `historico/rodada-19/receitas/`.
## 2026-12-23 — Funding em três abas (issue 1169)

Sem mudança em motor, `schema.json`, migração, `versao`, manifesto ou rota. Nenhum número muda.

- A página Funding virou três abas, na URL: **Operações** (quatro indicadores, tabela e o cartão da linha escolhida), **Financiamento à
  produção** (formulário sempre na tela, liga e desliga, indicadores e alavancagem) e **Estrutura de capital** (totais, visão do
  investidor, retorno por parte e camadas). O endereço antigo, sem aba, abre Operações.
- A linha do Financiamento à produção só existe na tabela quando ele está ligado; desligado, os campos seguem visíveis na aba dele.
- `frontend/retorno-por-parte-dados.ts` é a conta única do Retorno por parte: a Análise Financeira e a aba nova leem dela.
- Saíram, por ordem da issue, a tabela da sequência e os parágrafos da Estrutura de capital. O "antes e depois" de cada operação
  continua no cartão dela, com o rótulo "(só as mais seniores → com esta)", que é o que cada lado conta.
- O resumo da operação, no cartão, não repete o que os termos do contrato já dizem logo acima. Taxa ou retorno zero sai "0,00%", e "—"
  fica só para o campo vazio. Blocos e cartões das três abas têm 16 px entre si, com o `urbi-grid`.
- O `urbi-botao` não repassa o foco ao botão de dentro: a tela foca o de dentro ao fechar a janela, excluir, subir e descer.
- Falha ao ler as operações mostra o aviso com "Tentar de novo", em vez de uma tabela vazia.
- Os campos do Financiamento à produção gravam pelo "Salvar alterações" do cabeçalho (tipo `funding` do rascunho do estudo). Campo
  apagado ou fora do limite fica por salvar, com o motivo no aviso; antes, apagar gravava zero. O interruptor segue gravando na hora.
- Para rodar os casos de render que importam `index.js`, gere o bundle antes (`pnpm build`) se já houver um antigo na pasta: ele é
  lido no lugar do fonte.
- O teste `funding-fap-toggle` falhava de vez em quando por uma corrida do harness, não da tela: `scripts/render-check.mjs` gravava a
  variante de tema de fora, logo após abrir a página, e às vezes no meio da medição do caso. A página agora nasce com a variante.
- O smoke do celular ganhou as três abas, com zero e quatro operações, valores de nove dígitos e o Financiamento desligado.

Capturas em `historico/rodada-19/funding/`.
## 2026-12-23 — "Salvar alterações" em Tipologias e Custos, e Custos que não grava ao abrir (issues 1167 e 1157)

Sem mudança em motor, rota, `schema.json`, migração, `versao` ou manifesto.

- Tipologias e as linhas de Custos adotaram o rascunho do estudo (`tela-empreendimento-tipologias.ts`, `tela-fluxo-custos.ts`,
  gravadores `tipologia` e `custo` em `rascunho-gravacao.ts`). O botão "Salvar nome" saiu. Criar e remover linha gravam na hora.
- **Regra que muda vários campos vai inteira**, num pedido só (categoria e evento, unidade e valor). O corpo de cada gesto foi medido
  na tela antiga e é comparado em `render/custos-gravacao.render.test.ts`; a única diferença é que campo igual ao salvo não vai.
- Somas, totais, consolidado e R$/m² seguem o digitado, inclusive o imposto; a faixa mostra o salvo.
- **Abrir Custos não grava mais nada em estudo que já tem linhas.** Antes a tela regravava a Construção sem âncora e criava a linha
  padrão que faltasse, e a TIR mudava só de abrir. As três linhas padrão continuam nascendo no estudo sem nenhuma linha de custo.
- **O prazo mostrado é o do cálculo:** Construção sem âncora na Obra aparece como Customizado, editável, com o início e a duração
  gravados; a linha presa a uma fase mostra a fase, também na Construção (`regimeCronogramaLinha`, `fluxo-shared.ts`).
- Linha removida por outra pessoa: o aviso diz qual era, a mudança sai do rascunho e a página relê. **Conserto na base, vale também
  para fases e produtos:** `urbiVerso.api` LANÇA em resposta de erro, com o código em `codigo`, e a gravação só reconhecia a linha
  removida na resposta devolvida; na instância a mudança ficaria presa. Os simuladores devolviam o erro em vez de lançar.
- `scripts/celular/roteiros/custos-tipologias.mjs` digita nas seis páginas com os primitivos reais. Capturas em
  `historico/rodada-19/tipologias-custos/`.
- **Para o dono saber:** estudo antigo em que a linha padrão tinha sido removida não a recebe de volta ao abrir.

## 2026-12-23 — "Salvar alterações": um botão só no cabeçalho do estudo (issue 1166)

Sem mudança em motor, rota, `schema.json`, migração, `versao` ou manifesto.

- `frontend/premissas-rascunho.ts` virou o rascunho do ESTUDO: por registro, só os campos mudados; voltar ao valor salvo tira o
  campo. Fica em memória, por estudo e por pessoa. O contrato para a próxima tela está no topo do arquivo.
- `frontend/rascunho-gravacao.ts` grava tudo o que está pendente, na ordem das dependências, um registro por vez e uma gravação por
  vez. O que falha continua pendente e o aviso diz qual item e por quê. `frontend/rascunho-ligacao.ts` liga a tela ao rascunho.
- Adotaram: Informações, Cronograma (data, pré-lançamento, fases fixas e livres), Financeiro, o imposto de Custos e as Premissas do
  Preliminar com o catálogo de produtos. Os botões próprios delas saíram. Tipologias, Custos, Receitas e Funding seguem como eram.
- Sair do estudo, submeter, duplicar, exportar e criar o Avançado com mudança pendente perguntam antes; `index.ts` segura a troca de
  rota até a resposta. Fechar ou recarregar a página cai na confirmação do navegador.
- Consertado junto: Informações mostrava os anexos do estudo anterior ao trocar de estudo, e a releitura que falhava não avisava.
- "Parâmetros do lote" é uma janela do Painel, sem estudo aberto, com botão próprio: continua gravando por ele (decisão R8).
- **Decisões que o dono pode vetar:** "Submeter para análise" ficou com a cor secundária, para o destaque ser do Salvar; duplicar,
  exportar, submeter e criar o Avançado sem salvar mantêm a mudança pendente na tela; sair sem salvar a descarta.
- `scripts/celular/rodar.mjs` ganhou `--roteiro`, que conduz a página com os primitivos reais; `roteiros/salvar.mjs` digita com o
  teclado, sem sair do campo, e confere o botão. Capturas em `historico/rodada-19/salvar/`.
- Limite: o menu da plataforma que leva a outro app não passa pela pergunta. A mudança volta se a página não for recarregada.

## 2026-12-23 — Largura de coluna: número e título inteiros, com a tabela inteira na tela (issues 1165 e 1159)

A causa era cada tabela inventar as suas larguras (em `ch` ou px, com `overflow: hidden` e quebra no meio da palavra), e o
`urbi-tabela` tratar `largura` como preferência. Agora há um módulo só, `frontend/larguras-coluna.ts`, com a largura por TIPO de
coluna: cabe o maior valor realista dela e o título, medida em Chromium com os primitivos do shell e a fonte do tema.

- **Primeira versão corrigida antes do merge:** ela dimensionava para valores irreais e trocava o corte por rolagem. Coluna
  escondida atrás de rolagem é o mesmo defeito.
- **Coluna nova em tabela de edição:** use um tipo do módulo; não escreva `ch`/px na tela. Uso diferente é tipo diferente.
- **Nome é flexível:** fica com a sobra da linha e encolhe até o mínimo (menor no celular) antes de a tabela rolar.
- **Seletor nos Custos** (`viab-celula tipo="seletor"`): a coluna tem a largura da opção ESCOLHIDA, por uma régua invisível. O
  navegador usaria a opção mais longa da lista, e uma fase de nome longo empurrava a tabela para fora da tela.
- **Nome parcial, sempre com `title`:** Tipologia (Receitas) e Distribuição (Custos), exceção do dono; em Custos, também a tipologia
  da permuta física, a fase no Cronograma e a subcategoria livre de "Outro" (`seletorNome`), por decisão da coordenação da rodada,
  que o dono pode vetar; e o Nome nas tabelas em que ele não cabe inteiro. Sem isso, Custos › Terreno rolava em 1360px.
- **Cronograma em leitura:** o nome da fase é texto, e não campo; longo, ele quebra dentro da coluna em vez de passar por cima do Início.
- **De um bilhão em diante** a coluna de R$ troca para o tipo largo (`tipoMoeda`, `orcamentoBilhao`, `resultadoBilhao`).
- **Teste:** `frontend/render/larguras-colunas.render.test.ts` reprova corte, coluna sem folga e tabela que não cabe em 1360, 1440 e
  1920, com primitivos de markup real (`casos/primitivos-fieis.ts`, opção `semStubDe` do `render-check.mjs`) e Montserrat.
  Estreitar uma coluna de cada tabela reprova; alargar até não caber também.
- Capturas em `historico/rodada-19/larguras/`, já sem o painel "Resultado ao vivo".

Sem mudança de cálculo, rótulo, dado, `schema.json`, migração ou `versao`.

---
## 2026-12-23 — Tela de Estudos no desenho aprovado (issue 1174)

Sem mudança em motor, `schema.json`, migração, `versao`, manifesto ou rota. Nenhum número muda.

- A tabela virou um cartão por estudo (`frontend/estudo-cartao.ts`, só primitivos, sem CSS da tela): foto ou ícone do tipo, nome,
  segunda linha com tipo, nível, criador, áreas e data; VGV, Margem, ROI e status em quatro colunas iguais; menu "⋯" e seta.
- Lista estreita (menos de 986 px): VGV, Margem e ROI ficam numa fileira só abaixo do nome, à esquerda, na linha vertical da foto; no
  celular o status vem embaixo. A tela mede a lista (`ResizeObserver`) e escolhe o arranjo; continua sem CSS próprio.
- Reler a lista com a leitura anterior em voo descarta a resposta atrasada, da lista e de cada cálculo do Avançado.
- As ações da antiga coluna estão no menu (`urbi-menu-contexto`), pela mesma `acoesDoEstudo`. Tipo e Status são botões que abrem o
  mesmo menu; mostrar ou ocultar arquivados mora no de Status.
- O total do filtro soma o VGV do que está na tela, só depois de tudo calculado, e diz quantos estudos ficaram fora da soma.
- A 4ª exceção de exibição (`fmtR$Mi`) passou a valer no VGV do cartão e no total do filtro.
- Abrir a tela lia `/estudos` duas vezes (`connectedCallback` e `updated`), refazendo cada cálculo do Avançado. Agora lê uma.
- O espelho de UI ganhou o `urbi-menu-contexto`; a sonda do celular aceita nome com reticências que tenha o texto inteiro no `title`.

Falta na plataforma, para ficar igual ao desenho: abas no meio do cabeçalho do `urbi-shell-page` e um papel de `urbi-prosa` de 16 px
com peso forte. Capturas em `historico/rodada-19/estudos/`.

## 2026-12-23 — Cenários: gráfico ao lado dos controles e indicadores só na tabela (issue 1175)

Sem mudança em motor, `schema.json`, migração, `versao`, manifesto ou rota.

- Os cartões de indicador saíram. A tabela ganhou as linhas **Cenário real** (mesma função da faixa do topo) e **Simulação
  atual**, com Resultado, Margem, TIR, VPL, Exposição e Payback; a simulação mostra a diferença contra o real.
- Controles e gráfico lado a lado (a partir de 901px), com a mesma altura; no `urbi-card` real isso depende de `expandir`.
- No Preliminar, controles e resultado da sensibilidade ficaram em dois cartões lado a lado. Uma regra antiga de margem entre
  cartões empurrava o segundo 16px para baixo; a grade compartilhada a zera.
- Decisões que o dono pode vetar: o VGV deixou de aparecer (a lista de colunas da issue não o inclui); o aviso de saldo devedor
  em aberto ficou dentro do cartão do fluxo; a variação segue relativa (%), e a do payback é em meses.
- A 900px a tabela rola na horizontal (o modo em bloco do `urbi-tabela` só vale até 600px).
- "Cenários salvos" mora num cartão, com 16px entre os blocos da página; Carregar é texto, e a tabela cabe em 1360px sem rolar.
- O filtro de fase, dentro do cartão do fluxo, mudava também a tabela e o gráfico, e o Cenário real deixava de bater com a faixa.
  Agora vale só para o fluxo.
- TIR ou payback que só um dos lados tem sai "n/d" com o motivo na variação.
- O smoke ganhou a rota `cenarios/simulado`, com os três controles mexidos, e mede os espaços e a rolagem da tabela.
- Capturas em `historico/rodada-19/cenarios/`.

## 2026-12-23 — Data room: arquivos e links em cada seção (issue 1172)

Três colunas novas e nulas em `estudo_documentos` (`secao`, `nome`, `link`) e os tipos Word, Excel e PowerPoint. Sem migração e
sem mudar a `versao`: a linha antiga é resolvida na leitura (sem seção = Projeto; sem nome = nome do arquivo).

- As regras de seção, nome, link e tipo moram em `frontend/documento-regras.ts`, usado pelo servidor e pela tela.
- `POST …/empreendimento/documentos` cria arquivo ou link; `PATCH …/documentos/:docId` é rota nova (nome, seção, imagem
  principal). A imagem principal é única: a troca é feita numa transação com a linha do estudo travada.
  No Avançado a anterior continua no Data room; no Preliminar, que não tem Data room, o servidor a apaga na mesma transação.
- "Abrir" e "Baixar" são botões de texto do app, com a cor de link do tema: a célula é desenhada dentro da `urbi-tabela`, onde o
  estilo do app não alcança um `<a>`. Editar e remover ficam na ponta direita das linhas que a pessoa pode alterar, e o "+" na linha do título da seção.
- Informações e Data room ficam montadas ao mesmo tempo e gravam na mesma lista: voltar a uma delas relê os documentos.
- Upload que não vira linha fica provisório e a plataforma o apaga; linha recusada desfaz a transação.
- **Decisão que o dono pode vetar:** a lista de pendências de Projeto pede "Imagem principal" (em qualquer seção) e "Documento de
  projeto" (outro arquivo ou link de Projeto), no lugar de Render e Planta, que só existem para quem anexa por Informações.
- **Para o dono saber:** a plataforma apaga anexos depois de um prazo (90 dias por padrão; Admin → Instaláveis → Apps →
  Arquivos). Já valia para os anexos de hoje, e pesa mais num Data room. O item fica com "Arquivo indisponível".
- Duplicar e derivar não levam arquivos nem links, como já era com os anexos.
- O smoke (`scripts/celular/rodar.mjs`) simula o framework de arquivos e mede o Data room com itens, vazio, com a janela aberta e
  como leitor. Capturas em `historico/rodada-19/data-room/`.
- Falta conferir na instância: subir e baixar arquivo de verdade, e a sincronização das colunas novas.
## 2026-12-23 — Faixa fixa de indicadores no lugar do painel ao vivo (issue 1164)

Sem mudança em motor, `schema.json`, migração, `versao` ou manifesto.

- Entre o nome do estudo e a barra de etapas, em todas as páginas, quatro cartões iguais no Avançado (Resultado final, Margem
  líquida, TIR, Exposição máxima) e dois no Preliminar (Resultado, Margem). Base: antes do funding, a da Proforma.
- Saíram o painel "Resultado ao vivo", o rodapé "Seguir para…" e a aba do painel no celular, com o código, o CSS e os testes deles.
- A faixa mostra o que está salvo. `viab-tela-avancado` é o inscrito do contexto do estudo; no Preliminar ela lê `estudoSalvo` e o
  catálogo gravado. Leitura que falhou sai "—" com o motivo no `title`, inclusive a releitura do estudo depois de gravar.
- Ela fica fora do elemento que rola: acima de 900 px quem rola é o corpo do `urbi-abas`; até 900 px a página inteira rola, com ela.
  Quem liga isso é o `expandir` das duas telas em `tela-estudo.ts`.
- O respiro da faixa é o do `urbi-hospedeiro` (16 px), igual ao vão entre os cartões. As páginas sem sub-abas (Resumo, Funding,
  Cenários, Análise de mercado, Gráficos) passaram a usar o mesmo elemento: cartões e conteúdo têm as mesmas bordas em toda largura.
- A tabela do Fluxo de Caixa desconta da altura o que fica parado acima dela no computador: cabeçalho preso e barra horizontal
  dos meses continuam juntos na tela.
- `frontend/fileira-kpis.ts` é o ajudante único de fileira de KPIs. Só a faixa o usa; cada tela o adota no PR dela.
- `scripts/celular/rodar.mjs` confere a faixa em toda página (cartões iguais, bordas e respiro, parada ou rolando, sem rolagem dupla) e ganhou
  `--altura` e `--rolado`; `--painel` saiu.

Fica: a lista de pendências segue no Resumo até a aba Pendências existir. Capturas em `historico/rodada-19/faixa/`.

## 2026-12-23 — Rodada 19: plano na `main`

Só documentação. A lista do que o dono pediu está em `historico/rodada-19/pedidos.md`; o plano, com ordem, decisões e o que a
investigação Fluxo de Caixa × Proforma achou, em `historico/rodada-19/planejamento.md`. O `CLAUDE.md` ganhou a linha da rodada.
O andamento não mora no repositório: está no comentário "Checklist vivo" da guarda-chuva.

## 2026-12-23 — O nome do estudo é só o que a pessoa escreveu (issue 1160)

Sem mudança em `schema.json`, migração, `versao` ou manifesto.

- Painel (lista, busca, aviso de status, estudos do terreno, confirmação de remover), cabeçalho do estudo, CSV e PDF da Proforma
  e do Fluxo de Caixa, nomes dos arquivos, Dossiê, eventos/notificações e a nota do Avançado derivado usam `nome`
  (`nomeDoEstudo`, em `frontend/estudo-status.ts`). Vazio ou nulo vira "Estudo sem nome".
- O cabeçalho passa a mostrar a UF no subtítulo: ela só aparecia dentro do nome montado.
- `nome_exibicao` passa a receber o mesmo texto de `nome` (criar, duplicar, derivar, renomear) e não sai em `GET /estudos` nem em
  `GET /estudos/:id`. `id_legivel` (obrigatório e único) e `sequencia` continuam gerados como antes, sem aparecer como nome.
- Dois estudos de mesmo nome agora exportam arquivos de mesmo nome.

---

## 2026-12-23 — Uma base só para Resultado e Margem, antes do funding (issues 1163 e 1146)

O mesmo estudo mostrava Resultado e Margem diferentes conforme a tela, porque cada uma escolhia o fluxo e o divisor.
Agora a definição é uma: Resultado, Margem e ROI são os da Proforma (Margem = Resultado ÷ Receita bruta), antes do funding.

- Resumo, painel ao vivo, Painel, Cenários (KPIs, gráfico, salvos) e dossiê leem o fluxo antes do funding.
- Fluxo de Caixa, Análise Financeira, Funding e as exportações seguem depois do funding, com "(depois do funding)" em cada
  rótulo e "Saldo devedor em aberto" onde a operação termina devendo. Cenário salvo que dava zero mostra o prejuízo.
- O Painel deixou de chamar `fundingDoEstudo`, mas ainda lê as operações: elas esticam o prazo do fluxo.
- `frontend/base-unica.test.ts` monta cada tela e exige o mesmo número, com e sem funding e com juros de clientes e desconto
  (sem eles as duas bases da margem coincidem).

Só fiação e rótulos: motor, `schema.json`, migração e `versao` intactos.
## 2026-12-23 — Terreno: falha de leitura não grava área parcial (issue 1180)

Sem mudança em `schema.json`, migração, `versao` ou campo novo.

- A soma das áreas dos imóveis vinculados só é gravada com todas as leituras certas. Com uma falha, o total anterior fica,
  o aviso sai na tela e o vínculo ou a remoção não são anunciados como sucesso completo.
- Imóvel que falhou aparece como **indisponível**, e a soma como parcial. Imóvel lido sem área continua valendo zero.
- A pendência não é gravada: é a diferença entre a soma lida e a área do estudo, por isso sobrevive à recarga. O botão
  **Refazer soma** (rascunho, quem edita) grava sem desvincular. Rascunho antigo com total divergente também mostra o aviso.
- A soma gravada parte da lista de vínculos relida do servidor, no estudo em que a ação começou, e uma soma por vez: retrato
  velho da tela, troca de estudo ou leitura atrasada não gravam total parcial nem de outro estudo.
- `GET /estudos/:id` e `GET /estudos/:id/imoveis` devolvem todos os vínculos, sem teto de 100.
- As áreas da seção passam a sair com 2 casas (`fmtM2`).
- Capturas em `historico/rodada-19/terreno-soma/`. Não conferido na instância.
## 2026-12-23 — Área aberta da tipologia fora da tela e do cálculo (issue 984)

Decisão do dono de 2026-12-23, opção (b). Sem mudança em `schema.json`, migração, `versao` ou manifesto.

- A tipologia do Avançado vale quantidade × área privativa × preço por m². A área aberta saiu do VGV, da área privativa total,
  do custo em R$/m² privativo, da permuta, do dossiê, da conferência (`scripts/conferir-vgv.ts`) e das linhas de receita do servidor.
- A coluna saiu de Empreendimento › Tipologias. Capturas de antes e depois em `historico/rodada-19/area-aberta/`.
- O valor já gravado fica no banco. O servidor ignora o campo no POST e no PATCH e grava o resto; PATCH que só traz esse campo
  responde `400 NENHUM_CAMPO`. Duplicar um estudo leva o valor guardado para a cópia.
- Nos sete estudos Avançados visíveis na instância de teste, só o 88 muda: VGV de R$ 160.187.002,16 para R$ 150.231.568,44. Os
  outros seis saem idênticos em `scripts/conferir-estudo.ts`.
- Os formulários do Avançado foram gerados de novo sem o campo, e o importador avisa quando recebe um formulário antigo com ele.
- A área privativa aberta do **Preliminar** (Terreno & Áreas) é outra informação e não mudou.

---

## 2026-12-22 — Rodada 18, achado de QA: falha de leitura não vira tela vazia (issue 1145)

Quando a leitura falhava (`urbiVerso.api` lança), o `catch` só escrevia no console ou notificava, a
lista ficava vazia e quem tinha estudos lia "Nenhum estudo ainda", convidado a cadastrar de novo.

- `frontend/leitura.ts`: a conferência (`algumaFalhou`) e o aviso (`avisoLeitura`), um só texto.
- As seis telas da issue: Painel, Curvas, Benchmark, Proforma do Preliminar (e a sensibilidade),
  Regiões (e a janela de coletas) e Cenários do Avançado.
- Sem leitura, nada é gravado sozinho (Benchmark não semeia) e o Dossiê do Preliminar não sai sem os
  dados. A mesma falha em outras telas ficou fora (issue 1153).
- `frontend/render/falha-leitura.render.test.ts` derruba uma rota por vez em cada tela.

Nada de `schema.json`, migração ou `versao`; nenhum número muda.

---

## 2026-12-23 — Avisos da instância, parte 4: a versão do SDK sai do package.json (issue 1177)

Só documentos, o gancho de abertura e um comentário de script. Nada do produto muda.

- `.claude/preparar-sessao.sh` lê a versão do `@urbiverso/sdk` no `package.json`. Antes ela estava escrita nele e seguia
  dizendo `57.0.0` com o pin em `93.0.0`.
- `CLAUDE.md`, `INSTRUCOES-CODE.md`, `README.md`, o motor e a skill de revisão apontam para o `package.json` como fonte. Número
  de versão só ficou onde é registro com data.
- O `CLAUDE.md` passou a dizer que rota nova se declara no bloco `rotas` do manifesto no mesmo PR, e que
  `backend/manifesto-rotas.test.ts` cobra. Também registra o `sdk_min` 103 e o motivo.

---

## 2026-12-23 — Avisos da instância, parte 3: rotas declaradas no manifesto (issues 1070 e 1073)

Sem mudança em `schema.json`, migração, `versao`, `shell_min`, `sdk_min` ou código de rota.

- O bloco `rotas` do `manifesto.json` declara as 94 rotas do router: 20 leituras viram ferramenta para agentes de IA, e o
  resto fica coberto por outra leitura ou como auxiliar de tela, com o motivo escrito.
- Decisão da rodada: só `GET` com sentido próprio é ferramenta. Nenhuma rota que grava é.
- `backend/manifesto-rotas.test.ts` percorre o router e compara nos dois sentidos: rota sem declaração, declaração sem rota,
  chave repetida e declaração malformada reprovam.
- O empacotador deixou de acusar `rota-nao-declarada`; o pacote sai sem nenhum aviso de obsolescência.
- As leituras devolvem premissas. Proforma e fluxo de caixa são calculados na tela e não têm rota para um agente ler.

---

## 2026-12-23 — Avisos da instância, parte 2: terrenos pelas rotas do app (issue 1072)

`sdk_min` sobe de 87 para 103, por causa de `req.modulos.<slug>.chamar`. Sem mudança em `schema.json`, migração, `versao`
ou `shell_min`.

- A tela não chama mais o módulo imobiliário pelo navegador. Ela lê `GET /terrenos/glebas`, `/terrenos/lotes`,
  `/terrenos/parcelamentos` e `/terrenos/imoveis/:id`, rotas novas em `backend/rotas/terrenos-imobiliario.ts`, que buscam no
  módulo pelo servidor e devolvem o corpo dele sem mudança. Só `busca`, `pagina` e `por_pagina` atravessam.
- A recusa do módulo (403, 404) chega com o status e o código dele. Módulo ausente ou com falha responde 502.
- No frontend, resposta de erro nas quatro leituras lança. Os seletores leem `dados ?? []`, e um `{ erro: true }`
  resolvido viraria "nenhum lote".
- O mock dos testes e dos casos de render não tem mais o cliente de módulo: uma tela que voltasse a chamá-lo quebraria.
- O empacotador deixou de acusar `urbiverso-modulo-em-app`.

---

## 2026-12-23 — Avisos da instância, parte 1: SDK 131 (issue 1071)

Só `package.json` e lockfile. Sem mudança em `schema.json`, migração, `versao`, `shell_min` ou `sdk_min`.

- `@urbiverso/sdk` passou de `93.0.0` para `131.0.0`, que declara o shell 0.58.1, o mesmo da instância de teste. No
  lockfile mudou só a entrada do SDK.
- O pacote passa a sair com `rotas.carimbo.json`, e o `backend_sha256` dele confere com o `backend/rotas.js` empacotado.
- O catálogo novo acusa dois avisos, os dois com issue própria: `urbiverso-modulo-em-app` (1072) e `rota-nao-declarada`,
  com 90 rotas (1070). As obsolescências de prazo próximo que a issue citava não aparecem no app.
- O contador de `scripts/lib/literais-cor.mjs` continua igual ao do empacotador novo.
- O aviso só some da tela de Upgrades depois de uma release nova instalada; a conferência está no índice 1075.

---

## 2026-12-22 — Rodada 18, QA: fileiras de `urbi-grid` sem coluna vazia em tela larga

Achado da QA (issue #1143). Só interface; nenhum número, `schema.json`, migração ou `versao`.

- **Causa:** `urbi-grid` monta `repeat(auto-fill, …)` e reserva todas as colunas que cabem, com ou
  sem item. Em 1440 e 1920 px sobravam até seis colunas vazias.
- **Conserto:** `minDaFileira(minimo, colunas)` (`frontend/grade-fileira.ts`) escreve
  `max(<minimo>, 100% / (colunas + 1))` na prop `min`, que aceita qualquer comprimento CSS. É o
  mesmo recurso que a aba Benchmark já usava. Sem prop nova e sem `style=`.
- **Onde:** as telas da issue, mais três com o mesmo vazio: os controles de Cenários do Preliminar,
  as faixas e partes dentro das leituras de Receitas e os quatro cartões de Informações, que em
  1920 px ficavam em 3 + 1. Medidores do Resumo, fatores do Apelo e indicadores da operação aberta
  no Funding ganharam teto, porque o cartão que os contém ficou mais largo. Os sete indicadores de
  Cenários do Avançado também ganharam: neles o vazio só aparece acima de 1920 px.
- **Fica como está:** o medidor sozinho em Mercado e no Apelo. Ali a grade só limita a largura do
  arco; sem ela o arco cresceria até a largura do cartão.
- **Prova:** `frontend/render/grades-sem-coluna-vazia.render.test.ts` lê o `min` que cada tela
  escreveu e conta no Chromium as colunas da regra documentada pelo SDK. Trocar qualquer uma das
  chamadas por um comprimento fixo reprova. Smoke com os primitivos da instância de homologação sem
  corte em 1920, 1440, 1360, 900, 390 e 360 px; em 390 e 360 px nenhuma grade mudou.

---
## 2026-12-22 — Caixas de seleção ativas em estudo só leitura (issue 1144)

Sem mudança em backend, `schema.json`, migração ou `versao`.

- Em Tipologias (Tipo) e em Custos (categoria, subcategoria, distribuição e cronograma) os `urbi-select` não
  recebiam `desabilitado`. Passam a usar o mesmo `dis = !this.editavel` dos campos vizinhos.
- Conferidos os demais `urbi-select`, `urbi-checkbox` e `urbi-toggle` das telas do estudo: já seguem a permissão,
  só aparecem a quem pode escrever, ou só filtram a exibição.
- **Servidor:** não mudou. Ele aceita a escrita do aprovador em estudo Aprovado, Reprovado ou Arquivado de propósito
  (`exigirEscrita`; `docs/permissoes.md`). A tela do fluxo é que trata esses status como só leitura.
- Caso de render `selects-so-leitura`, com controle em edição; sem a fiação ele fica vermelho.

## 2026-12-22 — Rodada 18: fechamento (issue 1097)

Sem mudança em `schema.json`, migração, `versao` ou motor de cálculo.

- **Conferência final** das 13 telas e da janela do Funding contra a proposta, em 1360, 900 e 390 px e nos dois
  temas: `historico/rodada-18/final/LEIA.md`. Registro da rodada em `historico/rodada-18/planejamento.md`.
- **Defeitos achados e consertados aqui:** "Payback: null" no gráfico acumulado sem data de início; exposição máxima
  com sinal trocado e eixo cortado no painel "Resultado ao vivo" (a curva passou a R$ milhões); número de issue na nota da
  Proforma do Avançado; valor quebrado no meio do número nos indicadores do Financiamento à produção e no resumo da
  janela do Funding; botão "Remover" das fontes do Apelo menor que o texto; curva das regiões, que agora tem os
  30 dias no eixo e deixa lacuna no dia sem registro.
- **Smoke** (`scripts/celular/rodar.mjs`): sem corte em todas as rotas, nas quatro larguras e nos dois temas. O script
  ganhou os ícones da instância nas fotos e a rota da janela do Funding.
- **Não executado:** `scripts/conferir-estudo.ts` no estudo 82. Falta o token da instância. Os 16 arquivos que ele usa,
  com o motor inteiro, são idênticos aos do commit que gerou a referência, salvo comentários.
- **Aberto:** issue 1141, o eixo em reais cheios cortado em Custos, Análise Financeira e Funding. É anterior à rodada.

---

## 2026-12-22 — Rodada 18, fase 16b: guias relidos, pedidos à plataforma e verificação na instância

Só documentação (itens 5, 7 e 8 da fase 16). Nenhum código, número, `schema.json`, migração ou
`versao`.

- **Guias** relidos contra as funções que desenham as telas. Corrigidos `README.md`,
  `administracao.md`, `analise-mercado.md`,
  `apelo-comercial.md` (descrevia um botão e um cartão que não existem), `avancado.md`,
  `exportacao.md` e `permissoes.md`.
- **`historico/rodada-18/pedidos-plataforma.md`**: os pedidos com texto pronto, conferidos contra o
  SDK 93.0.0.
- **`historico/rodada-18/verificacao-instancia.md`**: o que só se confere na instância.
- **Medido de passagem:** `mercado_busca_url` e `mercado_busca_chave` não estão no manifesto, então a
  coleta diária termina em "sem fonte externa" e não grava item nem preço. A conferência de
  `preco_m2` no banco real depende de declarar essa fonte.
## 2026-12-22 — Rodada 18: botão "Coletar agora" na Análise de mercado (issue 1120)

Sem mudança em `schema.json`, migração ou `versao`.

- **Rota** `POST /estudos/:id/analise-mercado/coletar` (editor): roda para a região do estudo a mesma função da
  rotina diária (`coletarERegistrar`, `backend/rotinas.ts`). `sem_fonte_externa` é resultado (200 com o motivo),
  não erro.
- **Trava** em memória, por região, dentro dessa função: cobre o clique repetido, a página reaberta e o encontro com
  a rotina, que pula a região em curso. Não cobre dois processos do servidor; para isso seria preciso coluna nova.
- **Sem duplicata no dia**: com o botão, coletar duas vezes no dia vira uso normal, então a coleta não guarda de
  novo o anúncio que já entrou naquele dia, salvo preço por m² diferente do último (`itensNovos`). Vale também para a rotina.
- **Tela**: data, hora e resultado da última coleta no cartão "Coletado sobre a região", e o botão para quem edita.
  Depois da coleta a página relê a lista, a data e a faixa de preço. Região com a coleta desligada não tem o botão.
- **Fica valendo**: nenhuma instância tem fonte externa configurada, então hoje o botão responde "sem fonte". A
  confirmar na instância: uma coleta real, inclusive se o tempo dela cabe no limite do proxy.

---

## 2026-12-22 — Rodada 18, fase 16, item 2: limpeza do CSS morto (issue 1097, parcial)

Só CSS e comentário de CSS: nenhum template, número, `schema.json`, migração ou `versao` muda. Os demais
itens da fase 16 ficam para a sessão final.

- **27 regras a menos em 8 arquivos** (667 → 640): 16 em `tela-fluxo-custos.ts`, 4 em `tela-financeiro.ts`,
  2 em `tela-dashboard.ts`, 1 em cada um dos outros cinco.
- **Como foi medido:** cada parte de seletor testada contra a shadow root do próprio componente, a cada mudança do
  DOM, em todos os casos de render e nas 42 rotas do smoke com os primitivos reais. O que não casou foi conferido
  na função que desenha; estado que a medição não alcança (janela de membros, terreno pelo núcleo) ficou.
- **O que a medição mostrou:** 18 das 27 regras miravam células que o `urbi-tabela` desenha na shadow root dele, onde o
  CSS da tela não chega (Custos e a lista de estudos). Nunca tiveram efeito; as classes seguem no template.
- **Não varridos:** `tela-analise-mercado.ts` e `mercado-leitura.ts`, em edição noutra sessão; nenhum dos dois declara
  regra própria hoje.

---

## 2026-12-22 — Regiões monitoradas: rótulo do indicador de 30 dias (seguimento)

O KPI passa a se chamar "Itens coletados em 30 dias", que é o que ele conta. Rodada sem item não
deixa linha em `mercado_coletas`, então contar rodadas exigiria gravar dado novo.

## 2026-12-22 — Regiões monitoradas: coletas em 30 dias e curva por região (issue 1136)

Sobra da fase 14.4. Só leitura: sem `schema.json`, migração ou `versao`, e a coleta não foi tocada.

- **Rota nova** `GET /mercado/coletas-recentes` (`backend/rotas/mercado-series.ts`, em arquivo próprio):
  uma varredura de `mercado_coletas` na janela de 30 dias, agrupada por região e dia. Liberada a
  quem lê, como a listagem de regiões.
- **"Coleta" é o item gravado**, o que "Ver coletas" lista. Rodada que não acha nada não deixa linha,
  então não há como contar rodadas sem dado novo.
- **Tela:** KPI "Coletas em 30 dias" (`—` se a leitura falhar, nunca zero) e, no cartão,
  `urbi-grafico-linha` só com dois ou mais dias registrados; dia sem item não vira zero.
- **Teste existente alterado:** o contador de funções do wrapper em `api-caminho-relativo.test.ts`
  (83 → 84) e o caso `regioes-celular` com o teste dele.

## 2026-12-22 — Rodada 18, fase 14.4: aba Regiões monitoradas em cartões (issue 1095)

Só o item 14.4. Mesmas regiões e mesmas ações; nenhum campo gravado, rota, número, `schema.json`,
migração ou `versao` muda, e a coleta não foi tocada.

- **Quatro KPIs** (regiões monitoradas, na coleta diária, última coleta, itens nas últimas coletas) e
  um `urbi-card` por região, com selo Ativa/Pausada, selo da situação da coleta, palavras-chave, data,
  itens, mensagem e os três botões de antes. A tabela em HTML próprio saiu, com o CSS dela. O aviso de
  fonte externa não configurada continua no topo e na mensagem de cada região.
- **Ficou de fora, por falta de dado na lista:** a contagem de coletas por período e a curva de evolução.
  `GET /mercado/regioes` traz só a última coleta de cada região; a série fica nas coletas de cada uma,
  que a rota corta em 50 linhas.
- **Cálculo puro** em `frontend/regioes-resumo.ts`, com teste.
- **Região ativa tem um critério só** no KPI, no selo e na janela de edição, o mesmo da coleta diária:
  sem valor gravado em `ativa`, ela é pausada (antes a janela abria marcada).
- **Teste existente alterado (o merge é do dono):** o caso `regioes-celular` e o teste dele em
  `cortes-celular.render.test.ts`, que mediam o rolador da tabela.

---

## 2026-12-22 — Rodada 18: preço por m² na coleta de mercado e faixa no medidor (issue 1121)

Tem migração (`044`, só acrescenta a coluna) e `versao` `0.1.42` → `0.1.43`, autorizadas na guarda-chuva da
rodada. Nenhuma mudança no motor de cálculo do estudo; sem release nem tag.

- **Dado**: `mercado_coletas.preco_m2` (`decimal(12,2)`, opcional). Sem backfill: as coletas antigas não
  guardaram preço nem área.
- **Extração** (`precoM2DaColeta`, `backend/mercado-ia.ts`): o preço por m² pronto ou preço ÷ área do item. Só
  número finito e positivo que caiba na coluna passa; texto é recusado, inclusive numérico ("7.900" viraria 7,9).
- **Faixa** (`faixaPrecoColetas`): calculada no servidor sobre todos os itens com preço da região nos últimos 12
  meses (o `GET` da análise ganha `faixa_preco`; a lista da página continua com 15). O mesmo anúncio, que a rotina
  guarda de novo a cada dia, conta uma vez, com o preço mais recente. Mínimo de três itens.
- **Medidor** (`frontend/tela-analise-mercado.ts`, no Avançado e no Preliminar): arco do menor ao maior preço, de
  uma cor só, e agulha no preço do projeto; fora da faixa, um aviso. Sem faixa, arco neutro e "amostra insuficiente";
  sem região vinculada, o convite a vincular; com falha de leitura, a página diz que não leu.
  A página não tinha esse medidor: ele nasce aqui, no desenho aprovado na Fase 0.
- **Fica valendo**: a rotina segue sem fonte externa configurada, então nenhuma instância grava item ainda; a faixa
  aparece quando houver fonte. A confirmar na instância: sincronização do `schema.json` e a coleta real com IA.
- Guias: `docs/analise-mercado.md` e `docs/modelo-de-dados.md`. Capturas em `historico/rodada-18/mercado-preco/`.

---

## 2026-12-22 — Rodada 18: notificação do Apelo de 0 a 100 (issue 1131)

O evento `apelo_comercial_concluido` ganhou o campo `nota_geral` (a nota convertida por
`notaApeloExibida`, a mesma da tela; nota fora de 1 a 5 vai como "—", porque o shell interpola `null`
como texto vazio), e o texto do `manifesto.json` passou a usá-lo. `score_geral` continua no evento.
Sem `schema.json`, migração nem `versao`.

- O backend importa a função de `frontend/mercado-leitura.ts`; não há segunda conversão.
- Vale para publicações novas: notificações já gravadas mantêm o texto antigo. Template
  personalizado pelo administrador que use `{score_geral}` continua funcionando, na escala de 1 a 5.
- A conferir na instância depois de publicar: o texto da notificação no inbox.

---

## 2026-12-22 — Rodada 18, fase 14.3: aba Curvas do Painel (issue 1095, só este item)

A tabela saiu. A aba mostra a lista de curvas e, ao lado (`urbi-2x1`; empilhado no celular), a curva
escolhida: duração, soma (com aviso fora de 100%), em quantos estudos está em uso, gráficos Acumulado e
Por mês (`urbi-grafico-area`) e a tabela por mês. A janela de edição é a de antes.

- **`estudos_em_uso`**: `GET /avancado/curvas` passa a devolver, por curva, o número de estudos não
  excluídos com linha de custo nela, só quando pedido (`?com_uso=1`, o que a aba faz). Calculado na leitura;
  sem `schema.json`, migração nem `versao`.
- **Duplicar é botão novo** (a issue dizia "como hoje", e não existia): abre a janela como curva nova,
  com "nome (cópia)", e grava pelo `POST` de sempre.
- **Sem o mini-gráfico na lista** (tabela de fidelidade, pedido P4 à plataforma); o eixo dos gráficos é
  o mês (M1, M2…), porque a curva não tem data.
- **Arquivos**: `frontend/curva-pontos.ts` (os pontos e a soma, fora do componente), caso de render
  `curvas-aba`, entrada do `urbi-2x1` no espelho de UI e, no smoke, uma curva longa em uso.
- Guia: `docs/administracao.md`. A issue 1095 segue aberta pelas outras abas.
## 2026-12-22 — Rodada 18, fase 14.2: aba Benchmark em cartões com medidor (issue 1095)

Nenhum número muda; sem backend, `schema.json`, migração nem `versao`. Só a aba Benchmark (as outras
abas da fase 14 vão em PRs próprios).

- **Tela** (`frontend/viabilidade-config-benchmarks.ts`): seletor do tipo em `urbi-abas`
  (Incorporação primeiro, como na proposta; antes abria em Loteamento); um `urbi-card` por indicador
  de meta com os campos à esquerda e o `urbi-grafico-medidor` à direita (embaixo no celular); a tabela
  de sensibilidade embaixo. As tabelas de meta e de faixas saíram, com o CSS próprio da tela.
- **Agulha na meta**: `montarMedidorDaMeta` (`frontend/medidor-faixas.ts`) exige meta e os quatro
  limites preenchidos e em ordem crescente, e tira as faixas de `montarMedidor`, a função do Resumo e
  dos Gráficos. Sem isso, o cartão mostra só os números.
- **Gravação**: igual à de antes (cada campo grava a própria coluna ao mudar). Novo: a tela muda antes
  da resposta, para o medidor acompanhar a digitação, e volta ao valor gravado se o servidor recusar.
  As gravações da mesma coluna saem uma por vez, e a carga da lista espera as pendentes e a semeadura (achado do App
  do Codex e da lente L1 na revisão: em paralelo, a tela podia terminar diferente do servidor).
- **Troca de tipo**: só a carga mais recente entra na tela; a descartada não gasta a semeadura.
- **Desvios declarados**: "Novo indicador" fica no título da seção, e não no cabeçalho do Painel, para
  não mexer em `tela-dashboard.ts`; o medidor é o arco do primitivo, não a barra do mock-up (Fase 0).
- **Testes**: casos `benchmark-cartoes` e `benchmark-cartoes-leitura`; `medidor-faixas.test.ts` ganhou
  três testes e `benchmarks-troca-tipo.test.ts` cobre a ordem das respostas. Nenhum teste existente teve asserção alterada (só um comentário em `tabelas-multiline`).
  `scripts/celular/rodar.mjs` semeia os benchmarks com limites. Capturas em
  `historico/rodada-18/fase-14-2/`.
- Guias: `docs/benchmarks.md` e `docs/administracao.md`.

---

## 2026-12-22 — Rodada 18, fase 14.1: aba Terrenos do Painel com detalhe ao lado (issue 1095)

Só o item 14.1; Benchmark, Curvas e Regiões são de outras sessões. Nenhum campo gravado muda e nenhum
número muda; sem `schema.json`, migração, rota nova nem `versao`.

- **Lista e detalhe** em `urbi-2x1` (empilha até 900 px, e a tela rola até o detalhe). Selecionar um
  terreno mostra os dados, os parâmetros do lote e os estudos que o usam, sem abrir janela; editar
  segue na janela de antes, agora pelo botão **Editar parâmetros** (ou **Ver parâmetros** para quem lê).
  Entra a busca por nome, rua, número, quadra ou conjunto. Módulo fora do ar mostra o aviso de antes.
- **A lista ficou com cinco colunas** (imóvel, tipo, área, coeficiente máximo, vínculo): oito não cabem
  em meia tela em 1360 px, e o vínculo ficava fora da vista. Coeficiente mínimo, gabarito e área máxima
  construída estão no detalhe.
- **Estudos do terreno:** `GET /estudos` passa a devolver `imoveis` por estudo, com uma varredura para a
  lista inteira e só dos estudos que a permissão já deixou passar. `estudosDoTerreno` casa id **e** tipo
  (gleba 7 não é lote 7); terreno manual não é vínculo. A aba só lê os estudos quando há seleção.
- **Criar estudo** abre a janela do Painel com o terreno, a origem e o tipo definidos; salvar cria,
  vincula e grava a área. Se o vínculo falhar, avisa e abre o estudo, sem deixar criar um segundo.
- **Diferenças da proposta:** um botão "Criar estudo" (o nível se escolhe na janela) em vez de dois; sem
  croqui e sem "Abrir no Núcleo", porque a plataforma não dá a imagem nem o endereço; a linha selecionada
  é marcada por um selo, porque a `urbi-tabela` não tem estado de seleção.
- **Espelho de UI:** entra o `urbi-2x1`, escrito à mão a partir do SDK 93.0.0 (nota no `LEIA.md`).
- **Ferramenta de smoke:** rota `/terrenos/detalhe`, que seleciona um lote, com vínculos na semeadura.
- **Testes existentes alterados (o merge é do dono):** `painel-terrenos.render.test.ts` e os casos
  `painel-terrenos-*` e `painel-abas-lazy-terrenos` (a janela abre pelo detalhe, três parâmetros são lidos
  do detalhe, e mudam as declarações de props do stub).
- Guias: `docs/README.md`, `docs/administracao.md` e `docs/modelo-de-dados.md`. Capturas em
  `historico/rodada-18/fase-14-1/`.

---

## 2026-12-22 — Rodada 18: nota do Apelo fora de 1 a 5 aparece como "—" (seguimento da issue 1119)

`notaApeloExibida` devolve `null` para nota gravada fora de 1 a 5, em vez de levá-la a 0 ou 100; vale na
frase, no medidor (estado vazio), na nota por fator (sem alerta) e no dossiê. O servidor já descarta nota
fora da faixa antes de gravar: é defesa contra dado corrompido. Teste alterado: `mercado-leitura.test.ts`
(o caso que esperava 0 e 100); caso novo em `dossie-montar.test.ts`.

## 2026-12-22 — Rodada 18: a nota do Apelo comercial aparece de 0 a 100 (issue 1119)

Decisão do dono de 2026-12-21. **Só exibição**: a nota continua gravada de 1 a 5 com uma casa (é a
escala do prompt, do esquema de resposta e da validação da IA); sem `schema.json`, migração, rota,
backend, manifesto nem `versao`.

- **Conversão única**: `notaApeloExibida` (`frontend/mercado-leitura.ts`), `(nota − 1) × 25` em inteiro:
  1 → 0, 3 → 50, 5 → 100; 4,2 → 80. Não é `nota × 20`, que faria a pior nota possível aparecer como 20.
  Ausente segue "—", nunca zero. `notaApeloFmt` escreve "80 de 100".
- **Onde muda**: frase de leitura, medidor, KPI de cada fator e a seção do Apelo no Dossiê do Preliminar
  (que mostrava o número cru, `4.2`).
- **Cores**: os cortes 2,5 e 3,5 passam pela mesma conversão (38 e 63), e um teste percorre as 41 notas
  possíveis: nenhuma muda de faixa nem de alerta, e nenhuma empata com outra.
- **Fica na escala gravada, para o dono decidir**: a notificação "Score: {score_geral}" (evento e texto
  do manifesto) ainda mostra 4.2; os textos que a IA escreve podem citar a nota de 1 a 5. Está no guia.
- **Testes existentes alterados**: `mercado-leitura.test.ts`, `dossie-montar.test.ts`,
  `mercado-pagina.render.test.ts` e o caso dele (só os valores esperados, mais a escala do medidor e o alerta).
- Guias: `docs/apelo-comercial.md`, `docs/analise-mercado.md`, `docs/formulas.md`.
## 2026-12-21 — Rodada 18: rótulo único "Criar estudo" (issue 1123)

Decisão do dono: todo rótulo de criação de estudo diz "Criar estudo". No Painel de estudos, o botão do
cabeçalho, o título da janela de criação e a dica do estado vazio diziam "Novo estudo"; o botão de
confirmação da janela já dizia "Criar estudo". Só texto: sem mudança de comportamento, rota,
`schema.json` ou `versao`. Guia `docs/README.md` atualizado.

- **Testes existentes alterados:** `acoes-estudo.test.ts` (rótulo travado) e o caso e o teste de render
  `painel-estudos-lista` (passam a conferir o rótulo do cabeçalho e a dica do estado vazio).

---

## 2026-12-21 — Rodada 18, fase 15: o Preliminar recebe tudo que é transferível (issue 1096)

Nenhum número muda; sem `schema.json`, migração, rota, backend nem `versao`. O motor, os campos e a
exportação do Preliminar saem idênticos; o painel e a faixa de KPIs leem a mesma função.

- **Barra de etapas** (`urbi-abas.etapas`) no lugar da lista lateral, em toda largura, com o sinal do que
  falta só onde já existe regra: Premissas (campo obrigatório, consistência de área, produto que não
  forma VGV) e Análise de Mercado (rodada sem região). `estadoDasEtapasPreliminar` entra em
  `etapas-estado.ts` (entrada própria) e `abasDasEtapasPreliminar` em `etapas-barra.ts`. Decisão do
  dono de 2026-12-20, aplicada nas duas barras: a etapa pendente mostra **só o número** ("Premissas · 2").
- **Painel Resultado ao vivo** em Premissas (`urbi-3-colunas`, recolhível, mesmo estado lembrado do
  Avançado) e **rodapé de passo**. É o `viab-painel-ao-vivo` com `modo="preliminar"`: Resultado final,
  margem sobre VGV de tabela, VGV do incorporador, ROI e as pendências. Os textos saem de
  `kpis-preliminar.ts`, que a faixa de 5 KPIs de Gráficos também usa.
- **Blocos recolhíveis** em Premissas (`urbi-card` com `detalhe`, estado lembrado em
  `cartao-recolhivel.ts`). Leitura da issue: o grupo da sub-aba abre expandido; **Imagem principal** e
  **Resumo** nascem recolhidos. **Cenários**: dois `urbi-slider` (variação do Bear e do Bull) ao lado
  do seletor; sem tocá-los, os números são os de antes (variações do benchmark).
- **Exportar** no cabeçalho do estudo Preliminar (D16): o Dossiê do Preliminar
  (`ViabTelaProforma.exportarDossie`, o mesmo do botão da Proforma).
- Evento novo `viab:produtos-alterados` (Premissas → casca), com o prefixo `viab:`.
- **Exceção de exibição (contagem travada):** as duas chamadas de `fmtR$Kpi` da faixa saíram de
  `tela-graficos.ts` para `kpis-preliminar.ts`; mesma contagem, mesmo texto.
- **Testes existentes alterados (o merge é do dono):** `kpi-casas-decimais.test.ts` (o arquivo da
  exceção), `rotulos-indicador.ts` (onde moram os rótulos da faixa), `etapas-barra.test.ts`,
  `nav-avancado.test.ts`, `resumo-leitura.test.ts` e o caso `etapas-absorcao` (o rótulo sem a palavra
  "pendências"), `paginas-celular.render.test.ts` (Preliminar: de lista lateral/barra no celular para a
  barra de etapas) e as declarações de props do stub dos casos de Premissas do Preliminar;
  `estudo-acoes-celular.render.test.ts` (entra "Exportar").
- **Análise de Mercado (parte B).** A aba do Preliminar (slug `apelo`, que segue abrindo a aba) mostra
  `viab-tela-analise-mercado`, a página da fase 12. As rotas de mercado aceitam Preliminar; as do
  Avançado respondem `422 NIVEL_INVALIDO`, então no Preliminar a página não as chama: o lado
  "projeto" vem de `calcularProforma` (preço = VGV de tabela ÷ área vendável; custo de obra = custo de
  obras ÷ a mesma área; sem velocidade de vendas). `tela-apelo.ts` saiu do app, com o caso e o teste de
  render `scores-apelo` (apagados junto) e as entradas dela em `botoes-icone.test.ts` e
  `estudo-alterado.test.ts`. Tabelas, rotas e evento do Apelo ficam. Caso novo: `mercado-preliminar`.
- Guia: `docs/preliminar.md` (barra, painel, rodapé, blocos, o que não se aplica) e `docs/avancado.md`.
## 2026-12-21 — Rodada 18, fase 12: Análise de mercado com o Apelo dentro (issue 1093)

Nenhum número muda; sem `schema.json`, migração, rota nova nem `versao`. Tabelas, rotas e cálculo da nota do Apelo intactos; `viab-tela-apelo` segue de pé para o Preliminar (a troca é a fase 15).

- **Página**: frase de leitura no topo (só com o gravado); Projeto × mercado ao lado de Sinais de risco
  (avisos); Apelo comercial (medidor da nota geral e um `urbi-kpi` por fator, **Recalcular**) ao lado de
  Fontes do apelo (`urbi-tabela`, **Adicionar fonte**, **Remover**); Indicadores macro (sempre os cinco,
  "—" sem valor com fonte); Coletado sobre a região (`urbi-tabela`). Quem só lê não vê nenhum botão de escrita.
- **Código**: `frontend/apelo-blocos.ts` (`viab-apelo-nota`, `viab-apelo-fontes`, extraídos de
  `tela-apelo.ts` sem mudar rota; avisam `viab:apelo-alterado` e a página relê o Apelo),
  `frontend/mercado-leitura.ts` (leitura pura). A página ficou sem CSS próprio: o `css` antigo saiu.
- **Desvios declarados**: (1) a nota do Apelo é de 1 a 5 no app (a proposta mostra 78/100); mantive a
  escala gravada, sem converter. (2) Sem dado de faixa alta/baixa da região, o medidor de preço da proposta não
  entra; ficam os três pares projeto × mercado de hoje. (3) **Coletar agora** não existe: não há rota que
  dispare a coleta (só a rotina diária); não inventei botão. (4) A coleta não grava preço por m²: a coluna
  mostra "—" e passa a mostrar o valor quando `preco_m2` vier na coleta.
- **Testes**: casos de render `mercado-pagina` (com Apelo, só leitura, vazio) e `mercado-pagina.render.test.ts`;
  `mercado-leitura.test.ts`. Existentes alterados: `comp-analise-mercado` (seletores do card, agora só
  primitivos) e `estudo-alterado.test.ts` (+1 linha em `FORA_DO_CANAL`). `scripts/celular/rodar.mjs` semeia
  análise, Apelo, fontes e coletas do Avançado e aceita `{inc}`, `{lot}`, `{av}` em `--rotas`.
- **Capturas** em `historico/rodada-18/fase-12/` (1360 e 390 px, escuro e claro); smoke só em Mercado, sem "CORTADO".

---

## 2026-12-21 — Rodada 18, fase 11: Cenários no desenho E (issue 1092)

Nenhum número muda; sem `schema.json`, migração, rota, manifesto nem `versao`. O cálculo do cenário
(`aplicarCenario`), o estado em 0% e o que é salvo continuam como eram.

- **Controles em `urbi-slider`** (`label`, `sufixo="%"`, passo 1, os mesmos limites do benchmark e valor
  inicial 0); nenhum `input type="range"` sobra. "Voltar à base" virou **Zerar**.
- **Coluna de efeito:** sete `urbi-kpi` (VGV, Resultado, Margem, TIR, VPL, Exposição máxima, Payback) com a
  variação contra a base no rótulo e a cor no valor. A conta é `frontend/cenarios-kpis.ts` (pura), com
  `maiorMelhor` explícito em cada `calcularVariacao`; o Payback, que é data, mostra a data da base.
  `fmtR$Kpi` entra aqui em 4 chamadas (VGV, Resultado, VPL, Exposição) e a trava de
  `kpi-casas-decimais.test.ts` ganhou a linha do arquivo novo.
- **Fluxo do cenário** (KPIs do fluxo, controles Mensal/Anual e a tabela) num cartão que nasce fechado.
- **Cenários salvos** em `urbi-tabela`: nome, três ajustes, Resultado, TIR, **Carregar** (novo: leva os
  ajustes aos controles, sem gravar) e Excluir. Saíram da tabela o VGV, a Margem, o VPL, o Payback e a
  Exposição com os selos de variação; Margem, VPL, Payback e Exposição vivem nos KPIs. O VGV, que saía da tabela de salvos, volta como
  sétimo KPI de topo (decisão do dono).
- **Testes.** `cenarios-kpis.test.ts` (sentido da variação por KPI, referência do motor antes e depois
  para preço +5%/obra −3%/vendas +10%, Carregar e a fiação) e o caso de render `cenarios-efeito`
  (limites dos sliders, sete KPIs, fluxo fechado→aberto, Zerar). Apagar `kpisDoCenario` ou o clique do
  cartão deixa o caso vermelho. **Testes existentes alterados:** `acoes-estudo` (regex do botão
  Excluir), `exposicao-sem-base` (o "n/d" da exposição agora é do KPI), `cenarios-heranca-fluxo`
  (`fluxoAberto: true` na fixture) e os casos de render de Cenários (declarações do stub, tabela
  `urbi-tabela`, `fluxoAberto`).
- **Pedido à plataforma:** o botão que abre o fluxo do cenário não anuncia aberto/fechado (`urbi-botao` não tem `aria-expanded`).
- **O que ficou de fora:** o traço tracejado da série simulada — `urbi-grafico-linha` não tem prop de
  traço, só cor por série (a Fase 0 já registrou: P8). Sem painel "Resultado ao vivo", como pede a issue.

## 2026-12-21 — Rodada 18, fase 13: Painel, lista de Estudos com busca (issue 1094)

Nenhum número muda; sem `schema.json`, migração, rota, backend nem `versao`. Só `tela-dashboard.ts`
(aba Estudos). As outras quatro abas e a regra de cada uma buscar só os seus dados ficam como estavam.

- **Forma:** `urbi-tabela`, como o dono escolheu na fase 0 (números alinhados em colunas).
- **Barra de cima:** `urbi-input` de busca por nome (`semAcento`, no navegador), os dois filtros de
  hoje, a contagem ("N estudos") e, no cabeçalho, **Novo estudo** (era "Criar estudo"). Busca e filtros combinam.
- **Colunas (inventário):** hoje 11 — miniatura, nome, status, nível, área do terreno, área líquida de
  venda, VGV, margem, ROI, criador, ações. Entram o **tipo** (sob o nome, em `urbi-prosa`) e a coluna **Atualização** (`atualizado_em`, ou
  `criado_em` se faltar). Nada sai: as ações por linha (transições, Duplicar, Remover), o clique que abre o
  estudo, "—" sem base e "…" enquanto o Avançado calcula são os mesmos.
- **Estado vazio:** `urbi-estado-vazio` com um texto para "nenhum estudo" e outro para "nenhum
  resultado na busca" (a tabela sai de cena nos dois). O `mensagem-vazio` da tabela saiu.
- **Testes existentes alterados (o merge é do dono):** `tela-dashboard.test.ts` (lista de colunas),
  `acoes-estudo.test.ts` (rótulo "Novo estudo"); caso de render `painel-abas-lazy` (declara quatro props
  do espelho e devolve um estudo, porque sem linha a aba mostra o aviso e não a tabela).
- **Novo:** `painel-estudos-lista.render.test.ts` (0, 1 e 30 estudos, 1360 e 390 px; apagar a ligação
  do `urbi-input` reprova os seis casos) e dois testes da busca em `tela-dashboard.test.ts`.
- **Fica de fora:** o resumo "R$ … de VGV" do mock-up (somaria VGV Preliminar e Avançado, que têm
  definições diferentes) e a seta "→" no fim da linha (não existe em nenhum primitivo).

---

## 2026-12-21 — Rodada 18, fase 9b: Funding em página única, com as operações em linhas (issue 1098)

Nenhum número muda; sem `schema.json`, migração, rota, backend nem `versao`. O motor (`funding-motor.ts`,
`funding-estrutura.ts`), os campos, as validações e a janela de operação não mudaram.

- **Uma página, sem abas.** Avisos (regulatório e tarifa duplicada), os quatro totais da Estrutura de
  capital em `urbi-kpi`, a lista "Operações de funding" e o bloco "Estrutura de capital" (torre e
  tabela da sequência) embaixo. A casca (barra de etapas, painel ao vivo, rodapé) já era da fase 4/5.
- **Linhas em `urbi-lista`.** Uma linha por operação na ordem de senioridade, o Financiamento à
  produção por último, com o liga/desliga na própria linha. Clique, Enter ou Espaço abre o detalhe
  ali mesmo (uma por vez, `itemAtivo` marca a aberta); os controles da linha e do detalhe cortam o
  clique (`_parar`) para não recolhê-la. O detalhe é desenhado dentro do shadow da lista, então é só
  primitivo `urbi-*`: o CSS da tela, inclusive o SVG à mão do Financiamento à produção (agora
  `urbi-grafico-linha`), saiu. `funding-cartao.ts` saiu; `funding-cartao-dados.ts` virou o formatador
  da linha (`dadosDaLinha`, `dadosDaLinhaFinanciamento`).
- **Valores.** Linha em R$ milhões (4ª exceção); no detalhe aberto, o "Resumo da operação" repete o formato da linha (milhões) e o resto (termos por etapa, painéis, gráfico) fica em reais cheios — pergunta ao dono no PR. A contagem de
  `fmtR$Mi` não mudou (uma em `funding-cartao-dados.ts`, uma na torre), porque a linha usa o mesmo
  `valorEmReais`.
- **Testes existentes alterados (o merge é do dono):** `funding-abas.test.ts` virou
  `funding-pagina.test.ts` (ordem dos blocos, sem abas, lista clicável); `funding-estrutura-aba.test.ts`
  (totais e bloco leem o mesmo objeto); `botoes-icone.test.ts` (os três botões só de ícone do Funding
  ganharam texto: sai 3 da conta); `kpi-casas-decimais.test.ts` (`fmtPctEntrada` em
  `funding-cartao-dados.ts` de 4 para 5: a taxa da linha do Financiamento à produção);
  `funding-milhoes.test.ts` (só texto). Casos de render: `funding-abas`, `funding-sub-abas` e
  `funding-pagina-operacao` viraram `funding-pagina`, `funding-ordem-linhas` e `funding-linha-aberta`;
  adaptados `funding-estrutura`, `funding-cartao-sem-lastro`, `funding-antecipacao`,
  `funding-ancora-rascunho`, `funding-fap-toggle`, `funding-janela` e `ind-funding`. O stub de
  `urbi-lista` do harness não chama `render_item`: `dados.ts` ganhou `desenharLinhas`, `abrirLinha` e
  `listaDoStubRedesenha` (só os casos do Funding o usam). Apagar `_renderOperacoes`, `_renderEstrutura`,
  o `render_item` ou o `_parar` deixa casos vermelhos.
- **Foco.** Abrir a linha não move o foco (fica no item). Depois de salvar uma edição o foco vai a
  "Editar" do detalhe, esperando o `updateComplete` da lista, que desenha o detalhe no ciclo dela.
- **Smoke de celular** (`scripts/celular/rodar.mjs`): as três rotas do Funding viraram `funding/operacoes`,
  `funding/linha-operacao` e `funding/linha-financiamento` (abre a linha e confere o detalhe), com o
  filtro novo `--so <trecho>`. Rodado só nelas, em 1360/900/390/360 e nos dois temas, contra o bundle
  real da homologação: sem nenhum CORTADO. Capturas em `historico/rodada-18/fase-9b/`.
## 2026-12-21 — Rodada 18, fase 10: Resultados com gráficos recolhíveis (issue 1091)

Nenhum número muda; sem `schema.json`, migração, rota nova nem `versao`. Exportação (CSV/PDF) intacta.

- **Proforma**: abaixo da tabela, dois `urbi-card` recolhíveis ("Fluxo de caixa mensal" e "Fluxo de
  caixa acumulado") com `graficoFluxoMensal`/`graficoFluxoAcumulado` no `detalhe`, na mesma série da
  Análise Financeira (`_argsGraficos` monta os argumentos para as duas telas). Nascem abertos; o
  estado é lembrado em `viab:resultados-aberto:<id>` (`frontend/cartao-recolhivel.ts`). O primitivo
  não tem prop `aberto` nem evento de mudança de estado (só `urbi:card-click`, com `clicavel`): o estado inicial e o que o clique deixou usam o `_expandido`
  interno, como `tela-fluxo-receitas.ts` já fazia. Pedido à plataforma: P9.
- **Reconciliação** passa a recolhível: resumo à vista, lista no `detalhe`; nasce aberta só com
  divergência de erro (não lembra estado). Sem painel "Resultado ao vivo" em Resultados (já era assim
  desde a fase de casca; agora há caso de render).
- **Os gráficos da Análise Financeira ficam** (segunda leitura). **Divergência com o texto da
  issue**: ela diz "depois do funding", mas o critério 2 exige a mesma série da Análise, que é o Fluxo
  de Caixa Livre (antes do funding) — segui o critério. Pergunta ao dono na PR.
- **Testes.** Caso de render `resultados-graficos` (fiação do estado inicial, lembrar, clique, mesma
  série em SVG byte a byte, Reconciliação, sem painel): apagar `iniciarCartoes` ou o `aoClicarCartao`
  deixa o caso vermelho. Nenhum teste existente alterado.

## 2026-12-20 — Rodada 18, fase 8: Custos com o consolidado do grupo (issue 1089)

Nenhum número muda; sem `schema.json`, migração, rota nova nem `versao`.

- **Cartão "Consolidado — <grupo>"** nas cinco sub-abas de Custos, só leitura: total do grupo, % do
  custo total do estudo, custo do grupo sobre o VGV e R$ por m² privativo. A conta é
  `frontend/custos-consolidado.ts` (puro, sobre `resolverCustoTotal`); base ausente vira traço. R$ em
  2 casas (`fmtR$`), % em 1 casa; `fmtR$Kpi` não entra. Em Obras, o Avanço da obra fica ao lado no
  desktop e embaixo no celular (`urbi-grid min="320px"`). Tabela, colunas, edição, imposto e rodapé de
  passo ficam como estavam.
- **Testes.** `custos-consolidado.test.ts` (puro) e dois casos de render: `custos-consolidado` (as
  cinco instâncias; a soma dos "% do custo total" dá 100%) e `contexto-custos-alterado` (Custos grava
  dentro de `viab-tela-avancado`: o consolidado muda pelo estado da tela, e `viab:estudo-alterado` com
  `custos` faz o contexto reler e o Resultado do painel ao vivo mudar). Apagar `_renderConsolidado` ou o `avisarSeGravou` de `_salvar`
  deixa cada um vermelho. Os seis casos `custos-*` existentes só declaram as cinco props do cartão novo.
- **Revisão.** Rodada 1 pelo Kimi; o delta do acabamento por subagente nativo (o CLI do Kimi não
  estava no ambiente da sessão de acabamento); App do Codex dispensado pelo dono nesta fila. Placar
  nos relatórios do PR. Capturas em `historico/rodada-18/fase-8/`; smoke do app inteiro sem CORTADO.
- **Pergunta ao dono (não bloqueia):** "Custo do grupo / VGV" está sobre o VGV potencial (o mesmo do
  painel ao vivo); se deve ser o VGV vendável (sem a permuta física), a troca é uma linha.
## 2026-12-20 — Rodada 18, fase 9: Viabilidade › Receitas com a leitura da absorção e do pagamento por grupo (issue 1090)

Nenhum número muda; sem `schema.json`, migração, rota nova nem `versao`. As janelas de edição não mudaram.

- **Leitura por grupo.** Cada grupo vira um `urbi-card` recolhível (o primeiro abre) com nome, unidades,
  VGV e pílulas do que falta; dentro, lado a lado (empilhadas no celular), a **Absorção de vendas**
  (início, duração, faixas, Pós-chaves derivado, correção de estoque) e o **Fluxo de pagamento**
  (Entrada, Parcelamento, Ao longo da obra, Saldo de chaves). "Editar" (ou "Ver", sem edição) abre a
  janela de antes. Funções puras em `frontend/receitas-leitura.ts`.
- **Leitura e motor concordam.** Pré-lançamento gravado sem a fase no Cronograma: a leitura mostra o
  Pós-chaves do motor e avisa o percentual sem fase. Modo linear diz "vendas distribuídas por igual".
- **Testes.** Funções puras (`receitas-leitura.test.ts`); render da leitura em 1280/900/390/360
  (`receitas-leitura-grupos`); e `receitas-aplicar-alterado`: aplicar a absorção dentro do Avançado
  atualiza a leitura do grupo, a barra de etapas e o painel ao vivo (apagar o aviso de gravação ou a
  troca da linha deixa o caso vermelho, medido).
- **Revisão.** Duas rodadas nativas (Kimi e CLI do Codex ausentes; App do Codex dispensado pelo dono);
  o bloqueante da rodada 1 (Pós-chaves divergente entre leitura e janela) foi consertado.
- **Perguntas ao dono (não bloquearam o merge):** o primeiro grupo abrir pelo estado interno
  `_expandido` do `urbi-card` (o primitivo não tem prop para nascer aberto), ou todos recolhidos? Tirar
  o VGV duplicado do rodapé do grupo? Conferir na instância: o grupo aberto e o "clicar fora" de um
  `urbi-select` com o `stopPropagation` do corpo do cartão.
## 2026-12-20 — Rodada 18, fase 7: Empreendimento com primitivos de layout e o Gantt no topo do Cronograma (issue 1088)

Nenhum número muda; sem `schema.json`, migração, rota nova nem `versao`. Tipologias e Data room intactos.

- **Informações:** os quatro cartões numa `urbi-grid min="440px"` (duas colunas no desktop, uma no
  celular); "Salvar informações" numa `urbi-linha` depois da grade. Mesmos campos e mesma regra de
  salvar (debounce de matrícula e descrição, botão para o resto).
- **Cronograma:** data de início e Pré-lançamento → avisos → **Gantt** → Salvar/Cancelar → fases. O
  Gantt passou a ler o rascunho (eventos fixos e fases customizadas), a mesma conta da coluna Período;
  as fases travadas só se recalculam ao salvar, então a prévia pode mostrá-las na posição antiga.
- **Testes:** `frontend/render/empreendimento.render.test.ts` (ordem do cartão, redesenho do Gantt com
  rascunho de evento e de fase, grade). Dois casos existentes ganharam uma linha declarando
  `urbi-grid.min` ao guard de props; nenhuma asserção mudou. Smoke do Empreendimento em 1360/900/390/360
  px, dois temas, sem corte.
- **Revisão:** duas rodadas, zero bloqueantes (Kimi na 1, nativo na 2, só sobre o delta). Ficam
  registrados: sem `expandir` nos cartões da grade; sem teste do ramo não editável nem do Loteamento
  em Informações.
- **Perguntas ao dono (no corpo do PR 1113):** manter o Gantt acompanhando o rascunho; trocar as
  tabelas de Tipologias e de fases por `urbi-tabela`; lugar do botão "Salvar informações".

---

## 2026-12-20 — Rodada 18, fase 6: Resumo com selos, cartões de leitura e o que falta em cada etapa (issue 1087)

Nenhum número muda; sem `schema.json`, migração, rota nova nem `versao`.

- **Blocos, na ordem da issue.** Nota "após funding" e aviso de funding ilegível; quatro selos
  (`urbi-grid.selos`: VGV potencial, Resultado com a Margem de caixa no rótulo, TIR, Exposição
  máxima) e a segunda fileira (`urbi-grid.selos-mais`: VPL, Margem de caixa, ROI sobre custo total);
  quatro cartões de leitura (`urbi-card clicavel`: Terreno, Obra, Vendas, Funding); Fluxo de Caixa
  Acumulado ao lado de "O que falta em cada etapa" (`urbi-lista clicavel` com as oito etapas, badge e
  a primeira pendência); Fluxo de Caixa Mensal ao lado da pizza e dos medidores; imagem principal
  (`viab-imagem-principal`, só leitura) quando o checklist do data room a tem.
- **Os números dos cartões** saem de `frontend/resumo-leitura.ts` (puro), sobre o que já existe:
  linhas de custo do fluxo, o "Fim Obra" de `marcos`, as alocações das receitas com
  `precoMedioM2Projeto` e as camadas da Estrutura de capital (`camadasDoStack`, sem a do
  incorporador). O total do "O que falta" é a soma das pendências das MESMAS situações que a barra
  desenha: `viab-tela-avancado` as passa ao Resumo (`.situacoes`), junto com o contexto e as leituras
  extras.
- **Passa a recalcular.** O Resumo deixou de buscar os dados: inscreve-se no contexto do estudo
  (fase 3) e monta o fluxo em `_aplicar`, a mesma montagem de antes sobre as leituras do contexto
  (leitura que falhou vira lista vazia; funding ilegível, "sem funding" com aviso). Voltar ao Resumo
  depois de uma gravação mostra o número novo.
- **Largura das colunas (desvio declarado da issue).** A issue pedia `urbi-grid min="140px"` para
  selos e cartões. O `urbi-grid` real distribui `repeat(auto-fill, minmax(min, 1fr))`: com 140px, a
  1360px sobravam quatro trilhas vazias e o valor de 9 dígitos quebrava no meio (medido no smoke).
  Ficou `min="290px"` (quatro colunas a 1360, duas a 900, uma no celular) e `min="440px"` nos blocos
  lado a lado. No celular, a linha do "O que falta" usa `urbi-stack expandir` para o texto quebrar; os
  cartões de leitura levam `expandir` (o doc do `urbi-grid` pede, para a fileira não ficar em degrau).
- **Teclado.** O `urbi-card clicavel` da instância não recebe foco (só o `selecionavel`, que o SDK
  93 fixado não declara): os cartões de leitura são só de mouse e toque. Os mesmos destinos estão na
  barra de etapas e na lista "O que falta", que aceitam teclado.
- Capturas em `historico/rodada-18/fase-6/` (1360, 900, 390 e 360 px, escuro e claro);
  `scripts/celular/rodar.mjs` sem nenhum CORTADO.
- **CSS.** Saíram `.kpis`, `.kpis urbi-kpi`, `.kpis-nota`, `.graficos`, `.lado-a-lado` e
  `.medidores` (viraram `urbi-grid`, `urbi-stack` e `urbi-prosa`); ficaram só os do gráfico SVG, do
  medidor e do seletor da pizza, que já existiam.
- **Testes alterados (merge do dono):** `kpi-casas-decimais.test.ts` (`fmtR$Kpi` em `tela-resumo.ts`
  de 4 para 7: os cartões Terreno, Obra e Funding); `resultado-apos-funding.test.ts` (as operações
  vêm do contexto, não de `listarFundingOperacoes`); os casos `kpis-resumo`, `medidores-resumo` e
  `marcos-fluxo-colados` (seletores `urbi-grid.selos`, props não reproduzidas `urbi-grid.min`;
  `urbi-select.opcoes` deixou de estar à vista no stub); `indicadores-ao-vivo-resumo` e o teste dele
  (o Resumo é montado com o contexto; o rótulo do Resultado leva a margem).
- **Testes novos:** `resumo-leitura.test.ts` e o render `resumo-blocos` (três casos montando
  `viab-tela-avancado` de verdade): ordem dos blocos; os sete KPIs com o MESMO rótulo, valor e
  variante que a tela antiga mostrava na fixture, com e sem funding (lidos da tela antiga antes da
  mudança); oito etapas e total igual ao da barra; cliques dos cartões; clicar em Viabilidade abre a
  sub-aba da pendência (Receitas, e Financeiro quando a primeira é a taxa de desconto); gravação
  muda o Resultado. Apagar `_renderOQueFalta`, a passagem de `.situacoes`, a inscrição no contexto,
  os cartões, o clique ou a sub-aba do clique deixa o caso vermelho.
- Guia: `docs/avancado.md` § Resumo.

---

## 2026-12-20 — Rodada 18, fase 5: painel "Resultado ao vivo" recolhível (issue 1086)

Segunda fase de tela da rodada. Nenhum número muda; sem `schema.json`, migração, rota nova nem
`versao`.

- **Componente.** `frontend/painel-ao-vivo.ts` (`viab-painel-ao-vivo`) se inscreve no contexto do
  estudo (fase 3) e desenha, só leitura: Resultado (`urbi-kpi`) e margem de caixa; a curva do
  acumulado (`urbi-grafico-area`, 150 px, sem legenda); VGV potencial, TIR, VPL, Payback e Exposição
  máxima; as pendências do estudo inteiro num `urbi-banner variante="alerta"` (some sem pendência);
  e "Ver resultados", que emite `viab:painel-ver-resultados`. As funções puras ficam em
  `frontend/painel-ao-vivo-dados.ts`: os textos com `fmtR$Kpi` (cartão de KPI, 1ª exceção de
  exibição; o inventário de `kpi-casas-decimais.test.ts` conta 4 chamadas ali), "—" para indicador
  `null` e o motivo da leitura que falhou, o resumo das pendências e o estado recolhido em
  `localStorage` (`viab:painel-ao-vivo`, com falha do armazenamento tratada).
- **Na casca.** `tela-avancado.ts` (`_renderCorpo`) põe Empreendimento, Custos, Viabilidade e Funding
  (D2) num `urbi-3-colunas colapsavel-direita`: a página no `centro`, o painel num `urbi-hospedeiro`
  na `direita` (320 px). As outras quatro (D3) seguem só com a página. O estado recolhido sai do
  `localStorage` e é regravado no `urbi:3-colunas-colapso` da coluna da direita; as pendências do
  painel são as que a barra de etapas já calculou (`_situacoes`), achatadas por
  `pendenciasDoEstudo`; "Ver resultados" vai para a etapa Resultados pela mesma navegação da barra.
- **Desvio declarado da issue:** a curva é o `urbi-grafico-area` que a Fase 0 aprovou, não
  `graficoFluxoAcumulado` (ele precisa do `FluxoCalc` inteiro, que o contexto não expõe, e encolhê-lo
  pediria CSS novo). Em 90 px de altura os rótulos do eixo do primitivo real se sobrepunham; 150 px
  ficou legível.
- **Medido com os primitivos reais** (`scripts/celular/rodar.mjs`, instância de homologação): no
  celular o primitivo vira abas "Menu · <página> · Resultado ao vivo" e "Menu" é vazia (o defeito que
  a Fase 0 registrou como pedido P3; o dono escolheu as colunas sabendo dele). Recolhido, o
  conteúdo da coluna fica `visibility: hidden` — fora da ordem de tabulação — e a sonda do smoke
  passou a ignorar nó invisível (antes o acusava como CORTADO). O smoke ganhou a conferência de que o
  painel aparece só nas quatro páginas, de que recolhido não deixa controle alcançável pelo Tab e de
  que aberto o botão é alcançável, e as opções `--painel recolhido|aba` para as capturas.
- **Testes.** Novos: `painel-ao-vivo-dados.test.ts` (Node), `render/painel-ao-vivo.render.test.ts`
  (o componente sozinho, quatro variantes) e `render/painel-ao-vivo-casca.render.test.ts` (as oito
  páginas, recolher valendo nas quatro e depois de recarregar, gravar um preço em Viabilidade mudando
  o Resultado sem trocar de página e igual ao que o Resumo mostra, pendências da barra, o botão).
  Apagar a montagem, a gravação do estado, a ligação do botão ou a passagem das pendências deixa
  vermelho. Alterados (merge do dono): `kpi-casas-decimais.test.ts` (a linha do arquivo novo),
  `nav-avancado.test.ts` (o auxiliar que acha a página no template passou a aceitar as duas formas do
  corpo, e um teste novo exige o painel só nas quatro páginas) e as
  listas de props não reproduzidas de `avancado-conteudo-celular`, `contexto-estudo-alterado`,
  `data-room` e `etapas-absorcao`, que montam páginas que agora têm o painel.
- Capturas em `historico/rodada-18/fase-5/`. Guias: `docs/avancado.md` (seção Resultado ao vivo),
  `docs/README.md` e `docs/funding.md`.

---

## 2026-12-20 — Rodada 18, fase 4: casca do estudo — barra de etapas em todas as páginas e cabeçalho (issue 1085)

Primeira fase de tela da rodada. Nenhum número muda; sem `schema.json`, migração, rota nova nem
`versao`.

- **Barra de etapas.** Em `viab-tela-avancado`, a lista lateral (`urbi-nav`, desktop) e a barra do
  celular deram lugar a UMA barra `urbi-abas.etapas` em toda largura (D13), com as oito etapas de D1;
  a página ativa vai no slot dela. O CSS de tela do componente saiu inteiro (`.layout`, `.nav-col`,
  `.paginas-celular`). Rotas, slugs, aliases e o default literal `'resumo'` não mudaram.
- **Sinal por etapa.** `frontend/etapas-barra.ts`: a barra se inscreve no contexto do estudo (fase 3),
  soma quatro leituras de fora dele (documentos do Empreendimento e fontes do apelo, para o checklist
  do data room; análise de mercado; cenários salvos) e passa tudo a `estadoDasEtapas` (fase 2).
  Concluída leva ✓; pendente, ! com `dot: 'aviso'` e a contagem no nome ("Viabilidade · 2
  pendências"); a fazer, nada. Gravação avisada pelo canal da fase 3 atualiza a barra sem recarregar;
  as leituras extras são relidas ao sair de Empreendimento, Cenários e Análise de mercado.
- **Divergências num lugar só.** A lista da Reconciliação saiu de `_recalcular` em `tela-fluxo-ver.ts`
  para `frontend/divergencias-estudo.ts` (pura), que a barra também chama: as duas dizem o mesmo da
  mesma conta. `fluxoAoVivo` passou a devolver também o fluxo livre, o funding e a receita líquida que
  usou; o inventário dos consumidores dos Passos 23–25 não mudou (sete).
- **Cabeçalho.** O status foi para o `header-extra` do `urbi-shell-page`, com o lápis de renomear;
  nível, tipo e função viraram o `subtitulo` (vale para os dois níveis, porque o cabeçalho é um só).
  No slot `actions` entraram **Exportar** (só no Avançado: abre o mesmo Dossiê de Resultados, por
  `ViabFluxoVer.exportarDossie`, uma instância da tela fora do documento) e **Duplicar** (a mesma ação
  do Painel, pela régua `acoesDoEstudo`). Os botões de ciclo de vida não mudaram.
- **Rodapé de passo** em Empreendimento, Custos, Viabilidade e Funding: à esquerda o nome da etapa
  anterior, com a seta, e à direita "Seguir para <próxima>"; só navegação.
- **Testes reescritos (merge do dono):** `nav-avancado.test.ts` (lê `.abas=` da barra, o slot da
  página, o rodapé e a fiação do estado), `paginas-celular` (Avançado: barra nas oito páginas em 1360,
  900 e 390 px, e um teste à parte que falha se a lista lateral voltar), `estudo-acoes-celular`
  (Duplicar, status no `header-extra`, subtítulo; caso novo do Avançado com Exportar),
  `avancado-conteudo-celular` (a régua passou a ser a barra), `fluxo-permuta-semantica` e
  `imposto-regime` (os greps de fiação seguem a lista para `divergencias-estudo.ts`), e as listas de
  props não reproduzidas dos casos que montam o estudo. Caso novo `etapas-absorcao`: grupo sem
  Absorção acende Viabilidade e gravar a Absorção apaga a pendência sem remontar a página. Apagar a
  inscrição no contexto ou a passagem das situações à barra deixa vermelho.
- `scripts/celular/rodar.mjs` passou a reprovar rota do Avançado sem a barra ou com a lista lateral.
- Guias: `docs/avancado.md` (cabeçalho, barra de etapas e o que cada sinal quer dizer, rodapé),
  `docs/README.md` e `docs/exportacao.md` (Exportar do cabeçalho).

---

## 2026-12-02 — A página Apelo Comercial sai do Avançado (issue 1049)

Pedido do dono. O Preliminar mantém o Apelo (aba "Análise de Mercado"); rotas, tabelas e o evento do
Apelo continuam; nenhuma mudança em `schema.json`, migração ou `versao`.

- **Navegação**: `apelo` saiu de `PAGINAS` e do render de `tela-avancado.ts`; `…/apelo` cai no Resumo.
- **Data room** (opção recomendada na issue): as fontes comerciais guardadas seguem listadas, sem os
  atalhos para o Apelo e sem checklist em Comercial. **Reconciliado em 2026-12-20 com o estado das
  etapas** (`frontend/etapas-estado.ts`), que lê `CHECKLIST_DATA_ROOM` e, por decisão do dono de
  2026-12-19, conta Anúncios, População e Mercado como pendência da etapa Análise de mercado
  (`FONTE_APELO_PENDENTE`): o modelo e `checklistDataRoom` voltaram ao que a `main` tem, e quem
  deixa de exibir o checklist comercial é só o painel, por `checklistDoPainel`
  (`ORIGENS_FORA_DO_PAINEL = ['apelo']`), até a Análise de mercado ganhar onde anexar as fontes.
- **Dossiê do Avançado**: sem a seção e sem a carga do Apelo (`dossieAvancado`,
  `carregarComplementosAvancado`). O do Preliminar não mudou.
- **Criar Avançado**: a lista "o que vai" deixa de citar o que o Avançado não mostra.
- **Testes alterados** (o comportamento mudou de propósito): `nav-avancado`, `dossie-montar`
  e os casos de render do data room e da barra de páginas no celular, mais um teste novo
  que falha se a página voltar. Guias `avancado`, `apelo-comercial`, `analise-mercado`, `README`,
  `exportacao` e `preliminar` atualizados.
- **Mesmo pedido, outra frente:** a conexão da Análise de mercado com o app Inteligência Imobiliária,
  na seção abaixo.

## 2026-12-02 — Inteligência Imobiliária na Análise de mercado (issue 1055): só discussão, em etapas

Pedido do dono: conectar a Análise de mercado ao app Inteligência Imobiliária
(`rafaleandrog/inteligencia-real-estate::inteligencia_imobiliaria`) para trazer demanda, oferta,
concorrência, infraestrutura e o que ajude na avaliação subjetiva da viabilidade pela localização do
estudo. **Nada foi implementado, por decisão do dono:** o tema é discutido em etapas, e a issue 1055 é
a fonte de tudo o que foi pensado (o estudo em `historico/` que a originou, revisado em oito rodadas
no PR 1054, saiu do repositório).

- **Como está organizado:** a 1055 é a issue-mãe, com o material de apoio (o que cada app tem, a
  chave comum, as vias de conexão, o desenho proposto, riscos) e um roteiro de 8 etapas de discussão.
  Sub-issues: 1061 (Etapa 2, Dados — decidida e fechada), 1062 (Localização), 1063 (Conexão), 1064
  (A página), 1065 (Registro e aprovação), 1066 (Leitura subjetiva), 1067 (Plano) e 1068 (Fase 0,
  medição na Pinguim, que pode correr já). Cada etapa fecha com um comentário "Etapa N — decidido:".
- **Etapa 1 decidida:** a análise responde as 24 perguntas dos 6 temas do Apelo Comercial
  (`FATORES`, `backend/apelo-comercial.ts`), mais preço e ritmo de vendas do projeto frente à região:
  26 perguntas, cada uma mapeada ao dado do app de inteligência (5 respondidas hoje, 11 em parte, 5 só
  na spec dele, 1 do módulo imobiliário, 4 exceções web). Fonte exclusiva: o app de inteligência; web
  só por exceção, marcada e com fonte. Só o Avançado. Multicidade desde o início.
- **Etapa 2 decidida:** sem fila priorizada de pedidos — quando a ação roda, este app busca o dado ou
  **envia um comando para o app de inteligência atuar** (a conexão é de duas mãos; vai para a Etapa
  4); as 4 exceções web ficam; a página mostra o que houver, com a amostra visível.
- **Fatos de plataforma medidos nos SDKs 93 e 100, para não redescobrir:** apps conversam só por
  API; o caso "app chamando app" que o SDK nomeia é o token de serviço Bearer (`autenticacao.md`);
  módulo de terceiro tem contrato de autor desde o SDK 96 e canal de instalação no 100, e
  `req.modulos` só lê por chave (`buscarPorChave`) ou por `chamarSubrecurso` (POST, não documentado
  para módulo de terceiro); disparadores pedem `sdk_min: 95`; `urbi-mapa` existe a partir do SDK 98;
  a URL da instância vem de `config.urlPublica`. Este app fixa o SDK 93.
- **Para retomar:** responder a Etapa 3 (1062) e, em paralelo, rodar a Fase 0 (1068).
## 2026-12-19 — Rodada 18, fase 3: estado compartilhado do estudo Avançado e indicadores do painel ao vivo (issue 1084)

Fundação das fases 4 a 6. Nenhuma tela muda de aparência e nenhum número muda; sem `schema.json`,
migração, rota nova nem `versao`.

- **Contexto do estudo.** `frontend/estudo-avancado-contexto.ts`, um controlador Lit sem tela criado
  por `viab-tela-avancado` (`contexto`): guarda as oito leituras que as telas compartilham, calcula os
  indicadores uma vez por carga e avisa os inscritos. Toda gravação relê tudo do estudo (só as curvas,
  globais, ficam): o servidor muda mais do que a parte avisada — o cronograma reancora custos, remover
  um grupo solta custos e operações —, e um mapa de dependências não convergiria. Gravação no meio
  de uma carga enfileira outra; uma rajada vira uma carga só; carga que falha deixa o estado vencido;
  leitura guardada com erro é refeita na recarga seguinte, e a primeira carga lê a linha do estudo no
  servidor.
  A carga é preguiçosa: sem inscrito nada é buscado, e nesta fase ninguém se inscreve — as telas
  seguem com as próprias cargas. Leitura que falha fica guardada com o `erro`, sem zerar o resto.
- **Indicadores ao vivo.** `frontend/indicadores-ao-vivo.ts`, puro: VGV, resultado, margem, TIR, VPL,
  payback, exposição e o acumulado, pela montagem do Resumo depois do funding. É o sétimo consumidor
  declarado dos Passos 23–25 (`referencia/fluxo-investidor-formulas.md` §9.2, o teste de inventário e
  o comentário dos outros seis), não a fonte única que D-Q03 recusou. A paridade é medida: o caso de
  render `indicadores-ao-vivo-resumo` monta o Resumo de verdade sobre a fixture
  `frontend/fixtures/estudo-avancado-respostas.ts` (com funding efetivo e permuta física) e exige os
  mesmos números de que os KPIs dele são desenhados; o irmão `-livre` faz o mesmo sem funding. Diferença
  deliberada: leitura essencial ilegível (ou o funding) deixa o indicador `null` com o motivo, em vez
  de montar sobre lista vazia.
- **Canal de edição.** `frontend/estudo-alterado.ts`: `avisarSeGravou(this, [partes], await gravar(…))`
  emite `viab:estudo-alterado` depois de uma gravação aceita. Embrulha as 31 gravações de Informações
  (com o terreno do Núcleo), Cronograma, Tipologias, Custos, Receitas, Financeiro e Funding. Ficam de
  fora, declaradas no teste, a semeadura das linhas obrigatórias de custo e as gravações de documento
  e de vínculo de imóvel. `viab:premissas-change` continua.
- **Travas.** `frontend/estudo-alterado.test.ts` confere, tela a tela, que toda gravação está
  embrulhada, com `await` e com as partes certas (desembrulhar uma deixa vermelho), e varre o
  frontend versionado: arquivo que grava pela API fica no canal ou declarado fora dele, com motivo; `estudo-avancado-contexto.test.ts`
  e `indicadores-ao-vivo.test.ts` cobrem o comportamento; o caso de render `contexto-estudo-alterado`
  grava na tela Financeiro de verdade dentro de `viab-tela-avancado` e exige que o contexto releia o
  estudo (e o `-recusa`, que nada aconteça). Mutações medidas: sem a escuta, sem a emissão do
  Financeiro, funding desligado no módulo e margem sobre o VGV potencial — todas vermelhas.
- **Números.** `scripts/conferir-estudo.ts 82` na homologação saiu idêntico a
  `historico/rodada-18/base/conferencia.txt` antes e depois.

---

## 2026-12-20 — Protótipo da Rodada 18: nome acessível do `urbi-toggle`

O protótipo da fase 0 (`historico/rodada-18/prototipo/telas.js`) passava `ariaLabel="…"` como
atributo ao `urbi-toggle`, que só o aceita como propriedade (`ariaLabel` sem atributo no espelho e no
`dist/index.d.ts` do SDK 93.0.0): o interruptor do Financiamento à produção ficava sem nome
acessível. Passa a `.ariaLabel=${…}`, a forma que o produto já usa em `frontend/tela-funding.ts`, e a
linha do `fidelidade.md` acompanha. Com isso o `guard-props-urbi.mjs` sai limpo no protótipo inteiro
(277 tags, 536 atributos). A tela do Funding renderiza igual com o shell da homologação; as capturas
não mudam. Só `historico/`; nenhuma tela do app muda.

---

## 2026-12-19 — Guard de props: template aninhado em binding e `expandir` no filho (Rodada 18)

O protótipo da fase 0 passado pelo `guard-props-urbi.mjs` revelou dois falsos positivos que iam
travar as fases de tela 8 e 13. Só scripts e testes; nenhuma tela muda.

- **Template aninhado num binding.** A superfície de marcação junta o texto de todos os templates
  `html`; em `<urbi-lista .render_item=${(c) => html`<urbi-linha justificar="x">…`}>`, quem lia a
  tag de fora atravessava o `${…}` e lia `urbi-linha` e `justificar` como atributos dela.
  `superficies` (`scripts/lib/fonte-ts.mjs`) passa a devolver o template dono de cada caractere
  (`donoDeMarcacao`); `lerTags` o exige e trata o texto de outro template como branco (também
  dentro de valor citado), e a varredura de tags de cada template roda só sobre o próprio texto. Os
  três guards de UI passam o dono.
- **`expandir` no filho.** A doc do SDK diz que o `[expandir]` do filho slotado é consumido pelo
  container: primitivo de layout (em qualquer slot), body do `urbi-shell-page`, `urbi-stack` e
  hospedeiro quando eles próprios têm `[expandir]`, e `urbi-linha` sempre. O guard calcula o pai
  direto de cada tag (pilha sobre a marcação, cortada na extensão de cada template, porque o Lit
  parseia cada um isolado; template num `${…}` de atributo fica sem pai) e aceita `expandir` nesses
  casos, com o pai tirado da linhagem do espelho.
- **Testes.** 18 casos novos na bateria dos guards (os dois sentidos) e 4 no lexer, cada conserto
  com a sua mutação vermelha. No `frontend/` real as contagens não mudam (535 tags, 1214
  atributos) e o tempo dos guards fica igual. No protótipo da fase 0 sobra só o defeito real:
  `ariaLabel=` como atributo no `urbi-toggle`, inerte.

---

## 2026-12-19 — Rodada 18, fase 2: o que falta em cada etapa (issue 1083)

Módulo puro novo, sem tela: `frontend/etapas-estado.ts`. Nenhuma tela o importa ainda (a barra de
etapas é a fase 4 e o cartão do Resumo, a fase 6). Sem `schema.json`, migração nem `versao`; nenhum
número muda.

- **O que faz.** `estadoDasEtapas(entrada)` devolve, para as oito etapas da decisão D1, `concluida`,
  `pendente` (com a lista de pendências, cada uma com texto curto e a sub-aba do clique) ou
  `a_fazer`. Não cria regra: junta os avisos que o app já calcula (as invariantes do fluxo,
  `unidadesNaoAlocadasPorTipologia`, `checklistDataRoom`, `ramoLegadoDeRecebiveis`, os dois banners
  da data de início e o da janela de obra do Cronograma) e o estado gravado nos grupos
  (`absorcao.aplicado`, `fluxo_pagamento.aplicado`). Não chama o motor: recebe o `FluxoCalc` e as
  divergências prontos. Etapa que lê dado não vira `concluida` sem o ter lido (`undefined`); as
  exceções são o Resumo, que é leitura, e o Funding sem operação.
- **Mapa de divergências.** `MAPA_DIVERGENCIAS` põe cada código de `fluxo-invariantes.ts` numa
  etapa só, a do conserto: estoque, produto, contratação, absorção, safras, carteira e repasse em
  Viabilidade; custo duplicado, imposto e permuta física de Custos em Custos; dívida, equity,
  horizonte e caixa depois do funding em Funding; a reconciliação interna (receita, fluxo
  alavancado, camadas) em Resultados. Um teste lê o fonte versionado (`git ls-files`) e reprova
  código sem etapa e entrada que não é mais emitida.
- **Severidade.** Em Resultados só `erro` deixa pendente; nas outras etapas o alerta que a tabela
  da rodada lista (custo duplicado, imposto zerado, permuta incompleta, equity sem aporte, caixa
  negativo) também deixa. A leitura está numa constante só (`SO_ERRO_DEIXA_PENDENTE`).
- **Testes.** `frontend/etapas-estado.test.ts`: um estudo limpo, montado com o motor e conferido
  pelas invariantes reais, sai com as oito etapas concluídas; cada pendência da tabela tem um caso
  que a acende e outro que a apaga; dado não lido impede de concluir.
- **Decisões do dono (2026-12-19).** O corte por severidade vale só para Resultados; cada código de
  divergência acende uma etapa só, a do conserto; e, no checklist do data room, Imagem principal,
  Render e Planta contam em Empreendimento, enquanto Anúncios, População e Mercado (as fontes do
  apelo) contam em Análise de mercado.

---

## 2026-12-19 — Corte da faixa de Custos das Premissas a 900 px (issue 1082)

A linha de base da Rodada 18 achou, a 900 px, a terceira coluna de campos de Premissas › Custos dos
Preliminares além da borda (904 px no de Incorporação, 949 px no de Loteamento). Sem `schema.json`,
migração nem `versao`; números intactos.

- **Causa.** A grade de 3 colunas da faixa (`.grid.grid-3col`, `frontend/tela-premissas.ts`) usava
  colunas `auto`, com mínimo na largura fixa dos campos (330 + 330 + 210 px no Loteamento), ligada pela
  largura da janela (≥ 700 px). A 900 px o cartão é mais estreito que a soma.
- **Conserto.** Colunas `minmax(0, auto)`: encolhem até caber, o campo acompanha pelo `max-width: 100%`
  que já existia, e continua no máximo 3 por linha. Onde sobra espaço nada muda.
- **Trava.** Caso de render `premissas-custos-tres-colunas` (Loteamento, 1280/900/760/700 px): nem a
  faixa nem o conteúdo dos campos passa da borda da seção, e nenhuma linha tem mais de 3 campos. Voltar a coluna para `auto` deixa o
  caso vermelho (54 px além a 900 px).
- **Linha de base.** As 16 medidas das duas rotas regravadas: as quatro de 900 px saem sem corte, as
  outras idênticas. Com isso a linha de base inteira sai sem nenhum CORTADO.

---

## 2026-12-19 — Rodada 18, fase 1: espelho dos primitivos novos e conferência visual em desktop (issue 1082)

Preparo para as fases de tela. Nenhuma tela de produto muda; sem `schema.json`, migração nem `versao`.

- **Espelho.** Oito primitivos entram em `referencia/ui-urbiverso/primitivos.json`, escritos à mão a
  partir do `dist/index.d.ts` e das docs do SDK fixado (`93.0.0`), com a nota no `LEIA.md` de lá:
  `urbi-stack`, `urbi-linha`, `urbi-grid`, `urbi-3-colunas` e `urbi-slider` (os cinco que o
  protótipo da fase 0 usa), e `urbi-chips-atalho`, `urbi-dropdown` e `urbi-dropdown-item` (da lista
  da issue; o protótipo não os usa). O espelho fica com 38 primitivos e 240 props. A bateria
  `scripts/testar-guards-ui.sh` ganhou uma seção que lê o espelho real: uma tag de cada primitivo novo
  com prop declarada passa, com prop inventada reprova (tirar uma entrada deixa três casos vermelhos).
  As props de tamanho deles viram lacunas declaradas do harness de render.
- **Conferência visual.** `scripts/celular/rodar.mjs` mede o desktop e os dois esquemas:
  `--larguras` (padrão `1360,900,390,360`) e `--tema escuro|claro` (padrão os dois). O esquema vai
  em `data-esquema`, com `data-theme="urbiverso"`, como a página-base da instância faz; a página do
  smoke passou a carregar também a folha da página-base. O veredito de corte vale em todas as
  larguras, e `--fotos` grava a tela inteira.
- **Linha de base.** `historico/rodada-18/base/`: 336 capturas (42 rotas, 4 larguras, 2 esquemas), a
  saída da ferramenta e o `conferir-estudo` do estudo 82 da homologação. Achado: a 900 px, a página
  Premissas › Custos dos Preliminares tem a terceira coluna de campos além da borda — 4 px no de
  Incorporação, 49 px no de Loteamento (defeito
  anterior à rodada, primeira vez que se mede 900 px); por isso o critério "sem nenhum CORTADO" da
  issue fica pendente.

---

## 2026-12-19 — Rodada 18, fase 0: protótipo das telas com os primitivos reais (issue 1081)

Primeira fase da Rodada 18 (interface em padrão único). Nenhum código de produto: tudo em
`historico/rodada-18/`. Sem `schema.json`, migração nem `versao`.

- **Proposta.** As 16 capturas do canvas do dono em `historico/rodada-18/proposta/` (13 telas, mais as
  três do Funding da decisão D12) e o `LEIA.md` com o que cada tela mostra, bloco a bloco.
- **Protótipo.** `historico/rodada-18/prototipo/telas.js` monta as 13 telas e a janela de operação do
  Funding só com primitivos `urbi-*` e props do SDK fixado, sem `style=` nem folha própria (as
  únicas exceções, só para as capturas, são o atributo `data-aberto` e o estado interno `_expandido`
  do `urbi-card`, declarados em `fidelidade.md`). A única peça do app é a torre
  `viab-grafico-stack-capital`, sem mudança. `capturar.mjs` baixa o shell público da instância de
  homologação, serve os ícones dela e grava 106 capturas (1360, 900 e 390 px, esquemas escuro e
  claro, e as alternativas das escolhas) em `prototipo/capturas/`. Em 390 px nada ficou cortado,
  medido pela borda da tela e pelo texto dentro da caixa (a segunda medida veio da revisão: a
  primeira versão espremia o nome do estudo numa coluna de ~50 px e passava na primeira).
- **Fidelidade.** `historico/rodada-18/fidelidade.md`: cada elemento do mock-up com o primitivo, as
  props e o veredito (igual, equivalente, não dá), as seis escolhas com recomendação e dez pedidos à
  plataforma. Achados medidos que mudam o plano: o `urbi-card` recolhível alterna com clique em
  qualquer ponto (um campo dentro dele recolhe o bloco) e não é operável por teclado nem anuncia o
  estado; o `urbi-3-colunas` mostra a aba "Menu" vazia no celular; o ícone de `urbi-abas` não tem cor
  de estado.
- **Fica para o dono:** responder às escolhas na issue 1081 (`Fase 0 — decidido:`). Nenhuma fase de
  produto começa antes disso.

---

## 2026-12-02 — Avançado: KPIs após funding, permuta física e Funding sem "Leitura da operação" (issues 1050, 1051, 1052)

Três pedidos do dono para os estudos Avançados, num PR só (a sessão tinha uma branch só). Sem
`schema.json`, migração nem `versao`.

- **KPIs do Fluxo de Caixa (1050).** Os cards da sub-aba Fluxo de Caixa leem a última linha da tabela
  (Fluxo de Caixa após funding) por `fluxoCalcAposFunding` (`frontend/fluxo-tabela.ts`): Resultado, VPL
  (o mesmo da coluna VPL da linha), TIR, Payback e Exposição máxima ("após funding"). Sem funding, nada
  muda. A Análise Financeira segue desalavancada.
- **Permuta física (1051).** Medido: o motor já descontava a permuta do VGV vendável. O erro de fórmula
  era o filtro por Grupo (Fluxo de Caixa e Cenários): as telas filtravam as receitas antes do motor, e
  ele reservava a permuta inteira de novo nos Grupos que sobravam. Agora a reserva é feita sobre o
  estudo inteiro (`receitasDoFiltroComPermuta` + `FluxoConfig.permutaJaReservada`). A aba Receitas
  passou a mostrar, por Grupo, alocados, em permuta física, à venda e VGV à venda
  (`frontend/receitas-permuta.ts`, mesma reserva do motor). **Pergunta aberta ao dono:** o VGV
  potencial, a Margem de caixa e Custo obras/VGV do Resumo e a "Área líquida de venda" do Painel
  continuam contando a permuta (decisões anteriores); não mudaram aqui.
- **Decisões do dono no mesmo dia (1056, 1057).** O VGV potencial conta o projeto inteiro. A Margem de caixa e
  o Custo obras / VGV do Resumo, a Margem dos Cenários e do Dossiê e a Área líquida de venda do Painel tiram
  dele a permuta física (1056). O LTV ficou no VGV potencial, com pergunta ao dono. A aba Cenários lê o fluxo
  de caixa real, depois do funding: KPIs, gráfico, marcos e cenários salvos (1057).
- **Resultado depois do funding em todo o estudo (1058).** O Resumo (KPIs e gráficos), os indicadores
  principais do Dossiê e o Painel (Resultado, Margem e ROI) passam a ler o fluxo de caixa real. O
  Painel virou o sexto consumidor de `fundingDoEstudo`, com o inventário (§9.2 de
  `referencia/fluxo-investidor-formulas.md`) e os comentários dos outros cinco atualizados. A Análise
  Financeira e a Proforma continuam desalavancadas. A 1059 fechou sem mudança: as leituras de mercado
  contam o produto inteiro.
- **Verificação (1060) e falha de leitura do funding.** Casos de render em Chromium para a aba Receitas
  com permuta (a 1280, 390 e 360px), os KPIs depois do funding, os Cenários e os cartões do PDF. A aba
  Receitas avisa quando os Custos não carregam. Uma falha ao ler as operações de funding não vira mais
  "estudo sem funding": o Painel mostra o estudo como indisponível, o Resumo, o Fluxo de Caixa e os
  Cenários mostram um aviso, e o CSV, o PDF e o Dossiê são recusados (dois P1 do App do Codex). Medido e
  deixado para depois, na issue 1069: depois de remoções, a aba Receitas e o motor atribuem a permuta a
  alocações diferentes, e o conserto é no servidor. A cota do Codex acabou no fim do ciclo, e as últimas
  rodadas foram só do Kimi, pela API direta (o CLI não está instalado).
- **Funding (1052).** O cartão de cada operação perdeu o bloco "Leitura da operação"; o gerador de
  frases saiu com os testes dele.

## 2026-12-01 — Rodada 17: visualização no celular (issues 1027 a 1038)

Pedido do dono: corrigir a visualização do app no celular, no app inteiro. Sem `schema.json`, migração
nem `versao`; nenhum número, arredondamento ou exportação mudou.

- **Diagnóstico medido.** App em Chromium a 390 e 360px, backend real sobre `req.dados` em memória,
  estudos criados pela API e os primitivos `urbi-*` reais do bundle público da instância de homologação.
  Onze issues abertas (1027 a 1037) e o índice (1038).
- **Causa-raiz do Avançado** (1027): `.layout` em coluna com `align-items: flex-start` fazia o
  `.conteudo` medir a maior tabela (até 4.708px) e ser cortado sem rolagem. Um `align-items: stretch`.
- **Demais consertos**: botões do cabeçalho direto no slot `actions` (1028); só a coluna Linha presa no
  Fluxo de Caixa e nos Cenários (1029); wrappers roláveis e cortes menores (1030, 1031);
  `responsivo="multiline"` em todas as `urbi-tabela` (1032); Proforma e sensibilidade em ≤599px (1033);
  Áreas e Produtos em bloco por linha, com cabeçalho na árvore de acessibilidade e papéis ARIA
  explícitos (1034); páginas do estudo numa barra de abas no celular, decisão do dono (1035); KPIs do
  Fluxo em duas colunas, cascata deitada e eixos legíveis (1036).
- **Rede de regressão** (1037): cada PR deixou casos de render em 390/360px, vermelhos sem o conserto;
  `scripts/celular/rodar.mjs` reproduz o smoke do app inteiro (manual, fora do CI — a fonte dos
  primitivos é o bundle de uma instância, sem versão fixada). Ao semear regiões monitoradas, ela achou a
  tabela de Regiões cortada em 390/360px, consertada no mesmo PR com wrapper rolável. Depois da fila:
  nenhum conteúdo cortado nas 42 rotas em 390 e 360px.
- **Revisão**: App do Codex em todos os PRs (seis P2 reais nos de produto — quatro no PR 1045, um no 1046, um no 1047 — e dois P1 e quatro P2 na ferramenta de smoke, no 1048; todos consertados); fan-out nativa (CLI do
  Codex ausente; instalação do Kimi negada pela política de permissão da sessão).
- **Fica para o dono**: release e conferência na Pinguim em celular; o `urbi-abas` usado só como barra
  (sem painéis) e a leitura por leitor de tela não foram verificados com o primitivo real; pedir à
  plataforma um nome acessível não visível em `urbi-input`/`urbi-select`.

## 2026-11-27 — Funding R16, fase 8: fechamento da rodada (issue 1013)

Oitava e última fase do arco da Rodada 16 (guarda-chuva: issue 1005). Sem código de produto, sem
`schema.json`, migração nem `versao`.

- **Registro.** `historico/rodada-16/planejamento.md`: pedido, decisões D1 a D14, as fases com o PR
  e o squash de cada uma, método (skill `orquestrar`, sessões de implementação e revisão separadas,
  merge pela coordenadora), tempos, motores de revisão, o que cada revisão achou e consertou, as
  sobras que viraram adendo, as decisões vetáveis da coordenadora, a conferência do estudo 82, as
  lacunas da plataforma, lições e o que fica para o dono.
- **`CLAUDE.md`.** A linha da Rodada 16 na tabela "Estado do backlog" e o título da seção.
- **Guias conferidos contra a tela** (`render()` e as `_render…` de `frontend/tela-funding.ts`,
  `frontend/funding-janela.ts`, `frontend/funding-cartao.ts`, `frontend/grafico-stack-capital.ts`):
  `docs/funding.md` ganhou o nome editável e o botão Salvar da aba Financiamento à produção, o resumo
  quando ligado, o gráfico "Alavancagem mês a mês" quando há liberação, o aviso para quem só lê, o Salvar
  alterações que só se habilita depois de mudar algo, o aviso de etapas no rodapé da janela, o
  aviso da Estrutura de capital quando o fluxo não é calculado e o ponto do texto de apoio sobre o
  tamanho das camadas;
  `docs/avancado.md` trocou o "interruptor Ativo" e a "página onde ela é editada" pela janela com
  etapas e citou a Estrutura de capital; `docs/formulas.md` estendeu a 4ª exceção à aba Estrutura de
  capital. Os demais guias que citam Funding seguem verdadeiros.
- **Na guarda-chuva:** a lista de verificação visual consolidada para o dono e os pedidos à
  plataforma, conferidos contra o SDK 93.
- **Fica para o dono:** release, instalação na instância de teste, lista visual e homologação; os
  pedidos à plataforma; o item 0.4 do Estado da Arte; o texto do `422 FINANCIAMENTO_FIXO`; a chave
  órfã no `localStorage`.

---

## 2026-11-27 — Funding R16, fase 7: liga/desliga do Financiamento à produção com interruptor, mais quatro sobras da janela (issue 1012)

Sétima fase do arco da Rodada 16 (guarda-chuva: issue 1005, decisão D6). Nada muda no motor, no
`schema.json`, nas migrações nem na `versao`; o servidor muda só no trecho do PATCH de funding.

- **Interruptor.** O cabeçalho da aba Financiamento à produção troca a caixa "Ativo" pelo
  `urbi-toggle`, usado pela tag (o SDK proíbe a app de importá-lo por subcaminho), com o estado em
  texto ao lado (Ligado / Desligado) e nome acessível por `.ariaLabel`. Grava `ativo` na hora, como
  antes; `checked`/`marcado` vêm por `live()`, então a recusa do servidor devolve o controle à
  posição gravada. Com o PATCH em curso o controle fica desabilitado e um segundo evento não dispara
  outro PATCH (`ligandoFinanciamento`). O leitor vê o controle desabilitado, e o handler também
  recusa sem `editavel`.
- **Queda.** Sem `urbi-toggle` registrado, a tela desenha a caixa de seleção "Ativo" de antes. A
  escolha é `controleLigaDesliga` (`frontend/funding-liga-desliga.ts`, pura, com o registro por
  parâmetro), feita uma vez por tela: o controle não troca de forma depois de desenhado.
- **Espelho de UI.** Entrada do `urbi-toggle` escrita à mão em
  `referencia/ui-urbiverso/primitivos.json` a partir do SDK 93 (`checked`, `disabled`,
  `ariaLabel` só como propriedade), com nota no `LEIA.md` (30 primitivos, 202 props).
- **Harness de render.** O stub do `urbi-toggle` emite `urbi-toggle:change` com o estado novo no
  `detail` (booleano, como o SDK declara) a partir de um `button` nativo com `role="switch"`;
  desabilitado, não emite. Não reproduz markup nem estilo reais (`COMPORTAMENTOS` em
  `scripts/render-check.mjs`). O caso `funding-fap-checkbox` virou `funding-fap-toggle` e mede as
  duas formas: desligar, religar, recusa, cliques seguidos, leitor, estudo sem a operação, queda, e
  a geometria do cabeçalho em 1280, 900 e 600 px nas variantes 0 e 1 do espelho.
- **Janela (adendo 1).** Quando a gravação termina com a janela aberta (recusa), o foco volta para o
  aviso do servidor (`role="alert"`, `tabindex="-1"`) ou, sem ele, para o primeiro campo da etapa.
- **Foco guardado (adendo 2).** `focarAlvo` é limpo no desenho em que o alvo deveria estar, ache ou
  não o elemento.
- **Servidor (adendos 3 e 4).** No PATCH, `tipo` fora dos quatro volta `400 CAMPO_INVALIDO` com a
  mensagem da criação (a regra de `tipo` de `validarCamposOperacao`, que roda logo depois, numa
  checagem só), e `TIPO_IMUTAVEL` fica só para tipo válido e
  diferente do gravado; espelho em `frontend/funding-validacao.ts` com paridade. Teste HTTP novo
  para "deixar de ser Financiamento à produção".
- **Guia.** `docs/funding.md`: o interruptor, a queda, o foco na recusa e o 400 do tipo malformado.
- **Pendente do dono:** conferir o interruptor na instância (o `urbi-toggle` registrado é fato da
  instância, não do SDK; sem ele aparece a caixa de seleção). O texto do `422 FINANCIAMENTO_FIXO`
  ainda fala em checkbox "Ativo"; ficou como observação no painel.

---

## 2026-11-27 — Funding R16, fase 6: remoção da aba Comparar estruturas (issue 1011)

Sexta fase do arco da Rodada 16 (guarda-chuva: issue 1005). A decisão D14 do dono manda apagar a
aba, não escondê-la: a aba Estrutura de capital fica no lugar dela. Só frontend e guia; nada muda no
motor, no `schema.json`, nas migrações, no backend nem na `versao`.

- **Barra de abas:** Operações · Financiamento à produção · Estrutura de capital. Saíram de
  `frontend/tela-funding.ts` a entrada `comparar` de `ABAS`, o ramo de `render()` que montava o
  painel, o import do painel e de `funding-alternativas.js`, `_simularEstrutura` e
  `_usarAlternativa`. O campo `config` fica: `_recalcular` (com rascunho) e `_simularJanela` o usam.
- **Arquivos apagados:** `frontend/funding-alternativas-painel.ts`, `frontend/funding-alternativas.ts`
  (sobravam nele só a comparação e as duas reexportações), `frontend/funding-alternativas.test.ts`,
  `frontend/render/casos/funding-comparar.ts` e `frontend/render/funding-comparar.render.test.ts`.
- **O que continua com teste, no lugar novo:** `indicadoresEstrutura` em
  `frontend/funding-estrutura.test.ts` (sai só o teste da reexportação); a validação espelhada do
  servidor em `frontend/funding-validacao.test.ts`, que deixa de importar a fábrica de operação da
  comparação e escreve a operação de equity literal.
- **Sem consumidor, saíram também** de `frontend/funding-validacao.ts`: `errosDoEstadoFinal` (a
  validação de um estado final inteiro, que só a gravação em lote da comparação chamava),
  `ROTULO_TIPO_ERRO` (só ela o lia) e `CAMPOS_OPERACAO_ESPELHO` (só o plano de "Usar esta" o lia),
  com os testes deles. A janela valida com `recusaDoPostComoServidor`, `recusaDoPatchComoServidor` e
  `errosRetornoPorModo`, que seguem com teste. A regra de que o Financiamento à produção desligado
  continua validado inteiro, antes provada só pela função apagada, ganhou teste próprio e casos de
  paridade com o servidor (`ativo: false` junto com campo inválido).
- **Travas:** `frontend/funding-abas.test.ts` exige exatamente as três abas e recusa `id: 'comparar'`
  e o painel na fonte; o caso de render `funding-abas` passa a medir a lista entregue ao `urbi-abas`,
  um `urbi-hospedeiro` por aba e a aba que abre na montagem (`operacoes`), em 1280, 900 e 600 px.
  A aba ativa é estado interno (não vai para a URL nem para o navegador), então ninguém reabre a
  tela numa aba que não existe.
- **Guia:** `docs/funding.md` fala em três abas, sem a seção da comparação; a frase da aba Operações
  sobre a ordem das operações ganha a mesma ressalva do empate de antecipações que a seção da aba
  Estrutura de capital já tinha.
- As alternativas que cada navegador guardou (`localStorage`, chave `viab:funding-alternativas:<id>`)
  deixam de aparecer; o PR não grava nem apaga nada no navegador.

---

## 2026-11-27 — Funding R16, fase 5: aba Estrutura de capital — totais, torre por senioridade e tabela da sequência (issue 1010)

Quinta fase do arco da Rodada 16 (guarda-chuva: issue 1005). Só frontend; nada muda no motor, no
`schema.json`, nas migrações, no backend nem na `versao`.

- **Aba nova.** `estrutura` entra em `ABAS` de `frontend/tela-funding.ts` depois do Financiamento à
  produção (Operações · Financiamento à produção · Estrutura de capital · Comparar estruturas), com
  render próprio (`_renderAbaEstrutura`), desenhado só quando a aba está ativa. Só leitura: quem não
  edita vê a aba inteira. Quatro totais, a torre, a tabela da sequência (`urbi-tabela`) e o texto de
  apoio (a D9 na mesma nota da frase de que o app paga todo terceiro pelo contrato).
- **Mesmos números dos cartões.** A aba não simula: lê a `sequencia` que `_recalcular` já calcula e o
  `funding` da estrutura completa, mais o fluxo com que a sequência foi calculada
  (`calcDaSequencia`, para os usos totais não misturarem duas versões do projeto). Os textos saem de
  `frontend/funding-estrutura-dados.ts` (`dadosDaEstrutura`, puro), que usa os formatadores do
  cartão — `valorEmReais` e `valorPercentual`, agora exportados de `funding-cartao-dados.ts` — e
  por isso a tabela repete o "depois" de cada cartão letra por letra. As camadas, a do
  incorporador e os totais saem da mesma simulação, o `funding` da estrutura completa
  (`indicadoresEstrutura`); a última linha da tabela é o "depois" do último passo. Os dois só
  divergem no empate de duas antecipações com o mesmo `inicio_mes` e a mesma `ordem` (achado do App
  do Codex na revisão), e o teste cobre esse caso.
- **Rótulo de nível** (adendo da coordenadora): `rotuloNivelCamada` em `frontend/funding-estrutura.ts`,
  puro, a partir do `tipo` e, no equity, do `modo_retorno` da operação achada pelo `id`. A camada da
  fase 1 não mudou de formato. Cor do incorporador: o quinto N (`COR_DO_INCORPORADOR` em
  `funding-cores.ts`).
- **Torre** `viab-grafico-stack-capital` (`frontend/grafico-stack-capital.ts`), componente próprio
  com só tokens: preenchimento por `color-mix` da cor da categoria com `--cor-superficie-elevada` a
  28%, borda esquerda na cor pura, texto em `--cor-texto`/`--cor-texto-forte`. DOM na ordem de
  senioridade (o leitor de tela lê na ordem da tabela), base embaixo por `column-reverse`; cada
  camada `role="listitem"` com nome acessível (nome, nível, valor exato, %). Camada de valor zero
  fora do desenho; sem nenhuma, "Nenhuma camada com valor.". Geometria pura em
  `frontend/stack-capital-desenho.ts` (`alturasDasCamadas`: proporcional, piso de 28 px só para quem
  ficaria abaixo dele, torre cresce se o piso de todas não couber; uma linha abaixo de 46 px).
- **Testes.** `frontend/funding-estrutura-aba.test.ts` (rótulo por tipo, dados da aba contra o
  núcleo, mesmas strings do cartão, geometria, pureza, fiação na fonte); render em
  `frontend/render/funding-estrutura.render.test.ts` com três casos (`grafico-stack-capital`,
  `grafico-stack-capital-vazio`, `funding-estrutura`) e a sonda `casos/medir-stack.ts` (geometria e
  contraste WCAG por variante de tema). Inventários: `funding-milhoes.test.ts` ganha
  `grafico-stack-capital.ts` (1 chamada); `funding-abas.test.ts` trava a ordem das quatro abas.
- **Documentação.** `docs/funding.md` ganha a seção da aba; `CLAUDE.md` atualiza a frase do
  inventário de `fmtR$Mi` e o endereço do aviso regulatório, e `render/casos/ind-funding.ts` o de
  `_renderIndicadores` — os dois que este diff deslocou.

## 2026-11-27 — Funding R16, fase 4: janela com etapas para criar e editar operação; tipo travado no servidor (issue 1009)

Quarta fase do arco da Rodada 16 (guarda-chuva: issue 1005). Frontend e uma regra de servidor; nada
muda no motor, no `schema.json`, nas migrações nem na `versao`.

- **Janela de operação.** `viab-funding-janela` (`frontend/funding-janela.ts`) num `urbi-modal`
  (`maxWidth="980px"`, `closeOnBackdrop` falso): nome no topo, trilho de etapas em `urbi-nav`
  (`descricao` com o resumo da etapa, `indicador: 'alerta'` na etapa com erro), campos da etapa no
  centro, "Resumo" com quatro KPIs do tipo e "Prévia do fluxo" à direita; Cancelar e Criar operação
  (Salvar alterações) no rodapé. As colunas empilham abaixo de 1000 px de tela. A janela não grava:
  entrega o corpo do POST, ou o PATCH só com os campos alterados, por `viab:janela-confirmar`, e a
  tela grava (`_confirmarJanela`); recusa do servidor volta por `erroServidor` e a janela fica aberta.
- **Dados puros da janela** em `frontend/funding-janela-dados.ts`: as etapas por tipo (só os campos
  que o formulário da página tinha), os padrões de criação, `corpoDeCriacao` (antecipação sem `valor`;
  âncora do Cronograma sem `inicio_mes`), `patchDaEdicao` (nunca `tipo`), `errosDaJanela` (a recusa na
  etapa dona do campo, com o rótulo da janela), `resumoDaJanela`, `serieDoGrafico` e
  `termosDaOperacao` (a página em leitura).
- **Prévia.** A janela recalcula em `willUpdate` com `simular`, que a tela lhe passa
  (`_simularJanela`): refaz o fluxo-base com as operações em rascunho e roda o funding e a
  `sequenciaDeEstrutura`. Na criação a operação entra sem `id` (última do tipo); na edição, com
  `id` e `ordem`. O mês da âncora é o de `operacaoComRascunho`.
- **Gráfico da operação.** `viab-funding-grafico-operacao` (`frontend/funding-grafico-operacao.ts`):
  entradas, saídas e saldo (devedor na dívida, acumulado nos demais), SVG com tokens. O mesmo
  componente na prévia da janela e na página.
- **Página da operação em leitura.** Termos por etapa, os indicadores de sempre, o gráfico, setas,
  Editar e Remover. Saíram da tela o formulário inline de dívida, equity e antecipação, o modal de
  escolha de tipo e `_adicionar`; `draft`, `_set` e `_salvar` ficam para o Financiamento à produção.
- **Validação.** O espelho das regras do servidor saiu de `funding-alternativas.ts` para
  `frontend/funding-validacao.ts`, com `errosDoEstadoFinal` sobre `OperacaoFunding[]`,
  `recusaDoPatchComoServidor`, `trocaDeTipoComoServidor`, `errosRetornoPorModo` e `recusaDoNome`.
  `funding-alternativas.ts` reexporta o que a aba Comparar estruturas usa e mantém
  `errosDoEstadoFinal(alt)`, que tira as operações `__fora` e delega. Os testes de paridade e de
  `errosDoEstadoFinal` mudaram junto para `funding-validacao.test.ts`.
- **Servidor.** `trocaDeTipoBloqueada` (pura, em `backend/rotas/funding.ts`): o PATCH que troca o
  `tipo` volta 422 `TIPO_IMUTAVEL`, logo depois da coerção e antes de `validarCamposOperacao`; o
  mesmo `tipo` reenviado passa. Teste unitário e teste HTTP contra Express real
  (`backend/rotas/funding-tipo-imutavel-rota.test.ts`).
- **Foco.** Ao abrir, o seletor de tipo (criação) ou o nome (edição); ao fechar, o botão de origem;
  depois de remover, o primeiro cartão ou "Nova operação". Esc e o fechar do modal perguntam por
  `urbiVerso.confirmar` quando há alteração (o tipo do método entrou em `viabilidade-api.ts`).
- **Pontos herdados da revisão da fase 3.** Cartão sem o "—" riscado quando só o "antes" falta; raio
  do cartão pelo token `--raio-md`; caso de render do cartão de antecipação sem lastro.
- **Testes.** Novos: `funding-janela-dados.test.ts`, `funding-validacao.test.ts`, os casos de render
  `funding-janela` e `funding-cartao-sem-lastro`, e o teste HTTP. Reescritos no lugar novo:
  `funding-ancora-rascunho` (a âncora trocada na janela de edição, com o mesmo oráculo
  independente), `funding-pagina-operacao` (página em leitura, "Nova operação" abre a janela) e
  `funding-antecipacao` (os seis termos em leitura no lugar dos seis campos). `ind-funding` perdeu
  as declarações de `urbi-select` e `urbi-input`, que ficaram ociosas.
- **Endereços.** O diff deslocou `tela-funding.ts`: corrigidas as citações de `casos/ind-funding.ts`
  (`_renderIndicadores`) e do `CLAUDE.md` (o aviso regulatório).
- **Fica registrado.** O `urbi-modal` do stub de render não implementa foco nem Esc, e o pacote de
  UI não vem no bundle do SDK: não deu para medir se o modal real prende o Tab dentro da janela.
  Lacuna da plataforma, sem armadilha de foco própria. O nome vazio é recusado pela tela também na
  edição, mais estrito que o PATCH do servidor, de propósito. A pendência do `valor` da antecipação
  (Q12 do issue 858) segue só em parte: a tela não o manda, o servidor ainda grava 0 por padrão.

---

## 2026-11-26 — Funding R16, fase 3: aba Operações em cartões e página da operação (issue 1008)

Terceira fase do arco da Rodada 16 (guarda-chuva: issue 1005). Só frontend; nada muda no servidor,
no motor, no `schema.json` nem na `versao`.

- **Abas.** Saem Dívida, Equity e Antecipação; ficam Operações, Financiamento à produção e Comparar
  estruturas (esta sai na fase 6). `ABAS` perdeu o campo `tipo` e `render()` não despacha mais por
  tipo. Saíram a tabela compilada (`_colunasOperacoes`, `_rotuloInicio`), `_renderAbaTipo`,
  `_opAtiva` e `opAtivaPorTipo`.
- **Cartões.** `viab-funding-cartao` (`frontend/funding-cartao.ts`) só desenha; o conteúdo sai de
  `dadosDoCartao` (`frontend/funding-cartao-dados.ts`, puro): badge com a cor do tipo, quatro termos,
  "Leitura da operação" e quatro KPIs, com TIR alavancada e exposição máxima em "antes → depois".
  `operacoesDeCartao` filtra os três tipos de cartão e ordena por senioridade. A operação do cartão
  é a mesclada com o rascunho (`operacaoComRascunho`), a mesma de `_recalcular`.
- **Cores.** `frontend/funding-cores.ts`: uma tabela tipo → N para os quatro tipos; o badge usa
  `variante_N` e o CSS, `corCategorica(N − 1)`.
- **Sequência.** `_recalcular` calcula `sequenciaDeEstrutura` e a guarda em `@state`; cada passo
  roda `fundingDoEstudo` sobre o mesmo `calc` do recálculo, sem refazer o fluxo por passo.
- **Leitura.** `leituraDaOperacao` passou a receber o formatador de mês (obrigatório); o cartão passa
  `rotuloMesRelativo`, e as frases dizem "a partir de jan/27" em vez de "a partir do mês 1".
- **Página da operação.** Estado interno `opAbertaId`; `urbi-botao-voltar texto="Operações"`, sem
  `href` nem `auto-voltar`; o conteúdo é o `_renderOperacao` de hoje. Remover a aberta, ou abrir uma
  que deixou de existir, volta à lista. O foco volta ao cartão de origem.
- **Nova operação.** `urbi-modal` com um botão por tipo; cria por `_adicionar` e abre a página. Não
  usa `urbiVerso.formulario()` (teste de fonte).
- **Espelho de UI.** A prop `texto` do `urbi-botao-voltar` entrou à mão em
  `referencia/ui-urbiverso/primitivos.json`, lida do SDK fixado (`93.0.0`), com nota no `LEIA.md` —
  o mesmo precedente do `urbi-prosa`. Sem ela, o guard de props reprovava o atributo.
- **Guias.** `docs/funding.md` reescrito no que mudou; `docs/formulas.md` e `docs/modelo-de-dados.md`
  passam a dizer quatro exceções de exibição; uma frase em `docs/avancado.md`.
- **Testes.** Novos: `funding-cartao-dados.test.ts` e o caso de render `funding-pagina-operacao`.
  Reescritos no lugar novo: a partição de `funding-abas.test.ts`, os casos `funding-abas` e
  `funding-sub-abas`; `funding-antecipacao`, `ind-funding` e `funding-ancora-rascunho` abrem a página
  pelo clique no cartão. Inventários: `fmtPctEntrada` passa de `tela-funding.ts` (3, tabela) para
  `funding-cartao-dados.ts` (4, termos); `fmtR$Mi` ganha o primeiro consumidor.
- **Endereços.** O diff deslocou `tela-funding.ts`; foram corrigidas as citações em
  `tela-resumo.ts`, `tela-fluxo-ver.ts`, `tela-cenarios.ts`, `scripts/conferir-estudo.ts`,
  `casos/ind-funding.ts` e `CLAUDE.md` (o aviso regulatório). Várias já não apontavam para o símbolo
  antes deste PR.
- **Revisão, rodada 1.** O App do Codex achou que mover uma operação pelas setas (`_mover`) gravava
  a ordem nova sem recalcular: os cartões trocavam de lugar com o "antes → depois" da ordem antiga.
  `_mover` passou a chamar `_recalcular` logo depois de aplicar a ordem. De passagem, abrir a página
  da operação passou a pôr o foco nela (o cartão focado sai da tela, e o foco caía no corpo do
  documento). O caso `funding-pagina-operacao` cobre os dois, e cada um fica vermelho se a linha
  sair.

---

## 2026-11-26 — Funding R16, fase 2: mês da âncora do cronograma calculado no navegador (issue 1007)

Segunda fase do arco da Rodada 16 (guarda-chuva: issue 1005). Só frontend; nada muda no servidor,
no `schema.json` nem na `versao`.

- **`mesDaAncora` e `operacaoComRascunho`** em `frontend/fluxo-shared.ts`: o primeiro é o mesmo
  contrato de `ancorarLinhaCusto` restrito ao mês (`customizado`, evento ausente e cronograma vazio
  devolvem `null`); o segundo monta a operação que a prévia simula — gravada + rascunho, com o mês
  derivado quando há rascunho (qualquer campo) e não há `fase_ancora_id`, porque `resolverInicio`
  rederiva o mês em **todo** PATCH, com a âncora gravada quando o corpo não a traz. A primeira
  versão derivava só quando o rascunho tocava `cronograma_evento`, e um rascunho que mudasse só o
  valor de uma operação com mês defasado mostrava um mês e gravava outro (achado do App do Codex
  na revisão).
- **`tela-funding.ts`**: `_recalcular` usa `operacaoComRascunho`; o "Início derivado" de
  `_renderAncora` mostra o mês que a simulação usa (`_mesSimulado`). O PATCH não mudou.
  Com rascunho, `_recalcular` também refaz o fluxo-base com as operações efetivas (a montagem de
  `_simularEstrutura`): o horizonte de `this.calc` vem das operações gravadas, e uma dívida movida
  para mais tarde tinha as parcelas truncadas na prévia e mudava de número ao salvar (achado do App
  do Codex na rodada 2 da revisão; o defeito já existia na `main` para o mês digitado e o prazo).
- **Paridade com o servidor** em `backend/rotas/funding-ancora-paridade.test.ts` (cinco eventos,
  `customizado` e um desconhecido, com e sem pré-lançamento e num cronograma deslocado); a função
  sozinha em `frontend/funding-ancora-rascunho.test.ts`.
- **Ligação** no caso de render `funding-ancora-rascunho`: operação gravada em `obra` com mês
  defasado, rascunho troca para `lancamento`; exige o mês novo e o painel do investidor igual ao de
  uma tela com a operação já gravada no mês novo, com o fluxo-base que `_carregar` montaria; depois
  do Salvar, o mês exibido é o gravado. A dívida amortiza em 64 meses para o aporte no mês novo
  esticar o horizonte (73 → 77), e o caso exige esse estiramento. Medido: trocar a chamada em
  `_recalcular` pela mescla antiga deixa o caso vermelho no painel; não refazer o fluxo-base também;
  trocar a de `_mesSimulado` deixa vermelho no texto do mês.
- **Observação fora do escopo** (já no painel): o servidor não reancora operações de funding quando
  o Cronograma muda; por isso a operação sem rascunho segue com o mês gravado.
- Dois endereços `arquivo:linha` (`casos/ind-funding.ts` e `referencia/padrao-incorporacao.md`)
  tiveram o número de linha corrigido: as linhas que este PR acrescenta a `tela-funding.ts` e a
  `fluxo-shared.ts` deslocaram os símbolos citados, e o guard de endereços acusou.

## 2026-11-26 — Funding R16, fase 1: núcleo de cálculo da Estrutura de capital (issue 1006)

Primeira fase do arco da Rodada 16 (guarda-chuva: issue 1005). Nenhuma tela muda; o módulo novo não
tem consumidor ainda — as fases dos cartões, da janela e da aba Estrutura de capital o ligam.

- **Módulo puro `frontend/funding-estrutura.ts`** (sem lit, sem DOM, sem simular o motor): ordem de
  senioridade (Financiamento à produção → dívida → antecipação → equity; tipo desconhecido depois do
  equity; desempate por `ordem` e `id`; rascunho sem `id` por último no tipo), a sequência "antes →
  depois" com `simular` injetado, os KPIs do cartão por tipo (em pontos percentuais; `null` sem base,
  nunca zero), o maior saldo devedor, as camadas do stack (a do Financiamento à produção vem da
  estrutura completa, não do passo dele sozinho), os totais, o rótulo de preferência do equity e a
  "Leitura da operação" por regras, com os limiares em constantes testadas na fronteira.
- **`indicadoresEstrutura` mudou de casa**: está no módulo novo, e `funding-alternativas.ts` o
  reexporta até a tela deixar de importá-lo de lá. Os testes antigos continuam passando pela
  reexportação; o módulo novo tem a cópia deles.
- **Conferido no motor real**: reaproveitar o fluxo da estrutura completa e recalcular o fluxo para
  cada prefixo dão os mesmos indicadores (fixture com os quatro tipos).
- **`fmtR$Mi`** em `viab-format.ts` (`R$ 20,1 mi`; não finito sai `—`), quarta exceção de exibição
  ao C7, descrita no `CLAUDE.md` e travada por `frontend/funding-milhoes.test.ts` com zero
  consumidores. O guia `docs/formulas.md` só muda quando uma tela passar a usá-lo.
- **`scripts/conferir-estudo.ts`** imprime, depois do bloco FUNDING, a sequência, as camadas, os
  totais e os KPIs por operação; o diff do arquivo só acrescenta linhas.

## 2026-11-26 — Receitas do Avançado: janela Pós-chaves volta a ser fixa em 12 meses (issue 998)

Pedido direto do autor: retirar o campo "Janela Pós-chaves" do modal de Absorção e de qualquer
fórmula. Decisão na mesma conversa: o atalho "À vista, mês único" sai junto (só existia gravando
janela = 1).

- **Motor.** `mesesPosChaves` e `POS_CHAVES_MESES_MIN` foram removidos; `faixasAbsorcao` e
  `periodoAbsorcao` perderam o parâmetro de janela e usam `APOS_CHAVES_MESES` (12).
  `pos_chaves_meses` gravado em estudo antigo é ignorado pelo motor.
- **Backend.** `validarAbsorcao` não valida mais o campo (nem recusa: é ignorado).
- **Tela.** O modal perde a linha da janela e o atalho; `ehMesUnico`/`alternarMesUnico` saíram, e
  aplicar o modal descarta a chave morta do JSON.
- **Efeito em dados.** Estudo que tinha mês único (janela 1) ou janela ≠ 12 passa a ser calculado
  com 12 meses; sem migração (o JSON é livre e a `versao` não muda).
- **Render.** O caso `modal-absorcao-janela` saiu; `modal-absorcao` agora mede a ausência do campo e
  do atalho.
- Guias `docs/avancado.md` e `docs/modelo-de-dados.md` atualizados; a nota da #798 em
  `referencia/padrao-incorporacao.md` ganhou a superação.

## 2026-11-24 — Velocidade de vendas nos formulários do Avançado (issue 981)

- A seção Cenários dos dois formulários Avançado (Incorporação e Loteamento) ganhou o campo
  "Velocidade de vendas", em %, na faixa que a API aceita (−90% a +500%). O importador o envia no
  `POST` de cenário (0 quando vazio) e, na releitura, confere preço, custo de obra e velocidade de
  cada cenário pedido contra o gravado de mesmo nome (cenário sem par é divergência) — antes
  conferia só a quantidade. A validação, antes de escrever, recusa velocidade fora da faixa.
- Os exemplos preenchidos passam a usar vendas +20% no otimista e −20% no pessimista. Os
  formulários e exemplos do Preliminar não mudaram (não têm cenários salvos).

## 2026-11-24 — Velocidade de vendas nos cenários: o benchmark (fatia 3 de 3, fecha a issue 971)

- Benchmark padrão de sensibilidade `velocidade` (±15%), nos dois tipos, numa lista própria
  (`CAMPOS_SENSIBILIDADE_CENARIOS`): a das variáveis da Proforma do Preliminar fica como estava.
- A tela de benchmarks o mostra na seção de sensibilidade, como "Velocidade de vendas"; os
  medidores o descartam com o motivo de sensibilidade.
- Instância que já tinha benchmarks: o auto-semear só rodava com a lista vazia, então `velocidade`
  nunca nasceria (achado P2 do App do Codex). A tela passa a semear SÓ `velocidade` quando ele
  falta (`semeaduraNecessaria`), e `POST /benchmarks/semear` aceita `{ campos }` para isso — semear
  tudo traria de volta indicador padrão apagado. Só na primeira carga da tela (achado seguinte do
  App): a recarga depois de Remover não desfaz a remoção; na próxima abertura, ele volta com ±15%.
- Teste existente alterado: as contagens de `benchmarksPadrao` (10 → 11 no Loteamento, 9 → 10 na
  Incorporação), consequência do indicador novo aprovado pelo dono.

## 2026-11-24 — Velocidade de vendas nos cenários: banco, API e tela (fatia 2 de 3)

- `avancado_cenarios.velocidade_vendas_pct` (decimal(6,2), padrão 0), sem migração e sem mudar a
  `versao`, pela regra do repositório. A API grava o campo (POST com 0 de padrão, PATCH) e recusa
  fora de −90% a +500% com `400 VELOCIDADE_VENDAS_INVALIDA`; a duplicação de estudo o copia pela
  mesma lista de campos. O motor aceita a mesma faixa (`VELOCIDADE_VENDAS_MIN`/`_MAX`).
- Tela Cenários: terceiro controle (faixa do benchmark `velocidade`, ±15% sem ele, limitada à faixa
  aceita), coluna Velocidade na tabela e no diálogo dos três cenários (o otimista acelera, o
  pessimista desacelera), eixo fixo do gráfico pelos 8 cantos das três alavancas.
- Testes existentes alterados, por consequência do desenho aprovado pelo dono: as chamadas de
  `cenariosPadrao` ganharam a faixa de velocidade, e as expectativas dos casos de render ganharam a
  coluna Velocidade.

## 2026-11-24 — Velocidade de vendas nos cenários: o motor (fatia 1 de 3)

- Definição do dono (opção B): velocidade +v vende `(1 + v)` vezes mais por mês, e o prazo de vendas
  vira `prazo ÷ (1 + v)`, mantendo a forma da curva e o mês da primeira venda. `v > −100%`.
- `curvaComVelocidade` (`frontend/fluxo-shared.ts`) reamostra o trecho ativo da curva mensal
  (da primeira à última venda) pelo acumulado linear dentro do mês; o último mês fecha com o resto.
  `aplicarCenario` a aplica a cada linha de receita quando `velocidadeVendasPct ≠ 0`; com 0 a linha
  é a mesma, sem trocar a referência da curva.
- A janela de vendas da curva de cenário (marca `janelaLivre`, só em memória) vai do início de
  sempre até a ÚLTIMA venda (`janelaVendasDaCurva`), em `absorcaoMensal` e no horizonte de recebíveis
  (`ultimoMesRecebivelLinha`). Medido sem isso: −50% descartava metade das vendas.
- Sem tela nem schema nesta fatia: o campo só chega à tela na fatia 2. Ver a issue 971.

## 2026-11-24 — Criar um Avançado a partir de um Preliminar: o botão e o relatório na tela (fatia 3 de 4)

- Entrega: botão **Criar estudo Avançado a partir deste** no cabeçalho do estudo (`frontend/tela-estudo.ts`),
  visível só num estudo que não é Avançado e a que o usuário pode editar (`podeCriarAvancado`, em
  `frontend/relatorio-derivacao.ts`). Abre um `urbi-modal` de confirmação (o que vai, o que fica a
  completar, o Preliminar não muda, a área aberta como referência), com carregando e erro da API num
  `urbi-banner` de erro. Ao criar, navega para o estudo novo e mostra o relatório (alertas primeiro,
  botão para fechar); recarregar a página não o mostra, e o aviso diz que ele não volta à tela (o texto fica gravado
  no campo `notas` do estudo, lido só pela API). Com Premissas não salvas, o modal avisa e o Criar fica
  desabilitado (`podeConfirmarCriacao`), porque a rota deriva do estudo gravado.
- Cliente: `derivarAvancado` em `frontend/viabilidade-api.ts` (a contagem de funções do wrapper em
  `frontend/api-caminho-relativo.test.ts` subiu de 82 para 83, depois de as asserções de caminho passarem).
- Testes: `frontend/relatorio-derivacao.test.ts` (módulo, regra do botão e fiação lida do fonte) e quatro
  casos de render em Chromium (`frontend/render/estudo-derivar-avancado.render.test.ts`): botão para o
  editor, sem botão para o leitor, modal e relatório. Guia: `docs/preliminar.md` e `docs/README.md`.
- As quatro fatias da issue estão entregues. **Falta:** o teste do dono na instância Pinguim.
## 2026-11-24 — O tipo do estudo não muda mais depois de criado (fatia 4 de 4 da issue 833)

- Decisão do dono (24/11): `PATCH /estudos/:id` recusa com `422 TIPO_TRAVADO` um `tipo_empreendimento`
  diferente do gravado, em qualquer status; o mesmo valor segue aceito (e ignorado, como `nivel_analise`).
  Saíram a conversão de produtos na troca, a limpeza da permuta financeira não residencial e
  `areasParaTrocarDeTipo`. A tela não oferecia a troca (o seletor de tipo só existe no formulário de criar).
- Testes alterados e removidos conforme a autorização, listados no PR.

## 2026-11-24 — Cenários do Avançado: otimista, base e pessimista com um clique

- Botão **Gerar otimista, base e pessimista** na aba Cenários do Avançado (só para quem escreve).
  Abre um diálogo com os três pré-preenchidos pelas faixas dos benchmarks de sensibilidade de preço
  e de custo de obra (±15% sem benchmark): otimista = preço no limite de alta e obra no de queda;
  base = 0 e 0; pessimista = o contrário. Os valores são editáveis antes de salvar, e os três são
  gravados pelo mesmo `POST` do Salvar, como cenários comuns.
- A tabela de cenários salvos passa a comparar seis indicadores contra o real: VGV, Resultado e
  Margem (novos) e VPL, TIR e Exposição máxima (já existiam). Margem = Resultado ÷ VGV, a mesma
  leitura de caixa do Resumo.
- Funções puras em `frontend/cenarios-padrao.ts` (`faixaDoBenchmark`, que passou a ser a única régua
  das faixas, `cenariosPadrao` e `indicadoresCenario`); teste de que o Base reproduz o estudo nos
  seis indicadores; dois casos de render (quem escreve e quem não escreve).
- Recorte decidido pelo dono: a velocidade de vendas como terceira alavanca fica fora (exigiria
  coluna nova no `schema.json`) e virou a issue 971. Sem schema, migração nem `versao`.

## 2026-11-24 — Criar um Avançado a partir de um Preliminar: planejador e rota (fatia 2 de 4)

- Entrega: `POST /estudos/:id/derivar-avancado` (`backend/rotas/derivar-avancado.ts`). A função pura
  `planejarDerivacao` monta o estudo Avançado novo, as tipologias, o grupo de receita, as alocações, as
  linhas de custo e o relatório a partir do valor efetivo do Preliminar (`calcularProforma`, uma só
  vez); `executarDerivacao` grava tudo numa transação, na ordem das dependências, e vincula o criador
  como editor. Inscrição em eventos e evento `estudo_criado` saem depois do commit. O Preliminar não é
  alterado.
- A conferência do VGV bruto fecha ao centavo: a diferença entre o Avançado e o Preliminar é só
  `diferencaQuantizacao` (arredondamento das áreas), que, quando não é zero, vira item do relatório
  (nunca um "igual" que não é). Percentuais cuja base própria do Avançado dá outro valor também são
  declarados, com os dois valores.
- Testes em `backend/rotas/derivar-avancado.test.ts`: o plano item a item, a equivalência com
  `calcularFluxo`, a reconciliação de camadas, o executor com dados em memória, a rota de ponta a ponta
  com um dublê que valida tipo, enum e coluna como o shell, e a fiação da rota. Documentação em
  `docs/avancado.md` e `docs/modelo-de-dados.md`.
- **Falta:** a fatia 3 (botão e tela do Preliminar, e `docs/preliminar.md`) e a fatia 4 (remoção da
  troca de tipo). A conferência na instância Pinguim — criar um Avançado de um Preliminar real e
  comparar o relatório com os números — fica para depois da tela.
## 2026-11-23 — Preliminar × Avançado: as bases equivalentes (fecha a issue 841, 5 fatias)

- Decisão do dono: igualar as bases dos dois níveis (quadro de bases, mais A-a, B-a, C-a). Cinco PRs:
  fatia 1 (PR 964) `% do VGV` e corretagem sobre o VGV vendável no Avançado; fatia 2 (PR 962)
  migração 043 que anula o R$ canônico das linhas `pct_vgv`, `versao` 0.1.42; fatia 3 (PR 963)
  Projetos em `% do VGV` no Avançado; fatia 4 (PR 965) permuta física por produto do catálogo no
  Preliminar (`unidades_permutadas`); fatia 5 (esta) a seção Preliminar × Avançado em
  `docs/formulas.md`.
- Diferença medida na Pinguim (só leitura, pares 38×40 e 39×41): Avançado de Incorporação resultado
  R$ 60.830.818 → 61.072.010; Avançado de Loteamento R$ 104.926.930 → 106.558.180 (marketing
  4.650.000 → 4.200.000; corretagem 10.500.000 nos dois). Preliminar de Loteamento VGV 209.250.000 →
  210.000.000 (+R$ 573.900 de resultado); Preliminar de Incorporação +R$ 75.285. Resíduo de R$ 1.641
  no VGV bruto da Incorporação fica fora, para issue própria.
- **Ordem de merge:** 964 e 962 juntos (só juntos todo estudo muda de número de uma vez), depois 963,
  965 e esta, que descreve o comportamento das outras quatro.
- **Pendências do dono:** (a) a pergunta obsoleta "Corretagem incide sobre a permuta física" ainda
  está no gerador de formulários (`scripts/formularios/gerar_formularios.py`); fica para depois do PR
  963 por conflito nos `.xlsx`. (b) O preço médio por unidade no cenário estressado com fator de
  permuta (observação do PR 965). (c) A coluna nova do PR 965 entra sem bump de `versao`, pela regra
  do repositório, e a doc do SDK manda bumpar: divergência a decidir.
## 2026-11-23 — Permuta por produto: rodada de observações da revisão

- A API recusa (400) `unidades_permutadas > 0` quando a `unidades` efetiva, do corpo ou da linha
  gravada, é nula, negativa, fracionária ou ilegível: o teto agora é fail-closed, e não só quando
  `unidades` chega válida. Sem permuta, a coerção numérica segue decidindo.
- A regra de corte das permutadas no teto das unidades saiu do método da tela para função pura
  exportada (`dadosEdicaoUnidadesPermutadas`), e um caso de render novo edita as duas colunas pelos
  eventos do primitivo e lê o corpo dos PATCH: reverter o handler de Unidades ou o de Permutadas
  deixava a suíte verde antes e agora a derruba.
- Comentários corrigidos: endereço de `_editarCustoUnidade`/`_valorUnidade`, "Nove colunas" e o
  cancelamento de `unidades` no preço médio, que vale só no modo por área.

## 2026-11-23 — Permuta física por produto do catálogo (Preliminar)

- Quadro da base comum, tema 2, decisão do dono: a permuta física do Preliminar passa a poder ser
  declarada por produto, como o Avançado faz com as unidades reservadas de cada tipologia. Coluna
  nova `preliminar_produtos.unidades_permutadas` (inteiro, padrão 0), sem migração (não há dado a
  transformar) e sem bump da `versao`, pela regra do repositório.
- Motor (`calcularProforma`): se algum produto de uma categoria tem unidades permutadas, a permuta
  daquela categoria vem do catálogo (m² = Σ unidades × área; VGV = Σ unidades × área × preço do
  produto, sobre o catálogo já estressado) e os campos por área dela são ignorados. Sem nenhum
  produto permutado, o caminho por área é o de antes. O cap por categoria, o `moeda` e as
  identidades por categoria seguem. Regra pura em `frontend/permuta-produtos.ts`, lida também pela
  aba Permutas, que desabilita os campos por área da categoria por produto e diz onde editar.
- Preço médio por unidade desconta as unidades permutadas só no modo por produto; o memo
  `valorPermutaFisica` é a soma do VGV efetivo das categorias quando alguma é por produto.
- Backend: `unidades_permutadas` validado (inteiro 0 ≤ x ≤ unidades, fail-closed; `400
  UNIDADES_PERMUTADAS_INVALIDAS`) e copiado na duplicação do estudo, que herda a coluna de `CAMPOS`.
  Dois testes existentes que fixavam a lista de colunas foram atualizados com autorização do dono.
- Tela: coluna "Unidades permutadas" em `colunasProduto`. Dois casos de render: a coluna, e o estado
  desabilitado da aba Permutas.
- Medido na Pinguim (só leitura), Preliminar com a permuta equivalente à do Avançado par: o 39 vai de
  VGV 209.250.000 para 210.000.000 e resultado +573.900; o 38, de VGV 139.704.323 para 139.797.039
  e resultado +75.285.
## 2026-11-23 — Projetos do Avançado aceita % do VGV (fatia 3 de 5 das bases Preliminar × Avançado)

- A linha de custo Projetos do Avançado passa a oferecer a unidade `% VGV`, além de R$, R$/m² priv
  e % Construção. O servidor já aceitava a unidade em toda categoria; só o mapa de unidades por
  categoria da tela (`UNIDADES_CAT`) a escondia. A conversão da badge e o motor
  (`resolverCustoTotal`) já eram genéricos, então nada mais mudou. A base de `pct_vgv` não é
  tocada aqui.
- Teste existente alterado com autorização do dono: `custos-bases-pct.render.test.ts` travava as
  badges de Projetos sem `% VGV`; a lista passa a incluí-lo.
- Caso de render novo `custos-projetos-pct-vgv`: badge `% VGV` na tela, R$ da coluna Resultado e
  base da conversão. Tirar `pct_vgv` da lista de Projetos deixa o caso vermelho.
- Diferença medida: R$ 0 nos estudos lidos na Pinguim (21, 22, 40 e 41): nenhuma linha de Projetos
  do Avançado está em `pct_vgv`. A rota de custos fixa `por_pagina: 500`, então a leitura não perdeu linhas.
- Os formulários de `referencia/formularios/` e seus dois scripts (gerador e importador) espelham a
  tabela de unidades da tela: Projetos passa a aceitar `pct_vgv` nos dois mapas, a nota e o rótulo
  de "Cada 1% do VGV" deixam de dizer que Projetos não aceita. Os dois formulários Avançado foram
  regerados pelo gerador (conteúdo das células conferido contra o gerador anterior: só as
  validações de unidade e a nota mudam); os Preliminares não mudam.
- Guia `docs/avancado.md` cita `% do VGV` em Projetos.
## 2026-11-23 — Base do % do VGV no Avançado, fatia 2 de 5: migração recalcula o R$ congelado

- Decisão do dono: nas linhas de custo do Avançado em `% do VGV`, o R$ canônico congelado é
  recalculado sobre a base nova (VGV vendável, que a fatia 1 põe no motor). Mecanismo: a migração
  `043_pct_vgv_recalcula_base_vendavel.js` anula `orcamento_valor_canonico` só das linhas
  `pct_vgv`; sem canônico, o motor resolve pelo percentual gravado em `orcamento_valor`
  (`resolverCustoTotal`, `corretagemMensal`, `distribuirProporcional` e a permuta financeira).
- Guarda fail-closed: não anula quando `orcamento_valor` não é decimal simples, está fora de
  [0, 100] ou é 0 com canônico diferente de 0. Idempotente; as demais unidades ficam intactas.
- `versao` do manifesto 0.1.41 → 0.1.42 (migração nova, regra do guard). O harness ganhou sete
  linhas-semente, uma por ramo da guarda; apagar o `atualizar` da migração deixa a asserção vermelha.
- Medição na Pinguim (só leitura, estudos Avançado 21, 22, 40 e 41): 24 linhas `pct_vgv`, todas já
  com canônico nulo; efeito da migração nestes estudos: R$ 0. Entra junto com a fatia 1, senão o R$
  recalculado usa a base antiga até ela entrar.
- Rodada 1 de revisão: o rótulo do seletor de base financiável do Funding (`dinheiroParaRotulo`)
  passa a resolver o R$ nominal da linha `pct_vgv` sem canônico (% × base de `pct_vgv`), com um
  contexto montado de `calc`; antes mostraria "—" depois da migração.
  O harness ganhou a contagem de escritas da `043` isolada (2 na 1ª passada, 0 na 2ª), que dá dente
  à linha já sem canônico. Registradas no PR: ordem de merge (a fatia 1 antes ou junto, na mesma
  release), a precisão de 2 casas do % gravado e o dado legado anterior à correção da coluna única.
- Rodada 2: este PR passa a depender da fatia 1 (a branch dela foi mesclada aqui). `dinheiroParaRotulo`
  tem o 3º parâmetro obrigatório (`ContextoCusto | undefined`), então esquecer o contexto vira erro
  de compilação; a tela de Funding monta o contexto tipado, sem cast, com `vgvVendavel` real. Os
  comentários deixam de afirmar que o rótulo é "a conta do motor": ele mostra o valor nominal, e na
  permuta financeira o motor aplica o % sobre o recebimento com deduções. Testes existentes do rótulo
  só ganharam `undefined` explícito no 3º argumento (assinatura), sem mudar asserção.
## 2026-11-23 — Avançado: `% do VGV` e corretagem sobre o VGV vendável (fatia 1 de 5)

- Decisão do dono: `% do VGV` do Avançado passa a incidir sobre o VGV vendável (potencial menos a
  permuta física). `ContextoCusto.vgvVendavel` é obrigatório (esquecer vira erro de compilação) e
  `resolverCustoTotal` em `pct_vgv` o lê; o motor o monta como Σ do vendável das linhas e a tela de
  Custos o recalcula a cada leitura (`vgvVendavelTotalBase`), inclusive na conversão de unidade.
- A corretagem usa sempre o vendável: `corretagemSobrePermutaFisica` saiu de `FluxoConfig`,
  `ContextoCusto` e de todos os chamadores, e o controle saiu da tela de Custos. A coluna
  `estudos.corretagem_sobre_permuta_fisica` fica no schema sem leitor (os scripts de formulário
  Python só a escrevem; não mudaram).
- Com `orcamento_valor_canonico` congelado, esta fatia sozinha muda um caso: a permuta financeira em
  `% do VGV` com canônico tem o % derivado (canônico ÷ base) reinterpretado, porque a base passou a
  ser o vendável e o % é aplicado sobre a receita de caixa (exemplo medido: VGV 100M, vendável 70M,
  % 5, canônico 5M → dedução de 3.500.000 para 5.000.000). A corretagem e as demais linhas `pct_vgv`
  preservam o R$ quando a absorção do VGV vendável cabe no horizonte do fluxo. Por isso a fatia 1 só pode entrar junto com a fatia 2 (migração que anula o
  canônico e faz o motor usar o % gravado), no mesmo release; depois dela a dedução volta a 5% da
  receita de caixa. Os testes travam os dois estados (sem canônico e com canônico congelado).
- Citações `arquivo:linha` de `fluxo-caixa-motor.ts` em docs/referência renumeradas.

---

## 2026-11-23 — Campos de formulário: no máximo 2 casas decimais, também ao focar

- Pedido do autor, com captura: Infraestrutura em "% VGV", derivada de um custo em R$, aparecia
  como `23,888888888…` ao receber o cursor. O `viab-num` já tinha teto de 2 casas em repouso, mas o
  foco mostrava `String(v)`, a dízima inteira.
- `textoCampoRepouso`/`textoCampoEdicao` (`frontend/viab-format.ts`) formatam os dois estados com
  teto fixo `CASAS_MAX_CAMPO = 2`, qualquer que seja o `casas-decimais` do consumidor. O `viab-num`
  passa a usá-las; o % ALV do catálogo deixa de pedir 4 casas.
- Só exibição: o valor do campo segue exato, focar e sair sem digitar não emite evento, e o que se
  digita não é cortado. Caso de render `campo-casas-decimais` mede o foco no DOM real; apagar o
  conserto no componente deixa o caso vermelho com `166,66666666666669`.
- Decimal persistido que chega como texto (o Lit não converte a propriedade; o Funding repassa o
  valor cru) continua aparecendo: `numeroDoCampo` converte texto numérico válido antes de formatar.
- `docs/formulas.md` § Estado de conformidade descreve a regra.

## 2026-11-23 — Imposto do Avançado, fatia 3 de 3: guias e aviso do regime oculto (fecha a issue 834)

- Guias: `docs/formulas.md` ganha a seção **Imposto do Avançado** (alíquota do regime × recebido do
  mês; permuta física fora da base; permuta financeira calculada depois, sem reduzir a base);
  `docs/modelo-de-dados.md` cita as três colunas do imposto (`considerar_ret`, `ret_pct`,
  `imposto_percentual`); `docs/administracao.md` deixa claro que o parâmetro **Alíquota do RET** é
  do Preliminar e que o imposto do Avançado se edita em Custos › Financeiro; `docs/avancado.md`
  descreve o aviso abaixo.
- Tela: com a alíquota inválida no regime que não está à vista, a caixa do imposto mostra um aviso
  (`avisoRegimeOculto`) dizendo qual corrigir — antes o Salvar só ficava desabilitado, sem motivo.
- Ficam fora, registrados no painel: a corrida entre a carga inicial de uma sub-aba de Custos e o
  `estudo` atualizado que chega durante ela; a propagação de custos editados entre as sub-abas
  irmãs (defeito anterior, de toda base que depende de custos de outro grupo); e o registro, em PR
  de processo, das retiradas de achado das revisões do PR 948.

## 2026-11-23 — Imposto do Avançado, fatia 2 de 3: regime na tela, alerta e base % da receita (issue 834)

- Custos › Financeiro troca o checkbox do RET por um seletor **Imposto sobre a receita** (imposto
  padrão do estudo ou RET) e a alíquota do regime escolhido, de 0 a 100 %. O Salvar grava o regime
  e as duas alíquotas pelo `PATCH /avancado/parametros`, que passou a aceitar `imposto_percentual`
  pelo parser estrito (`aliquotaImpostoDoCorpo`, teto `TETO_ALIQUOTA_IMPOSTO`). Fora do RET o
  controle não fala em RET. Lógica pura em `frontend/imposto-regime.ts`.
- Alerta `IMPOSTO_ZERO` (`validarImposto`, `fluxo-invariantes.ts`) na reconciliação do Fluxo de
  Caixa e no `conferir-estudo`, quando o regime escolhido tem alíquota zero.
- Decisão do dono (23/11): a base do RET fica sobre o recebido. Conferência das contas com permuta
  física e financeira nos quatro Avançados vivos da Pinguim: 48 conferências, todas fecham (maior
  Δ R$ 0,31, arredondamento mensal). Registro na issue.
- A conferência achou um desvio de tela: com permuta física, a base `% da receita` da tela de Custos
  usava o VGV total (o fluxo usa o vendável). Agora a tela usa `vgvVendavelPorLinha` do motor,
  recalculada a cada leitura do contexto. Resultado e fluxo não mudam.
- Fica para a fatia 3: o restante do guia, e o `Closes`.

## 2026-11-22 — Imposto do Avançado em dois regimes, fatia 1 de 3: motor e fiação (issue 834)

- Decisão do dono: o Avançado tem **imposto padrão** (a alíquota `imposto_percentual` do estudo,
  a mesma do Preliminar fora do RET) ou **RET** (`ret_pct`, padrão 4 %). Sai o "sem RET = imposto
  zero". O regime continua escolhido por `considerar_ret`; nenhuma coluna nova, nenhuma migração.
- `impostoDoEstudoAvancado` (`frontend/fluxo-shared.ts`) é a única tradução dos parâmetros do
  estudo para o imposto que o motor aplica. As sete telas que montam `FluxoConfig` e o
  `conferir-estudo` passam por ela; a tela de Custos separa o rascunho do controle RET (`ret`) do
  imposto que vai ao motor e à base `% da receita` (`imposto`). A trava de fiação é
  `frontend/imposto-avancado.test.ts`, por inventário das telas.
- `GET`/`PATCH /estudos/:id/avancado/parametros` devolvem `imposto_percentual`.
- A conta do motor não mudou: o mesmo percentual sobre a receita recebida, mês a mês. Estudo com
  RET mantém exatamente o número de antes. Estudo sem RET passa a deduzir a alíquota padrão.
- Medido na Pinguim (só leitura): os quatro Avançados vivos (21, 22, 40, 41) estão com RET, e
  nenhum número deles muda. A base do RET ficou "sobre o recebido"; a diferença para "sobre o VGV"
  está no PR, para decisão do dono.
- Fica para as fatias seguintes: o seletor de regime e a alíquota editável na tela, o alerta de
  imposto zero na lista de divergências, e o restante do guia.

## 2026-11-22 — Exposição máxima com piso em zero e payback pelo acumulado (item da issue #910)

- `exposicaoMaxima` passa a ser o menor acumulado com piso em zero (nunca positiva, sem `-0`) e
  `mesExposicaoMaxima` é `null` quando não há exposição, também na série agregada. `paybackMes` é o
  primeiro mês com acumulado >= 0 depois de algum acumulado < 0 (antes olhava o sinal do fluxo
  mensal); sem trecho negativo ou sem recuperação, `null` ("—"). O KPI "Exposição máxima" do
  Resumo só usa a variante de erro quando há exposição. Testes em `frontend/exposicao-payback.test.ts`;
  definição nos guias `formulas` e `avancado`.

## 2026-11-16 — Rascunho das Premissas sobrevive à troca de página (item U2 do índice #858)

- Trocar de página do estudo desmonta a tela de Premissas, que remontava a partir do `estudo` já
  com o rascunho (cada tecla é espelhada nele para a Proforma e os Gráficos) e o usava também como
  retrato do servidor: a edição voltava com cara de salva e se perdia no recarregar. Agora a tela do
  estudo guarda o retrato do servidor à parte (`_estudoSalvo`, atualizado na carga, no save das
  Premissas por `viab:premissas-salvas` e no renomear) e o repassa; a tela remontada compara contra
  ele e mantém a faixa de não salvo. Lógica pura em `frontend/premissas-rascunho.ts`.
- `beforeunload` na tela do estudo enquanto houver rascunho, registrado no `connectedCallback` e
  removido no `disconnectedCallback`. Recarregar mostra o que está no servidor.
- Decisão não fixada pelo item: preservar o rascunho (não pedir confirmação na troca de aba), porque
  é o desenho existente — a edição já alimenta Resultado e Gráficos ao vivo — e nenhuma outra aba
  do app pede confirmação ao trocar. Renomear o estudo com rascunho pendente também o preserva.
- Recarga do estudo pelo servidor (terreno do Núcleo, troca de status) preserva o rascunho
  (`estudoDepoisDaRecarga`), exceto quando o status novo é Aprovado ou Reprovado (Premissas só de
  leitura). Renomear também o preserva, e a tela de Premissas deixou de propagar `nome` e as chaves
  do servidor com o resto do formulário (renomear e depois digitar desfazia o nome no `estudo`).
- O Financeiro do Avançado também emite `viab:premissas-salvas` ao salvar, e a comparação do estado
  não salvo trata decimal como número (`4` × `"4"` × `"4.00"`): sem isso o `beforeunload` pedia
  confirmação a cada recarga depois de salvar o Financeiro.
- O modal de Aprovar/Reprovar avisa quando há rascunho que a transição vai descartar
  (`transicaoDescartaRascunho`); a regra de Premissas só de leitura é uma só
  (`premissasSoLeitura`, em `estudo-status.ts`), usada pelo `_editavelPremissas` do Preliminar e
  do Avançado e pelo rascunho.
  Campo de texto compara como texto: a comparação numérica vale só quando um dos lados é `number`.
- Com a tela de Premissas montada, um retrato novo do servidor no mesmo estudo faz o rebase do
  formulário (`rebasearRascunho`): campo não editado adota o servidor, campo editado mantém a
  edição, e status só de leitura descarta as edições. Em produção isso dispara no próprio Salvar e
  no renomear; o Núcleo e a troca de status passam por `_carregar`, cujo spinner desmonta e
  remonta as Premissas (`_init`/`estudoDepoisDaRecarga`). O caso de render
  `premissas-rascunho-nucleo` prova a fiação forçando o retrato novo com a tela montada: sem o
  rebase, o Salvar devolvia a área velha do terreno.
- O retrato depois do Salvar é o do que foi ENVIADO (`retratoAposSalvar`), não o formulário depois
  do `await`: tecla digitada com o PATCH em voo continua rascunho, e o rebase disparado pelo
  próprio save não a reverte.
- Fora do escopo, sem mudança: sair pelo botão de voltar (navegação interna, sem `beforeunload`)
  continua descartando o rascunho.
- Testes: `frontend/premissas-rascunho.test.ts` e o caso de render
  `premissas-rascunho-troca-aba`. Guia atualizado: `docs/preliminar.md`.

---

## 2026-11-16 — A tela deixa de oferecer o que o servidor recusa (itens U4, U5 e U7 do índice #858)

- **Painel (U7):** as ações da linha saem de `acoesDoEstudo(status, _funcao)`, em
  `frontend/estudo-status.ts`, com a régua do servidor: Duplicar para editor e aprovador (o
  `exigirEditor` do `POST /estudos/:id/duplicar`); Remover para o editor só em Rascunho e para o
  aprovador em qualquer status (`removerEstudo`). O leitor não vê nenhum dos dois; o editor fora de
  Rascunho vê Remover desabilitado, com o texto do 403 no `title`. **Criar estudo** só aparece com
  `podeCriarEstudo(nivel)` — escrita ou admin, como o `POST /estudos`.
- **Cenários do Avançado (U5):** `viab-tela-cenarios` ganhou `editavel`, que a tela-mãe liga em
  `_podeEscrever`; sem ele, Salvar cenário e Remover somem e os sliders continuam simulando.
- **Arquivado (U4):** o que restava de U4 na `main` era o Remover do Painel e o Salvar/Remover de
  Cenários; Premissas, Apelo e Mercado já seguiam a régua. `_podeEscrever` das duas telas de estudo
  passa a ser `podeEditarEstudo(status, funcaoDaPermissao(...))`, a função do `PATCH /estudos/:id`,
  em vez de uma reimplementação inline.
- Testes: `frontend/acoes-estudo.test.ts` (puros + fiação por leitura de fonte); os dois testes
  de fiação do Painel em `tela-dashboard.test.ts` acompanharam a forma nova. Guias: `docs/README.md`
  e `docs/avancado.md`.

---

## 2026-11-16 — Submissão do Preliminar confere base e VGV dos produtos (índice #858, itens Q3 e Q4)

Dois buracos do portão de `POST /estudos/:id/status` → `em_analise`, achados no diagnóstico:

- **Q4 — base 0 pulava a regra dos 100%.** `validarSomaPctAlv` libera base ≤ 0 de propósito (sem
  isso o Terreno & Áreas não salvaria a própria base), e a rota da submissão reusava a mesma função:
  60% + 41% sem área era submetido. A submissão passa a usar `validarProdutosParaSubmissao`
  (`frontend/produtos-alv.ts`), mais estrita: com produto cadastrado e base ≤ 0, recusa
  `422 BASE_PRODUTOS_ZERADA`. O salvamento das premissas segue liberado com base 0.
- **Q3 — produto com 0 unidades zerava o VGV sem aviso.** O motor descarta a linha que não forma
  VGV (`produtoCompoeCatalogo`) em silêncio. A submissão recusa `422 PRODUTO_SEM_VGV`, nomeando cada
  produto e o motivo (0 unidades, sem preço de venda, 0% da base ou sem área). Decisão: barra só na
  submissão, não no `POST`/`PATCH` do produto — a linha nasce vazia e é preenchida campo a campo.
- A aba Produtos mostra o mesmo texto num `urbi-banner` de alerta (`_renderAvisoSubmissaoProdutos`),
  pela mesma função; não trava o salvamento. Ordem do portão: base → soma → VGV.
- A **aprovação** (`em_analise → aprovado`) confere o mesmo catálogo: em análise o estudo não está
  travado, e um produto pode ser zerado depois de submetido. Base 0 só recusa catálogo com produto
  por `pct_alv` (só de legados segue pela checagem de VGV). O predicado "não forma VGV" é o do motor
  (`produtoCompoeCatalogo` sobre `produtosComAreaDerivada`), em `frontend/produtos-submissao.ts`
  (arquivo próprio para não criar ciclo com `proforma.ts`); o aviso usa a base salva.
- Testes: HTTP da submissão e da aprovação (`backend/rotas/submissao-produtos-rota.test.ts`), lógica
  pura e equivalência com o motor em `produtos-submissao.test.ts` e o caso de render
  `produto-sem-vgv-aviso`. Sem migração, `versao` mantida.

---

## 2026-11-14 — Trocar a tipologia de uma alocação confere o estoque do destino (item Q1 do índice de diagnóstico)

Achado reproduzido ao vivo na Pinguim: o `PATCH …/fases/:fid/alocacoes/:aid` só conferia o saldo
quando o corpo trazia `unidades`, então trocar só a `tipologia_id` levava as unidades da origem para
o destino sem olhar o estoque dele, e a alocação seguia com o preço/m² da origem.

- O POST e o PATCH passam a usar as mesmas funções (`tipologiaParaAlocacao`,
  `unidadesCabemNaTipologia`, `unidadesDoCorpo`, `precoM2DaAlocacao`). Trocar a tipologia é tratado
  como entrar nela: `400 TIPOLOGIA_OBRIGATORIA` para id não numérico (antes 404), `404` para
  tipologia de outro estudo, `422 SALDO_ESGOTADO`/`SALDO_EXCEDIDO` contra o destino com as unidades
  que a alocação terá, e o `preco_m2` do destino, salvo preço informado na mesma edição.
- Repetir a mesma `tipologia_id` não é troca: não reescreve o preço negociado. Mudar só as unidades
  na mesma tipologia segue como antes (sem `SALDO_ESGOTADO`). A guarda de permuta física da origem
  não mudou.
- Na aba Receitas, o seletor de tipologia da alocação só oferece destinos cujo saldo comporte as
  unidades dela (`tipologiasDestinoAlocacao`, a regra do servidor), volta ao valor gravado quando o
  servidor recusa a troca, e a troca passa a mostrar o preço/m² que o servidor gravou, salvo preço
  editado depois do pedido (`camposDoServidorNaAlocacao`). Teste: `frontend/alocacao-destino.test.ts`.
- Teste HTTP contra Express real: `backend/rotas/alocacao-tipologia-rota.test.ts`. Sem migração,
  `versao` mantida.

---

## 2026-11-16 — Carteira com carência que a parcela não paga: sem zeramento forçado, sem juros negativos

Item A1 do diagnóstico de 2026-11-11. Um `prazo_fixo`/`ate_marco` com o 1º vencimento dois ou mais
meses depois da venda (parcelamento legado trimestral/semestral/anual, ou plano gravado pela API) e
taxa > 0 tem a PMT de uma tabela com 1º vencimento em `s + 1`, mas a carteira capitaliza cada mês
da carência. O saldo que sobrava no último vencimento era zerado pelo grampo de `carteiraSaldoSafra`,
o `CARTEIRA_NAO_ZERA` não disparava, e a repartição juros × principal de
`calcularRecebiveisComponentes` (que lê o juro de cada parcela do saldo da carteira) devolvia o
excesso como juro negativo na última parcela.

- `carteiraSaldoSafra` não grampeia mais esse caso: o saldo fica na série e o `CARTEIRA_NAO_ZERA`
  acusa. A `carteira_pos_marco`, que capitaliza a carência na própria parcela, segue grampeada.
- O juro de cada parcela tem teto no juro que o plano ainda tem a pagar; nenhum mês sai negativo e
  juros + principal continuam fechando o recebido.
- O recebimento não muda (as parcelas são as mesmas), nem TIR, VPL e exposição; o plano mensal não
  muda. **Muda a carteira máxima publicada** desses planos, porque o saldo da carência deixa de ser
  zerado no último vencimento — medido na revisão (30 safras de R$ 1 mi, 10% à vista, 30% parcelado,
  12% a.a.): trimestral +R$ 6.406,75, semestral +R$ 15.351,58, anual +R$ 33.785,52, mesmo mês da
  máxima. Sem migração, `versao` mantida.
- **Fica para o autor:** se a parcela deve capitalizar a carência (como a carteira própria faz) ou
  se a periodicidade legada deveria ser "parcelas a cada N meses" — é a decisão pendente da #808,
  que também cobre o `CARTEIRA_RESSURGE` que continua disparando durante a carência.

---

## 2026-11-16 — PDF exportado escapa todo texto vindo de dado (item U1 do índice de segurança)

- `htmlProforma` e `htmlFluxo` (`frontend/exportar.ts`), cujo HTML é escrito por `document.write`
  numa janela da mesma origem, interpolavam cru o nome do estudo, o tipo, o status, a linha, a
  tipologia da permuta, os campos e a mensagem de divergência e os rótulos de mês. Todos passam agora
  por `escaparHtml` (`frontend/viab-format.ts`), a única função de escape do documento, enumerada pela
  função que monta cada documento, inclusive o SVG do fluxo. Visual e paridade tela×arquivo intactos.
- Teste `frontend/exportar-escape.test.ts` com `<img src=x onerror=alert(1)>` e `</style><script>`.
- Fora deste PR: U3 (injeção de fórmula e separador no CSV), outro assunto.

---

## 2026-11-14 — Excluir região monitorada deixa de dar 500 (item B4 do índice #858)

- `DELETE /mercado/regioes/:rid` chamava `dados.remover` (soft delete), que exige `soft_delete` na
  tabela; `mercado_regioes` não o declara, então a exclusão sempre dava 500. Agora usa
  `dados.deletar`, e o `schema.json` já define o destino dos filhos: coletas em cascata e
  `regiao_mercado_id` dos estudos anulado. Sem migração, sem bump de `versao`.
- Região inexistente devolve 404 (`REGIAO_NAO_ENCONTRADA`); o gate de admin fica como estava.
- Decisão não fixada pelo item: não recusar com 409 quando há estudo vinculado, porque o schema já
  anula o vínculo e o retrato do estudo guarda a localidade por conta própria.
- Teste HTTP contra Express real: `backend/rotas/mercado-regiao-delete-rota.test.ts`.
- Guia atualizado: `docs/analise-mercado.md`.

---

## 2026-11-14 — Função no estudo com teto pelo nível do app (aprovador exige `admin`)

O que faltava da #861 depois do PR 859 (escalada do Sentinela na #869), portado do PR 863 — que
ficou em conflito e é substituído por este:

- **Teto pelo nível do alvo** (decisão do autor: `aprovador` exige `admin` no app; `editor`,
  `escrita`; `leitor`, `leitura`). `POST` e `PATCH` de membros recusam com
  `422 NIVEL_INSUFICIENTE`, consultando `req.shell.nivelEfetivoUsuario` (SDK, `permissoes.md`);
  usuário inexistente ou sem acesso conta como `nenhuma` (falha fechada, nunca 500).
- **Função efetiva** = mínimo entre a linha de membro e o que o nível comporta, aplicada em
  `resolverPermissaoEstudo` (logo em todas as rotas que passam por ele) e na listagem `GET /estudos`
  (estudo pulado quando ela é nula). Uma linha `aprovador` de quem tem só `escrita` não aprova.
- **`usuario_id` inválido** no `POST` de membros → `400 USUARIO_INVALIDO` (parser `numeroEstrito`).
- **Tela de membros**: as regras saem do `_renderMembros` para `frontend/membros-regras.ts`
  (`acoesDoMembro`, `opcoesDeFuncao`, `podeGerirMembros`), e o seletor de função corta também pelo
  nível de cada pessoa, lido da lista de usuários do app.
- Ficou com o desenho da `main`, e não o do 863: `recusaAlteracaoMembro` (códigos `PROPRIA_FUNCAO`
  e `SO_APROVADOR`), a recontagem-e-desfaz do último responsável, e o recriar do seletor a cada
  troca. Sem migração, `versao` mantida.
- Consequência da decisão, para o autor ver: com `aprovador` exigindo `admin`, todo aprovador
  efetivo já é admin do app, que aprova em qualquer estudo — a linha `aprovador` deixa de dar
  poder a mais a alguém.
- Falta: revalidar ao vivo com a skill `qa` depois de publicar (critério 8 da #861), e o
  levantamento da Laputa antes do upgrade (critério 6).

---

## 2026-11-14 — Apelo Comercial grava as notas da IA, e resposta sem nota não finge sucesso (#862)

Achado da QA de 2026-11-12 na Pinguim: a análise de Apelo Comercial terminava em 200 com o relatório
preenchido e as 24 notas, as justificativas e o `score_geral` todos nulos, e o evento
`apelo_comercial_concluido` saía com score 0. Causa: `normalizarRespostaApelo` casava cada fator da
resposta pela `chave` exata, e o prompt nunca dizia qual era a chave (listava só o nome) nem o schema
a restringia.

- A chave vai ao modelo pelos dois canais: `enum` em `SCHEMA_RESPOSTA` (`FATORES.map(f => f.chave)`,
  nota com `minimum` 1 e `maximum` 5) e cada fator no prompt com `(chave: "...")` mais "use exatamente
  estas chaves".
- Casamento em cascata (`casarFatoresApelo`): chave exata → chave ou nome normalizados, iguais ou
  contendo os canônicos → posição, só com exatamente 6 fatores e nenhum casado. A nota aceita string
  numérica estrita pelo parser único `numeroEstrito`.
- Zero notas válidas → `422 IA_SEM_NOTAS`, sem `atualizar` e sem evento; a resposta bruta vai para o
  log do servidor. O evento nunca mais publica `geral ?? 0`.
- `resultado.bruto` grava a resposta da IA como veio (padrão de `analise_mercado`), sem coluna nova.
- Testes em `backend/apelo-comercial.test.ts` e fiação por HTTP em
  `backend/rotas/apelo-comercial-rota.test.ts`, com prova de mutação registrada no PR. Sem migração,
  `versao` mantida. Guia: `docs/apelo-comercial.md`.
- Falta, depois de publicar: rodar a análise na Pinguim com o texto da reprodução (skill `qa`).

---

## 2026-11-14 — Quem não é membro não lê o status do estudo pela resposta (#871)

Achado da revisão do PR 867, virou o caso 20 do Sentinela e a OS 12 (issue de escalada #871). O
executor designado (MaximilIAn) não recebia avisos da Pinguim desde 2026-10-05, e o autor pediu que
a sessão fizesse o trabalho no lugar dele.

- `backend/rotas/imoveis-estudo.ts`: vincular e desvincular conferiam o status (`422
  IMOVEL_TRAVADO` fora de Rascunho) **antes** da permissão (`403`). Quem não era membro distinguia
  Rascunho dos demais status pela resposta, e o id do estudo é sequencial. A permissão passou para
  antes do status nas duas rotas.
- `backend/rotas/estudos.ts` (`removerEstudo`): o texto do `403` mudava fora de Rascunho ("só
  aprovadores removem"), com o mesmo efeito. Quem não é membro **e o leitor** recebem agora a mesma
  resposta em qualquer status; a mensagem específica vai só a editor, aprovador e admin do app. O
  leitor entrou na rodada 1 da revisão: ele não enxerga Rascunho nem Arquivado, e o texto distinguia
  os dois.
- Teste HTTP contra Express real (`backend/rotas/imoveis-gate-rota.test.ts`): não-membro recebe
  respostas idênticas em Rascunho e Em análise nas quatro rotas; o leitor, idênticas em Rascunho e
  Arquivado; o membro editor segue com `422 IMOVEL_TRAVADO`; o admin do app, sem ser membro, segue
  desvinculando em Rascunho e excluindo em qualquer status. Mutações medidas, cada uma vermelha:
  ordem antiga no POST, ordem antiga no desvincular, `exigirMembro` retirado do `removerEstudo`,
  gate de status retirado do desvincular, leitor fora da regra, admin fora da regra.
- `docs/permissoes.md`: a regra "permissão antes do status" entra nas Instruções para não humanos.

---

## 2026-11-12 — O editor remove itens do estudo: exclusões por `PATCH …/remover` (#860)

Achado da QA ao vivo na Pinguim (2026-11-12), com usuário de serviço de nível `escrita`: o editor
criava custos, tipologias, produtos e documentos, mas **não removia nada** — todo `DELETE` voltava
`403 AUTH_NIVEL_INSUFICIENTE`, do shell, antes do handler. É contrato da plataforma (SDK,
`permissoes.md` § Contrato uniforme método→nível: DELETE só para `admin`; remoção por não-admin se
modela como `PATCH`). Decisão do autor: quem cria e edita estudos remove; o estudo inteiro, o editor
exclui só em Rascunho.

- As 11 remoções de dentro do estudo ganham `PATCH <rota>/remover`, com o MESMO handler do `DELETE`
  (que fica como alias para o admin): estudo, imóvel vinculado, produto do Preliminar, tipologia,
  grupo/fase, alocação, linha de custo, cenário, operação de funding, documento do apelo e anexo do
  empreendimento. `frontend/viabilidade-api.ts` passa a chamar a rota nova; benchmarks, curvas e
  regiões seguem em `DELETE`, só do admin.
- Gate de status: as remoções (e os anexos) de produto e documento usam `acessoEscritaEstudo`, que
  chegou à `main` pelo PR 859 — em Aprovado, Reprovado e Arquivado só aprovador ou admin. Sem ele,
  abrir a remoção ao editor deixaria apagar dado de estudo aprovado. (Este PR tinha um helper
  próprio, `exigirEscritaNoStatus`, que saiu na sincronização com a `main` em favor do dela.)
- A conferência de que o documento do apelo é do estudo (item B2 do diagnóstico #858) já veio da
  `main` (PR 859); aqui ela importa mais, porque com o `PATCH` a rota passa a valer para editores.
- Prova de fiação: `frontend/remover-por-patch.test.ts` (método e URL que chegam ao `urbiVerso.api`)
  e `backend/rotas/remover-por-patch-rota.test.ts` (HTTP); a revisão mediu 19 mutações (o registro
  `…/remover` de cada handler, o gate de status, a pertença do documento, a regra do Rascunho, o front
  em DELETE), e as duas que passavam verdes — tirar `reprovado` ou `arquivado` da lista travada —
  ganharam teste. O atalho do estudo sem membros já saiu da `main` (PR 859).
- Manifesto: a descrição do papel `editor` diz que ele remove (e deixa de dizer "edita benchmarks",
  que as rotas sempre reservaram ao admin). Sem migração, `versao` mantida.
- Guias: `docs/permissoes.md`, `docs/README.md`, `docs/avancado.md`, `docs/funding.md`,
  `docs/apelo-comercial.md`.

---

## 2026-11-12 — Trocar a unidade de Obras não trava mais o Salvar das Premissas

Item P1 do diagnóstico de 2026-11-11. Trocar a unidade de Construção (R$/m² ↔ R$ total) ou de
Infraestrutura pelo badge grava só o valor canônico e o modo — a coluna da unidade nova fica nula
de propósito, e a tela exibe o valor convertido do canônico. `validarObrigatorios`
(`frontend/premissas-validacao.ts`) exigia a coluna, então o Salvar respondia "Preencha os campos
obrigatórios" com o campo preenchido na tela. Reproduzido com os estudos 42 e 39 da homologação.
Agora a obra é validada pela mesma fonte que a Proforma usa: o canônico quando existe, a coluna da
unidade ativa só no estudo legado. Isso também fecha o inverso (coluna preenchida com canônico 0,
que a Proforma aplica como 0). O canônico é limpo quando o campo é apagado, então não sustenta
valor removido. Teste novo em
`frontend/premissas-validacao.test.ts`; voltar a regra antiga o deixa vermelho. Sem migração,
`versao` mantida.

---

## 2026-11-12 — Autorização por estudo nas sub-rotas e na gestão de membros

Primeiro conserto do diagnóstico de 2026-11-11 (pedido do autor: explorar o app e trazer os erros).
Os cinco achados de permissão de maior gravidade, reproduzidos antes do conserto — dois deles ao
vivo na homologação, por uma sessão de QA:

- **Documento do Apelo de outro estudo:** `DELETE /estudos/:id/apelo-comercial/documentos/:docId`
  não conferia a pertença; agora responde 404, como o gêmeo de Empreendimento. Como todo `DELETE`
  só chega ao app com nível `admin` (gate de método do shell), o risco era o admin apagar o
  documento errado por uma URL errada — não escalada.
- **Estudo travado editável por sub-rota:** produtos do Preliminar, documentos, apelo, região de
  mercado e membros usavam só `exigirEditor`. Agora passam por `acessoEscritaEstudo`
  (`backend/permissoes-estudo.ts`): editor em status aberto, só aprovador em
  Aprovado/Reprovado/Arquivado — a regra de status de `podeEditarEstudo`.
- **Estudo excluído acessível:** as sub-rotas não carregavam o estudo; agora o helper o carrega e
  responde 404 para estudo removido.
- **Leitor em rascunho:** as sub-rotas, e a leitura do Avançado e do Funding, aplicam a regra do
  `GET /estudos/:id`. Admin do app não é mais barrado por também ser membro `leitor`.
- **Escalada editor → aprovador e estudo sem membros:** `recusaAlteracaoMembro`
  (`backend/rotas/membros-estudo.ts`) — só aprovador/admin concede ou mexe em aprovador; quem já é
  membro não muda a própria função (salvo admin); o estudo nunca fica sem responsável (editor ou
  aprovador): `422 ULTIMO_RESPONSAVEL`, com recontagem depois de gravar para fechar a corrida entre
  duas remoções ou rebaixamentos simultâneos. Saiu o atalho "estudo sem membros: qualquer usuário
  com escrita age como editor" de `exigirMembro`/`exigirEditor` — era a porta por onde um
  não-membro se incluía como aprovador; agora estudo sem membros é só do admin do app. Medido na
  homologação, os 11 estudos vivos têm um responsável cada; na produção, medido em 2026-11-12
  com um token de nível `admin` no app (cuja listagem devolve todos os estudos), a listagem volta
  vazia — não há estudo lá para ficar trancado.
  `POST /estudos` agora desfaz a criação se a inclusão do criador falhar, para não nascer órfão.
- **Telas alinhadas ao servidor:** o modal de membros (`tela-estudo.ts`) só oferece o que a função
  permite; as abas de IA (Apelo, Análise de Mercado) e as Premissas/anexos ficam em leitura quando o
  servidor recusaria a escrita (Arquivado passa a ser só do aprovador também na tela).
- Teste de rota com Express real e o gate de método do shell reproduzido
  (`backend/rotas/permissoes-subrotas.test.ts`). Controle de mutação medido: tirar a conferência do
  apelo, trocar a escrita por leitura nos produtos, tirar a guarda de leitura do Avançado, tirar a
  recontagem do último responsável (na remoção ou no rebaixamento) ou devolver o atalho de estudo
  sem membros deixa o teste vermelho.
- Guias `docs/permissoes.md` e `docs/avancado.md` atualizados. Sem migração, sem `schema.json`,
  `versao` mantida.

---

## 2026-10-26 — Cenários do Preliminar voltam ao seletor de variável (tornado e margem de segurança saem)

Pedido direto do autor, com captura da aba Cenários do estudo Calliandra II: *"essa parte de
alavancas de resultado está muito confusa. não quero isso no app. retorne ao cenário anterior de
mover a variação de preço por variáveis (preço de venda, custo de obra, etc) e gerar a visualização
em tabelas e barras abaixo somente"*.

- **Saem da tela** o card **Alavancas do resultado** (tornado, seletor de passo ±5/±10/±15, cenário
  composto, ponto de equilíbrio e consumo do colchão) e o card **Margem de segurança** — o pedido diz
  "tabelas e barras abaixo **somente**". Com eles saem os módulos que só a tela consumia:
  `grafico-tornado.ts`, `margem-seguranca.ts`, `consumo-colchao.ts`, `cenario-composto.ts`, seus
  testes e os casos de render que os montavam.
- **Volta** o seletor **Variável estressada (−X% / +Y%)** no topo do card de sensibilidade, como antes
  do PR 757, agora com as seis variáveis que o motor sabe estressar: preço de venda, custo de obra (de
  infraestrutura no Loteamento), custo indireto, custo do terreno, permuta física e permuta
  financeira. A variação continua vindo do indicador de sensibilidade do benchmark (10% sem ele).
- **Ficam como estavam** a tabela Bear/Base/Bull com Δ%, amplitude ordenável e linhas invariantes
  recolhidas (#730), e as faixas dos indicadores contra o benchmark (#731).
- `tornado-alavancas.ts` virou `variaveis-sensibilidade.ts`, só com o rótulo, o sentido
  (`ehCustoLike`) e a lista de opções do seletor. O motor não mudou: a forma de vários fatores
  (`FatoresSensibilidade`, #735) continua em `proforma.ts`, coberta pelos testes, sem consumidor de tela.
- Prova de fiação: o caso `cenarios-invariantes` escolhe a variável **disparando o
  `urbi:select-change` do seletor**; apagar o handler deixa o caso vermelho (medido).
- Guias atualizados: `docs/preliminar.md`, `docs/README.md`, `docs/formulas.md`, `docs/exportacao.md`.
- Sem migração, sem `schema.json`, `versao` mantida.

---

## 2026-10-17 — Formulários do Avançado com carteira própria e antecipação de recebíveis

Pedido do autor: os campos novos das duas entregas anteriores (saldo de chaves com carteira própria e
antecipação de recebíveis) precisavam chegar às planilhas usadas para preencher o app.

- `gerar_formularios.py`: a seção 6 do Avançado ganha, por grupo, **Repasse bancário** (% do saldo de
  chaves), **nº de parcelas** e **carência** da carteira própria; a seção 10 ganha três blocos de
  **Antecipação de recebíveis** (nome, mês da cessão, % cedido, taxa de desconto e as três tarifas). A
  zona calculada mostra a carteira própria em % do preço e acusa repasse < 100% sem parcelas.
- `importar_formulario.py`: valida os campos novos antes de escrever, grava `fluxo_pagamento.repasse`
  com `pct_banco`, `carteira_parcelas` e `carteira_carencia_meses` (vazio ou 100% = como antes), cria
  as operações `antecipacao_recebiveis` e confere as duas coisas na releitura.
- Exemplos: o saldo de chaves das Lojas do Aurora Parque passa a ser 40% repasse bancário e 60% carteira própria em 60x;
  o Vale do Sol ganha uma cessão de 50% no início do pós-obra a 15% a.a.
- Os quatro formulários e os exemplos foram regenerados; os Preliminares não mudam de conteúdo e
  ficaram como estavam.
- **Fica com o autor:** importar um formulário com os campos novos numa instância (`--executar`), que
  precisa das credenciais de QA.

---

## 2026-10-16 — Antecipação de recebíveis como operação de Funding (#851)

Segundo assunto do mesmo pedido do autor da carteira própria (#850, já mergeada). Decisões do autor
na sessão: o deságio fica só no Funding e no fluxo alavancado, e a Proforma, a TIR e o VPL do
projeto continuam desalavancados; o lastro é um percentual da carteira existente no mês da cessão.

- **Tipo novo** `antecipacao_recebiveis` em `avancado_funding_operacoes`, com a coluna
  `pct_carteira_cedida`. Migração `042` no-op e `versao` 0.1.40 → 0.1.41. O mês, a taxa de desconto
  (`taxa_anual`) e as três tarifas reaproveitam as colunas que já existiam.
- **Lastro.** `calcularFluxo` passou a expor `recebimentoPorSafraMensal`: os pagamentos de cada
  safra, mês a mês, só das linhas com plano canônico. O lastro de uma cessão no mês `m` é o que as
  safras `≤ m` pagam depois de `m` (`recebiveisFuturosDeSafras`).
- **Motor** (`simularAntecipacao`):
  - entrada no mês da cessão = valor presente das parcelas cedidas à taxa de desconto;
  - saídas = estruturação e outros custos no mês da cessão, depois parcelas cedidas e administração;
  - `juros` = deságio, e `saldo` = valor presente remanescente, que zera na última parcela.
  - É cega ao caixa. Entre antecipações, a ordem cronológica decide quanto do lastro ainda é da
    empresa, então duas cessões nunca passam de 100%, sem invariante extra.
- **Fiação.** O lastro chega por `contexto.recebimentoPorSafraMensal` nas três telas e no
  `conferir-estudo`. A regra nova do `guard-fiacao-funding.mjs` reprova o consumidor que não o
  passa.
- **Tela.**
  - Aba **Antecipação** com mês da cessão, carteira cedida, taxa de desconto e tarifas.
  - Painel **Resultado da antecipação**: face, valor presente, recebido líquido, deságio, tarifas e
    custo efetivo (TIR da série).
  - Fica fora do Retorno por parte, como o Financiamento à produção.
  - Caso de render novo: `funding-antecipacao`.
- **Fora:** coobrigação, que só muda número quando houver inadimplência no motor (ver `ideias.md`).
  Linhas de receita com plano legado não entram no lastro.
- **Do autor:** sincronizar o `schema.json` e rodar a `042` na instância, e testar pela tela na
  Pinguim.

## 2026-10-16 — Saldo de chaves: repasse bancário parcial e carteira própria (#850)

Pedido do autor, com plano aprovado na sessão: escolher como o repasse se comporta, porque nem todo o
saldo de chaves passa pelo banco. Muitas vezes a empresa fica com a carteira, sobretudo em
loteamento. A antecipação de recebíveis, pedida junto, é a #851 e vai em PR próprio (R3).

- **Modelo.** Componente canônico novo `carteira_pos_marco` (`frontend/fluxo-caixa-motor.ts`). Os
  juros de tabela do estudo correm da safra até o mês anterior ao 1º vencimento,
  `max(fim da obra + 1 + carência, safra + 1)`, e dali o saldo amortiza em Price. Com uma parcela
  só, o pagamento é idêntico ao do `concentrado` (há teste).
- **Espelho legado.** `fluxo_pagamento.repasse` ganhou `pct_banco` (% do saldo; ausente = 100), além
  de `carteira_parcelas` e `carteira_carencia_meses`. `componentesDoLegado` divide o saldo entre
  `concentrado` e carteira. Com 100% banco, ou sem o campo, o plano gerado é idêntico ao de antes,
  então nenhum número de estudo existente muda; as baselines de KPI seguem verdes. Não há schema nem
  migração: é JSON.
- **Venda Após-chaves.** Decisão do autor: com carteira no plano, a fração da carteira segue
  financiada a partir de `safra + 1`, e o resto vai à vista. Sem carteira, nada muda.
- **Juros na carteira.** Cada parcela paga primeiro os juros capitalizados até o 1º vencimento. Sem
  isso o juro acumulado cairia todo na última parcela, com o principal negativo.
- **Séries e indicadores.** `carteiraPropria` entra nas séries de receita e de carteira por
  componente, na carteira de clientes e na carteira máxima, e não na série de repasse.
- **Validação.** O contrato de escrita (`erroComponentePagamento`) valida o tipo novo, e
  `erroDestinoSaldoChaves` valida os campos do destino em `repasse`. Os dois são a mesma regra na
  rota (`validarFluxoPagamento`) e no modal, e o leitor do motor (`destinoSaldoChaves`) é
  fail-closed. O `CARTEIRA_RESSURGE` só confere a carteira a partir do 1º vencimento.
- **Plano gravado pela API.**
  - Com componentes gravados que tenham saldo de chaves, o formulário tira o destino deles e
    ignora o espelho. A fonte única fechou três achados da mesma classe: espelho ausente, carteiras
    múltiplas e espelho divergente.
  - Com carteiras de prazos diferentes, o modal recusa salvar.
  - Num plano só canônico (sem linhas de entrada e de parcelamento), o destino não é editável.
- **Tela.** O bloco "Repasse" do modal virou "Saldo de chaves", com Repasse bancário (%), Nº de
  parcelas e Carência (meses). Caso de render novo: `modal-pagamento-carteira`.
- **Fora, registrado em `ideias.md`:** inadimplência, distrato e PDD, e coobrigação. O resíduo
  "Rola para o Repasse" de um plano sem banco continua indo à vista (comportamento de antes).
- **Do autor:** testar pela tela na Pinguim depois da release.

## 2026-10-14 — Aba Terrenos: lotes fora de regularização, e parâmetros urbanísticos por lote

Pedido direto do autor, sem issue. Dois assuntos na mesma aba, entregues juntos por pedido: (1) a aba
mostrava "Lotes ocultos" e (2) faltava lugar para registrar dados de lote/gleba que o Núcleo não tem.

**1. Lotes ocultos.** A causa era a permissão, não bug de código: a aba exigia a leitura de
`setores_habitacionais` (flag nova, desligada no upgrade; na tela de Núcleo da instalação a de
`setores_habitacionais` aparece desligada) e, sem ela, o filtro do setor Urbitá é fail-closed e
esconde todos os lotes. Por decisão do autor a regra passa a ser "tudo que **não** é regularização
fundiária": lote entra se o parcelamento dele não tem `regularizacao` verdadeira (lote sem
parcelamento também entra). Isso só precisa da leitura de `parcelamentos`, que já está ligada, então
o aviso some **sem ação do admin**. `manifesto.json` deixou de pedir `setores_habitacionais`
(sem bump de `versao`: não é schema); `listarSetoresHabitacionaisNucleo` e todo o corte por setor
saíram. Lógica pura em `frontend/terrenos-nucleo.ts` (era `terrenos-setor.ts`), ligada em
`_carregarTerrenos`. **Continua fail-closed**: sem ler parcelamentos nenhum lote aparece, com banner
(as glebas seguem), porque sem saber o que é regularização mostrar tudo exibiria o que a regra
esconde. O seletor de lote da Incorporação **não mudou** e segue excluindo também lotes de
parcelamento com setor habitacional.

**2. Parâmetros urbanísticos por lote (coeficientes e gabarito), no schema do app.** Pedido do autor
depois de ver a planilha `Quadro de Áreas Urbitá Etapas 1 a 6 v05` (aba `DadosLotes`): registrar
`coef_minimo`, `coef_maximo` e `gabarito_maximo` por **lote** sem levar a informação ao módulo
imobiliário, com o dado único por lote (o id do lote é único na tabela) e a conferência de que o lote do app continua sendo o do módulo (carimbo).
(A primeira versão deste item, com campos de negociação que eu mesmo inventei, foi descartada antes de
qualquer release: não era o que o autor pediu.)

- **Vínculo.** Tabela `lote_parametros` (`schema.json`, fim do arquivo): `imovel_nucleo_id` é o **id do
  lote no módulo** (o mesmo de `GET /imoveis/:id`) e é **único** (`unicos`). Junto vai um **carimbo** do
  lote no cadastro — `parcelamento_id`, `rua`, `numero_lote`, `quadra`, `conjunto`, `area_m2`, tirados
  dos campos-fonte e **não** do `id_legivel` (que é derivado). A coluna Vínculo da aba compara o carimbo
  com o lote de hoje: parcelamento/rua/número/quadra/conjunto diferentes → "Lote mudou" (edição
  bloqueada até "Reconfirmar vínculo"); só a área diferente → alerta, valores seguem valendo.
- **QA de leitura na Pinguim** (sessão filha, só GET): dos 63 lotes da etapa 1 da planilha, **63 casam
  com o Núcleo por (rua, número) e por área**, sem ambiguidade; `rua` só existe no parcelamento da etapa
  1 (nos outros é nula) e as etapas 2, 3, 5 e 6 ainda não têm lote no módulo. A restrição UNIQUE real em
  lote não foi confirmada (os dados de hoje não violam, e o doc do módulo não a declara) — por isso a
  unicidade que o app garante é a do **id**, não a de (rua, número).
- **Backend** (`backend/rotas/lote-parametros.ts`): `GET /lote-parametros` (qualquer usuário do app),
  `PUT /lote-parametros/:imovelId` (upsert; cadastro exige o carimbo mínimo — parcelamento, número e
  área; recupera a corrida do primeiro cadastro) e `POST /lote-parametros/importar` (até 300 lotes,
  resultado por lote), escrita só `escrita`/`admin`, parser numérico único, tetos das colunas, mínimo ≤ máximo.
- **Tela.** Colunas Coef. mín./máx., Gabarito e Vínculo para lotes; modal "Parâmetros do lote" (o PUT e o
  cache moram no Painel, que sobrevive ao modal sair da tela); **Importar coeficientes (CSV)** casa cada
  linha pelo par rua + número (sem acento/caixa), confere a área e mostra o que entra ANTES de gravar —
  só linha que casa com exatamente um lote. Dados da etapa 1 prontos em
  `referencia/dados/urbita-etapa-1-coeficientes.csv` (63 lotes, `cmax`, `uos`, `uso`).
- **Importação (regras que a revisão fixou).** Só vai o que a planilha traz (célula vazia ou coluna ausente = "não mexer", nunca "limpar"); o carimbo só no cadastro; linha de lote que já tem registro e mudou no módulo não entra; rua + número repetidos na planilha excluem todas as ocorrências; blocos de 300. O backend confere os invariantes (mínimo ≤ máximo, carimbo não apagável) contra a linha gravada e usa o parser estrito para o id do lote.
- **Não feito, de propósito:** o coeficiente mínimo e o gabarito não existem na planilha (só `Cmax`) e
  ficam vazios e editáveis; **os parâmetros ainda não alimentam o estudo** (hoje o estudo guarda os
  coeficientes digitados em `estudos`); glebas não têm parâmetros.
- **Sem migração e sem bump de `versao`** (tabela nova; o app só passa a ter a tabela depois de uma release
  instalada). **O QA da Pinguim ainda NÃO pode receber estes dados**: a instância roda a `0.1.40` anterior,
  sem a tabela, sem as rotas e sem a tela. Fica para o autor publicar a release (com este manifesto, que
  também já traz a chave nova do módulo), instalar na Pinguim e importar o CSV da etapa 1 pela tela.

Verificado: `validar-frontend.sh` e `validar-backend.sh` verdes. Mutações de controle nos casos de
render (filtro de regularização, clique na linha, leitura falha, `.salvando` ligado no modal, campos
bloqueados durante o PUT, cache atualizado no Painel com o modal fora da tela) reprovam o caso certo e
deixam a suíte de função pura verde.

**Fica para o autor:** publicar a release (Actions → release → Run workflow) com este manifesto — a `0.1.40`
instalada na Pinguim pede `setores_habitacionais` e não tem a tabela nem a tela —, instalá-la na Pinguim
("Incluir não homologadas") e importar `referencia/dados/urbita-etapa-1-coeficientes.csv` pela tela; conferir
que a sincronização do `schema.json` cria `lote_parametros` na instância (a execução real do schema é do
ambiente autenticado).

---

## 2026-10-14 — Conferência do importador com os 4 formulários na Pinguim

Pedido direto do autor. Os 4 formulários de `referencia/formularios/exemplos/` foram importados na Pinguim com o importador já com o id
impresso na criação (estudos 38 a 41, nome com ` (importador v3)`), todos com saída 0, releitura sem divergência e pagamento canônico
convertido nos dois Avançados. O `conferir-estudo`, rodado de novo depois, repete, nos Avançados, o que a nota da véspera registrou (Aurora, estudo 27: TIR 48,8% e
VPL R$ 29,8 mi; Vale do Sol, estudo 28: juros de clientes R$ 83,8 mi; a TIR 39,25% do Vale do Sol é medida desta rodada), e os achados do motor são todos já registrados em issue
(#835, #827, #832, e o alerta D14 esperado). Os estudos 25 a 28 foram apagados, com autorização, depois de conferir o nome de cada id.
Nota datada com a tabela e o resíduo: `historico/conferencia-importador-4-formularios-2026-10-14.md`. Só documentação; sem código,
schema ou migração.

---

## 2026-10-14 — Importador de formulários: o id do estudo sai assim que ele é criado

Raiz dos achados de revisão do PR de processo da skill `instancia-urbiverso`: o importador só imprimia o id do estudo no fim, então
uma execução que caía no meio deixava um estudo parcial que ninguém sabia achar. Agora, com `--executar`, o id sai
(`estudo criado: id <N>`) e vai ao arquivo de `--relatorio` antes de qualquer outra escrita; queda de rede durante a escrita passa pela
mesma limpeza das falhas HTTP (tenta remover o estudo; `--manter-em-falha` mantém, com o id na mensagem); e se a própria remoção cair,
o aviso traz o id. A única janela sem id é a rede cair durante o `POST` que cria o estudo, e o importador avisa para conferir a lista de
estudos. Só `scripts/formularios/`; sem schema, sem migração, sem `versao`.

---

## 2026-10-13 — Formulários v2: API canônica, importador que confere e chaves legíveis por máquina

Pedido direto do autor; fecha a #839: tornar os formulários simplificados confiáveis para qualquer pessoa ou IA criar um estudo
completo. Três frentes, a partir do diagnóstico da nota `historico/diagnostico-formularios-qa-2026-10-13.md`.

- **Backend (#839):** `POST /avancado/fases` (grupo de receita) e `PATCH …/fases/:fid` levam o `fluxo_pagamento` ao formato canônico
  (`componentes`) com a taxa de tabela do estudo; com `componentes` presentes, gravam como vieram. Teste em Express real com o grupo criado e
  o PATCH legado, e a mutação (apagar a chamada nas duas rotas) deixa 6 testes vermelhos.
- **Formulários:** chaves técnicas no formato `lista[n].campo`; vocabulário de distribuição de custo com lista; legenda explica a regra do
  percentual; conferência por vaga de custo (categoria × unidade, uma só linha de valor, valor na linha certa); base financiável por nome de linha.
- **Importador** (`scripts/formularios/importar_formulario.py`): valida antes de escrever, cria, normaliza o pagamento, relê, e roda o motor do
  repositório. Lê só a planilha (chave, rótulo e formato da célula). Testado com os 4 formulários (relê 0 divergência; resultado idêntico
  aos estudos 25–28) e com erros plantados, todos barrados sem escrever nada. Detalhes em `scripts/formularios/LEIA-ME.md`.
- **Fica para o autor:** a integração na skill de QA é mudança de processo (`.claude/`) e, pela regra R1, vai em PR próprio; o texto do
  roteiro está em `scripts/formularios/LEIA-ME.md`. Fora do alcance do importador, e avisado como tal: região de mercado, apelo comercial,
  imagem e vínculo com o Núcleo.

---

## 2026-10-13 — Dois projetos, quatro estudos na Pinguim e diagnóstico

Pedido direto do autor, sem issue: simular um Loteamento e uma Incorporação, cada um nos dois níveis, preenchendo os formulários
simplificados e criando os quatro estudos no app. Estudos **25** e **27** (Incorporação, Preliminar e Avançado) e **26** e **28**
(Loteamento), na instância Pinguim, em rascunho, prefixo `qa-`. Arquivos preenchidos em `referencia/formularios/exemplos/`; ferramentas em
`scripts/formularios/` (`exemplos_projetos.py`, `importar_formulario.py`, `aplicar-pagamento-canonico.ts`, `comparar-niveis.ts`).

- **Conferido:** os Preliminares fecham com a planilha e com o motor ao centavo; custos de obra iguais nos dois níveis.
- **Achado principal:** a API aceita o fluxo de pagamento legado e o motor calcula sem juros, carteira e repasse, em silêncio
  (TIR 35,58% contra 48,78% no mesmo estudo). Diagnóstico completo, achados do app, dos formulários e aprendizados em
  `historico/diagnostico-formularios-qa-2026-10-13.md`.
- **Fica para o autor:** decidir as issues abertas a partir do diagnóstico e a próxima versão dos formulários (chaves técnicas).

---

## 2026-10-13 — Quatro formulários simplificados de estudo (uma aba, quatro colunas)

Pedido direto do autor, sem issue: os quatro formulários de QA (`formulario-{preliminar,avancado}-{incorporacao,loteamento}`),
que tinham de 4 a 12 abas, viram **um arquivo por tipo de estudo com uma única aba** — Campo · Valor · Unidade · Chave técnica —,
para o preenchimento levar os dados a qualquer estudo. Saída em `referencia/formularios/`, gerada por
`scripts/formularios/gerar_formularios.py` (openpyxl; é a fonte, os `.xlsx` são derivados).

- **Zona de entrada (amarela):** todos os campos do estudo. Campo que o app aceita em várias unidades tem **uma linha por
  unidade**, todas em branco e manuais (preencher uma só); o Excel nunca converte uma na outra ali. Listas viram vagas
  numeradas ("Produto 3 — Preço"); Custos têm 28 vagas + 2 permutas físicas + 2 financeiras do terreno; Funding tem 1
  financiamento à produção + 3 dívidas + 3 equities. Percentual é percentual do Excel (4% = 0,04), não "pontos".
- **Zona de referência (cinza):** fórmulas do Excel. No Preliminar espelham `calcularProforma` inteira (cascata de áreas,
  catálogo, permutas com cap, deduções, custos, resultado, KPIs, equivalências de unidade). No Avançado só o que se deduz das
  entradas (inícios travados do cronograma, datas, VGV de tabela, repasse, pós-chaves, custos convertidos em R$); TIR, VPL,
  Proforma e Fluxo de Caixa ficam com o motor mensal do app.
- **Conferência feita:** as quatro planilhas foram preenchidas com os exemplos dos formulários originais, recalculadas no
  LibreOffice e comparadas com o motor real (`calcularProforma`): VGV, receita líquida, custos direto e indireto, resultado,
  margem, ROI e áreas fecham ao centavo nos dois Preliminares, também com as unidades alternativas (R$ total, % da obra,
  permuta em m² e em valor, cascata em m², % da poligonal e % da parcelável). No Avançado Incorporação o VGV (R$ 134.284.000),
  o repasse (60% e 50%) e o pós-chaves (20% e 50%) batem com os exemplos originais.
- **Suposição declarada na planilha:** a alíquota RET da instância (4%) é premissa de referência, não campo do estudo.
- **Fica para o autor:** conferir que o leitor aceita percentual como fração (0,04) onde os formulários antigos pediam pontos
  (4), e o rótulo de distribuição de custo (`Linear`/`Curva S`/`unit_delivery`…), que a observação 1 dos originais já deixava em aberto.

---

## 2026-10-04 — PDFs nas cores do tema claro: zero literais de cor no bundle

Pedido direto do autor, sem issue: a tela de Upgrades da instância avisava *"15 literais de cor
fora de token no bundle — frontend/index.js"* a cada release. Os 15 eram todos do CSS e dos SVG dos
dois documentos de impressão de `frontend/exportar.ts` (PDF da Proforma e PDF do Fluxo de Caixa),
que o `CLAUDE.md` tratava como exceção permanente. O autor autorizou reverter a exceção.

- **Como:** a janela de impressão recebe as regras `:root[data-theme="light"]` das folhas da página
  (`cssTemaClaro`, síncrona, sem rede) e fixa `<html data-theme="light">`. O CSS de impressão passa
  a usar só `var(--cor-*)`, com as bordas em `border: 1px solid` mais `border-color` à parte; os SVG
  ganham classes (`pos`, `neg`, `eixo`, `rotulo`, `linha`, `payback`), com `fill`/`stroke:
  currentColor` sobre o `color` da classe, no lugar de cor por atributo. O documento do fluxo foi extraído para `htmlFluxo`, puro, como já era `htmlProforma`;
  `exportarPDF` e `exportarFluxoPDF` viraram invólucros que passam o tema da página.
- **Sem a regra do tema** (folha de outra origem, seletor que mudou), o documento cai no texto preto
  do navegador, com bordas e linhas visíveis, e o console avisa. Medido no Chromium: origem em
  dark, cyberpunk e sem folha nenhuma.
- **Rede:** `scripts/guard-literais-cor-bundle.mjs` faz a conta da plataforma sobre o bundle
  buildado (etapa 7/8 do `validar-frontend.sh`), régua zero; o contador
  (`scripts/lib/literais-cor.mjs`) é cópia do auditor do `urbi-empacotar`, com bateria própria.
  Controle: com o `exportar.ts` da `main`, o guard acusa exatamente os 15 literais que a instância
  listou.
- **Fica para o autor:** publicar a release e conferir na Pinguim que a etapa "tokens de tema" do
  upgrade saiu do aviso. O corpo de conhecimento das lentes (`.claude/revisao/aprendizados.md`,
  `.claude/skills/revisar-pr-apps/SKILL.md`) ainda descreve a exceção antiga e é corrigido num PR
  só de processo (regra R1).

---

## 2026-10-04 — Identidade nova do módulo imobiliário e `shell_min` 0.56.23

Pedido direto do autor, sem issue: o boot da instância (shell `0.56.24`) acusou a obsolescência
`identidade-imobiliario-antiga`. O módulo imobiliário trocou de identidade no shell `0.56.23`
(SDK 93): `urbiverso/urbiverso::imobiliario` → `urbiverso/modulos-urbiverso::imobiliario`, porque
vai sair do repositório da plataforma para o de módulos. A escada: aviso desde 2026-10-03, erro em
2026-10-06, **gate em 2026-10-09** — a partir daí a instância recusa instalar uma release com a
chave antiga. O empacotador do SDK fixado (`57.0.0`, o do CI e do `release.yml`) não conhece esta
obsolescência e não a acusa: quem barra é a instalação. Não há data de quebra: a `0.1.40` instalada
segue carregando até a remoção do compat, autorizada após 2026-11-08.

- `manifesto.json`: a chave de `dependencias` passa a `urbiverso/modulos-urbiverso::imobiliario`,
  com o mesmo `versao_min` e as mesmas `entidades`. O slug segue `imobiliario`, então
  `urbiVerso.modulo('imobiliario', …)` e o resto do código não mudam. As permissões ligadas na aba
  Núcleo seguem valendo: a troca é só da chave, com as mesmas entidades e flags, e a plataforma
  registra que, com a identidade nova, os toggles ficam iguais (SDK 93: o `migrar_para` da
  obsolescência e a nota do SDK 93 em `compatibilidade.md`).
- `shell_min` `0.53.20` → **`0.56.23`**: a chave nova só resolve contra o catálogo do shell
  `0.56.23`. Num shell anterior a instalação seria recusada (`422`) por dependência não resolvida;
  o piso faz a recusa nomear a causa verdadeira, a versão do shell. É `shell_min`, e não `sdk_min`,
  porque a troca não muda a superfície do SDK (o `sdk_min` segue `87`). Sem migração, a `versao`
  segue `0.1.40`.
- Menções atualizadas: `docs/modelo-de-dados.md`, o comentário de `frontend/viabilidade-api.ts`,
  `README.md`, `INSTRUCOES-CODE.md` e o parágrafo do `shell_min` no `CLAUDE.md`. Quatro comentários
  que citavam o número do piso como vigente (`backend/rotas/varrer-tudo.ts`,
  `scripts/guard-tabelas-obsoletas.mjs`, `referencia/funding-capital-stack.md` e o da migração
  `037`, só no comentário) passam a dizer só que ele está acima dos pisos que citam, para não
  envelhecerem no próximo degrau.
- Sincronizado com a `main` depois do PR 828 (aba Terrenos só com lotes do setor Urbitá), que
  acrescentou `setores_habitacionais` às entidades do mesmo bloco: as três entidades (`imoveis`,
  `parcelamentos` e `setores_habitacionais`, todas `ler`) ficam sob a chave nova.
- `frontend/api-caminho-relativo.test.ts` passa a ler o manifesto: a chave de `dependencias` tem de
  ser a identidade atual, e o slug dela, o mesmo que o frontend passa a `urbiVerso.modulo()`. Sem
  isso nada no CI ficaria vermelho se a chave antiga voltasse, porque o empacotador do SDK fixado não
  valida o bloco `dependencias`.

Medido nesta sessão, com controle primeiro: o `urbi-empacotar` do SDK **93.0.0** publicado (o nível
da instância), sobre uma cópia da árvore com o manifesto da `main`, reproduziu os dois avisos da
instância — `identidade-imobiliario-antiga` e os 15 literais de cor. Sobre a branch, a obsolescência
some e o pacote é gerado; os 15 literais de cor, que este PR não tocou, continuavam (zerados pelo PR
seguinte, na seção acima). O `urbi-empacotar`
do SDK fixado empacota sem erro, mas a prova dele é fraca: ele também aceitaria a chave antiga.
`validar-frontend.sh` e `validar-backend.sh` verdes.

**Fica para o autor:**
- publicar a release (Actions → release → Run workflow) **antes de 2026-10-09**;
- homologar a release nova, e não a `viabilidade-a0.1.40_faebece6`: ela carrega a chave antiga,
  que a instância recusa instalar a partir de 2026-10-09;
- conferir que a produção roda shell ≥ `0.56.23` antes de homologar — abaixo disso a instalação é
  recusada pelo `shell_min`, e a versão atual segue no ar;
- depois da instalação, em Admin → Apps → viabilidade → Núcleo: **ligar** a leitura de setores
  habitacionais, que é flag nova (veio com a aba Terrenos e nenhuma release publicada a pedia) e
  por isso entra desligada no upgrade — a aba Terrenos esconde os lotes até lá —, e conferir que a
  de imóveis e a de parcelamentos seguem ligadas.

Recomendação, fora deste PR: subir o pin do `@urbiverso/sdk` (`57.0.0` → `93.0.0`), para o
empacotador do CI auditar contra o catálogo de obsolescências atual — hoje é a instância que avisa
primeiro.

---

## 2026-10-03 — Aba Terrenos do Painel: só lotes do setor Urbitá

Pedido direto do autor, sem issue: na aba **Terrenos** do Painel de estudos, lotes só aparecem se o
parcelamento deles pertence ao setor Urbitá; glebas, qualquer uma.

- **Como:** o lote herda o setor via `parcelamento_id` → `parcelamentos.setor_habitacional_id`; o
  nome do setor só existe em `setores_habitacionais`, então o `manifesto.json` passou a pedir
  `setores_habitacionais: ["ler"]` (sem bump de `versao`: não é schema) e entrou
  `listarSetoresHabitacionaisNucleo`. O setor é o que tiver "urbita" no `slug` ou no `nome`
  (sem acento nem caixa). Lógica pura em `frontend/terrenos-setor.ts`, ligada em
  `_carregarTerrenos` de `frontend/tela-dashboard.ts`.
- **Fail-closed:** setor não encontrado, ou leitura de setores/parcelamentos sem permissão ou com erro
  → nenhum lote aparece e um banner diz o motivo (as glebas continuam). Falha de leitura não marca a
  aba como carregada, então conceder a permissão vale na próxima visita; falha na paginação das
  próprias glebas/lotes continua derrubando a aba inteira ("Núcleo indisponível"). O filtro de regularização do seletor de lote
  desliga quando falha; aqui desligar mostraria justamente o que a regra esconde.
- **Paginação:** a aba trazia só a 1ª página (100) de glebas e lotes; como o corte é no cliente,
  passou a paginar em 200 até acabar — guiada por `paginas` quando a resposta traz, e por "página
  incompleta" só como reserva, para um teto de servidor menor que 200 não truncar a lista.
- **Fica para o autor:** conceder a leitura de **setores habitacionais** em Admin → Apps →
  viabilidade → Núcleo (a aba esconde os lotes até lá). O **seletor de lote da Incorporação não foi
  alterado** e segue a regra da #746 (exclui lotes de parcelamento com setor habitacional) — oposta
  a esta para lotes do Urbitá; estender a regra ao seletor é decisão do autor.

---

## 2026-10-02 — Rodada 15 encerrada: conferência EVI Urbitá em sessões filhas

Fechamento da rodada aberta em 2026-10-01 (`historico/rodada-15/planejamento.md`): as 14 issues
da fila fechadas por 13 PRs mergeados entre 2026-10-01 e 2026-10-02 (11 fecham as 14; o #817
fecha a #726, incorporada; o #803 é o plano), cada um revisado até zero bloqueantes, na ordem de
merge da tabela; o índice #800 fechou pelo PR 825.

| PR | Issues | Sessão |
|---|---|---|
| #805 | #793 | `[viab - 5]` |
| #804 | #790 | `[viab - 1]` |
| #803 | plano da rodada | orquestradora |
| #806 | #802 | `[viab - 6]` |
| #807 | #789, #749 (porte do PR #751 do fork) | `[viab - 2]` |
| #809 | #801 | `[viab - 3]` |
| #817 | #726 | `[viab - 8]` |
| #818 | #796 | `[viab - 9]` |
| #810 | #794 (a), #797 (a), #799 (a) — documentação | `[viab - 10]` |
| #821 | #798 | `[viab - 13]` |
| #819 | #792 (b) | `[viab - 7]` |
| #820 | #791, #816 | `[viab - 4]` |
| #822 | #795 itens 1 e 3 (2 e 4 mantidos) | `[viab - 11]` (absorveu a 12) |

A sessão de QA (`[viab - QA]`, ambiente `QA Apps`) entregou na Pinguim o gêmeo congelado do
estudo 15 (estudo 16, estado de 30/09 restaurado e conferido), apagou a linha 78 do estudo 15 e
criou os estudos de Loteamento 17 (Preliminar, zero divergências) e 18 (Avançado), com o
`conferir-estudo` rodado em todos e o resultado registrado no #800.

**O que a rodada mediu, para a próxima não redescobrir:**

- O App do Codex respondeu em todos os PRs enquanto teve cota e achou defeitos reais que as lentes
  nativas não acharam: a carteira zerada mesmo sem parcela no mês da venda (#807), o POST comum de
  uma segunda Construção deduplicado como se fosse semeadura (#806), o atalho de mês único ignorado
  pelo ramo legado de recebíveis (#821). Esgotou a cota ("usage limits") em vários heads do fim da
  fila, e isso está declarado em cada relatório. O Kimi não alcançou `api.moonshot.ai` em nenhum
  container da rodada (403 no CONNECT do proxy de saída, credenciais corretas), então toda fan-out
  saiu nativa, declarada como menos adversarial.
- A fila deixou de ser estritamente serial no meio do dia por decisão do autor ("autorizo todas as
  sessões a mergear os próprios PRs"). O custo foi previsível: cada merge sujou os PRs em revisão,
  e cada um deles sincronizou de novo, repetiu CI e uma rodada delta. O `merge=union` do
  `PROGRESSO.md` aguentou todas as sincronizações (três medidas conferidas em cada uma), mas o
  GitHub marca o PR `dirty` mesmo quando o git local resolve — sincronizar é obrigatório.
- Duas sessões filhas recusaram mergear por autorização transmitida entre sessões ("não chegou a
  mim por canal do autor") e entregaram o PR verde para a orquestradora mergear. É comportamento
  correto pelo `CLAUDE.md` e vale saber que acontece.
- Os itens 1 e 3 da #795 mexem na mesma linha do `schema.json`; o plano os separava em dois PRs e a
  sessão 11 parou antes de codar, com razão. Foram fundidos num PR só.

**Fica para o autor:**

- `distribuicao.md` do SDK 57.0.0 lista mudança de `opcoes` de enum como gatilho de bump da
  `versao` mesmo sem migração; o guard deste repositório recusa bump sem migração. O PR 822 seguiu
  o repositório e a release correspondente sai como upgrade de build. Decidir qual regra vale e
  registrar no `CLAUDE.md`.
- Reconfigurar o estudo 15 pela tela depois de publicar o #798 (Residencial: lançamento 25%, obra
  40%, janela de 3 meses; Não Residencial: mês único).
- Sincronização do `schema.json` pelo SDK no ambiente autenticado (CHECK das `opcoes` alargado).
- Oito issues novas abertas, todas P3, abertas pelas filhas durante revisão e QA e citadas no #800:
  #808 (CARTEIRA_RESSURGE no trimestral legado), #811 (duplicata pelo PATCH de categoria), #812
  (500 em `tipo` inválido no Preliminar), #813 (API não semeia obrigatórias), #814 (guia do
  Avançado sem Loteamento), #815 (resíduo do ate_marco com 2+ concentrados), #823 (nota A9
  vencida) e #824 (resíduo de R$ 0,28 com permuta e juros). Uma nona, a #816 (defasagem negativa),
  foi aberta e fechada dentro da rodada, pelo PR 820.
- ~~O PR #751 do fork (`maximilian-ia`) continua aberto~~ — fechado em 2026-10-02 com a nota de que
  o conserto foi portado pelo PR 807 em PR próprio, por decisão do autor.
- Testar a release `viabilidade-a0.1.40_faebece6` pela tela da Pinguim e **homologar** (Admin →
  Apps → viabilidade → Geral); só então a produção a enxerga.

### Pós-fechamento (2026-10-02): reconferência com o motor novo e release

Antes de publicar, a sessão de QA reexecutou `scripts/conferir-estudo.ts` com o motor da `main`
em `faebece6` (os 13 PRs da rodada) contra os inputs reais da Pinguim, que ainda rodava a release
anterior — só `GET`, nenhuma escrita. O que mudou e o que não mudou, estudo a estudo:

| Estudo | Números | Divergências antes → depois |
|---:|---|---|
| 14 (Preliminar EVI) | iguais | 0 → 0 |
| 15 (Avançado EVI) | TIR, VPL, exposição e receita bruta iguais; carteira máxima 96.746.861 → 93.984.908 (mês 41) | 5 → 1: saem `CARTEIRA_RESSURGE` e 3× `RETORNO_EQUITY_EXCEDE_RECEITA`; resta o D14 |
| 16 (gêmeo congelado) | idem; carteira máxima 96.746.861 → 93.984.908 | 3 → 1: saem `VENDA_BRUTA_NAO_RECONCILIA` e `CARTEIRA_RESSURGE`; `CARTEIRA_NAO_ZERA` não aparece; resta o D14 |
| 17 (Loteamento Preliminar) | iguais | 0 → 0 |
| 18 (Loteamento Avançado) | iguais | 2 → 1: sai `VENDA_BRUTA_NAO_RECONCILIA` (Δ 0,06); resta o D14 |

A única mudança numérica é a parcela no mês da venda do PR 807 (#789); o que sumiu é o que os PRs
807 e 809 (#801) prometeram; o que resta é o alerta D14, esperado. Nenhuma issue nova. O
relatório completo está em comentário no #800.

Com isso a release de build **`viabilidade-a0.1.40_faebece6`** foi publicada por
`workflow_dispatch` do `release.yml` na `main`, não homologada (`prerelease=true`), com a mesma
`versao` 0.1.40 — nenhuma migração entrou na rodada, então é upgrade de build na mesma versão.
A Pinguim (`aceitacao = 'releases'`) a instala sozinha se o auto-update estiver ligado; senão o
autor instala pela tela de Upgrades. ⚠️ O que a conferência acima **não**
exercitou: backend e tela — a instância ainda rodava a release anterior, então os consertos de
contrato de escrita (#791, #793, #802) e as telas (#798, #795, #796) só são testáveis depois do
upgrade, pelo autor, antes de homologar.

---

## 2026-10-02 — Custos em %: bases "receita recebida" e "custo de construção"

Decisão do autor (itens 1 e 3 da issue das bases de custo; 2 e 4 mantidos): duas unidades novas,
num PR só porque as duas mexem na mesma linha do `schema.json`.

- **`pct_recebido` (Avançado).** Base = Σ `recebimentoBrutoMensal` com juros de tabela — a mesma
  `receitaBruta` que o motor publica. Oferecida em marketing, manutenção pós-obra, marketing global,
  gestão e Outro (Diretos/Indiretos).
- **`pct_constr` (Avançado e Preliminar).** Avançado: `totalConstrucaoCustos` (Construção + Decoração +
  Gestão da obra, sem Outorga/Contingência), oferecida em Projetos. Preliminar: `projetos_modo` ganha
  `pct_constr` sobre `custoObras`, e divide a coluna `projetos_pct` com o `% VGV` (o modo diz a base).
  Reproduz a EVI: 1,6% × (96.000.000 + 6% de gestão) = R$ 1.628.160,00.
- **Schema.** Só valores novos em `opcoes` (`estudos.projetos_modo`, `avancado_linhas_custo.orcamento_unidade`)
  e na allowlist `UNIDADES_ORCAMENTO`. Sem migração, `versao` mantida pela regra deste repo — o
  `distribuicao.md` do SDK lista mudança de `opcoes` como gatilho de bump; divergência registrada no PR.
- **Contrato canônico preservado.** Valor digitado vira R$ canônico, como em toda unidade; a base só
  é reaplicada em linha legada (sem canônico).
- **Testes.** `frontend/bases-custo-pct.test.ts` (motor e Proforma), `frontend/premissas-projetos-construcao.test.ts`
  (fiação da tela de Premissas) e o caso de render `custos-bases-pct` (tela de Custos) — cada atribuição
  de base apagada deixa um deles vermelho.
- Guias `docs/avancado.md`, `docs/preliminar.md` e `docs/formulas.md` atualizados.















## 2026-10-02 — Fluxo de pagamento: a escrita recusa o componente que o motor não lê, e o repasse antes da venda não derruba o cálculo

Contrato de leitura de um componente de `fluxo_pagamento.componentes` numa fonte única,
`frontend/fluxo-pagamento-contrato.ts` (`erroComponentePagamento`): `participacaoPct` em todos,
`descontoPct` no `imediato`, `sinalPct` e `defasagemMeses` (inteiro ≥ 0) no `prazo_fixo` e no
`ate_marco`, além das âncoras que já eram exigidas — sempre `typeof number`, porque o motor soma
sem converter. `validarFluxoPagamento` (`backend/rotas/avancado.ts`) usa essa função, então o PATCH
de fase passa a responder `400 FLUXO_PAGAMENTO_INVALIDO` aos corpos da QA (prazo_fixo sem
`sinalPct`/`defasagemMeses`, ate_marco sem defasagem, defasagem negativa). Inventário antes de
endurecer: o único caminho de escrita validado é o PATCH de fase; a tela grava pelo
`componentesDoLegado`, que produz todos os campos, ou devolve o persistido verbatim. Passam a ser
recusados o plano gravado incompleto pela API e o sinal ou desconto fora de 0–100 digitado no
modal — e o modal (`erroFormularioPagamento`) confere o mesmo `erroComponentePagamento` sobre o
array que vai gravar, então o usuário vê a mensagem antes do Aplicar. A leitura **não** mudou — nenhum
default novo —, e o inventário do `conferir-estudo.ts inventario` ganhou a coluna `ilegivel` para
medir na instância as linhas já gravadas fora do contrato (pendência do autor/QA: rodar).

Motor: `componentesEfetivosSafra` aplica `Math.max(mesPagamento, safra)` no `concentrado` — o
repasse anterior à venda é recebido no mês da venda, sem juros e como recebimento à vista (fora
da série de repasse, que segue sendo pagamento único), em vez de `pagamentosConcentrado`
lançar e a tela do estudo quebrar. A reconciliação acusa o caso como alerta
`REPASSE_ANTES_DA_VENDA`; os três testes de identidade por componente que usavam esse caso como
veículo de `COMPONENTE_INVALIDO` passaram a usar o alerta novo. Sem migração, `versao` intacta.
## 2026-10-02 — Permuta física é parte das unidades alocadas: backend e invariantes alinhados ao motor

Decisão do autor na #792, opção (b): o motor (`reservarPermutasFisicas`, sem mudança) lê as unidades
permutadas como PARTE das alocadas; backend, invariantes e a tela de Receitas as liam como
ADICIONAIS. Com catálogo 200 e 20 permutadas a tela só deixava alocar 180, e o motor tirava as 20 de
novo: R$ 6 mi de VGV vendável sumiam no estado da issue, sem aviso. Agora:

- backend (`backend/rotas/avancado.ts`): `saldoTipologiaNoEstudo` = catálogo − alocado (as três
  portas — POST/PATCH de alocação e PATCH de tipologia — herdam); o teto da permuta física é o
  alocado (`saldoPermutaDisponivel`, `422 PERMUTA_SALDO_EXCEDIDO`), não o catálogo; e as portas
  que reduzem o alocado — PATCH e DELETE de alocação, DELETE de grupo — recusam deixar a permuta
  acima do que sobra (`permutaCabeAposReducao`, `422 PERMUTA_EXCEDE_ALOCADO`), achado da revisão —
  só quando a escrita piora a folga, para estudo já gravado em violação não travar operação neutra;
  as duas guardas contam só alocação de grupo de receita (de onde o motor reserva) e só linha de
  permuta que o motor reserva (inteira e >= 1), achado do App do Codex; `GET .../receitas` passou a
  varrer todos os grupos (era uma página de 100), para o motor ver o mesmo recorte — e também o
  `GET .../fases` da tela de Receitas e a numeração do POST de grupo, para a tela mostrar e editar o
  que o motor conta; e o PATCH do
  catálogo tem piso em max(alocado, permutado), para estudo legado com permuta acima do alocado não
  perder unidades já prometidas;
- invariantes (`validarProduto`): `PRODUTO_EXCEDE_ESTOQUE` só com alocado > catálogo;
  `PRODUTO_SUBALOCADO` = catálogo − alocado; erro novo `PERMUTA_FISICA_EXCEDE_ALOCADO` (só sobre linha
  que o motor reserva — inteira e >= 1); o estoque
  mensal baixa só as vendáveis (a reserva do motor), e as reservadas saem na entrega;
  `unidadesNaoAlocadasPorTipologia` perdeu o parâmetro de custos;
- telas: `_saldo` de Receitas e o banner de Tipologias deixaram de descontar permuta;
  `scripts/conferir-estudo.ts` confere unidades contra o alocado e a permuta contra o alocado.

Nenhum número publicado muda. Estudo montado na regra antiga (alocado + permutado = catálogo) calcula
igual e passa a mostrar `PRODUTO_SUBALOCADO` (alerta). Sem migração, `versao` não bumpa. Testes:
`frontend/fluxo-permuta-semantica.test.ts` (os da issue, ajustados à opção b), casos em
`fluxo-invariantes.test.ts` e requisições HTTP reais em `backend/rotas/avancado-custos-rota.test.ts`;
cada mutação (saldo voltar a descontar, teto voltar ao catálogo, invariante voltar a somar, estoque
voltar a baixar a quantidade bruta) deixa testes vermelhos.
## 2026-10-02 — Receitas do Avançado: janela Pós-chaves de 1 a 12 meses e "à vista, mês único"

Desenho aprovado pelo autor na issue: a janela comercial depois da entrega deixa de ser 12 meses
fixos e passa a ser do Grupo.

- **Dado.** `absorcao.pos_chaves_meses` (opcional, inteiro de 1 a 12; ausente = 12), só no modo
  `distribuido` — curva `personalizado`/`linear` legada segue com 12. Sem coluna nova nem migração: o
  JSON de absorção já é livre, e a `versao` não bumpa. `validarAbsorcao` recusa valor fora da faixa,
  não numérico ou em outro modo; `mesesPosChaves` aplica a mesma regra, fail-closed.
- **Motor.** `mesesPosChaves` em `frontend/fluxo-shared.ts`; `faixasAbsorcao`/`periodoAbsorcao`
  recebem a janela como parâmetro OBRIGATÓRIO (omitir é TS2554); `absorcaoMensal` e
  `ultimoMesRecebivelLinha` leem a janela do Grupo. Estudo sem o campo dá resultado idêntico (teste
  de regressão).
- **Mês único.** Atalho do formulário, sem flag gravada: 0% nos três períodos e janela de 1 mês
  (`ehMesUnico`/`alternarMesUnico` em `frontend/fluxo-absorcao-editor.ts`). Venda depois da entrega já
  é à vista no contrato canônico (`componentesEfetivosSafra`); o ramo legado de recebíveis não aplica
  essa regra (achado P1 do App do Codex), então num Grupo com "Plano não migrado" o atalho fica
  indisponível, com nota na tela, até o Fluxo de Pagamento ser aplicado. O ramo legado não foi tocado:
  mudá-lo mudaria estudos existentes.
- **Tela.** Modal de Absorção com o campo "Janela Pós-chaves" e o par Não/Sim de "mês único"; o aviso
  do Cronograma deixou de dizer "12 meses fixos".
- **Prova de fiação.** Caso de render `modal-absorcao-janela`: trocar a janela do formulário pela
  constante, tirar `alternarMesUnico` do clique ou tirar a trava dos campos deixa o render vermelho.
- Guias `docs/avancado.md` e `docs/modelo-de-dados.md` atualizados.
## 2026-10-02 — Custos do Avançado: categoria canônica "Manutenção pós-obra"

Decisão do autor (ramo a da issue): a manutenção pós-obra deixa de ser um "Outro" sem descrição na
Proforma do Avançado e vira categoria do grupo Diretos.

- **Categoria.** `CATEGORIA_MANUTENCAO_POS_OBRA` em `frontend/fluxo-shared.ts`; entra no catálogo de
  Diretos (R$ ou % VGV) em `frontend/tela-fluxo-custos.ts`.
- **Distribuição.** Escolher a categoria grava `cronograma_evento: 'pos_obra'` e solta a âncora de fase;
  o deslocamento de um mês continua sendo Customizado.
- **Proforma.** Bucket próprio em `frontend/proforma-avancado.ts`, depois de Decoração e antes de
  Despesas Financeiras. Sem backend, schema ou migração: a `versao` não bumpa.
- **Teste.** `frontend/manutencao-pos-obra.test.ts` mede a Proforma e a fiação da tela (apagar a
  atribuição do evento deixa o teste vermelho).
- Guias `docs/avancado.md` e `docs/formulas.md` atualizados.
## 2026-10-02 — Cenários: o estresse de "custo de obras" move o KPI inteiro

Decisão do autor (ramo a da issue 726): o fator da variável `custo_obras` passa a incidir também na
decoração, de modo que estressar ±X% mova o KPI "Custo obras" (construção + decoração + gestão) em
exatamente ±X%. Muda os números de Bear/Bull e do tornado em Incorporação com decoração lançada;
Loteamento não muda. Sem migração, `versao` mantida. Teste novo em `frontend/proforma.test.ts` fixa a
identidade (falha na base, passa com o conserto); guia `docs/preliminar.md` atualizado.

## 2026-10-01 — Reconciliação da carteira de recebíveis: parcela no mês da venda e dois falsos positivos

`carteiraSaldoSafra` (`frontend/fluxo-caixa-motor.ts`) nunca lia o pagamento do próprio mês da
safra: com `defasagemMeses = 0` (1ª parcela no mês da venda — o plano da EVI de 25/09) a carteira
ficava superestimada pela 1ª parcela até o grampo final e, com N_s = 1, terminava com o principal
inteiro (`CARTEIRA_NAO_ZERA` falso, safra 41 do estudo 15 da Pinguim). Convenção escolhida e
documentada: `saldo_s,s = principal × (1 + taxa) − parcela_s,s` — a PMT é postecipada, a 1ª parcela
carrega um período de juros e só a amortização sai do saldo. É a única leitura em que a carteira
espelha os pagamentos que o motor já gerava; o recebimento não muda (nenhuma linha de pagamento foi
tocada). `calcularRecebiveisComponentes` reparte a 1ª parcela pela mesma convenção (juros =
principal × taxa), em vez de juro 0 com o período inteiro caindo como resíduo na última parcela. O
`concentrado` pago no próprio mês da safra também zera em `s`.

Validador (`frontend/fluxo-invariantes.ts`), porte do conserto do PR 751 (fork, parado desde 16/09;
refeito aqui por decisão do autor): `validarContratacao` recompõe o esperado por
`vendaBrutaContratadaMensal`, com o `round2` mensal do motor (o arredondamento único no fim divergia
por centavos e acusava `VENDA_BRUTA_NAO_RECONCILIA`); `CARTEIRA_RESSURGE` isenta o `concentrado`,
que capitaliza por desenho, e `CARTEIRA_NAO_ZERA` continua valendo para todos. E o que escondia o
defeito da carteira: `validarSafrasReceita` dava `break` na primeira safra com divergência de cada
linha; agora coleta a primeira divergência de cada código **por componente**, em todas as safras.

- Teste novo: `frontend/fluxo-carteira-reconciliacao.test.ts` — os três casos da issue da carteira,
  `COMPONENTES_EVI` em todas as safras até o fim da obra (antes: `CARTEIRA_RESSURGE` em toda safra),
  o mesmo plano com 1ª parcela no mês da venda (incluindo a safra do marco), o não-mascaramento e um
  caso equivalente ao estudo 15 por `calcularFluxo`.
- Prova de fiação medida contra a suíte de frontend inteira, uma mutação por vez: apagar a leitura
  de `porMes.get(safra)` (2 vermelhos no 1º commit; 3 sobre o código final, abaixo), tirar a isenção do `concentrado` (4), devolver o `break` por
  linha (1), tirar a repartição de juros da 1ª parcela (1, depois de acrescentar o teste que faltava
  — a primeira medição desta mutação deu verde).
- Rodada 1 de revisão (App do Codex + lentes nativas), consertos: o grampo de N_s = 1 só vale com
  parcela no mês da venda (parcela única antes da venda, por defasagem negativa persistida, voltava a
  esconder o `CARTEIRA_NAO_ZERA`); a chave do aviso por componente é a POSIÇÃO no plano, não o
  rótulo (dois componentes homônimos colapsavam); o teste da `CARTEIRA_RESSURGE` passou a provar que
  ela segue ativa para `prazo_fixo` e `ate_marco`. Mutações medidas na suíte inteira, uma por vez:
  grampo sem a condição da parcela (1 vermelho), chave por rótulo (1), `RESSURGE` desligada para todos
  os tipos (1), e a leitura de `porMes.get(safra)` apagada de novo, sobre o código final (3).
- Rodada 2: o `concentrado` que recebe o resíduo de um `ate_marco` sem prazo chega como cópia, e o
  mapeamento dela de volta à posição persistida não tinha teste — usar a cópia direto, ou a posição
  entre os efetivos, ficava verde. Caso novo com dois concentrados e o resíduo transferido: as duas
  mutações dão 1 vermelho cada. Achado de passagem, fora do escopo: com dois ou mais concentrados o
  resíduo é somado a CADA um (participações somam mais de 100%; medido 120%), e a reconciliação
  acusa `SOMA_COMPONENTES_DIVERGE`.
- Rodada 3 (App do Codex): com parcelas antes E depois da venda (defasagem negativa, N > 1) o grampo
  ainda zerava o saldo — a parcela antecipada nunca é abatida da série, então o que sobra não é
  resíduo. Agora nenhum grampo vale quando há parcela antes da venda; com N = 2 a `main` acusava e
  este PR passara a esconder, com N = 3 as duas escondiam. Mutação (grampear sempre): 1 vermelho.
- Achado de passagem, fora do escopo: `CARTEIRA_RESSURGE` falso no parcelamento trimestral do legado
  com juros > 0 (o saldo capitaliza na carência antes do 1º vencimento) — registrado como issue nova.
- Efeito visível: em planos com 1ª parcela no mês da venda, a carteira e a carteira máxima ficam
  abaixo do que saíam antes; registrado em `docs/avancado.md` e `docs/formulas.md`.
- Endereços `arquivo:linha` deslocados pelo diff no motor, consertados: `frontend/proforma-avancado.ts`,
  `referencia/fluxo-investidor-formulas.md` e `referencia/padrao-incorporacao.md` (quatro, dois deles já vencidos na `main`).
## 2026-10-01 — Custos: a semeadura das linhas obrigatórias é idempotente

Duas execuções concorrentes da semeadura de Custos (duas abas, remontagem do componente) criavam
duas linhas "Preço" no Terreno — e podiam duplicar Construção ou Corretagem de vendas, que o motor
soma. Decisão do autor: idempotência no servidor + single-flight na tela, sem índice único e sem
migração.

- **Catálogo único.** `LINHAS_OBRIGATORIAS` saiu de `tela-fluxo-custos.ts` para
  `frontend/fluxo-shared.ts` (módulo sem dependências), com `eSemeaduraObrigatoria`; o backend o
  importa, em vez de manter um espelho à mão.
- **Servidor.** `POST /estudos/:id/avancado/custos` com `semeadura: true` no corpo, categoria
  obrigatória do grupo e sem subcategoria confere `avancado_linhas_custo` do estudo e devolve a
  existente (`200`, menor `id`) em vez de criar. A marca explícita existe porque, sem ela, um POST
  comum de uma 2ª Construção com orçamento teria os campos descartados em silêncio (achado do App
  do Codex na revisão); sem a marca a rota cria como sempre. Conferência e criação correm em fila por `(estudo, grupo, categoria)` — sem a fila as
  duas requisições conferem antes de qualquer uma criar. A fila é do processo: com mais de uma
  réplica do backend a janela volta entre réplicas, e a tela é a primeira defesa.
- **Tela.** `_garantirLinhasObrigatorias` guarda a semeadura em voo por estudo (no módulo) e
  reconsulta o servidor antes de criar, quando a lista local diz que falta alguma.
- Linha com subcategoria (permuta física/financeira) continua criando; subcategoria só com espaços
  conta como ausente (a mesma regra da validação de subcategoria do Preço); duplicata legada não é
  apagada nem renumerada (a autocura ficou fora). A tela mescla o resultado da semeadura por `id`
  em vez de substituir a lista.
- Fora do escopo, registrado: o `PATCH` que troca a categoria de outra linha para uma das três
  continua podendo criar a duplicata (o alerta de duplicata segue acusando).
- Testes: sete casos em `backend/rotas/avancado-custos-rota.test.ts` (Express real, `DadosFake`
  com `criar` atrasado para a corrida existir) e o caso de render `custos-semeadura` (duas instâncias
  no mesmo estudo, remontagem e carga com lista velha, contra um servidor falso que cria sempre).
  Prova de fiação medida, 7 de 7 mutações vermelhas: sem a fila do servidor, sem a guarda do
  servidor, sem o `trim` da subcategoria, servidor ignorando a marca `semeadura`, sem o
  single-flight da tela, sem a reconsulta da tela, tela sem mandar a marca.
- `docs/avancado.md`: Custos diz que cada uma das três linhas é criada uma única vez por estudo,
  mesmo em duas abas, e que a removida volta na abertura seguinte (a semeadura recria a categoria
  que faltar — comportamento anterior, mantido); Instruções para não humanos descreve o `200`
  idempotente.
- Sem migração; `versao` do `manifesto.json` mantida.

## 2026-10-01 — Rodada 15 aberta: conferência EVI Urbitá em sessões filhas

Fechado o registro da conferência de QA da EVI Urbitá (estudos 14 e 15 da Pinguim, índice #800):
criadas as issues #801 (`RETORNO_EQUITY_EXCEDE_RECEITA` acusa equity de R$ 0 quando a receita
líquida do mês é negativa) e #802 (semeadura das linhas obrigatórias cria "Preço" em duplicidade
por concorrência — o servidor não tem unicidade), comentários em #791 e #798 com o que o estado de
01/10 do estudo 15 mostrou, e a nota de estado no #800: o estudo 15 **mudou depois da conferência**
(Curva S, funding vazio, absorção dos dois grupos, tudo pela tela), as medições das issues são de
30/09 e a referência passa a ser um gêmeo congelado. Os testes "que falham hoje" das #789, #790,
#791 e #801 foram reconferidos numa worktree limpa da `main` (`c4e7d0c`), inclusive o esboço de
backend da #791, que nunca tinha rodado e falha como esperado.

O autor respondeu às dez perguntas do fechamento aceitando as recomendações; cada decisão está em
comentário na própria issue (#792 b, #794 a, #795 itens 1 e 3, #796 a, #797 a, #798 aprovado,
#799 a, #726 a). A rodada executa em **sessões filhas** orquestradas; fila, ondas, modelos e riscos
em `historico/rodada-15/planejamento.md`. Este PR é o PR 0 da fila: só documentação.
## 2026-10-01 — Taxa de desconto 0% deixa de virar 12% no motor do Avançado

- `calcularFluxo` lia a taxa com `n(config.taxaDescontoAa) || 12`, e o `||` engolia o `0`: o backend aceita 0 a 100, mas o VPL a 0% saía igual ao de 12%. Agora `taxaDescontoOuPadrao` (`frontend/fluxo-caixa-motor.ts`) devolve 12 só para valor ausente (`null`, `undefined`, vazio ou não numérico) e preserva o `0`.
- Mesma classe em `frontend/tela-funding.ts` (`Number(params.taxa_desconto_aa) || 12`): trocado pelo mesmo helper. As demais telas já liam com `?? 12`. A tela Financeiro não barra 0 na taxa de desconto (só valida juros de tabela), então não mudou.
- Teste novo `frontend/fluxo-taxa-desconto-zero.test.ts`: VPL a 0% = soma do fluxo, controle a 12%, taxa ausente = 12 e regressão de 10% e 12% contra o VPL medido no motor anterior (29.248.604,99 e 29.054.009,82). Voltar ao `|| 12` no motor deixa o primeiro teste vermelho (medido); a fiação da tela Funding, que só importa o helper, é travada por um teste que lê o texto da tela (também medido com a mutação).
- A citação de `proforma-avancado.ts` para `fluxoMensal` foi reajustada à nova linha. Guia `docs/avancado.md` atualizado. Sem migração: `versao` não bumpa.
- `validar-frontend.sh` verde.

---
## 2026-10-01 — Rotas `/avancado/*`: entrada numérica inválida volta 400, não 500

Entrada não numérica numa escrita de tipologia, linha de custo, operação de funding ou cenário
chegava crua ao shell, que a recusa por tipo, e o `catch` genérico devolvia a recusa do CLIENTE como
`500 ERRO_INTERNO`. Agora `coagirOuRecusar` (`backend/rotas/avancado.ts`, sobre o parser único
`coagirNumericosDeclarados`, o mesmo de `/estudos`) roda na fronteira de POST e PATCH das quatro
famílias e responde `400 CAMPO_INVALIDO` nomeando o campo. Efeito colateral pedido: string decimal
estrita (`"12.5"`) passa a ser aceita e gravada como número — antes o shell a recusava.
Em `PATCH` de tipologia, a coerção roda depois do `400 QUANTIDADE_INVALIDA` (contrato anterior para
o que nem é número) e antes do portão de saldo.

- Fases e alocações não mudam: usam `Number(x) || 0`, que descarta `NaN` (o caso do relato). Não
  medi o que o shell faz com `Infinity` (`Number('1e999')`), que atravessa o `||`; fica fora deste
  PR.
- Teste: `backend/rotas/avancado-coercao-rota.test.ts` (Express real, `DadosFake` que reproduz a
  regra `typeof === 'number'` do shell). Prova de fiação medida: neutralizar, uma a uma, cada uma das
  7 chamadas de `coagirOuRecusar` e a coerção do `PATCH` de tipologia deixa a suíte vermelha (8 de 8).
- Sem migração; `versao` do `manifesto.json` mantida.
- `scripts/enderecos-doc-excecoes.mjs`: a exceção de `avancado.ts:1134,1148` foi retirada porque o
  deslocamento de linhas deste PR fez o endereço passar a resolver — o guard exige a remoção. A
  citação em si segue descrevendo código anterior; é nota consultiva em `referencia/`.

## 2026-10-01 — Contrato de módulos (`dependencias`) e tag de release `-a`

Pedido direto do autor, sem issue: a instância (shell `0.56.21`) acusou, no boot e no upgrade para
`0.1.40`, três avisos. O que cada um era e o que foi feito:

- **`manifesto-dependencias-nucleo`** (erro a partir de 2026-10-03, **gate** — reprova no
  empacotamento, no CI e na instalação — a partir de 2026-10-06). `dependencias_nucleo` e
  `permissoes_nucleo` saíram do `manifesto.json`; no lugar, o bloco `dependencias` com
  `urbiverso/urbiverso::imobiliario` (`versao_min` `1.0.0`, `imoveis` e `parcelamentos` com `ler`,
  as mesmas flags de antes) e `sdk_min: 87`, que o bloco exige. O `shell_min` fica em `0.53.20`,
  acima do par `0.53.10` que o contrato pede. Os toggles já ligados na aba Núcleo continuam valendo.
- **Frontend na mesma release** — com `dependencias` o shell deixa de montar `/nucleo/*` para a app,
  então as quatro leituras (`/glebas`, `/lotes`, `/parcelamentos`, `/imoveis/:id`) passaram de
  `urbiVerso.nucleo(c)` para `urbiVerso.modulo('imobiliario', c)`; no imobiliário o caminho não
  muda, só o prefixo. Isso fecha também `urbiverso-nucleo-frontend` (quebra em 2026-10-21), que a
  instância não chegou a acusar porque a detecção lê o fonte; e o `req-nucleo`, que só existia num
  comentário do backend. Auditoria de obsolescência rodada com o catálogo do monorepo (SDK 88):
  3 achados na `main`, 0 na branch.
- **`tag-release-v`** (recusa a partir de 2026-12-27). O `release.yml` passa a cunhar
  `viabilidade-a<versao>_<sha8>`. As releases `-v` publicadas ficam como estão.
- **15 literais de cor** — não muda: é a exceção registrada do `frontend/exportar.ts` (CSS da janela
  de impressão/PDF), ver § Contratos inegociáveis do `CLAUDE.md`.

⚠️ **Validação parcial nesta sessão.** A política de rede do ambiente negou tanto
`npm.pkg.github.com` (SDK) quanto `registry.npmjs.org` (403 nos dois), então `validar-frontend.sh`
não instalou nada. Rodou: os guards estáticos (JSON, tokens, props, box model, endereços, fiação,
aba default, tabelas obsoletas), o teste `api-caminho-relativo` transpilado com o `tsc` global
(verde, e vermelho nas três mutações de controle: slug errado, caminho com `/nucleo`, chamada por
`api()`), o validador de manifesto do monorepo (zero erros) e a auditoria de obsolescência. A
validação completa (typecheck, suíte, build, render) é a do CI do PR. O pin do SDK continua em
`57.0.0`: subir exige regenerar o `pnpm-lock.yaml`, que precisa do registry.

O `validation.yml` passou a rodar o mesmo `urbi-empacotar` do `release.yml`, para que o
empacotador do SDK fixado leia o manifesto (`sdk_min` e `dependencias`) no PR, e não pela primeira
vez na release. O `INSTRUCOES-CODE.md` ganhou nota de superação nos três trechos que ainda
prescreviam o contrato do núcleo.

## 2026-09-30 — Preliminar: saem "Marketing global / estrutura" e "Valor venal do terreno (outorga)"

Pedido direto do autor, sem issue: retirar os dois campos de **todos** os estudos Preliminares
(Incorporação e Loteamento), aba Premissas › Custos. Saem da tela, do motor, do schema e dos dados:

- **Tela:** os campos e o interruptor "Considerar Marketing global / estrutura".
- **Motor** (`frontend/proforma.ts`): o custo indireto deixa de ter a parcela de marketing global, e
  o custo de **outorga** — que só existia a partir do valor venal — deixa de existir; a chave
  `outorga` sai do resultado, com a linha da Proforma, do PDF/CSV e do gráfico de custos. A chave
  `marketingGlobal` virou **`standVendas`**: o que restava nela era só o Stand de vendas do
  Loteamento (que **fica**), e a linha passou a se chamar "(-) Stand de vendas".
- **Schema/dados:** `estudos.marketing_global_pct`, `considerar_marketing_global` e
  `valor_venal_terreno_m2` saem do `schema.json`; a migração `041` esvazia o dado
  (`limparColuna`) e a `versao` sobe para `0.1.40`.
- **Coeficientes de aproveitamento** (mínimo/máximo) **ficam** como campos de Terreno & Áreas. O
  máximo alimenta o teto de aproveitamento; o **mínimo** era lido só pelo custo de outorga e passa a
  ser dado cadastral sem efeito na Proforma — se ele deve sair também, é decisão à parte.
- **PATCH de estudo:** as três chaves entraram em `CAMPOS_APOSENTADOS` (aba aberta através do
  deploy não pode quebrar o Salvar).

⚠️ **Os números dos estudos existentes mudam, de propósito:** quem tinha marketing global (1 % do VGV
por padrão) ou valor venal preenchido deixa de carregar esse custo, e o Resultado sobe na mesma
medida. Não há migração de valor para outro campo.

## 2026-09-30 — #784: Produtos da Incorporação por % da área privativa fechada

Continuação da #781, pedida pelo autor para o Preliminar de **Incorporação**. Base do percentual,
por decisão do autor: **as áreas privativas fechadas** de Terreno & Áreas (residencial + não
residencial); as abertas ficam fora. Cadastro por **%**, **Unidades**, **Tipo** e preço; **Área
total** e **Área média** calculadas; Σ% = 100% com o mesmo bloqueio do Loteamento (tela e
`422 SOMA_ALV_INVALIDA` na submissão, só em estudo Preliminar — o Avançado não tem tela para
corrigir o catálogo).

- Ponto único da base: `baseProdutosM2` (`frontend/proforma.ts`) — ALV no Loteamento, área privativa
  fechada na Incorporação. `produtosDoEstudo` passa a derivar a área nos dois tipos; Resultado,
  Proforma, Cenários, exportação e Apelo Comercial herdam sem edição própria (a faixa de consistência
  de Gráficos ganhou a base e o rótulo por tipo).
- Sem mudança de `schema.json` nem de `versao`: reaproveita a coluna `pct_alv` da migração 040.
  Produto legado (sem `pct_alv`) mantém a área que tinha.
- Grid de 8 colunas nos dois tipos (`colunasProduto`); o indicador "Área alocada / Registrada /
  Diferença" da #573/#693 sai e dá lugar ao "Alocado / Área privativa fechada / Restante".
- `diferencaAreaAlocada` do motor agora compara com `areaVendavel` (a mesma base do cadastro); com
  a Área Privativa Total (com as abertas) o banner de Gráficos acusaria "falta alocar" sempre.
- Trocar o tipo do rascunho converte a área derivada da base de ORIGEM nas duas direções e limpa
  `pct_alv` (`areasParaTrocarDeTipo`); antes só Loteamento → Incorporação.
- Mudança de número declarada: a permuta física da Incorporação lê a área do catálogo por tipo, então
  estudo cujo catálogo não fechava com a base muda de permuta ao repartir os percentuais.
- Docs: `docs/preliminar.md`, `formulas.md`, `modelo-de-dados.md`, `apelo-comercial.md`.
- Fiação medida: com a derivação limitada ao Loteamento, 5 testes ficam vermelhos; sem o indicador no
  template, o caso de render `catalogo-produtos-incorporacao-pct` fica vermelho.

## 2026-09-29 — #781: Produtos do Loteamento por % da ALV

Pedido direto do autor, só para o Preliminar de Loteamento. No cadastro de Produtos os campos
preenchidos passam a ser **% da ALV**, **Unidades** e **Tipo** (Residencial | Comercial), além do
preço R$/m²; **Área total** (ALV × %) e **Área média do lote** (÷ unidades) são calculadas e seguem
para Resultado, Gráficos, Proforma, Cenários, exportação e Apelo Comercial. A soma dos percentuais
tem que ser 100% da ALV: sem isso a tela recusa "Salvar premissas" e o backend recusa a submissão
(`422 SOMA_ALV_INVALIDA`); catálogo vazio não bloqueia. Esta regra substitui, só no Loteamento, o
caráter informativo do aviso de área da #693.

- Cálculo puro em `frontend/produtos-alv.ts`; o motor lê o catálogo por `produtosDoEstudo`
  (`frontend/proforma.ts`), que no Loteamento devolve a área média derivada.
- Coluna nova `preliminar_produtos.pct_alv` (decimal 7,4), migração `040` (no-op documentado) e
  `versao` 0.1.39. **Sem backfill:** produto legado (sem `pct_alv`) mantém a área que tinha — o
  percentual dele é derivado na leitura (`área × unidades ÷ ALV`), o que reproduz VGV e nº de lotes
  idênticos; a primeira edição da linha grava o `pct_alv`. Reimplementar a cascata de áreas dentro
  da migração criaria uma segunda cópia de uma regra que muda.
- O Tipo do Loteamento governa só unidades e preço médio por tipo; permutas seguem no bucket único
  residencial (a tela de Permutas do Loteamento só tem controles residenciais).
- Tabela de 8 colunas com largura mínima e rolagem no contêiner (não cabe em 600 px).
- `PATCH` de produto valida `pct_alv` (0–100, parser estrito); a soma só é conferida no salvar e na
  submissão, porque a edição é linha a linha.
- Estudo legado de Loteamento cuja soma de áreas não é a ALV abre com o mesmo VGV, mas só salva
  premissas depois de os percentuais somarem 100% — o que muda a área de ao menos um produto. É o
  custo declarado da regra dura; sem ALV a regra não se aplica, para não travar o Terreno & Áreas.
- Primeira edição de linha legada só grava `pct_alv` com ALV positiva (senão gravaria 0 e destruiria
  a área); limpar o input grava 0, e a API recusa `null`.
- Trocar rascunho de Loteamento para Incorporação grava a área derivada em `area_media_m2` e limpa
  `pct_alv` (senão o VGV zeraria na troca).
- Docs: `docs/preliminar.md`, `formulas.md`, `modelo-de-dados.md`, `apelo-comercial.md`.
- Fiação medida: com a derivação desligada no motor, 4 testes novos ficam vermelhos.
## 2026-09-29 — `identidade` no manifesto

A instância (boot da app) acusava a obsolescência `manifesto-sem-identidade`: o `manifesto.json` não
declarava `identidade`. A janela é curta — vira erro em 2026-10-13 e reprova o pacote em 2026-10-28.
Declarado `"identidade": "rafaleandrog/viabilidade-real-estate::viabilidade"` (`{owner}/{repo}::{slug}`).
Uma linha, sem mudar `versao` (a versão descreve o schema) e sem piso novo — um shell anterior ignora
a chave. O `urbi-empacotar` aceita o manifesto. O aviso some da instância no próximo upgrade.

Proveniência, porque nada disto está no SDK que o `package.json` fixa (`57.0.0`): a chave
`manifesto-sem-identidade`, o formato e as duas datas vêm do catálogo de obsolescências de um SDK **mais
novo** que o pin — o `57.0.0` não a traz, e por isso o `urbi-empacotar` local não avisa dela. O
`owner/repo` é o do remote git deste repositório e o mesmo do vínculo de origem que a instância mostra
no log do upgrade (`Vinculo de origem: rafaleandrog/viabilidade-real-estate`). O `slug` é o id com que a
app é empacotada (`urbi-empacotar viabilidade`).

## 2026-09-29 — aviso "tokens de tema" (343 → 15)

O aviso do `urbi-empacotar` (`343 literais de cor fora de token no bundle`) aparecia em toda tela de
Upgrades, e o `CLAUDE.md` mandava ignorá-lo como falso positivo. Estava errado: o SDK manda consumir
token de tema sem fallback, e quase tudo que o aviso contava era `var(--token, #hex)` em 33 arquivos de
`frontend/`. Removidos os fallbacks de todos os tokens `--cor-*` em uso (existem no espelho, que é
anterior ao `shell_min`, então nenhum precisou de fallback como ponte), inclusive duas sobras
`transparent` que a revisão achou. O empacotador passou de 343 para 15, medido antes e depois; os 15
são todos do `exportar.ts` (papel de impressão, exceção do SDK). `guard-tokens-css.mjs` passou a
reprovar qualquer fallback em token de cor do espelho — a primeira versão só reprovava `#hex` e
`rgba()`, e deixou passar `transparent`; enumerar formas de literal não converge, então o predicado
virou "tem fallback" —, com casos nos dois sentidos em `testar-guards-ui.sh`. Validação em
`validar-frontend.sh`.

## 2026-09-25 — #736: fechamento da Rodada 13

Rodada 13 encerrada na mesma alteração que fecha a última issue: `historico/rodada-13/planejamento.md`
ganhou a seção "Como foi executada" (os seis PRs de produto, o que ficou de fora e por quê, as duas
premissas que não se sustentaram); a tabela de backlog do `CLAUDE.md` marca a rodada concluída, com
os PRs e o desfecho de cada issue; as duas notas envelhecidas de `historico/rodada-12/auditoria.md`
(tornado "para uma rodada futura"; margem de segurança "exige `base_calculo`") ganharam a nota
datada que as supera, no lugar onde estão. Nenhum contador de estado de revisão nos documentos;
nenhum número de aritmética mental. Fica aberta só a #726, decisão do autor.

## 2026-09-25 — #735: cenário composto — as três maiores alavancas estressadas juntas

Rodada 13, PR 10 da fila, a última de código. O motor passa a aceitar um CONJUNTO de fatores:
`sensibilidade` em `frontend/proforma.ts` é `{ variavel, fator }` (a forma de sempre) OU
`{ fatores: { preco: 0.9, custo_obras: 1.1, … } }`, normalizados por `fatoresDe` num mapa só, uma
vez, no topo de `calcularProforma` — os oito pontos que consultam `fatorSens` não sabem qual forma
chegou, e o piso `Math.max(0, …)` continua por fator. Todos os testes de `fatorSens` existentes
passam sem edição. `frontend/cenario-composto.ts` (puro) escolhe as `N_COMPOSTO = 3` alavancas de
maior amplitude entre as não circulares, monta os fatores de cada lado (Bear: todas desfavoráveis;
Bull: todas favoráveis, pelo mesmo `ehCustoLike` do tornado) e roda o motor com as três juntas —
o resultado composto DIFERE da soma dos deltas isolados, e o teste prova (custos percentuais sobre
o VGV fazem os efeitos interagir; "pior que o pior isolado" vale na fixture, não em geral). O tornado (`viab-grafico-tornado`) ganha a prop `composto` e o
desenha como o item do topo, selecionável; a tela (`frontend/tela-proforma.ts`) aceita a seleção
`'composto'`, roda a tabela Bear/Base/Bull com o conjunto e declara as três premissas no cabeçalho
("📉 Bear −10% Preço de venda · +10% Custo de obra · +10% Permuta financeira") e no subtítulo;
margem de segurança e colchão continuam por premissa, e o bloco diz isso. Provas:
`frontend/cenario-composto.test.ts` (as duas formas dão a mesma Proforma; três fatores movem as
três grandezas e o piso é por fator; composto ≠ soma (e, nesta fixture, pior que o pior isolado); escolha entre as
não circulares — reduzir `N_COMPOSTO` a 2 deixa vermelho, medido; rótulos; fiação) e o caso de
render `cenarios-composto`, que clica no item do topo e lê o cabeçalho com as três premissas e o
Resultado do Bear composto pior que o do Bear de preço. Sete citações `arquivo:linha` de
`proforma.ts` foram reapontadas pelo guard de endereços. `docs/preliminar.md` descreve o composto.

## 2026-09-25 — #734: consumo do colchão, alerta de cenário inviável e a regra da baixa alavanca

Rodada 13, PR 9 da fila. Abaixo do tornado, para a alavanca selecionada, a aba Cenários do
Preliminar passa a publicar a leitura decisória: o ponto de equilíbrio (quanto a premissa pode
errar até o resultado zerar, e até a margem-alvo), o consumo do colchão — o estresse do Bear
dividido pela folga da margem de segurança, os dois em módulo porque são percentuais assinados
sobre a mesma premissa —, o alerta em palavras quando o consumo passa de 100 % ("o cenário Bear já
é inviável"), a nota de baixa alavanca quando a variação do resultado fica abaixo de
`LIMIAR_BAIXA_ALAVANCA_PCT` (2 %, constante nomeada) e o motivo visível de uma base circular ficar
fora do ranking. O módulo puro é `frontend/consumo-colchao.ts`; `folgaPct === null` não divide
nada (sem `Infinity`). A margem-alvo saiu para `_margemAlvoPct()`, compartilhada com o bloco de
cartões. Provas: `frontend/consumo-colchao.test.ts` (−40 %/−10 % ⇒ 25 %; estresse maior que a folga
⇒ > 100 % e o texto do alerta; folga nula ⇒ sem consumo; limiar da baixa alavanca com a mutação
medida; os três estados do ponto de equilíbrio; fiação) e o caso de render `cenarios-colchao`,
que no fixture padrão (o preço suporta cair 7,1 % e o Bear aplica −10 %, consumo de 140,6 %) mede
o alerta em palavras, o ponto de equilíbrio e, ao trocar para "Permuta financeira", a mensagem de
baixa alavanca sem alerta. Achado de harness registrado no caso: `medir()` roda antes da sonda de
montagem, então a sonda que troca a seleção precisa devolvê-la. `docs/preliminar.md` descreve o
bloco.

## 2026-09-25 — #731: os indicadores da aba Cenários viram faixas bear–base–bull contra o benchmark

Rodada 13, PR 7 da fila. As duas linhas em % da tabela de sensibilidade ("Custo obras / VGV",
"Margem sobre VGV") deixam de sair como três badges com bola colorida — que diziam em qual faixa
cada valor caiu, nunca quão perto da borda — e passam a UMA faixa horizontal cada
(`viab-faixa-cenarios`, `frontend/faixa-cenarios.ts`): o benchmark ao fundo nas cores da regra
(verde embaixo em *não exceder*), a Base como marcador cheio, Bear e Bull como marcadores finos
ligados por um segmento, os três valores à direita. A escala é ÚNICA por indicador
(`montarFaixaCenarios`, `frontend/faixa-cenarios-motor.ts`): `montarMedidor` — a mesma tabela de
faixas das duas telas de medidor — é chamado uma vez, no maior dos três valores, e os limites são
estendidos até caber os três (chamado três vezes devolveria três escalas, e os marcadores ficariam
incomparáveis; a mutação foi medida). Cenário sem indicador (VGV ≤ 0) não desenha o marcador dele;
benchmark sem configuração válida (`meta ≤ 0`) devolve `null` e o indicador continua como badge —
comportamento antigo declarado, sem barra fantasma. Provas: `frontend/faixa-cenarios-motor.test.ts`
(escala única — mudar o Bull não move o Bear —, cores invertidas em *não exceder*, marcador nulo,
benchmark inválido, fiação) e o caso de render `cenarios-faixas` (benchmarks válidos nas duas
regras), que mede no DOM os segmentos por faixa, a cor da região baixa, os três marcadores e a
ordem deles no trilho, os valores e a ausência de badge de indicador, nas três larguras e nas
quatro variantes de tema. `docs/preliminar.md` descreve as faixas.

## 2026-09-25 — #730: a tabela de sensibilidade ganha Δ%, amplitude e o grupo de linhas invariantes

Rodada 13, PR 6 da fila. A tabela Bear/Base/Bull da aba Cenários do Preliminar
(`frontend/tela-proforma.ts`, `_renderSensibilidade`) passa a sete colunas — rótulo, Bear, Δ%,
Base, Bull, Δ%, Amplitude. O catálogo das dez linhas saiu da tela para o módulo puro
`frontend/sensibilidade-tabela.ts` (`LINHAS_SENSIBILIDADE`), que também calcula o Δ% de cada lado
pela mesma `calcularVariacao`/`fmtVariacao` do Avançado (o `maiorMelhor` obrigatório vem da
`natureza` da linha: despesa que sobe é piora), a amplitude `(bull − bear) ÷ |base|` e a partição
das linhas invariantes (mesma tolerância `EPSILON_PCT`, agora exportada de `cenario-variacao.ts`).
As invariantes vão para um `<details>` recolhido — "N linhas não afetadas por esta variável" —, o
cabeçalho declara o estresse (`📉 Bear +10% Permuta financeira`), a coluna Amplitude ordena ao
clicar e `null` continua `—`. A tabela tem `min-width` e o `.pf-wrap` rola, para as sete colunas
não serem espremidas a 600px. Provas: `frontend/sensibilidade-tabela.test.ts` (partição com
permuta financeira — 4 visíveis, 4 recolhidas —, amplitude ao centavo, sentido invertido para
despesa com a mutação de `maiorMelhor` medida, tolerância, ordenação, rótulos, fiação); o caso de
render `cenarios-sensibilidade` exige as 7 colunas e o novo `cenarios-invariantes` mede no DOM as
linhas visíveis, as recolhidas (o grupo nasce fechado e ganha caixa ao abrir), o rótulo com a
contagem e o cabeçalho com o estresse, nas três larguras. Achado de passagem: os dois casos de
render forçavam `_varSensManual` antes de montar e `_init()` a zerava — o caso antigo só passava
porque o preço também é a alavanca de maior amplitude; agora os dois selecionam depois do
assentamento. `docs/preliminar.md` descreve a tabela nova.

## 2026-09-25 — #720: a cascata do resultado desenha o déficit abaixo da linha do zero

`calcularCascataResultado` (`frontend/cascata-resultado-motor.ts`) deixa de clampar a geometria em
`[0, 100]` sobre o VGV de tabela: o eixo de valor vai de `eixoMin` (o menor saldo, nunca acima de
zero) a `eixoMax` (nunca abaixo do VGV), cada etapa é o intervalo `[de, ate]` em R$ projetado nesse
eixo, e a função devolve `{ etapas, zeroPct, eixoMin, eixoMax }` — `zeroPct` é a posição da linha
do zero no trilho e cada etapa diz se fica `negativo`. Num projeto saudável `eixoMin = 0`,
`zeroPct = 0` e a geometria é a de antes (teste recomputa a fórmula antiga e compara). Num
deficitário o Resultado começa na linha do zero e desce até o piso, e a dedução que cruza o zero
atravessa a linha. `viab-grafico-cascata` ganha `zeroPct`/`eixoMin`, desenha a linha (`.zero`, uma
por trilho, só quando `zeroPct > 0`), marca a barra negativa e o rodapé declara a escala com piso.
A trava de inventário de `fmtR$` em `frontend/cascata-milhoes.test.ts` sobe de 2 para 4 chamadas,
com o motivo ao lado (a base nos dois ramos do rodapé e o piso do ramo deficitário). Provas:
testes de motor (saudável, deficitário, só custos sem VGV) e de fiação; caso de render novo
`grafico-cascata-deficit` mede em px que o Resultado vai da linha ao piso e o VGV da linha ao topo —
apagar `.zeroPct` da tela ou a linha do componente deixa vermelho, medido. `docs/preliminar.md`
descreve o déficit.

## 2026-09-25 — #724: as colunas de licenciamento estão aposentadas (ramo b), e a premissa da issue era outra

A issue descrevia um custo "digitado, salvo e que nunca entra no proforma". A metade certa: as
três colunas (`licenciamento_modo`, `_pct`, `_valor_fixo`) existem no `schema.json` desde a
primeira versão e são coagidas pelo PATCH genérico, e o motor nunca as leu. A metade que não se
sustenta: **nenhuma tela as oferece** — `grep licenciamento frontend/tela-premissas.ts` devolve
zero, e `git log -S` mostra que nunca devolveu; só `ProformaInput` as declarava, o que as fazia
parecer entrada viva do motor — foi daí que o mapeamento da Rodada 13
(`historico/rodada-13/planejamento.md`, "o usuário digita um custo de licenciamento") tirou a
premissa da tela, sem conferir a tela. Sem tela, o ramo (a) da issue (ligar como linha de custo) seria
inventar um produto — campo novo em Premissas, linha na Proforma, na cascata e na exportação —
que o autor reservou para si; o ramo (b) é remover a declaração morta sem mudar número nenhum, e
foi o escolhido. Mudanças: a linha some de `ProformaInput` (`frontend/proforma.ts`);
`docs/formulas.md` deixa de dizer que "licenciamento em % incide sobre o VGV";
`docs/modelo-de-dados.md` registra as três como **colunas aposentadas** (ficam no schema porque
removê-las é migração + `versao`); a referência `padrao-incorporacao.md` anota o mesmo; a lista
ilustrativa de `backend/rotas/coercao-numerica.test.ts` deixa de citá-las (a coerção continua
derivada do schema, 104 colunas). A trava é `frontend/campos-aposentados.test.ts`, fail-closed nos
dois sentidos: nenhum `.ts` versionado de `frontend/`, `backend/` e `scripts/` cita
`licenciamento_`, e o schema declara as três **se e só se** o guia as registra como aposentadas —
as duas mutações medidas. Se o autor quiser o ramo (a), é feature nova, com issue própria.

## 2026-09-25 — #746: o seletor de lotes exclui também parcelamentos vinculados a setor habitacional

O filtro do seletor **Buscar lote** (Incorporação, `frontend/tela-terreno-nucleo.ts`) já excluía os
lotes de parcelamento com `regularizacao=true`; passa a excluir também os de parcelamento com
`setor_habitacional_id` preenchido — o segundo critério do pedido do autor. O contrato do Núcleo
no bundle do SDK (`docs/nucleo.md` do pacote) lista `parcelamentos (setor_habitacional_id)` entre
os filtros de igualdade, o que implica a coluna na entidade; o payload da listagem não é tipado no
bundle, então "a listagem devolve o campo em toda página" é verificação da Pinguim, não desta
árvore — ausente o campo, o critério novo fica inerte (nada quebra). O aviso de indisponibilidade e o contador de lotes
elegíveis nomeiam os dois critérios. O caso de render `terreno-nucleo-filtro-regularizacao` ganhou
um terceiro parcelamento (setor habitacional, sem `regularizacao`) e um terceiro lote, e o teste
exige que só o lote do parcelamento normal sobreviva — voltar o filtro a só `regularizacao` deixa
o teste vermelho, medido. `docs/preliminar.md`, `docs/administracao.md` e `docs/modelo-de-dados.md`
descrevem os dois critérios. **A causa imediata do relato é operacional e fica com o administrador:**
sem o toggle `parcelamentos → ler` concedido na instância (*Admin → Apps → viabilidade → Núcleo*),
toda chamada a `/parcelamentos` falha, o filtro se desliga com aviso e todos os lotes aparecem.

## 2026-09-25 — #747: o gráfico de Cenários do Avançado ganha eixo Y estático e séries em R$ milhões

Dois defeitos no uso do `urbi-grafico-linha` da aba Cenários (`frontend/tela-cenarios.ts`),
diagnosticados no comentário da issue: sem `min-y`/`max-y` o primitivo recalculava o domínio a
cada pixel do slider (o que andava era o eixo, não o dado), e com `formato="moeda"` o tick de nove
dígitos saía clipado pela esquerda (`0.000.000,00`). Agora `dominioYEstatico`
(`frontend/fluxo-graficos.ts`) calcula o domínio pelo envelope da base e dos quatro cantos das
faixas dos sliders, sempre com o zero, arredondado para fora em passo 1/2/5 × 10^k; `emMilhoes`
divide as séries por 1e6 e o card publica a unidade no título, com `formato="numero"`. Testes: o
domínio, a divisão pura, uma grade que mede a premissa de linearidade (nenhuma posição
intermediária dos sliders sai do domínio dos cantos) e a fiação — apagar `min-y`/`max-y` do
template deixa o teste vermelho, medido. Caso de render `tabela-fluxo-cenarios` declara as duas
propriedades (`minY`/`maxY`, chave por propriedade, como o `render-check` monta); `docs/avancado.md`
descreve o eixo fixo. `minY`/`maxY` e o union de `formato` conferidos
em `node_modules/@urbiverso/sdk/dist/index.d.ts` no pin `57.0.0`.

## 2026-09-25 — #756: as seis leituras de "todas as linhas" de `avancado.ts` viram `varrerTudo`

`backend/rotas/avancado.ts` lia alocações e linhas de custo com `listar(..., por_pagina: 1000)`
em seis pontos (a rota de fases, a de receitas, o saldo de tipologia, as unidades permutadas e a
guarda `PERMUTA_SALDO_EXCEDIDO`). Os seis passam a `req.dados.varrerTudo`, o verbo do SDK fixado
(`57.0.0`), com os mesmos filtros e ordenação. O `DadosFake` de
`backend/rotas/avancado-custos-rota.test.ts` passou a obedecer `pagina`/`por_pagina` como o banco
real e ganhou `varrerTudo`; dois testes novos exercem o saldo com mais de uma página (1200
alocações; 1100 linhas de custo reservando) — voltar qualquer das duas leituras da guarda ao
`listar` paginado deixa o teste correspondente vermelho, medido. Ficam fora, por escopo, os dois
`por_pagina` grandes de `estudos.ts` (`preliminar_produtos`) e de `manutencao.ts` (`estudos`), e o
helper local `backend/rotas/varrer-tudo.ts`, que continua servindo a duplicação de estudo.

## 2026-09-25 — Rodada 14, fechamento: a seção "Documentação da app" entra no `CLAUDE.md`

A única pendência que a fila deixou para o autor era o texto do `CLAUDE.md` (anexo do plano,
`historico/rodada-14/planejamento.md`): as nove PRs anteriores só puderam trocar caminhos nele. Esta
alteração aplica o anexo, atualizado com o que a fila entregou: a linha da Rodada 14 na tabela do
backlog (concluída, os nove PRs, o placar da revisão e a lição), o bullet de `docs/*.md` em "Fontes
de verdade" e a seção "Documentação da app" — layout `docs/` · `referencia/` · `historico/` ·
`ideias.md`, a régua de um guia servido, o aviso "rótulo existir no arquivo não prova que a tela o
renderiza" e as ferramentas que leem esses caminhos. Só `CLAUDE.md` e este arquivo mudam.

## 2026-09-25 — Rodada 14, PR 9: os cinco guias curtos limpos pela régua, e o `ideias.md` — fila fechada

Nona e última PR da fila da Rodada 14 (`historico/rodada-14/planejamento.md`). `analise-mercado`,
`apelo-comercial`, `exportacao`, `permissoes` e `benchmarks` reescritos pela régua — e o que cada
um dizia de errado sobre o app de hoje saiu: o botão "Criar indicadores padrão" (o semeio é
automático), a "sobrescrita por estudo" das variações de sensibilidade (não existe), a "aba
Proforma" da sensibilidade (é a sub-aba Cenários), a "evolução prevista" do Capital Stack na
Exportação (modelo apagado), a dependência de issue para o valor canônico nas exportações, o H1
"Análise de Mercado do Imóvel (IA)" num guia cujo título é "Apelo Comercial (IA)". O `ideias.md`
nasce na raiz, no formato do framework, com as evoluções sem issue que os guias carregavam e com o
que as PRs 7 e 8 mediram (quatro parâmetros sem consumidor, fonte externa da coleta, `margem_bruta`
sem indicador, taxa e sinal no fluxo de pagamento), mais as duas ideias descartadas por decisão do
autor.

**O que a fila entregou, no todo.** A página Documentação da instância passa a listar doze guias
por tema — Estudo de Viabilidade (o README), Administração, Análise de Mercado, Apelo Comercial
(IA), Benchmarks, Estudo Avançado, Estudo Preliminar, Exportação, Fórmulas da Proforma, Funding,
Modelo de Dados, Permissões e Ciclo de Vida —, todos no estilo dos apps do UrbiVerso e sem nenhum
número de issue, rodada, data ou endereço `arquivo:linha`; o tarball leva só esses `.md`; o
material consultivo mora em `referencia/` e o histórico em `historico/`. Nove PRs, cada uma
revisada em rodadas até zero bloqueantes: o App do Codex nas PRs 1 a 5 (esgotou a cota na rodada 3
do PR 763) e o Kimi em todas, com leitura integral quando o App faltou. A lição que atravessou a
fila inteira, medida PR a PR: **rótulo existir no arquivo não prova que a tela o renderiza** — a
conferência que vale é ler a função que desenha a sub-aba, não o `grep` que acha a constante.

**O que fica para o autor:** a seção "Documentação da app" do `CLAUDE.md` (layout `docs/` ·
`referencia/` · `historico/` · `ideias.md`, e a régua), com o texto pronto no anexo do plano — a
sessão não edita conteúdo do `CLAUDE.md`; e a conferência na Pinguim, depois da release, de que a
página Documentação abre no README e lista os guias por tema.

## 2026-09-25 — Rodada 14, PR 8: `docs/formulas.md` e `docs/modelo-de-dados.md` limpos pela régua

Oitava PR da fila da Rodada 14 (`historico/rodada-14/planejamento.md`). Os dois guias eram diário de
desenvolvimento: 66 e 49 números de issue, 16 e 8 datas, 38 e 4 endereços `arquivo:linha`, blocos
"⚠️ esta linha já dizia…", tabela de conformidade linha a linha com histórico de cada célula. Foram
**reescritos** pela régua — só comportamento vigente, presente do indicativo, sem issue, rodada,
data ou endereço — mantendo o conteúdo que descreve o app hoje.

- **Fórmulas** ganhou seções para os Cenários do Preliminar e para a Proforma do Avançado (blocos
  canônicos, desalavancagem, o fecho de três linhas), perdeu a tabela "onde as fórmulas vivem"
  (endereços de linha do motor) e a narrativa das correções. A seção **Estado de conformidade**
  continua existindo com esse nome — `CLAUDE.md` e `frontend/kpi-casas-decimais.test.ts` a citam —
  e passa a ser a lista das três exceções de exibição e da regra geral, sem histórico por célula.
- **Modelo de Dados** perdeu as três seções consultivas ("Evolução de domínio prevista para
  recebíveis", "…para Terreno, valores e funding" e "Instrumento de capital — a evolução que foi
  cancelada"), que **não foram apagadas**: viraram `referencia/modelo-de-dados-evolucoes.md`, com
  o cabeçalho dizendo de onde vieram e que nada ali é tabela a criar. O guia ganhou as tabelas da
  instância (`benchmarks`, `avancado_curvas`, `mercado_regioes`, `mercado_coletas`, que faltavam)
  e uma seção para não humanos com as três regras transversais do `PATCH`.
- As **duas exceções** de `scripts/enderecos-doc-excecoes.mjs` que citavam endereços vencidos
  nesses dois guias saíram — o guard reprova exceção que deixa de ser necessária, e as duas
  deixaram: os endereços não existem mais na prosa. 21 → 19 entradas.

Conferido contra o código o que foi re-derivado (sentido Bull/Bear por variável, os quatro cartões
da margem de segurança, as colunas do `schema.json` de cada tabela, os códigos de erro, o filtro
de parcelamentos em regularização). Sem migração, sem `schema.json`, `versao` mantida.

## 2026-09-25 — Rodada 14, PR 7: guia novo `docs/administracao.md`

Sétima PR da fila da Rodada 14 (`historico/rodada-14/planejamento.md`). O que o administrador da
instância precisa, num lugar só: permissão do Núcleo, os sete parâmetros do manifesto com o padrão
e **onde cada um é lido**, as três telas de configuração com os campos e botões reais, a rotina
diária de mercado, a manutenção que arquiva estudos parados, os níveis de acesso ao app e os
eventos. O `README.md` linka o guia na seção de administradores e no Veja também.

**Dois fatos medidos que o guia diz sem rodeio, porque documentação descreve o que existe:**

- dos sete parâmetros, só três são consumidos — `aliquota_ret_pct` (lido de `GET /config` em
  `tela-premissas.ts`, `tela-proforma.ts` e `tela-graficos.ts` a cada cálculo), `prazo_arquivamento_dias`
  (`backend/rotas/manutencao.ts`) e `mercado_busca_max_itens` (`backend/rotinas.ts`). Os outros
  quatro (`imposto_padrao_pct`, `corretagem_padrao_pct`, `marketing_padrao_pct`,
  `gestao_indiretos_padrao_pct`) só aparecem em `manifesto.json` e em `backend/rotas/config.ts`:
  `git grep` não acha nenhum outro consumidor. Os campos do estudo novo nascem com o `padrao` da
  coluna no `schema.json` (7, 5, 1 e 1,25), não com o parâmetro. Sobrescrever esses quatro não
  muda estudo nenhum;
- a rotina **Coleta diária de mercado** roda em `sem_fonte_externa` e não grava item, porque o
  manifesto não declara `mercado_busca_url`/`mercado_busca_chave` (removidos em 2026-07-29, ver a
  nota em `backend/rotinas.ts`).

Nenhum dos dois é conserto desta PR — são estado vigente, e o lugar deles é o `ideias.md` que a
PR 9 cria. Fatos conferidos em `manifesto.json`, `backend/rotas/{config,manutencao,benchmarks,avancado,analise-mercado,estudos}.ts`,
`backend/rotinas.ts`, `frontend/viabilidade-config-{benchmarks,curvas,mercado}.ts`,
`frontend/tela-dashboard.ts` e `schema.json`. Sem migração, sem `schema.json` alterado, `versao`
mantida.

## 2026-09-25 — Rodada 14, PR 6: `docs/funding.md` vira guia de usuário; a spec da planilha vai para `referencia/`

Sexta PR da fila da Rodada 14 (`historico/rodada-14/planejamento.md`). O `docs/funding.md` servido era
a transcrição da planilha `fluxo_investidor_FORMULAS` (§1–§9, com rastreabilidade por issue,
endereços `arquivo:linha` e o inventário executável dos consumidores dos Passos 23–25) — evidência
valiosa, guia nenhum. Ela **não foi apagada**: mudou de nome e de pasta, `git mv` para
`referencia/fluxo-investidor-formulas.md`, e continua sendo a especificação vigente de `divida` e
`equity`. **Todas as citações no código foram repontadas** (`backend/rotas/funding.ts` e o teste,
`frontend/funding-motor.ts` e o teste, `fluxo-caixa-motor.ts`, `fluxo-shared.ts`,
`consumidores-passos-23-25.test.ts`, os cinco consumidores `tela-*.ts`/`conferir-estudo.ts`, a
migração `029`, a exceção do `guard-enderecos-doc` e as duas menções do `CLAUDE.md`), então `§4.2`,
`§9.2` etc. seguem resolvendo — no arquivo novo, que o guard continua varrendo porque `referencia/`
é raiz dele.

O `docs/funding.md` novo é o guia: as três operações, a regra de que dívida e equity não são
limitadas pelo caixa do projeto (só o financiamento à produção olha o caixa), a aba **Operações** e
as colunas, os campos de cada tipo com o rótulo da tela, a matemática mês a mês em prosa (tranches,
carência, Price, quitação, tarifas; os dois modos de retorno; gatilho de exposição mínima, catch-up
e varredura de caixa), onde o funding aparece nos Resultados e nos Cenários, os indicadores do
investidor, e as rotas e campos por tipo. Fatos conferidos em `tela-funding.ts`,
`funding-motor.ts`, `fluxo-shared.ts` (base financiável padrão), `proforma-avancado.ts`
(desalavancada), `fluxo-invariantes.ts` (alerta de caixa negativo) e `backend/rotas/funding.ts`
(campos, teto da soma de `pct_retorno`, `ativo` só no financiamento à produção, um por estudo).
Sem migração, sem `schema.json`, `versao` mantida.

## 2026-09-25 — Rodada 14, PR 5: guias novos `docs/preliminar.md` e `docs/avancado.md`

Quinta PR da fila da Rodada 14 (`historico/rodada-14/planejamento.md`). Dois guias novos, tela a
tela, no estilo da `fabrica`: **Estudo Preliminar** (as quatro abas, as quatro sub-abas de
Premissas com os campos por tipo de empreendimento, as linhas da Proforma, os três blocos de
Cenários, os gráficos e a Análise de Mercado) e **Estudo Avançado** (as nove páginas com as
sub-abas de cada uma, o catálogo de categorias e subcategorias de custo, as formas de distribuição
no tempo, o fluxo de pagamento, os Resultados e os Cenários, mais a tabela de rotas por página). O
`README.md` passa a linkar os dois (seções Preliminar/Avançado, Instruções para não humanos e Veja
também), como o PR 4 tinha deixado combinado.

**Método, e ele é a lição do PR 4 aplicada de saída:** todo rótulo, sub-aba, opção de select e
regra citados foram lidos do arquivo de tela correspondente antes de entrar no texto —
`tela-premissas.ts` (labels dos campos e dos interruptores *Considerar…*), `tela-proforma.ts`
(subtítulos dos cards de Cenários: o tornado varia a premissa em ±5/10/15 % escolhidos no card, e a
margem de segurança mede *"até o resultado zerar"*, não até o piso do benchmark, como o primeiro
rascunho dizia), `tela-apelo.ts`, `tela-empreendimento-info.ts`, `tela-fluxo-cronograma.ts`,
`tela-fluxo-custos.ts` (catálogo de subcategorias, unidades de orçamento, formas *Linear* / *Unit
Delivery* / *Sales Revenue*), `tela-fluxo-receitas.ts`, `tela-fluxo-ver.ts`, `tela-cenarios.ts`,
`tela-analise-mercado.ts`, `estudo-status.ts` (quem edita em status travado) e `backend/rotas/*.ts`
(rotas e a cópia do nível em Duplicar). Sem número de issue, rodada, data ou endereço
`arquivo:linha` nos guias. Sem migração, sem `schema.json`, `versao` mantida.

**O que a revisão achou, e por que vale registrar:** a conferência de saída não bastou. A rodada 1
(App do Codex + três lentes Kimi) devolveu **catorze** afirmações falsas ou deslocadas nos dois
guias — o Preliminar prometia edição ao `aprovador` em estudo Aprovado/Reprovado quando as quatro
sub-abas de Premissas travam para todos; listava como linhas da Proforma o que são cards de KPI
(Margem sobre VGV, Custo obras / VGV) ou cartões de Margem de segurança (Terreno máximo, Permuta
física máxima); punha o custo do terreno no tornado, de onde ele foi excluído de propósito;
descrevia a sub-aba Terreno & Áreas pela lista de campos do modelo (`AREAS_LOT`), que a tela não
renderiza mais — ela é uma cascata de áreas; dizia que `GET /estudos/:id` devolve `produtos`
(só a listagem anexa); e o Avançado atribuía à sub-aba Fluxo de Caixa os gráficos, o ROI e o
Retorno por parte, que vivem em Análise Financeira, e descrevia **Unit Delivery** como "entrega das
unidades" quando o motor o atrela à receita em caixa (sinal, parcelas e repasse). A lição é a
mesma do PR 4, mais específica: **rótulo existir no arquivo não prova que a tela o renderiza** —
`grep` acha a constante, não o `render()`. Conferir uma sub-aba é ler a função que a desenha.

## Rodada 14, PR 4 — `docs/README.md` reescrito no estilo da fabrica (2026-09-25)

Primeira PR de conteúdo da rodada. A visão geral era diário de desenvolvimento: números de issue e
de rodada, correções de linha ("⚠️ esta linha já dizia…"), endereços `arquivo:linha`, uma seção de
"evolução dependente de issue" e links para os documentos consultivos que deixaram de ser servidos.
O README novo segue a régua do plano (`historico/rodada-14/planejamento.md` § PRs 4–9) e o modelo
de `apps/fabrica/docs/README.md`: `## O que é` → `## Conceitos` (tabela: tipo, nível, terreno,
Proforma, benchmark, membro) → `## Para usuários` (Painel com as cinco abas, criar estudo passo a
passo, as abas do Preliminar e as páginas do Avançado, endereço das telas, ciclo de vida, exportar)
→ `## Para administradores` → `## Instruções para não humanos` (tabela das rotas por recurso,
códigos de erro das transições, eventos) → `## Veja também`. Fatos conferidos no código antes de
escrever: rótulos das abas e do botão **Criar estudo** (`tela-dashboard.ts`), abas e sub-abas do
Preliminar (`tela-preliminar.ts`), páginas do Avançado (`tela-avancado.ts`), rotas
(`backend/rotas/*.ts`), status e códigos de erro (`estudos.ts`).

**Decisões:** frontmatter só com `titulo` e `descricao` (a `descricao` nova resume o app para a
barra lateral e para o assistente de docs). O README **não linka** os guias que ainda não existem
(`preliminar`, `avancado`, `administracao`): o visualizador só abre slug listado, e link morto na
página inicial é o pior lugar para um; as PRs 5 e 7 acrescentam os links quando os guias entram.
Todo slug linkado foi conferido contra `docs/`. Zero número de issue, rodada ou endereço no texto.

**Rodada 1 de revisão (App do Codex + 2 lentes Kimi) derrubou sete afirmações do texto novo**, todas
consertadas antes do merge: sub-abas ENTRAM na URL (rota de quatro segmentos, deep link e histórico
preservados); renomear é ação do cabeçalho do estudo, não da linha do Painel; Empreendimento tem
Informações/Cronograma/Tipologias (Receitas e Financeiro são de Viabilidade; Custos tem cinco
sub-abas); o identificador legível inclui o nome de criação; a lista de colunas tinha omitido ROI e
Criador; a Proforma do Avançado não exporta (o que sai é o Fluxo de Caixa); `PATCH`/`DELETE` de
benchmarks levam `:id`. Lição para as PRs seguintes: conferir cada rótulo e cada rota **no arquivo**,
não de memória do README antigo — foi ele a fonte dos erros de URL e de renomear.

**Verificação:** `guard-enderecos-doc.mjs` (docs/ é raiz) e `validar-frontend.sh` verdes; `pnpm
build && pnpm exec urbi-empacotar` inalterado (só `.md` no topo de `docs/`). Sem migração, `versao`
mantida.

---

## Rodada 14, PR 3 — processo: a skill de revisão cobra o guia em `docs/*.md` (2026-09-25)

PR de processo puro (regra R1: `.claude/**` não viaja com código de produto). A convenção "Doc no
mesmo PR" da `revisar-pr-apps` (§5) ainda mandava atualizar `docs/viabilidade/*.md`, pasta que a PR 1
da rodada eliminou; agora aponta para o guia servido em `docs/*.md` e diz que `referencia/` e
`historico/` não substituem o guia. `.claude/revisao/*.md` não citavam caminho velho (grep), então
o marcador do corpo não muda. Verificação: `guard-processo.mjs` e as baterias do `processo-integro`
via `preflight-pr.mjs`.

---

## Rodada 14, PR 2 — espelho de UI sai de `docs/`: `docs/ui-urbiverso/` → `referencia/ui-urbiverso/` (2026-09-25)

Segunda PR da fila do plano (`historico/rodada-14/planejamento.md`). O espelho gerado da referência
de UI (`LEIA.md`, `primitivos.json`, `tokens.json`) era o último conteúdo não-doc dentro de `docs/`:
o shell o ignora (subpasta) mas o empacotador o copiava para o tarball de toda instância, e o
framework de documentação proíbe subpasta e arquivo não-`.md` ali. Ele passa a morar em
`referencia/ui-urbiverso/`, ao lado dos documentos consultivos — é referência de autoria, não
documentação servida.

**O que mudou:** só o caminho. `git mv` da pasta inteira (o conteúdo, carimbado em `ec0e3470` do
monorepo, não foi regenerado de propósito: regenerar traria o `main` de hoje e mudaria o espelho junto
com a mudança de pasta). Consumidores que citavam o caminho fixo, todos atualizados no mesmo diff:
`scripts/sincronizar-referencia-ui.mjs` (`SAIDA` e a mensagem dos marcadores), `guard-tokens-css.mjs`,
`guard-props-urbi.mjs`, `guard-box-model-urbi.mjs`, `render-check.mjs`, `render-em-escopo.mjs` (o
prefixo que decide se o job de render roda, e o caso do autoteste), a bateria `testar-guards-ui.sh`
(fixtures sintéticas), `frontend/fluxo-economico-series.test.ts` (lê `tokens.json` por caminho
relativo), `validar-frontend.sh`, o nome/comentário do passo de guards de UI em
`.github/workflows/pr-guards.yml`, a exceção do guard de endereços para o `LEIA.md` (caminho novo,
motivo estendido) e os comentários de código em `frontend/` que citavam o espelho. `CLAUDE.md`: só o
caminho na nota da Onda 1 da Rodada 9.

**Verificação:** `validar-frontend.sh` verde nas 8 etapas (guards de UI leem o espelho no caminho
novo; render em Chromium gera os stubs a partir dele), `testar-guards-ui.sh`,
`testar-guard-enderecos-doc.sh` e `render-em-escopo.mjs --autoteste` verdes; `pnpm build && pnpm
exec urbi-empacotar` seguido de `tar -tzf dist/*.tgz | grep '^docs/'` lista **só** os 9 `.md` do
topo — o tarball deixa de carregar JSON. Sem migração, `versao` mantida.

---

## Rodada 14, PR 1 — `docs/` passa a conter só a documentação servida (2026-09-25)

Pedido direto do autor, com captura da página **Documentação** da instância: a barra lateral
listava "Inventario legado avancado 2026 08 01", "Triagem issues 2026 08 03" e mais quatro notas
de trabalho, e nenhum dos guias do app. Diagnóstico medido no monorepo, não presumido: o shell
lista só os `.md` do **topo** de `apps/<appId>/docs/` e ignora subpasta com aviso
(`shell/backend/src/rotas/docs.ts:92-97`); `README.md` vem primeiro, com o nome do app como
título; o resto ordena por `titulo`, e `ordem` é lido e ignorado (`:115-119`). Os 12 guias moravam
em `docs/viabilidade/` — invisíveis — e o empacotador (`scripts/lib/empacotar-core.js:30,126-131`,
o mesmo core do `urbi-empacotar`) copiava `docs/` inteiro: 48 arquivos e 2,2 MB de dossiês de
rodada, spec e JSON do espelho de UI iam para toda instância.

**O que mudou (só movimentação e fiação; nenhum guia foi reescrito):**

- `docs/viabilidade/visao-geral.md` → `docs/README.md`; os outros 8 guias sobem para `docs/`
  (`fluxo-investidor-formulas.md` vira `docs/funding.md`). Frontmatter só com `titulo` e
  `descricao` (`tipo: app` e `ordem` fora — o framework os aposentou); "Análise de Mercado do
  Imóvel (IA)" vira "Apelo Comercial (IA)" para não colidir com "Análise de Mercado — projeto ×
  mercado" na lista.
- `padrao-incorporacao.md`, `inteligencia-evi-incorporacao.md` e `funding-capital-stack.md` (ADR)
  → `referencia/`: são consultivos (CLAUDE.md: não descrevem o app, não governam o runtime) e
  somam 6.900 linhas. Links dos guias para eles viram menção em prosa com o caminho — o
  visualizador só abre slug listado.
- `docs/rodada-*`, `docs/spec/` e os 7 `.md` datados do topo → `historico/`. Histórico não se
  reescreve, com uma exceção medida: o único link relativo que resolvia antes e a movimentação
  quebrou (`historico/lista-bugs-planejamento-2026-07-31.md`, para o ADR de funding) foi
  retargetado — achado P2 do App do Codex na rodada 1. Os slugs nus de `historico/rodada-8/*.md`
  já não resolviam antes e ficam como estão.
- Fiação: `guard-enderecos-doc.mjs` varre `docs/` + `referencia/` (não `historico/`); as 17
  exceções de `enderecos-doc-excecoes.mjs` e a bateria `testar-guard-enderecos-doc.sh` seguem os
  caminhos novos; `guard-tabelas-obsoletas.mjs` admite `referencia/` e `historico/` (fixture nova
  na bateria); comentários de código com endereço para doc (`tela-resumo.ts`, `funding-motor.ts`,
  `fluxo-shared.ts`, `tela-dashboard.ts`…) apontam para `referencia/…`; `README.md`,
  `INSTRUCOES-CODE.md` e `CLAUDE.md` seguem os caminhos novos. `.claude/` **não** foi tocado (R1):
  a linha da skill de revisão que cita `docs/viabilidade/*.md` sai na PR 3.
- `CLAUDE.md`: **só os caminhos** foram atualizados. A § Documentação da app (layout, régua de
  estilo, ferramentas que leem os caminhos) e a linha da Rodada 14 na tabela de rodadas **não
  entraram**: a sessão de nuvem barrou a edição de conteúdo novo no `CLAUDE.md` (classificador de
  permissão), e não se contorna bloqueio desses. O texto pronto está no Anexo de
  `historico/rodada-14/planejamento.md`, para o autor colar — é a mesma obrigação da tabela de
  rodadas que o próprio `CLAUDE.md` impõe a quem abre rodada.

**Verificação:** `validar-frontend.sh`, `testar-guard-enderecos-doc.sh` e
`testar-guard-tabelas-obsoletas.sh` verdes; `pnpm build && pnpm exec urbi-empacotar viabilidade
--dir . --saida ./dist` seguido de `tar -tzf dist/*.tgz | grep '^docs/'` lista só os 9 `.md` do
topo de `docs/` mais `docs/ui-urbiverso/` (o espelho sai na PR 2).

**Fila que continua (serial, uma por assunto):** PR 2 espelho `docs/ui-urbiverso/` →
`referencia/ui-urbiverso/`; PR 3 processo (uma linha em `.claude/`); PRs 4–9 reescrita guia a
guia no estilo de `apps/fabrica/docs/` (README, `preliminar.md` e `avancado.md` novos, `funding`,
`administracao.md` novo, limpeza dos demais).

---

## #754 — coluna R$ da Proforma em inteiros: a TERCEIRA exceção de exibição ao C7 (2026-09-18)

Pedido direto do autor, com print da Proforma de um estudo Avançado: "tira as duas casas decimais dos
valores em R$ do proforma, todos eles devem mostrar números inteiros sempre. Isso em qualquer
proforma, preliminar ou avançado." Não é bug — é decisão de desenho que abre a terceira exceção ao
contrato C7, e por isso entrou com o mesmo desenho das duas anteriores (`fmtR$Kpi`, #581;
`fmtR$Milhoes`, Rodada 12) **e** com CLAUDE.md § Contratos, `docs/viabilidade/formulas.md` § Estado de
conformidade e a linha C7 do anexo A de `padrao-incorporacao.md` no mesmo diff.

**O que mudou:** `celulaInteira` em `frontend/viab-format.ts` — símbolo próprio, e não um parâmetro
de `celula` (que é a fonte única do Fluxo de Caixa) nem de `fmtR$`; formata inline com 0 casas, sem
delegar a `fmtR$Kpi` (a trava do card exige exatamente uma ocorrência dele no arquivo); sinal
normalizado **depois** de arredondar, half away from zero como o Intl (`Math.round(-0.5)` daria -0).
`celulaProforma` (`exportar.ts`, que serve tela do Preliminar, sensibilidade, CSV e PDF) e a
`_renderProforma` do Avançado (`tela-fluxo-ver.ts`) passam a chamá-la. `R$/m²` já era inteira;
`% VGV`, Fluxo de Caixa, as outras duas tabelas de `tela-fluxo-ver.ts` e os textos de detalhe do
card não mudam.

**Decisão registrada:** diferente das duas exceções anteriores, esta **alcança o CSV e o PDF** da
Proforma — eles compartilham `celulaProforma` com a tela, e a paridade tela×arquivo é contrato
(`proforma-ordem-linhas.test.ts`). Está escrito nos três documentos.

**Trava:** `frontend/proforma-inteiros.test.ts`, espelho de `cascata-milhoes.test.ts` — enumeração
por `git ls-files`, contagem exata nos três consumidores, zero no resto do frontend, rede de que
`celulaProforma` não voltou a `celula` e que `tela-fluxo-ver.ts` não chama mais `celula(`, e teste de
exceção órfã. Asserções de string atualizadas em `tela-proforma.test.ts`, `exportar-proforma.test.ts`
(inclusive a regex de "sinal de menos", que com inteiros passou a precisar de fronteira de palavra —
casava `utf-8` no PDF) e `viab-format.test.ts`; os motivos de `kpi-casas-decimais.test.ts` reescritos
(contagem segue 0). Sem migração; `versao` não bumpa.

**O que a revisão achou, e vale registrar porque é a classe de defeito nº 1 (fiação) duas vezes
seguidas.** (1) A classe de sinal `pos`/`neg` vinha do valor CRU enquanto a célula passava a publicar
o inteiro: uma receita a −R$ 0,30 mostrava "0" pintado de vermelho (P2 do App do Codex, rodada 2).
Conserto: `inteiroExibido` (`frontend/viab-format.ts`) é a fonte única do valor publicado, usada por
`celulaInteira` e pelos classificadores. (2) Esse conserto criou o defeito seguinte (P2 do App, rodada
3): `sinalLinhaProformaAv` é reusada pela tabela "Fluxo de Caixa Livre × Fluxo de Caixa" da Análise
Financeira, cujas células **seguem em `fmtR$`** — lá "-R$ 0,30" passava a sair pintado de verde. O
arquivo tem duas tabelas com dois formatadores, e um classificador só. Conserto: o parâmetro
`exibicao: 'inteira' | 'centavos'` é **obrigatório**, sem default — omitir é `TS2554`, não um modo
silencioso —, e `frontend/proforma-cores.test.ts` confronta a classe com o TEXTO que cada
formatador publica (`celulaInteira` e `fmtR$`, valor a valor) e trava por contagem exata qual tabela
chama com qual modo. Mutações executadas: trocar `'centavos'` por `'inteira'` na Análise Financeira
reprova a contagem; apagar o argumento não compila. (3) E a terceira volta da mesma classe (P2 do
App, rodada 4): a classe de sinal é da LINHA e passou a seguir o R$ inteiro, mas R$/m² e % VGV
seguiam formatando o valor CRU — para −R$ 0,30 a linha mostrava `0` · `(0)` · `-0,0%`, tudo verde.
Conserto: `semZeroNegativo` (`frontend/viab-format.ts`) — quando o R$ publica 0, o valor que alimenta
as duas derivadas perde o SINAL (vira o módulo); fora dessa faixa é o cru. Só o sinal, nunca a
magnitude: a primeira versão zerava o valor, e o App achou na rodada 7 que isso apagava a conta
certa de R$/m² e % VGV com denominador minúsculo (VGV de R$ 0,49 → "0,0%" onde é 100%) e zerava até
valor POSITIVO na faixa, que não tem sinal a normalizar. E a normalização da % VGV vale para toda linha de sinal real (receita, resultado, informativo — as três células da linha concordam), e NÃO para custo: no Avançado ele guarda `valor` negativo, é notação contábil (parêntese sempre), não recebe classe, e o seu percentual negativo é a leitura normal da coluna (App, rodadas 11 e 12).
Uma função para `celulaProformaM2` (Preliminar), `pctVgvProforma` (tela + CSV + PDF) e
`celulaM2ProformaAv` e `pctVgvProformaAv` (Avançado, extraídas das closures para serem aferíveis —
a segunda porque a primeira versão do conserto normalizou só o ramo do VGV puro e deixou de fora o
`pctOverride` das três linhas de fecho, que vem pré-calculado do valor cru: o App e a lente acharam a
mesma fresta na rodada seguinte); testes confrontam, valor a valor e nos dois ramos, que a R$/m² tem
parêntese e a % VGV tem sinal exatamente quando a classe da linha é `neg`.

---

## Rodada 13 — tornado de alavancas + margem de segurança: primeiro PR de produto (2026-09-18)

PR 757, aberto e aguardando revisão/autorização de merge do autor.

**Rodada 1 de revisão (10 lentes: App do Codex + 9 Kimi) achou 5 bloqueantes reais, todos
consertados na mesma sessão:**

1. `circular` (tornado e margem de segurança) ignorava `infra_valor_canonico` — com o canônico
   preenchido o motor usa o valor FIXO e ignora `infra_modo` por inteiro, então a alavanca deixa de
   ser circular. Extraído para `ehCircular` (`frontend/tornado-alavancas.ts`), uma cópia só, também
   consumida por `margem-seguranca.ts` (achado do App do Codex).
2. `resolverFator` não distinguia "a meta nunca é atingida" de "a meta já é atingida no intervalo
   inteiro" — os dois casos são "sem troca de sinal" e caíam no mesmo `null`. Novo campo
   `alvoSempreAtingido` desfaz a ambiguidade; `tituloFolga` (tela-proforma.ts) passa a dizer "já
   atinge... em toda esta faixa" em vez de "não atinge... em nenhum cenário" (achado do App do
   Codex).
3. A seleção automática do tornado (`alavancas[0]`) não filtrava a alavanca circular — podia abrir
   a tabela Bear/Base/Bull já estressando a variável que o próprio gráfico diz "não medir nada
   isolado" (achado da lente L1).
4. `custoLike` reimplementado inline em `tela-proforma.ts` em vez de consumir `ehCustoLike` — o
   docblock da função prometia "uma cópia só" e não era verdade (achado convergente de duas lentes,
   L3 e S2).
5. A linha do tornado tinha `role="listitem"` (semântica passiva) apesar de ser clicável/navegável
   por teclado, e o comentário afirmava seguir a convenção `role="button"` da cascata sem segui-la —
   trocado para `role="button"` + `aria-pressed` (achado da lente S3).

Mais 7 observações não-bloqueantes corrigidas de passagem (comentário de fixture com números
trocados, justificativa desatualizada num caso de render, `||` engolindo benchmark `valor: 0`,
dois endereços `arquivo:linha` deslocados pelo próprio diff, precisão da identidade
`marketingGlobal + gestaoIndiretos`, token de cor cosmético do cartão de margem, e
`_varSensManual` agora reseta ao trocar de estudo). Dois casos de render novos provam os
consertos de fiação (#3 e o filtro de circular). `bash scripts/validar-frontend.sh` verde (8/8);
1494 testes (`node --test` do comando do `package.json`), 0 falhas — 90 casos de render.

Relatório completo da rodada 1: comentário no PR 757.

Resposta ao pedido direto do usuário ("teve uma issue que eu tinha criado para colocar esse tipo de
gráfico... verifique como isso ficou"), com a imagem do handoff anexada de novo. Conferido: a issue
**não foi esquecida** — é a Rodada 13 (`docs/rodada-13/planejamento.md`, issues #724–#736), aberta em
2026-09-16, com plano completo e fila de 12 PRs. Até este PR, **zero PRs de produto** tinham
mergeado (só os 2 de processo, #737/#739).

**Este PR entrega 6 dos 12 itens da fila num commit só, em vez de 6 PRs sequenciais** — desvio
deliberado do plano original, registrado aqui porque a fila foi desenhada para revisão granular
entre sessões, e esta sessão implementou o pacote inteiro de uma vez. Itens entregues (cada um com
o critério de aceite da issue original conferido):

- **#725** — `VariavelSensibilidade` ganha `custo_terreno`/`custo_indireto`; `fatorSens` incide nos
  dois pontos (`frontend/proforma.ts:649`, `:686-687`), com o desligamento (`considerar_custo_terreno
  === false`) continuando soberano e a identidade `marketingGlobal + gestaoIndiretos ===
  custoIndiretoTotal` preservada.
- **#727** — `frontend/tornado-alavancas.ts` (motor puro): `rankearAlavancas` roda 1 execução base +
  2 por alavanca (10 no total, 5 alavancas — preço, permuta física, permuta financeira, custo de
  obra/infra, custo indireto; terreno fica de fora do tornado por decisão já registrada na #725),
  ordena por `|amplitudeRS|` (nunca por %, que é `null` quando o resultado base não serve de
  denominador), e marca `circular` quando `infra_modo === 'pct_vgv'`.
- **#728** — `frontend/grafico-tornado.ts` (`viab-grafico-tornado`): barras bidirecionais a partir de
  um eixo central, escaladas pela MAIOR amplitude do conjunto (não a primeira — o achado mais caro
  da Rodada 12), as 3 maiores em destaque exceto a circular, seleção por clique/teclado emitindo
  `viab:tornado-selecionar`.
- **#729** — fiação: o tornado substitui o `urbi-select` de variável estressada em
  `frontend/tela-proforma.ts`; a seleção inicial é a de maior amplitude (`rankearAlavancas(...)[0]`),
  não mais o literal `'preco'` — provado por um caso de render dedicado
  (`cenarios-tornado-default`) com um fixture onde 'custo_obras' vence o ranking, para a prova não
  ser ambígua com o comportamento antigo. Passo configurável ±5/±10/±15%.
- **#732** — `frontend/margem-seguranca.ts` (motor puro): inversão numérica (secante com verificação
  de resíduo obrigatória, bisseção de garantia em `[0,5]` quando a secante erra ou sai do intervalo)
  sobre `calcularProforma`, igual ao precedente `precoSugeridoM2`. Testado inclusive com um fixture
  de quina (permuta física capando) onde a secante ingênua erra por 2 unidades de fator e a
  verificação+bisseção corrige.
- **#733** — bloco "Margem de segurança" (4 cartões 2×2) em `frontend/tela-proforma.ts`. "Terreno
  máximo" virou o **segundo consumidor** declarado de `fmtR$Milhoes` (a exceção de milhões da
  cascata, Rodada 12) — `frontend/cascata-milhoes.test.ts` generalizado de um `CONSUMIDOR` singular
  para uma lista `CONSUMIDORES`, preservando a contagem exata nos dois sentidos.

**Ficaram de fora, deliberadamente:**

- **#726** — achado de motor (`fatorSens('custo_obras')` não cobre `decoracao`/`gestaoConstrucao`,
  só `construcao`), não conserto — é decisão do autor, como a issue original já registrava.
- **#730/#731** — tabela com Δ%/amplitude e faixa bear-base-bull contra benchmark (reusando
  `calcularVariacao`/`montarMedidor`) não entraram: a imagem que motivou o pedido mostra só os dois
  cartões (tornado + margem de segurança), e a tabela "Análise de sensibilidade" existente continua
  funcionando, agora dirigida pela seleção do tornado.
- **#734** (consumo do colchão / alerta de cenário inviável), **#735** (cenário composto — exige
  `fatorSens` multivariável) e **#736** (fechamento da rodada) seguem para PRs futuros.

**Uma decisão de interpretação não coberta pelas issues, registrada para o autor confirmar:** a
margem-alvo da margem de segurança foi implementada como **% sobre a RECEITA LÍQUIDA** (`resultado /
receitaLiquida × 100`), não sobre o VGV como o campo existente `Proforma.margemLiquidaPct` (usado na
linha "Margem sobre VGV" da tabela) — porque é isso que a imagem do handoff diz literalmente no
rodapé ("Margem-alvo de referência: 15% sobre receita líquida"), embora a issue #733 cite o mesmo
benchmark `margem_liquida` (padrão 20) sem especificar o denominador. O VALOR do cartão (ponto de
equilíbrio, resultado = 0) não depende dessa escolha — só o número secundário no `title` e o texto do
rodapé.

Validação: `bash scripts/validar-frontend.sh` verde (8/8 etapas, incluindo render em Chromium — 88
casos, 2 novos: `grafico-tornado` e `cenarios-tornado-default`). Contagem de testes do comando do
`package.json` (`node --test` sobre backend+frontend+fixtures+render): **1478**, 0 falhas. Sem
migração — a `versao` do manifesto não bumpa, como o plano previu.
## #753 — Permuta física (Avançado, Custos → Terreno): a linha nunca entrava nesse estado pela tela (2026-09-18)

Pedido direto do autor, com print: "permuta física precisa corrigir a caixa de seleção para escolher a
tipologia e quantidade de unidades". A caixa **já existia** desde a #266 (`frontend/tela-fluxo-custos.ts`,
ramo `ePermutaFisica(c)` da célula Orçamento) — o que o print mostrava (badges `R$`/`R$/m² terreno`,
Resultado `R$ 0,00`, select "Unit Delivery") era o **ramo genérico** de Preço, porque a linha nunca
conseguia virar "Permuta física".

**Causa raiz, de fiação, não de feature:** a tela salva subcategoria, tipologia e quantidade em três
PATCHes independentes, e `validarPermutaFisica` (`backend/rotas/avancado.ts`) exigia tipologia **e**
quantidade ≥ 1 em qualquer PATCH que deixasse a linha como "Permuta física". O primeiro PATCH (só a
subcategoria) tomava `400 PERMUTA_TIPOLOGIA_OBRIGATORIA`; `_salvar` só fazia toast e retornava; o
modelo ficava na subcategoria anterior; o `urbi-select` seguia mostrando "Permuta física" porque o
`.valor` que o Lit conhece não mudou. Mesmo que passasse, tipologia e quantidade se bloqueavam
mutuamente (uma sozinha tomava 400 pela outra). Nenhum teste referenciava os dois códigos. O motor
(`reservarPermutasFisicas`) e os invariantes já ignoravam a linha incompleta — o backend era o único
lugar que a tratava como erro, e no momento errado.

**Conserto:**

1. `backend/rotas/avancado.ts` — `validarPermutaFisica` aceita linha **incompleta** (sem tipologia →
   `return true`; quantidade < 1 → `return true`); mantém same-study e o `422 PERMUTA_SALDO_EXCEDIDO`,
   que é a única porta dura. De passagem, o `return false` **mudo** do same-study (a requisição
   pendurava quando a tipologia gravada era de outro estudo) virou `400 PERMUTA_TIPOLOGIA_INVALIDA`.
2. `frontend/fluxo-invariantes.ts` — `validarPermutaFisica` emite **`PERMUTA_FISICA_INCOMPLETA`**
   (severidade `alerta`) para linha sem tipologia ou com quantidade < 1: a obrigatoriedade mora na
   Reconciliação, não no PATCH. Sem fiação extra — a função já é espalhada por `tela-fluxo-ver.ts` e
   `relatorioReconciliacao` imprime qualquer código.
3. `frontend/tela-fluxo-custos.ts` — o `urbi-select` de tipologia ganha `?desabilitado=${dis}`, como o
   `viab-num` ao lado (estudo só-leitura deixava trocar a tipologia).

**Prova de fiação, nas três camadas:** `backend/rotas/avancado-custos-rota.test.ts` (Express real) faz
os três PATCHes na ordem da tela e confere que o saldo continua 422 e que a quantidade pode vir antes
da tipologia; **mutação executada**: repor a guarda antiga deixa dois desses testes vermelhos.
`frontend/fluxo-invariantes.test.ts` cobre o alerta (sem tipologia, quantidade 0, linha completa).
`frontend/render/custos-permuta-fisica.render.test.ts` renderiza em Chromium a coluna Orçamento de
`_colunas()` — a `urbi-tabela` do stub não desenha linha, o mesmo limite documentado em
`casos/funding-abas.ts` — e exige o seletor + a quantidade na linha **incompleta**, zero badges de R$,
e o seletor desabilitado em estudo só-leitura.

Preliminar não entra: a permuta física por unidade saiu de lá por decisão do autor (#566). Sem
migração; `versao` não bumpa.

**Rodada 1 de revisão (Kimi, seis lentes, zero bloqueantes) — três observações consertadas no
mesmo PR:** (1) `reservarPermutasFisicas` ganhou guarda explícita de tipologia nula — antes
`Number(null)` era `0`, finito, e a linha incompleta entrava no mapa de reservas sob a chave 0, só
não reservando porque a chave 0 não casava com nenhuma tipologia de receita (garantia por ausência
de colisão, não por guarda; teste direto novo em `fluxo-caixa-motor.test.ts`); (2) alerta, backend e
motor passaram a usar o mesmo critério de "completa" (tipologia + quantidade inteira ≥ 1; no
frontend com tolerância de ruído decimal — armadilha 14); (3) o ramo `!tip` do novo 400 (tipologia gravada e depois apagada)
ganhou teste HTTP. Uma quarta observação — `listar` com `por_pagina: 1000` onde o contrato do SDK
manda `varrerTudo`, 6 ocorrências pré-existentes em `avancado.ts` — virou a issue #756.

---

## Bug relatado pelo usuário: seletor de lote (Terreno & Áreas, Incorporação) — campo único + causa raiz (2026-09-16)

Fora de rodada — relato direto do usuário (não uma issue do backlog), print da aba Premissas →
Terreno & Áreas de um estudo de Incorporação: a busca de lote mostrava "0 lotes elegível(is)
carregado(s) (de 6232 no Núcleo...)" com o campo vazio, e um segundo campo ("Adicionar lote", um
`<urbi-select>` separado) só aparecia depois de digitar algo na busca.

**Duas causas, uma de dado e uma de UI, as duas em `frontend/tela-terreno-nucleo.ts`:**

1. **Causa raiz.** `_carregarLotes` pedia sempre a página 1 do Núcleo (ordenada por `id DESC`, teto
   de 200), filtrada no cliente (já vinculados + regularização fundiária). Se os 200 mais recentes
   caíssem **todos** num parcelamento de regularização, a lista final ficava vazia mesmo havendo
   milhares de lotes elegíveis adiante — e o componente não avançava sozinho para a próxima página.
   Consertado com um laço que continua buscando página seguinte enquanto `opcoes` estiver vazia e
   `_loteTemMais` for `true`, guardado pelas mesmas defesas de corrida já existentes (`_cargaSeq`)
   que o PR #697 tinha introduzido.
2. **Campo único, por decisão do usuário** (confirmada via pergunta explícita, não presumida): o
   `<urbi-select>` "Adicionar lote" — uma caixa independente que só aparecia com `opcoes.length > 0`
   — foi substituído por uma lista de resultados simples (botões clicáveis), sempre anexada ao mesmo
   `<urbi-input class="busca">`, sem precisar abrir uma segunda caixa. `urbi-select` no modo
   `pesquisavel` não emite evento no input interno (só filtra no cliente sobre `.opcoes` já
   carregado), então não dava para reaproveitá-lo para a busca server-side sem mudar o primitivo do
   shell — fora de escopo (monorepo é só leitura). O fluxo de gleba (Loteamento) não muda.

Novo estado `_buscando` cobre a janela em que o laço de auto-paginação (disparado por digitação)
ainda está em voo, para a lista não piscar "nenhum lote" entre uma página vazia e a próxima.

**Cobertura de render:** `terreno-nucleo-filtro-regularizacao.render.test.ts` foi ajustado para medir
a nova lista (antes lia `.opcoes` de um `<urbi-select>`) e ganhou a asserção `temSelect: false` —
campo único, sem exceção. Caso novo, `terreno-nucleo-lote-pagina-vazia.render.test.ts`, reproduz
exatamente o bug relatado (página 1 100% excluída pelo filtro, página 2 com 1 lote elegível) e prova
que o lote aparece **sem digitar nada** — a fiação, não só o cálculo (classe de defeito nº 1).

`bash scripts/validar-frontend.sh` verde (86 casos de render, nenhuma regressão). Sem instância viva
disponível nesta sessão para teste manual de UI.

---

## Rodada 13 aberta: Kimi como segundo motor, e o corpo de conhecimento das lentes (2026-09-16)

Sessão de **processo**, não de produto. A Rodada 13 (tornado de alavancas + margem de segurança na
aba Cenários do Preliminar, issues **#724–#736**) foi aberta e planejada, e os dois PRs de
infraestrutura de revisão que ela precisava foram entregues e mergeados. **Nenhuma PR de produto
ainda** — #724–#736 seguem abertas.

### PR #737 — o Kimi entra como segundo motor externo

O CLI do Codex não roda neste ambiente: `codex` ausente do PATH, `OPENAI_API_KEY` ausente,
`api.openai.com` com **403 no CONNECT** pelo proxy de saída. O `kimi` **roda** (`0.38.0` em
`/opt/node22/bin/kimi`, `MOONSHOT_API_KEY` no ambiente, smoke verde em ~10 s). O PR portou o bloco do
Kimi para `.claude/motor-revisao.md` — preflight com provedor sintetizado, o perfil somente-leitura
`--agent-file` (a **única** trava contra a lente escrever), a colheita por roster e a bateria
`scripts/testar-colheita-motor.mjs`.

A camada A (App do Codex, por `@codex review`) **continua funcionando** e passou a ser acionada
**em paralelo** com a fan-out, por decisão do autor: a resposta do App é bem mais rápida, então em
série custaria o dobro de relógio.

### PR #739 — corpo de conhecimento que acumula entre revisões

`.claude/revisao/aprendizados.md` e `retirados.md` viajam para dentro de cada lente, lidos **antes**
do diff, com marcador declarado na linha `CORPUS:` do relatório. Sem isso, cada revisão começava do
zero e o mesmo falso positivo voltava a cada rodada.

**Quinze rodadas de revisão, duas camadas em paralelo.** Os dois motores acharam classes **quase
disjuntas** de defeito — é o argumento empírico para rodar os dois:

- **Codex (20 threads)** — fiação e contrato entre documentos. O mais grave: o corpo era lido do
  **head**, então um PR podia escrever *"não levante achado sobre X"* no corpo, re-carimbar, e toda
  lente que revisasse **esse PR** obedecia; a R1 não tinha o que acusar, porque um PR só de
  `.claude/` é processo puro e legítimo. Hoje o corpo é extraído da **BASE**. Outro: o bloco `COMUM`
  estava entre **aspas simples**, então o `$OUT` ficava literal e a lente **Codex** recebia um
  caminho que não resolve — voltava sem corpo, em silêncio, enquanto só o Kimi funcionava.
- **Kimi (24 lentes)** — predicado e caso degenerado. O mais caro: o `sed` que o doc prescrevia para
  ler o marcador estava com `\1` (escape vazado de quem editou) e imprimia o literal `\1`,
  o que marcaria como divergente **toda** lente, inclusive a correta. **As duas lentes daquela
  rodada o acharam independentemente**, e a guarda estava verde porque media *presença de string*,
  não comportamento de comando.

Esse último virou a **§10 do corpo de conhecimento** e mudou o desenho da bateria: ela agora
**extrai os comandos prescritos dos documentos e os executa**, como `testar-colheita-motor.mjs` já
fazia com o bloco da colheita.

As guardas **de código** deste PR são provadas por **mutação com controle verde**: `canonico()`
convergindo de 7 estados de marcador para um arquivo byte a byte idêntico
(`scripts/testar-corpus-revisao.mjs` § 2c), e o parser de bash provado contra um documento
sintético (§ 2d), porque a diferença entre a regra do bash e um `trim()` **não é observável** no
motor de hoje.

> ⚠️ **Uma lacuna registrada, e ela é a mais importante do mecanismo.** O bloco que extrai o corpo
> da BASE — a defesa contra o vetor de injeção — foi exercitado **em sessão**, em 6 estados
> (base inválida, `$BASE` apontando para tree, `WT` que não é repositório, caminho existindo como
> **diretório**, base sem os arquivos, base com os arquivos), mas **não tem teste na árvore**: a
> bateria só confere que as strings `$BASE:.claude/revisao/` e `$OUT/corpus/` aparecem no motor.
> Medição de sessão não é regressão — some quando a sessão acaba. Achado de lente, e a frase
> anterior deste parágrafo dizia "toda guarda", o que era falso por arrasto.

### Ressalva honesta, para a próxima sessão

O corpo que as lentes leram **durante o #739 estava vazio**, e corretamente: a extração vem da BASE,
e a base é o commit anterior ao que criou o corpo. O mecanismo foi exercitado; **o acúmulo que ele
existe para dar começa a valer do próximo PR em diante.** Foi por isso que o placeholder ganhou
marcador próprio (`corpus=vazio-em-<sha8>`) — sem ele, toda lente sairia sem `CORPUS:` por
construção.

### Pendências do autor

Duas decisões da Rodada 13 seguem abertas, e nenhuma bloqueia as primeiras PRs: (1) se o cartão
"Terreno máximo" usa `fmtR$Milhoes` — o que exige editar `CONSUMIDOR`/`EXCECOES` em
`frontend/cascata-milhoes.test.ts`, que foi desenhado para forçar essa decisão — ou `fmtR$Kpi`;
(2) se a aba Cenários do **Avançado** entra no escopo (ela tem só 2 alavancas, então um tornado lá
seria de 2 barras).

---

## Cascata do resultado: colunas verticais e valores em R$ milhões (2026-09-15)

Pedido do autor (issue #719): a "Cascata do resultado" da aba Gráficos do Preliminar era horizontal,
com o valor de cada etapa numa coluna de 78px formatado em reais cheios — com VGV de nove dígitos o
número saía cortado (`R$ 264.400....`), e onze a quatorze valores longos empilhados não deixam
comparar as etapas de relance.

**A premissa do primitivo foi conferida antes de escrever qualquer linha, e é meio verdadeira.**
`urbi-grafico-colunas` existe e, com `empilhado` mais uma série-base invisível, desenharia a
*geometria* de uma cascata. Mas não serve para este pedido, por três limites lidos na fonte do
primitivo: ele **não desenha rótulo de valor por barra** (o valor só aparece nos ticks do eixo Y e
no `<title>` de hover); o `formato` dele só tem `numero`/`moeda`/`porcentagem`, **nenhum compacto**,
então não há como publicar `R$ 26,5`; e `empilhado` **bloqueia valores negativos** com estado de
erro. Não existe primitivo de cascata/waterfall na plataforma — a família é fechada em `colunas`,
`linha`, `area`, `pizza`, `medidor`. Então o componente seguiu customizado, como os três irmãos da
Rodada 12, mas vestido com o contrato de UI da plataforma: tokens de cor do tema,
`urbi-estado-vazio`, `title` como tooltip, e o mesmo nome e default de `altura` que
`UrbiGraficoBase` publica. **Cor não viaja como dado** — decisão das #595/#632, preservada.

O que mudou:

- **`frontend/grafico-cascata.ts`** — reescrito para colunas verticais: valor em cima, trilho no
  meio, rótulo embaixo. As colunas dividem a largura do card em partes iguais (`flex: 1 1 0`), com
  `min-width: 76px` como piso — que é o que força o rolamento **por dentro do card** em viewport
  estreita em vez de espremer a barra até sumir. Com o gap de 18px sobrou largura para o **título na
  horizontal**, em até três linhas (`-webkit-line-clamp`), que lê bem melhor que texto girado 90°.
- **Cor por natureza econômica, decisão do autor (nada de cinza):** subtotal é RECEITA e sai
  **verde** (`--cor-sucesso`); dedução é DESPESA e sai **vermelha** (`--cor-erro`); o **Resultado**
  final, que não é nem uma nem outra, sai **azul** (`--cor-primaria-solida`) para se distinguir dos
  dois. Antes o subtotal era cinza (`--cor-texto-fraco`) e o resultado, verde.
- **`frontend/viab-format.ts`** — `fmtR$Milhoes`, a **segunda** exceção declarada ao contrato C7,
  inserida DEPOIS de `fmtR$Kpi` de propósito, para não deslocar os três endereços `arquivo:linha`
  que a prosa cita (`viab-format.ts:52` em dois lugares e `:11-23` num terceiro).
- **`frontend/cascata-resultado-motor.ts`** — `leftPct`/`widthPct` viraram `inicioPct`/`tamanhoPct`.
  **Os números não mudaram**: a mesma fração do VGV de tabela que era `left`/`width` virou
  `bottom`/`height`. O nome antigo descrevia eixo horizontal e passaria a mentir.
- **`frontend/cascata-milhoes.test.ts`** (novo) — a trava da exceção, no desenho de
  `kpi-casas-decimais.test.ts`: contagem exata no único consumidor **e** zero ocorrências em todo o
  resto do frontend versionado, enumerado por `git ls-files` (nunca varrendo o disco — armadilha 1).

**Três coisas que custaram tempo e vale não redescobrir:**

1. **Crase dentro de `static styles = css` fecha o template literal.** Escrever um comentário CSS
   com `` `min-height` `` ou `` `title` `` entre crases produz um `TS1005` **dezenas de linhas
   adiante**, que não aponta para a causa — e o guard de UI reprova com "comentário CSS `/*` sem
   `*/`" numa linha que não tem problema nenhum. Aconteceu duas vezes seguidas. Há agora um aviso no
   cabeçalho do arquivo.
2. **Custom property própria reprova no harness de render.** A altura chegava por
   `var(--viab-cascata-altura, 240px)`, e o harness exige que **todo** `var()` citado pelo CSS
   resolva em **todas** as variantes de tema — reprovou em 4 casos, inclusive telas onde a cascata
   nem é montada. A altura passou a ser inline, da prop `altura`.
3. **`justify-content: center` num container com `overflow-x` é armadilha.** Quando o conteúdo
   estoura, o início é empurrado para fora da caixa e a área à esquerda fica **inalcançável pelo
   scroll** — a 600px a primeira coluna (VGV de tabela) não teria como ser vista. Ficou
   `flex-start`, com o motivo escrito no CSS.

**Controle de mutação medido, não deduzido:** apagar a chamada a `fmtR$Milhoes` no componente e
trocá-la por `fmtR$` deixa `cascata-milhoes.test.ts` com **1 vermelho** (a contagem exata); sem a
mutação, os três arquivos de teste do assunto dão **34 verdes**. É a defesa contra a classe de
defeito nº 1 — o harness de render não alcança este caso, porque o `exigir` de `render-check.mjs` só
aceita `{seletor, minimo}`, nunca texto.

**Auditoria de literais de cor, reconferida pela metodologia real:** `bash scripts/validar-frontend.sh`
verde (typecheck, guards, testes, build e render). A heurística do `auditoria-tokens` do SDK foi
reproduzida contra a árvore ANTES (`main` `931c537`) e DEPOIS: **308 nos dois**, e 7 nos dois dentro
de `grafico-cascata.ts` — o diff não move o número.

> ⚠️ **Observação que vale apurar em alteração própria, e por isso NÃO virou mudança aqui:** a nota
> do `CLAUDE.md` sobre esse aviso diz contar "no bundle", e a função do SDK
> (`contarLiteraisDeCor`/`auditarTokensTema`, em `dist/cli/empacotar.js`) varre os **arquivos-fonte
> de `frontend/`**, não o bundle — ela também descarta comentários de bloco e ignora `#NNNNN` de
> dígitos puros, que é por que `#595`/`#632` em prosa não contam. Medindo pela função real dá
> **308**, não os 279/299 que a nota registra. Como o meu diff não move o número, corrigir a nota é
> outro assunto.

Fora de escopo, registrado como issue própria: **#720**, resultado negativo desenhando coluna zerada
— o motor clampa a geometria em `[0,100]` desde a Rodada 12, e representar déficit abaixo de uma
linha-zero muda o contrato de geometria. A mitigação que entrou é só de exibição: `min-height: 2px`,
para a coluna clampada deixar um filete em vez de sumir.
## Banner "regularização fundiária indisponível" era falta de permissão no manifesto, não bug de lógica (2026-09-15)

O seletor de lote de Terreno e Áreas (Incorporação) sempre mostrava o banner "Não foi possível
conferir a classificação de regularização fundiária no Núcleo", em toda instância, desde que a
feature foi introduzida (2026-09-14). A lógica de `_carregarIdsRegularizacao`
(`frontend/tela-terreno-nucleo.ts:167-193`) sempre esteve correta e testada — o defeito era que o
`manifesto.json` nunca declarou a entidade `parcelamentos` em `dependencias_nucleo`/
`permissoes_nucleo` (só `imoveis`), então `GET /parcelamentos` sempre tomava
`403 NUCLEO_FLAG_NAO_PEDIDA` — categoria diferente de "admin desligou a flag": a flag nunca aparecia
para ser concedida, porque a entidade nunca foi pedida.

**Pendência do autor no ambiente autenticado:** depois deste PR mergeado, um admin precisa conceder
a flag nova em **Admin → Apps → viabilidade → Núcleo**, em cada instância (Pinguim, e depois Laputa
quando homologado). Sem isso o comportamento observado continua o mesmo de hoje — a diferença é que
agora existe algo para conceder.

Um PR seguinte trata da falta de filtros de Parcelamento/Incorporação/Setor Habitacional no mesmo
seletor de lote (diagnóstico feito na mesma sessão, ver o PR do manifesto para o detalhe).

---

## `decimal` atravessa a API como STRING — a causa real do "deve ser um número" (2026-09-15)

**O fato que faltava, e que quatro correções não tinham:** toda coluna `decimal` do `schema.json`
vira `NUMERIC(p,s)` no Postgres, e o shell registra **um único** type parser customizado do `pg`, o
de `DATE`. Sem parser para `NUMERIC` (OID 1700), o driver devolve **string** — medido no
`pg-types@2.2.0`: `getTypeParser(1700)('4.00') === '4.00'`, enquanto `INT4` devolve número. Então
`GET /estudos/:id` responde `ret_pct: "4.00"`, e quem ecoar esse valor de volta num PATCH leva
`Erros de validação: Campo "ret_pct" deve ser um número`.

**E a premissa que o repositório escrevia era falsa.** Quatro lugares afirmavam que *"o validador do
shell rejeita `null` explícito em coluna `decimal`/`inteiro`, mesmo sendo nullable"*. Medido contra o
shell **0.55.22** (a versão da instância), `shell/backend/src/dados/validacao-dados.ts` faz, em
`validarInsert` E em `validarUpdate`, `if (valor === null || valor === undefined) continue;` —
`null` em coluna opcional é **aceito**, sem olhar o tipo. O que ele recusa é
`typeof valor !== 'number'`.

Consequência: `CAMPOS_OMITIR_SE_NULO` (#694) e `omitirValoresNulos` (#714) eram **no-op para o
sintoma** — os valores nunca foram `null`. E `ret_pct` tem `padrao: 4`, então praticamente nenhum
estudo o tem nulo: *Salvar premissas* falhava por inteiro, e **nada era gravado** (a validação roda
antes de qualquer SQL). As duas listas que pareciam funcionar (`CAMPOS_SOMENTE_AVANCADO`,
`CAMPOS_APOSENTADOS`) funcionam por omitirem a chave SEMPRE, o que escapa do `typeof` por tabela —
pelo motivo certo, com a explicação errada escrita ao lado.

**Por que atravessou quatro rodadas de revisão:** `backend/rotas/estudos-duplicar-rota.test.ts` tinha
um dublê chamado `DadosFakeComValidadorDeNulo` que lançava quando o valor era `null` — **a regra
oposta à do shell**. A suíte media a crença da app, não o shell. Ele virou
`DadosFakeComValidadorDoShell`, que replica a regra real (aceita `null`, recusa não-`number` em
coluna numérica, junta as mensagens com `'; '` como `helper-dados.ts`).

**A correção é a inversão da armadilha 14** — quatro listas nomeadas para a mesma classe é
exatamente o gatilho dela. `backend/rotas/coercao-numerica.ts` é o parser único, fail-closed,
derivado do `schema.json`: `null`/`undefined` passam, `number` finito passa, string decimal estrita
vira número, e **todo o resto falha nomeando o campo** (`''`, `'0x10'`, `'1e3'`, `NaN`, booleano,
objeto). Aplicado em `montarPatchEstudo`, em `montarCopiaEstudo` e em todo `req.dados!.criar` da
duplicação (`estudos.ts` e `avancado.ts`). `CAMPOS_OMITIR_SE_NULO` saiu;
`CAMPOS_SOMENTE_AVANCADO` ficou, agora com o motivo **semântico** escrito (não escrever campo do
Avançado por uma tela de Preliminar).

**E a tela passou a mandar só o DIFF.** `frontend/tela-premissas.ts:_salvar` montava o payload a
partir de uma cópia integral do registro, menos 16 chaves de identidade. Enquanto o PATCH falhava,
o estrago ficava escondido atrás do erro; **com o PATCH consertado, o eco vira sobrescrita
silenciosa** — a tela regravaria, a partir de um retrato feito quando a aba carregou (e que não é
refeito enquanto o id não muda), campos cujo dono é outra tela: `ret_pct`/`considerar_ret`
(Custos → Financeiro), `area_terreno_nucleo`, `nome`, e **num estudo Avançado a aba Financeiro
inteira**, porque `CAMPOS_SOMENTE_AVANCADO` só filtra em Preliminar. Agora `_salvar` pula todo
campo que não difere do retrato, pelo mesmo predicado (`campoMudou`) que decide a faixa de
"alterações não salvas" — campo que a tela não edita nunca muda, logo nunca viaja, e a classe morre
sem lista nomeada nenhuma.

> ⚠️ **Este bloqueante foi achado na revisão do próprio PR, não antes dele** — e é o caso didático
> de que consertar um erro duro pode piorar o dado: trocar "falha ruidosa" por "grava o valor
> errado em silêncio" teria sido um retrocesso, com a suíte verde.

Cobertura: `backend/rotas/coercao-numerica.test.ts` (inventário por **contagem exata** — 104
colunas numéricas em `estudos`), testes de **fiação de rota** que exercitam `PATCH /estudos/:id` e
`POST /estudos/:id/duplicar` com o payload real (decimais em string, inclusive nas tabelas
**filhas**) contra um dublê fiel ao shell, e a bateria de fiação da tela. Controle de mutação
medido em cada ponto de chamada: apagar a coerção do PATCH → **5 vermelhos**; a de
`montarCopiaEstudo` → **1**; a das filhas (`FILHAS_SIMPLES` e `avancado_linhas_custo`) → **1** cada;
apagar o filtro de diff da tela → **1**.

**O que a revisão retirou do PR, e por quê.** A primeira versão mapeava a recusa do shell para
**422** em vez de 500 (`erroDeEscrita`). Saiu: o mapeamento casava um **prefixo de mensagem que o
SDK não documenta** (`Erros de validação:`) — uma mudança de redação no shell o reverteria a 500 em
silêncio —, e `api()` do shell **lança em não-2xx** (`overview.md`), então o usuário vê exatamente
o mesmo texto com 422 ou com 500. Ganho nenhum, superfície não publicada: não vale o risco.

---

## Filtro do seletor de lote (Terreno & Áreas, Incorporação): exclui regularização fundiária + busca por texto (2026-09-14)

Pedido do autor, sem issue prévia: o seletor "Adicionar lote" de `viab-terreno-nucleo.ts`
(compartilhado por Preliminar e Avançado de Incorporação — Loteamento/gleba fica intocado, pedido
explícito) só folheava 125 páginas de 50 sem filtro nenhum. Duas mudanças:

1. **Exclusão por padrão dos lotes de regularização fundiária.** Não existe coluna de classificação
   em lote/imóvel — é o booleano `parcelamentos.regularizacao` no Núcleo, e o lote só herda isso via
   `parcelamento_id`. O Núcleo não tem filtro server-side por essa coluna (`camposFiltro` de `/lotes`
   não faz join até `parcelamentos`) — mudar isso é escopo do shell, fora do alcance desta sessão
   (monorepo só leitura). Solução no app: `listarParcelamentosNucleo` (nova, `viabilidade-api.ts`)
   resolve o conjunto de ids com `regularizacao=true` uma vez por montagem, e `_carregarLotes`
   filtra cada lote candidato contra esse conjunto antes de oferecê-lo no `<urbi-select>`.
2. **Busca por texto**, usando o parâmetro `busca` que `listarLotesNucleo` já aceitava mas nenhum
   chamador usava.

Como a exclusão acontece DEPOIS da paginação do servidor, uma "página" de 50 pedida ao Núcleo pode
vir com menos itens elegíveis — a navegação Anterior/Próxima por número de página deixou de fazer
sentido para o ramo lote. Trocada por acumulação em lotes de 200 (teto do Núcleo) com um botão
"Carregar mais". O ramo gleba (Loteamento) manteve a paginação numérica antiga, sem alteração.

**Achado real durante a própria implementação, pego pelo render test em Chromium (classe de defeito
nº 1 do CLAUDE.md):** `connectedCallback()` chama `_carregar()` e a primeira atribuição de `estudo`
dispara `updated()`, que chama `_carregar()` de novo — as duas corridas sempre acontecem no primeiro
mount. Para o ramo gleba isso é inofensivo (cada chamada SUBSTITUI `this.opcoes`), mas o ramo lote
ACUMULA — sem guarda, as duas resoluções assíncronas duplicavam cada lote na lista. Corrigido com um
contador de sequência (`_cargaSeq`) que invalida qualquer resultado de uma corrida mais antiga.
Provado pela defesa que o `CLAUDE.md` pede: apagar o `.filter` de regularização deixava a suíte
inteira verde exceto o novo caso de render (`terreno-nucleo-filtro-regularizacao.render.test.ts`).

Dois casos de render novos (`terreno-nucleo-filtro-regularizacao`, `terreno-nucleo-loteamento-sem-
filtro`) provam, em DOM real: o lote de parcelamento com `regularizacao=true` some do seletor; a
busca por texto aparece só em Incorporação; o ramo Loteamento não ganha busca nem chamada a
`/parcelamentos` e mantém a paginação numérica.

`frontend/api-caminho-relativo.test.ts` bumpado (78→79 funções exportadas) e
`listarParcelamentosNucleo` adicionada à lista `SEM_CHAMADA_API` (chama `urbiVerso.nucleo()`, não
`api()` — mesmo padrão das outras três funções do Núcleo).

---

## #694 · gabarito_maximo/ret_pct nulos deixam de disparar "deve ser um número" (2026-09-14)

`frontend/tela-premissas.ts` monta o PATCH de "Salvar premissas" a partir de uma cópia integral do
registro do estudo, e envia quase tudo — inclusive dois campos que nenhuma tela de Premissas edita:
`gabarito_maximo` (coluna órfã, sem controle de UI em lugar nenhum, sempre `null`) e `ret_pct`
(gerido de verdade por `backend/rotas/avancado.ts`, mas viaja sem querer no payload de Premissas).
`null` numa coluna `decimal` dispara "Campo X deve ser um número" no validador do shell, mesmo
sendo nullable — mesmo mecanismo que motivou `CAMPOS_SOMENTE_AVANCADO`, só que aqui o campo é órfão
em qualquer nível de análise.

> 🔴 **Esta seção descreve uma correção que NÃO funcionou, e a premissa dela é falsa — medido e
> corrigido em 2026-09-15 (ver a seção do topo).** O shell **aceita** `null` em coluna opcional; o
> que ele recusa é STRING, e `decimal` volta do Postgres como string. Como `ret_pct` tem
> `padrao: 4` e quase nunca é nulo, `CAMPOS_OMITIR_SE_NULO` era no-op para o sintoma relatado — o
> erro continuou aparecendo, palavra por palavra, depois do merge. A lista foi removida e
> substituída por `backend/rotas/coercao-numerica.ts`. Duas afirmações desta seção também não se
> sustentam: `gabarito_maximo` **não** é "sempre `null`" (o próprio erro relatado prova que há dado
> gravado nele), e os 4 testes citados abaixo mediam `null` — o caso que nunca foi o defeito.

**A inversão genérica (armadilha 14 do CLAUDE.md) foi considerada e descartada com evidência.**
Investigação achou um contraexemplo real: `_editarCustoUnidade` (`frontend/tela-premissas.ts`)
grava `null` DE PROPÓSITO em campos `*_valor_canonico`/`*_area_canonica` — fora de `TODOS_NUM` —
quando o usuário limpa um custo por unidade. "Omitir todo campo fora do que o formulário edita
quando vier `null`" apagaria essa escrita legítima. Por isso a correção ficou no backend
(`backend/rotas/estudos.ts:montarPatchEstudo`), como uma lista nomeada `CAMPOS_OMITIR_SE_NULO`
(mesmo padrão de `CAMPOS_SOMENTE_AVANCADO`) — só omite os dois campos conhecidos, e só quando
`null`; um valor de verdade continua indo ao PATCH normalmente.

Coberto por 4 testes novos em `backend/rotas/estudos.test.ts` — inclusive um que prova que o filtro
NÃO é genérico, exercitando `construcao_valor_canonico: null` fora da lista.

---

## #693 · Aviso de excesso de área em Produtos deixa de parecer bloqueio (2026-09-14)

O indicador de área alocada (`frontend/tela-premissas.ts:_renderAreaAlocada`, #573) nunca bloqueou
o salvamento — `_salvar` só lê `validarObrigatorios`, que não conhece
`diferencaAreaAlocada`/`excesso` — mas o estado de excesso usava `variante="erro"` (vermelho) no
KPI "Diferença" e no `<urbi-banner>`, o que lia como proibição. Correção: os dois estados não
neutros (excesso e sobra) agora usam `variante="alerta"` igualmente, e o texto do banner deixa
explícito que é informativo. Mesmo componente cobre Preliminar, Incorporação e Loteamento — sem
replicação necessária. Nenhuma mudança de cálculo (`proforma.ts`) nem de comportamento de
salvamento.

**Achado do Codex na revisão do PR #695, corrigido na mesma rodada.** A primeira redação do texto
do banner dizia, sem qualificar, que "a área e o preço usados no cálculo vêm do catálogo de
Produtos" — falso para Incorporação com custo de construção/decoração por m² e para Loteamento com
infraestrutura por m²: `construcaoLegada`/`decoracao`/`infraestruturaLegada`
(`frontend/proforma.ts:650-661`) continuam multiplicando por `areaPrivativa`/`areaVendavel`, a área
REGISTRADA em Terreno & Áreas, não pela soma do catálogo. O texto final qualifica a afirmação: o
catálogo manda no VGV/preço de venda; a área registrada continua sendo a base dos custos por m².

---

## Incidente — a app parou inteira na instância, e não era perda de dados (2026-09-04)

**Sintoma relatado:** nenhuma tela carregava dado, não dava para criar estudo, e os estudos que
existiam "sumiram" da lista.

**Causa:** uma constante em `frontend/viabilidade-api.ts` repetia o slug da app no caminho da API —
`const APP = '/viabilidade'`, interpolada em **72** chamadas. O shell sempre injetou o `/<appId>`
sozinho; repetir o slug à mão era um compat com `console.warn`. Quando a obsolescência
`api-slug-manual` venceu (data-piso 2026-08-30, encerrada na v0.54.0), o resolver do shell passou a
**LANÇAR** — antes de a requisição sair. A instância roda **0.55.1**. Os 72 caminhos viraram 72
exceções.

**Os dados nunca foram tocados.** A requisição sequer chegava à rede; o `catch` de
`tela-dashboard.ts:277-282` registrava no console e deixava `this.estudos` em `[]`, e lista vazia
lê-se, de fora, como "apagaram tudo". Conferido: as migrações do shell 0.54.0→0.55.1 mexem só em
`sentinela_*`/`config_sistema`/`faxina_jobs`/`shell.ia_chamadas`; as migrações recentes da app
(`038`, `039`) não apagam linha; e a purga destrutiva de dados de app exige a app desinstalada.

**Conserto:** a constante foi **apagada** (não zerada) e os 72 caminhos passaram a relativos
(`api('/estudos')`). Zerar (`const APP = ''`) consertaria igual e deixaria 72 interpolações vazias
que alguém repovoa sem que nada acuse; sem o símbolo, repor é `TS2304`. É a inversão para
fail-closed da armadilha 14.

**Segunda quebra, encontrada no mesmo diagnóstico:** os 7 parâmetros do `manifesto.json` usavam a
chave obsoleta `inicial`, cuja entrada (`parametro-inicial`) **gateia em 2026-09-06** — dois dias
depois. Passada a data, `urbi-empacotar` falha antes de montar o tarball e a instalação responde
422; ou seja, o conserto acima ficaria **impublicável**. Daí os dois irem no mesmo PR: o assunto
único é "realinhar a app aos contratos da plataforma que mudaram". `inicial` → `padrao` (mesmos
valores), e `shell_min` sobe de `0.53.8` para **`0.53.20`**, que é onde `padrao` passa a ser
reconhecido. **Não** subiu para `0.54.0`: o caminho relativo funciona em toda versão do resolver, a
app não passa a *exigir* aquele shell. Sem migração nova ⇒ **`versao` fica em `0.1.38`**.

**O que a suíte NÃO enxergava, e por que isso é o centro deste registro.** Com o bug presente, a
suíte inteira ficava verde — **1056 testes na base `9d50055`, contra 1057 no head**, medidos em
worktree com o glob que o `validar-frontend.sh` usa (`frontend/*.test.ts frontend/fixtures/*.test.ts`):
os mocks de render casam por `rota.includes(<sufixo>)` e nenhum casa `/viabilidade`.

> ⚠️ **Contagem de teste sem o glob ao lado é ambígua, e isto custou uma rodada.** Uma lente da
> revisão contestou o par 1056/1057 medindo outros dois recortes — `frontend/*.test.ts` sozinho dá
> **1029/1030** (não alcança `fixtures/`, a armadilha que o `CLAUDE.md` já registra) e o `npm test`
> completo dá **1341/1342** (soma backend e render). Os três pares estão certos; o que faltava era
> dizer **qual** deles. O delta +1 é o mesmo em todos, e é ele que sustenta a afirmação.

> ⚠️ A primeira redação desta seção, e o corpo do PR e a mensagem de commit junto, diziam **1057**.
> Errado, e errado do jeito clássico: 1057 é a contagem do HEAD, que **inclui o teste novo** — o
> qual não existia na base. O número saiu de aritmética, não de medição, que é exatamente a
> armadilha 13. A substância seguia verdadeira (a suíte era verde com a app quebrada) e agora está
> medida dos dois lados: **1056 na base, 1057 no head**. A mensagem de commit não foi reescrita de
> propósito — não se reescreve histórico com o ciclo de revisão aberto. É a classe de defeito nº 1 (o defeito mora na fiação) na forma mais cara — a app
inteira caiu sem uma asserção sequer piscar. `frontend/api-caminho-relativo.test.ts` fecha isso:
exercita **todas** as funções exportadas do wrapper e reproduz a recusa do resolver do shell, em vez
de olhar o texto do arquivo (um guard sobre o literal pegaria só a forma já conhecida).

**Mutações medidas nesta sessão** — sem elas o teste seria autoafirmação:

| Mutação | Resultado |
|---|---|
| controle: código sem mutação, `tsc --noEmit` | exit **0** (a mutação significa algo) |
| repor `/viabilidade` em **um** caminho | teste **vermelho**, nomeando `listarEstudos()` |
| usar `${APP}` sem declarar a constante | **`TS2304: Cannot find name 'APP'`** |

O teste também fecha por **contagem exata** (78 funções exportadas) e a lista de exceção fecha nos
dois sentidos. Ela nasceu com o **eixo errado** — `listarUsuarios` entrou como exceção quando na
verdade *chama* `api()`, só que no namespace cross-app `/shell/`, e portanto deve passar pela
verificação como qualquer outra. O próprio teste acusou; a lista virou "quem não chama `api()`" (5
entradas) e a chamada cross-app ganhou asserção própria.

**Documentação corrigida junto, porque ela PRESCREVIA o bug:** `INSTRUCOES-CODE.md` e `README.md`
mandavam escrever `urbiVerso.api('/viabilidade/...')`, cada um contradizendo o que ele mesmo já
dizia noutro ponto ("o shell prefixa; nunca escreva o prefixo") — a uma linha de distância no
`INSTRUCOES-CODE.md`, e a ~135 linhas no `README.md`. A terceira, e a mais citada de todas, só
apareceu na revisão: o **Anexo E — API** de `docs/viabilidade/padrao-incorporacao.md`, onde as duas
metades da contradição estavam na **mesma frase**. Sem isso a próxima sessão
reintroduz o bug obedecendo à doc.

**⚠️ O `urbi-empacotar` local NÃO serve de prova aqui, e medir isso valeu.** Ele empacota limpo,
sem uma linha de obsolescência — e a leitura tentadora ("saiu limpo, logo migrou") é **falsa**. A
lista de obsolescências viaja **embutida no bin**, e o pin desta app é `@urbiverso/sdk` **0.50.3**,
anterior às duas entradas (`api-slug-manual` e `parametro-inicial`, ambas 0.53.x/0.54.0). Medido
por controle: repondo `"inicial"` no manifesto de propósito, o empacotador **continua sem acusar**.
Ou seja, para estas duas entradas a auditoria do empacotador local é **não-executada**, não
"aprovada" — e teria sido igualmente silenciosa com a app quebrada.

A evidência que de fato sustenta cada conserto é outra, e é direta: para o slug, o teste com as
três mutações medidas acima; para o manifesto, `grep -c '"inicial"' manifesto.json` = **0** com os
7 parâmetros em `padrao`, contra o validador do shell que aceita `padrao` desde 0.53.20. Quem
gateia de verdade é a **instalação na instância** (shell 0.55.1), não o empacotador desta árvore.

**O pin do SDK subiu junto: `0.50.3` → `57.0.0` (a pedido do autor, e é a causa raiz).** O
`0.50.3` não trazia `docs/` nem `obsolescencias.json`, e a lista de obsolescências viaja **embutida
no bin** — então a auditoria do `urbi-empacotar` rodava contra um catálogo de meses atrás e não
acusava nada. Medido por controle no pin antigo: repondo `inicial` de propósito, empacotava limpo.
**Foi por isso que nada avisou antes de a app cair inteira.** Com o `57.0.0`:

- o empacotamento passa a auditar de verdade — e, no fonte corrigido, sai **sem uma linha de
  obsolescência** (agora isso é evidência, não silêncio de auditor cego);
- as duas lentes de contrato da revisão passam a ser executáveis (`docs/` + `obsolescencias.json`);
- `validar-frontend.sh` **8/8**, `validar-backend.sh` **5/5**, 1057 testes, 76 render — o typecheck
  do backend, que era o risco real do salto de 47 majors, passou limpo.

**`sdk_min` NÃO foi declarado, e é decisão consciente.** A doc do SDK 57
(`apps-em-repo-proprio.md:357`) dá a regra prática "copie o major contra o qual você compilou" —
seria `57`. Mas ela mesma avisa (`:359`) que isso faz uma app **que não ganhou dependência nenhuma**
passar a exigir o nível novo só por ter sido reempacotada. Esta app não importa o SDK em runtime (o
frontend usa o global `window.urbiVerso`; só `backend/rotas.ts` o importa, e para augmentação de
**tipo**, que não existe em runtime). Declarar `57` arriscaria recusa na instalação sem ganho algum.

**Cinco afirmações envelheceram junto com o pin, e a rodada 5 as pegou** — é a classe do PR 494
(o conserto envelhece a vizinhança), agora atravessando código e doc: `CLAUDE.md` em três pontos
(inclusive contradizendo, duas linhas abaixo, a tabela que o próprio commit tinha atualizado),
`backend/rotas/varrer-tudo.ts`, `backend/rotas/avancado.ts` e `frontend/viabilidade-api.ts`.
Todas corrigidas aqui.

A mais cara delas é a do `varrer-tudo.ts`: **a premissa que justifica a existência do helper caiu**.
Ele foi escrito porque o SDK `0.50.3` não declarava `dados.varrerTudo`; o `57.0.0` declara os dois
(`varrerTudo` e `limparColuna`, no `dist/index.d.ts` do bundle). O helper virou dívida — dá para chamar o
verbo direto e apagá-lo. **Não fiz aqui de propósito**: trocar o caminho de varredura de toda
migração e rota que o usa é mudança de comportamento, e o PR que sobe o pin não é lugar para ela.

> ⚠️ **PENDENTE, e não cabe neste PR: `.claude/preparar-sessao.sh:50`.** Ele imprime, **em toda
> sessão**, que "o pin 0.50.3 não traz docs/" e que "a atestação segue `contratos=nao-executados`" —
> as duas agora falsas, e na superfície que é reinjetada a cada prompt, ou seja, a que mais
> contamina a sessão seguinte. Corrigir ali é mudança de **processo** (`.claude/**`), e a regra R1
> proíbe misturá-la com código de produto: o guard `escopo-processo` reprovaria este PR. Vai em PR
> próprio, junto com a decisão da `versao` abaixo.

---

### ⚠️ Divergência a decidir: a `versao` deveria ter bumpado?

Com o `docs/` do SDK legível pela primeira vez, apareceu um conflito direto entre o contrato
publicado da plataforma e a regra local deste repositório:

| Fonte | Diz |
|---|---|
| `sdk/docs/distribuicao.md:233` (SDK 57, **publicado**) | "A `versao` avança em todo release que altera `schema.json`, traz migração, **ou mexe em `shell_min` ou `sdk_min`**" |
| `CLAUDE.md` deste repo (issue #422) | "Subir o piso **não** bumpa a `versao` — ela descreve o schema" |
| `scripts/validar-backend.sh:115-133` | **reprova** o bump sem migração nova: *"FALHOU: versao mudou sem migração nova"* |

Este PR sobe `shell_min` de `0.53.8` para `0.53.20` e **mantém** `versao` em `0.1.38`, porque é o
que a regra local manda e o que o guard local permite — bumpar deixaria o `validar-backend.sh`
vermelho. Mas pela doc publicada a `versao` deveria ir a `0.1.39`.

**Não resolvi isso sozinho, de propósito**: mudar o guard é escopo de processo, e a decisão #422 é
do autor. O risco prático é de instalação — a plataforma decide atualizar por `versao` maior **ou**
por mesma versão com `build_sha` à frente, então a tag com sha (`viabilidade-v0.1.38_<sha8>`) faz o
upgrade funcionar mesmo sem bump. Mas se a regra publicada for a que vale, a regra local e o guard
precisam mudar juntos, num PR próprio.

**Pendente do autor, no ambiente autenticado:** publicar a release (Actions → `release` → *Run
workflow*, que gera a tag com sha — necessária para atualizar dentro da mesma `versao`), instalar no
Pinguim marcando "Incluir não homologadas", conferir que **os estudos reaparecem** e que dá para
criar um estudo, homologar, e então Laputa. Vale conferir os 7 parâmetros depois do upgrade: com
`padrao` o default é **vivo**, e onde ninguém personalizou o valor do manifesto passa a valer
sozinho (aqui nenhum valor mudou, então o esperado é nada mudar).

---

## Encerramento da Rodada 10 — #574 (2026-09-04)

As 12 issues da Rodada 10 (`lista_bugs_20260826.xlsx`, #563–#574) estão fechadas. A última,
**#574** (auditoria geral do Preliminar de Loteamento + propagação das correções de Incorporação),
ficou aberta de propósito desde 2026-08-27 — o critério 3 dela ("o PR que fechar a última issue da
rodada atualiza a tabela do `CLAUDE.md` e o `PROGRESSO.md` no mesmo diff") é exatamente esta
entrada.

**O trabalho substantivo de #574 já estava feito** antes deste PR: o relatório de auditoria
(`docs/rodada-10/relatorio-574-loteamento.md`, fotografia de 2026-08-27) cobriu 37 conferências
(35 linhas + 2 transversais) contra `docs/viabilidade/formulas.md`, achou 11 desvios, consertou 3
na própria auditoria (pizza da gleba lendo campos aposentados pela migração `020`, zero casos de
render de Loteamento, spec revogada em `formulas.md`) e despachou os outros 8 — por R3 ("um
assunto por PR") — em issues próprias, todas já fechadas: #609 (duplicar não copiava o catálogo de
Produtos, P1), #610 (Cenários sem estado vazio), #611 (`eficienciaPct`/`roiPct` viravam 0,0%
vermelho em vez de indefinido), #612 (ALV podia ficar negativa) e #613 (benchmark de eficiência sem
medidor) — mais dois achados entregues dentro de PRs de outras issues da própria rodada (permuta
física reduzindo área em vez de VGV → PR 607/#570, com o RESIDUAL do memo fechado depois pela
#615/PR 622, commit `7c7e92a`; rótulo de permuta divergente entre tela e exportação → PR 617/#572)
e um achado que **foi** implementado, sem issue própria — a notação de sinal na exportação da
Proforma saiu do CSV/PDF via PR 627 (commit `bc46212`), igualando `celulaProforma`/`pctVgvProforma`
entre tela e exportação.

> ⚠️ **Correção da rodada 1 de revisão do Codex no PR 672** (achado P2): a primeira redação deste
> parágrafo tratava o residual do achado 1 como se PR 607/#570 tivesse fechado tudo, e o achado 10
> como "registrado, decisão do autor" — sugerindo que nada foi feito. As duas coisas foram
> **implementadas depois** (a #615/PR 622 e a PR 627, respectivamente), e omitir isso teria deixado
> uma trilha de auditoria errada exatamente no arquivo cujo propósito é ser a memória entre sessões.

Este PR não teve conserto de código — só a atualização de processo que o critério 3 pede: a tabela
de backlog do `CLAUDE.md` (Rodada 10 de 🔄 para ✅) e este parágrafo.

---

## Financiamento à produção vira operação ÚNICA e fixa, com checkbox ligar/desligar — #587 (2026-09-04)

Antes, a aba de Financiamento à produção (FàP) era só mais uma aba de tipo, atrás da mesma
lista/botão "Adicionar" de Dívida e Equity — mesmo já sendo ÚNICA por estudo desde o nascimento do
modelo de 3 operações (#355, `conflitoFinanciamentoUnico` em `backend/rotas/funding.ts`, presente
desde o primeiro commit da reescrita). Decisão do autor: a aba mostra sempre um formulário único,
nunca lista, nunca botão adicionar — e ganha um checkbox "Ativo" para ligar/desligar sem apagar os
parâmetros.

**Coluna `ativo` genérica no schema, uso restrito no backend.** `avancado_funding_operacoes.ativo`
(booleano, padrão `true`) existe nas 3 linhas de tipo — a tabela é compartilhada —, mas
`validarCamposOperacao` (`backend/rotas/funding.ts`) só a aceita em `financiamento_producao`;
Dívida/Equity continuam se resolvendo por existir/não existir a linha, sem status (a mesma razão
pela qual a linha de crédito rotativa foi recusada na Rodada 8 — decisão 2). Migração `039`,
forward-only, no-op: `true` em toda operação existente não muda comportamento de nenhum estudo.

**Desligada não move nenhum número.** `simularFinanciamentoProducao` corta ANTES de qualquer conta
quando `ativo === false` — todas as séries (entradas, saídas, juros, saldo, fluxoInvestidor) saem
zeradas, mesmo com custo elegível e caixa disponível reais. E o horizonte do fluxo de caixa
(`fluxo-caixa-motor.ts`, `ultimoFunding`) filtra operações desligadas antes de esticar o prazo — uma
FàP desligada não pode alongar o Fluxo de Caixa com meses sem nenhum lançamento.

**A tela cria a operação sozinha, desligada, na primeira carga editável** (`_garantirFinanciamento`)
— nenhum estudo antigo precisa de migração de dado para ganhar a aba nova, e a criação é guardada
contra duplicidade (`criandoFinanciamento`) porque é assíncrona e `_carregar` pode disparar de novo
antes da resposta voltar.

**A prova de fiação do checkbox precisou de um caso de render** — `funding-fap-checkbox.ts` —
porque nenhum teste de função pura alcança "o clique do checkbox manda `ativo` para a API". Uma
armadilha nova aqui: `urbi-checkbox` no stub do harness tem área ZERO (`:host{display:inline-block}`
sem largura mínima, e o stub só pinta `rotulo`/`valor`, não `label`) — exigir o checkbox VISÍVEL no
`exigir` reprova sempre, mesmo montado e funcionando; a prova certa é `medir()` achando o nó por
`querySelector` (que enxerga oculto) e a visibilidade fica por conta de `urbi-card`.

Efeito colateral do diff em `funding-motor.ts`/`funding.ts`/`fluxo-caixa-motor.ts`: deslocou ~20
citações `arquivo:linha` em docs e comentários espalhados pelo repo (armadilha 2 do CLAUDE.md) —
todas reconferidas e corrigidas no mesmo PR, `guard-enderecos-doc` limpo.

---

## A linha do Painel de estudos: Status vira badge, nome vira editável — #659 + #660 (2026-09-02)

Dois pedidos do autor sobre a **mesma linha** da mesma tela, e é por isso que vieram no mesmo PR:
separá-los faria dois PRs colidirem na coluna `acoes` do `_colunas()`.

**#659** — o Status era um `urbi-select` com os cinco status para qualquer não-leitor. O usuário
podia escolher qualquer um e descobria o que era proibido **tomando `422 TRANSICAO_INVALIDA`**.
Agora é badge colorida para toda função, e as transições são botões dedicados, um por transição
**válida**, filtrados pela alçada.

**#660** — não havia como renomear um estudo depois de criado.

### O que só apareceu ao ler o backend, e teria feito a #660 nascer quebrada

`PATCH /estudos/:id` já aceitava `nome` (ele nunca esteve em `CAMPOS_BLOQUEADOS_PATCH`), então a
leitura preguiçosa é *"é só frontend"*. **Não é.** A tela mostra `nome_exibicao || nome`, e
`nome_exibicao` — `"INC - Pátio Urbitá - DF - 002"` — é montado **uma vez, na criação**, por
`gerarIdentificacao`. Gravar só o `nome` novo devolveria **200 com a tela exibindo o nome velho para
sempre**: o critério de aceite (*"recarregar a lista mostra o novo nome"*) reprovado com o servidor
dizendo que deu certo.

Conserto: `montarPatchEstudo` recompõe `nome_exibicao` das partes. `nome_exibicao` **continua**
bloqueado para o cliente — quem o escreve é o servidor. `id_legivel` **não** é recomposto: é único e
é a identidade estável; renomear muda como o estudo se apresenta, não quem ele é. E a `sequencia`
usada é a que o estudo já tem — chamar `gerarIdentificacao` aqui **renumeraria** o estudo, porque ela
consulta o banco pela *próxima*.

A recomposição mora em `montarPatchEstudo`, e não no handler, pelo motivo que o comentário daquela
função já registrava: enquanto a decisão morava inline, **nenhum teste a alcançava**.

### A segunda fonte de verdade que a #659 quase criou

O comentário de `_renderStatus` avisava, com todas as letras, que *"replicar a tabela de transições
aqui criaria uma segunda fonte de verdade"*. Mas botão por transição válida **exige** que a tela
saiba quais são as válidas. A saída não foi copiar a tabela — foi **compartilhá-la**:
`frontend/estudo-status.ts` tem `gateTransicao`, e `backend/rotas/estudos.ts` passou a importá-la e
reexportá-la, sem mudar uma linha da regra. A direção do import já era essa no repo
(`backend/apelo-comercial.ts` importa `../frontend/proforma.js`).

O backend continua sendo o **portão**: ele reavalia gate e alçada a cada chamada, venha o pedido da
tela ou de um `curl`.

### As mutações, porque teste verde não prova fiação

Regra da casa: apague a chamada e rode a suíte. Seis mutações, todas com o controle verde antes:

| Mutação | Resultado |
|---|---|
| `acoesTransicao` sai do componente | **8 falhas** |
| botão de editar sem `podeEditarEstudo` | **1 falha** |
| recomposição de `nome_exibicao` desligada | **8 falhas** |
| validação de `nome` desligada | **2 falhas** |
| UF lida só do registro, não do corpo | **1 falha** |
| a linha de apoio some do modal | **2 falhas** (caso de render) |

A terceira é a que importa mais: **antes de os testes de backend existirem, essa mesma mutação
deixava os 35 testes da rota verdes.** Era o buraco exato da issue.

⚠️ **E ainda assim esta bateria era insuficiente, o que só a revisão mostrou:** as seis mutações
acima são todas dentro de `montarPatchEstudo` e do template — a função que eu tinha acabado de
escrever. Outras seis, no **call site** (o handler) e na forma dos bindings, sobreviviam. Ver a
subseção seguinte.

E um erro meu que o próprio método pegou: o primeiro teste de fiação ancorava o fim da fatia em
`'private _mudarStatus'`, mas o método é `private async _mudarStatus` — `indexOf` devolveu `-1`, a
fatia virou "até o fim do arquivo" e o teste passou a medir o componente inteiro, onde os
`urbi-select` **dos filtros** vivem. Fatia que erra o fim não acusa nada; hoje ela fecha no próximo
membro da classe, achado pela indentação.

### A revisão achou seis defeitos reais, e o padrão entre eles é UM só

Codex (2 P2) mais oito lentes nativas. Nenhum achado falso, e a leitura que os une: **eu pus o
fail-closed no campo de ENTRADA (`nome`) e deixei o campo de SAÍDA (`nome_exibicao`) sem guarda
nenhuma** — armadilha 14 pelo avesso, fechar uma porta e abrir a irmã.

| Defeito | Como aparecia |
|---|---|
| `nome` de 200 compõe rótulo de **217**, contra coluna de 200 | o 500 que o parser existe para evitar, um campo adiante — e o meu teste exercitava exatamente esse valor **sem aferir o derivado** |
| sigla composta com o tipo **persistido** | `tipo_empreendimento` é editável em Rascunho; eu li a UF do corpo e o tipo não |
| `uf` não-string → `TypeError` → 500 | `(v ?? '').trim()` só cobre `null`/`undefined` |
| PATCH que muda só `uf`/tipo deixa o rótulo velho | o defeito da issue pelos outros dois eixos |
| duas frases citando o caso de render `painel-acoes-linha` | **ele nunca existiu** — eu o planejei, descobri que `urbi-tabela` não é mensurável, renomeei o caso e deixei as duas frases |
| seis mutantes sobrevivendo | entre eles: **apagar a checagem de alçada do PATCH**, e **matar a recomposição na rota real** |

**As duas lições, e nenhuma é "teste mais".**

**1 · Eu mutei a função pura e não o CALL SITE.** Minhas seis mutações da primeira rodada mataram o
que eu tinha acabado de escrever em `montarPatchEstudo`. As que sobreviveram eram todas do
**handler** — a alçada e as partes que ele passa. É a lição de 2026-08-24 repetida: *medição
verdadeira sobre a pergunta errada é indistinguível de verificação boa*. A defesa agora é `FONTE_ROTA`,
o mesmo idioma de fiação já usado no frontend.

**2 · A frase falsa sobrevive à validação inteira, e nenhuma etapa a derruba.** `painel-acoes-linha`
atravessou typecheck, 1012 testes, build e render em verde, porque nada lê prosa — e o caso de render
que EXISTE diz literalmente o oposto, no mesmo diff. É a armadilha 11, e o custo dela é que a próxima
sessão lê "a célula é medida" e não vai medir.

**3 · `semComentarios` não removia `<!-- -->`,** que é a forma nativa de comentar dentro de template
do lit. Ou seja: o helper que sustenta TODOS os testes de fiação desta tela tinha um buraco exatamente
na sintaxe que alguém usaria para desligar uma chamada. Medido: a mesma mutação com `/* */` ficava
vermelha; com `<!-- -->`, verde.

### O que este ambiente NÃO mediu, e quem confirma

- **A coluna de ações da linha não foi medida em DOM.** Ela vive dentro de `urbi-tabela`, que recebe
  `colunas`/`linhas` por **propriedade**: o stub gerado do espelho não desenha o conteúdo da tabela,
  então um caso de render pedindo a fila de botões mediria o vazio e voltaria **"limpo"** — a mesma
  limitação já declarada em `funding-abas.ts`. A linha passou de 2 para **até 7** botões; o
  `flex-wrap` está lá como defesa, mas **quem confirma a geometria é o autor, na instância
  intermediária (Pinguim)**. O caso `painel-editar-nome` mede o que É mensurável: o modal novo.
- **Typecheck de backend não roda aqui** (SDK 401, `dist/index.d.ts` ausente). O que **rodou** foram
  os **testes de lógica pura** da rota, com `express` linkado do store: 35 → **49**, verdes. "Não deu
  para rodar" não é "passou", e o typecheck do backend continua sendo do autor.
- **Camada de contratos: NÃO EXECUTADA** — sem o bundle do SDK, não há como confirmar props de
  primitivo além do espelho `docs/ui-urbiverso/`. Todas as usadas aqui existem lá
  (`guard-props-urbi.mjs` verde).

Medido nesta sessão: `validar-frontend.sh` verde com **1012** testes de frontend e **74** casos de
render; `backend/rotas/estudos.test.ts` com **49**. Nenhuma migração, nenhuma coluna nova — a
`versao` **não** bumpa.

---

## O Grupo de receita nasce no formato canônico — #657 + #585 (2026-08-31)

Reenquadramento do autor, e ele corrigiu o meu. Eu tratava o buraco da #585 como "o caso da linha
legada"; ele perguntou o óbvio: **se o formato se chama LEGADO, por que uma linha nova cai nele?**

Cai porque o backend cria toda linha de receita com `fluxoPagamentoPadrao()`, que é o espelho legado
puro. Então o defeito não era dado antigo — era **dado novo nascendo velho**, com a badge "Plano não
migrado" numa linha recém-criada e um cálculo que ignorava a aba Financeiro. O inventário registrado
na #458 fecha o argumento: *"as 6 linhas dos 2 estudos de Pinguim estão todas no canônico"* — dado
legado de verdade **não existe** na instância.

Conserto: `planoDeNascimento` delega a `fluxoPagamentoParaSalvar`, o mesmo caminho do botão Aplicar.
Zero matemática nova, zero mudança de motor, zero número existente movido. E remove uma
descontinuidade que já existia: clicar Aplicar **sem mudar nada** mudava o resultado do Grupo, porque
trocava o motor.

### Cinco achados do revisor externo em quatro rodadas, todos reais, nenhum falso

Melhor placar de revisão externa que este repositório registrou. O mérito é do enquadramento: a cada
rodada eu pedi uma **pergunta específica** em vez de "revise o diff".

| Rodada | Achado | Desfecho |
|---|---|---|
| 1 | âncora de cronograma congelada no nascimento (P1) | consertado — **na segunda tentativa** |
| 1 | recorte do guard contava chaves cegamente | consertado |
| 2 | chamada **comentada** aceita como fiação | consertado |
| 2 | `${...}` voltava a contar chaves cegamente | consertado |
| 3 | guard rodava **antes** do link, em clone limpo | consertado |

### As três lições, e nenhuma é "teste mais"

**1 · Achado que procede não implica conserto do jeito proposto — nem do jeito que eu propus.**
O P1 me levou a reancorar `marcoMes`/`mesPagamento` em **toda** linha canônica, com um argumento que
parecia sólido: os dois estão em `CAMPOS_DO_ESPELHO`, logo são projeção, como `taxaMensal`. **A suíte
derrubou 7 testes** — os quatro KPIs de cinco baselines da #468 e os dois de `ate_marco` degenerado da
#444. A fixture grava `mesPagamento: 42` com a obra terminando no mês 40; repasse dois meses após a
entrega **era configurável antes da #345**. `mesPagamento` não é projeção pura. O conserto virou
opt-in (`ancorasVivas`, marcador que só o nascimento põe e que morre no primeiro Aplicar), e os 7
voltaram ao verde **sem editar fixture nenhuma** — que é a prova de que o escopo ficou certo.

**2 · Três gerações de defesa furada, e a causa era sempre a mesma.**
Presença no arquivo → balanceamento cego de chaves → scanner com máscara de string/comentário. Cada
conserto meu produziu o buraco seguinte porque **eu estava escrevendo um lexer de TypeScript à mão**,
quando a pergunta era de árvore: *"esta chamada está dentro deste método?"*. O revisor tinha dito isso
na rodada 1 e eu ouvi pela metade. Com o parser (`scripts/lib/fonte-ts.mjs`, a mesma autoridade dos
guards de UI), comentário não é nó, string é literal e `${...}` é expressão — as quatro classes somem
por construção.

**3 · O achado mais útil foi o que eu não conseguiria ver daqui.**
Em **clone limpo**, `validar-frontend.sh` chamava o guard na etapa 1/8 e abortava por falta do pacote
que instalaria na etapa 2 — e a mensagem de erro do guard mandava rodar exatamente o script que não
conseguia rodar. Minha worktree já tinha `node_modules`; nenhuma execução minha mostraria isso. O
guard foi para a etapa 5/8, ao lado de `guard-enderecos-doc`, que mora lá pelo mesmo motivo.

### Duas armadilhas de medição, e as duas custaram

- ⚠️ **`bash script > log; echo "EXIT=$?"` lê o código do `echo`, não do script.** Aconteceu duas
  vezes neste dia, e na segunda mascarou uma falha real de 7 testes. A cura é escrever o `EXIT=` num
  arquivo e lê-lo de lá — foi assim que todas as medições deste PR foram feitas.
- ⚠️ **Uma isenção escrita como cuidado virou fail-open.** `corpos.length === 0 ⇒ aceita` parecia
  "menção em comentário não é consumo"; combinada com um scanner furado, aceitava o arquivo inteiro.
  Achado do revisor.

### E uma armadilha de fechamento de issue, nova

⚠️ **Rebaixar `Closes` para `Sem-fechamento:` no corpo do PR NÃO desfaz um `Closes` já escrito na
mensagem de um commit da branch.** A #585 fechou sozinha no merge do PR 656, que saíra deliberadamente
com `Sem-fechamento:` — porque o primeiro commit dizia `Closes #585`. Precisou ser reaberta à mão. A
verificação é `git log <base>..HEAD --format=%B | grep -inE "clos(e|es|ed) #NNN"` **antes** do merge, e
o sintoma é silencioso: merge limpo, corpo certo, issue fechada.

---

## Juros de tabela viram valor GLOBAL do estudo — #585 (2026-08-31)

Decisão do autor de 2026-08-26: *"campo juros de tabela funciona para todos os imóveis igualmente e
o valor não é inserido aqui. será na aba financeiro"*. A taxa deixou de ser do **Grupo** (uma por
linha de receita, D-Q02 da #428) e passou a ser do **estudo** — uma só, digitada em Viabilidade →
Financeiro, valendo para todas as linhas, **as já gravadas inclusive**.

**O ponto onde a taxa entra é UM, e é o que faz a issue valer para estudo existente.**
`componentesPagamento` aplica a taxa do estudo sobre todo componente que declara `taxaMensal` —
inclusive quando o array vem PERSISTIDO da linha. Sem esse override, editar o campo não mudaria
nada em nenhuma linha já editada desde a #248: aquele ramo devolvia o persistido verbatim.
`imediato` não tem `taxaMensal` e continua sem ter.

**A defesa de fiação é o parâmetro obrigatório** (o padrão que a #444 fixou e a #491 provou
necessário): `jurosTabelaAaEstudo` é campo **obrigatório** de `FluxoConfig` e 3º/4º argumento
obrigatório de `componentesPagamento`, `componentesDoLegado`, `recebimentoBrutoMensal`,
`impostoMensal`, `recebimentoLiquidoMensal`, `receitaMensalLinha`, `descontoComercialMensal`,
`vendaLiquidaContratadaMensal`, `ultimoMesRecebivelLinha`, `validarSafrasReceita`,
`componentesParaSalvar` e `fluxoPagamentoParaSalvar`. **Medido, com o controle antes:** apagar
`jurosTabelaAaEstudo` do `FluxoConfig` do Painel vira `TS2741`; apagar o override em
`componentesPagamento` derruba 4 testes.

**O que SAIU:**

| Peça | Por quê |
|---|---|
| a seção "Juros de tabela" do modal de Fluxo de pagamento | a entrada é a aba Financeiro agora |
| `_setJurosTabela` | não há campo a gravar |
| o aviso "este plano tem N taxas diferentes gravadas" | com uma taxa por estudo não há o que avisar |
| `.aviso-juros` (CSS) e o `p.aviso-juros` do caso de render | órfãos do aviso |
| `taxasDistintasDoPlano` | existia só para esse aviso |
| `jurosTabelaAnualPct` / `taxaMensalDoPlano` | eram as duas leituras POR LINHA; viraram `taxaMensalDoEstudo` |
| `juros_tabela_aa` de `FormularioPagamento` | tirar só a leitura não bastaria — o spread de `fluxoPagamentoParaSalvar` a reproduziria (a lição do `ret` na #452) |
| `taxaFoiEditada` e `EPS_TAXA_MENSAL` | respondiam "o usuário mexeu no campo?"; o campo não existe |
| `fluxoPagamentoComDefaultJuros` (backend) | semeava na linha um dado que ninguém lê mais |

**Migração `037`, `versao` `0.1.35` → `0.1.36`.** Backfill **T1** — a taxa mais frequente entre as
linhas do estudo, desempate pela linha de menor `ordem`. **T2** (a da linha de maior VGV) não é
implementável numa migração sem reimplementar `vgvVendavelLinha`; **T3** (deixar em branco e
exigir decisão) deixaria o estudo em 0% de juros até alguém abrir a tela, que é a mudança de número
mais violenta das três. Só toca estudo com a coluna nula — quem já digitou nunca é sobrescrito.

**O custo, declarado e aceito:** a EVI Urbitá pratica taxas diferentes para Residencial × Não
Residencial, e **esse cenário deixou de ser representável**. E num estudo com taxas divergentes por
linha, as minoritárias mudam de taxa sem ninguém confirmar — é a objeção que a própria issue levanta
contra T1, e ela procede.

**Duas reescritas de teste que o diff registra, e são consequência, não conserto de conveniência:**

- as asserções de identidade da #431 usavam `taxaMensal` como **marcador** de qual componente é
  qual. Ela é uniforme agora e não discrimina mais — o marcador passou a ser `rotulo`/`prazoMeses`,
  que continuam só-canônicos. O que os testes provam é o mesmo: o pareamento é por identidade, não
  por posição;
- a baseline `D` de `kpis-baseline.ts` **move os quatro KPIs**, e a causa é uma só: o `Repasse` —
  50% do plano — carregava `taxaMensal: 0` e passa a carregar a taxa do estudo.
  `resultado 3.791.222,83 → 5.106.030,69`. Não é regressão: é o pedido.

**O no-op da #431 perde UMA garantia, e só uma.** A `taxaMensal` persistida passa a ser recalculada
da taxa anual em toda escrita, então uma linha legada com a mensal arredondada (`0.0098636`, o
estudo 5) é reescrita como `0.00986358055321146` na primeira gravação — 8e-9 ao mês. Tudo o mais
continua byte-idêntico.

### O que a rodada 1 de revisão achou — seis bloqueantes, todos meus

Vale registrar porque **nenhum estava no cálculo**, e dois vieram do motor externo:

1. **Taxa negativa deixou de ser barrada.** Eu apaguei a validação de `erroFormularioPagamento`
   junto com o campo do modal e não a restabeleci. Provado por execução:
   `parseNumeroBR('-5') = -5` → `taxaMensalDeAnual(-5) = -0,004265…` → juros **negativos** em todo
   componente financiado. Conserto: `erroJurosTabelaEstudo`, chamada por `_salvar`.
2. **A votação T1 descartava 0% explícito** (achado P1 do Codex). Num estudo com três linhas em 0%
   e uma em 12,5%, o backfill elegia 12,5% e ligava juros na **maioria** das linhas — o oposto do
   que "a taxa mais frequente" promete. Só `null` é ausência; `0` é resposta.
3. **`_salvar` não propagava o valor** (achado P1 do Codex). PATCH + notificação, sem atualizar
   `this.estudo` nem emitir evento — salvar a taxa e navegar sem recarregar calculava com o valor
   antigo. É a classe de defeito nº 1 na forma mais escorregadia: **o parâmetro obrigatório prova
   que a tela PASSA o valor, nunca que ele está FRESCO.**
4. **`listar` com `por_pagina: 100000`** onde `003:35` manda `varrerTudo` — e aqui a varredura é de
   `avancado_fases` sem filtro, a tabela grande. Truncamento silencioso = backfill parcial.
5. **A guarda `aa <= -100` de `taxaMensalDeAnual` ficou sem cobertura.** A única asserção morava no
   bloco #428 que apaguei. Medido: sem ela, remover a guarda deixava a suíte **970/970 verde**.
6. **A migração `037` não tinha teste de lógica nenhum.** O harness media só contrato genérico, com
   fixture sem taxas heterogêneas. É por isso que o bloqueante 2 passou: a heurística inteira era
   código não exercitado, num arquivo que roda uma vez por instância e não tem volta.

Agora o harness semeia dois estudos que exercitam a votação, e as duas mutações que importam ficam
vermelhas: reintroduzir o descarte do 0% derruba o estudo 3; apagar o `.sort()` derruba o estudo 4.

> **A lição, e ela é sobre o limite da própria defesa que este PR usa como argumento.** O parâmetro
> obrigatório (`TS2741`/`TS2554`) é uma boa trava e pegou o que se propunha a pegar. Mas ele mede
> **presença do argumento**, não **frescor do valor** nem **correção da heurística que o produz** —
> e os três bloqueantes mais caros desta rodada moravam exatamente nesses dois pontos cegos. Trava
> de tipo não substitui teste de comportamento no caminho que o PR está mudando.

### E a rodada 2 achou mais seis — cinco deles CRIADOS pelo conserto da rodada 1

Não é giro em falso: são defeitos distintos, e a maioria é a **mesma classe** que a rodada 1
consertou — defesa escrita e não exercitada. Três vieram do motor externo.

1. **O conserto do 0% criou uma lavanderia de dado sujo.** Com `0` virando voto legítimo e
   definitivo, o clamp `Math.max(bruto, 0)` — que eu tinha posto sem comentário — passou a
   converter taxa negativa de dado legado em **"0% intencional" permanente**, imune a reexecução e
   indistinguível de escolha do autor. Medido: linha com `-5` gravava `0`. Agora **taxa negativa
   não vota**, e a coluna fica nula, que é o estado visível.
2. **A chave de votação estava em 1 casa e a coluna é `decimal(5,2)`** (revisor externo). 12,51% e
   12,54% caíam no mesmo grupo, e o gravado era a **primeira vista**, não a mais frequente.
3. **O override testava presença de chave, não tipo** (revisor externo). `validarFluxoPagamento`
   aceita `prazo_fixo` sem `taxaMensal`; nessa linha a taxa do estudo nunca era aplicada — a tela
   diria 12,5% e as parcelas não renderiam nada.
4. **O filtro `tipo === 'receita'` não era exercitado.** A fase de cronograma da fixture não tinha
   `fluxo_pagamento`, então quem a excluía era a ausência de dado — e meu comentário afirmava que
   era o filtro. Removê-lo deixava os testes verdes.
5. **O teto `decimal(5,2)` nunca era exercitado** — nenhum valor da fixture chegava perto.
6. **A linha somente-leitura que eu acrescentei ao modal não tinha cobertura**: apagá-la deixava os
   dois casos de render verdes.

Um achado do revisor foi **retirado por contestação com evidência**: ele afirmava que
`tela-avancado` monta as subabas de Viabilidade simultaneamente, e é um `switch` que devolve um
template só — `viab-funding` é destruído e recriado a cada troca de aba.

E apareceu um **defeito latente, alheio a esta issue e agora travado por teste**: componente
financiado sem `sinalPct` — shape que o backend aceita — faz `receitaBruta` virar **NaN**, com ou
sem juros. Fica registrado com reprodução pronta, para issue própria.

> **A lição desta rodada é sobre a fixture, não sobre o código.** Dar teste à migração foi o
> conserto certo do bloqueante 6; mas a fixture nasceu passando sem exercitar **três** das defesas
> que deveria travar, e o comentário dela dizia o contrário. Teste que passa não prova que mede —
> só a mutação prova. Hoje cada uma das sete defesas do backfill tem a sua, e cada mutação é pega
> pelo caso certo.

### A rodada 3 achou quatro, e o mais instrutivo é sobre a fixture da rodada 2

1. **O desempate por `ordem` ficou sem cobertura, e o comentário afirmava o contrário.** Ao
   acrescentar duas linhas de 12,54% ao estudo 4 — para cobrir a precisão da chave, conserto da
   rodada 2 — eu apaguei o único empate de frequência que a fixture tinha. As três mutações de
   desempate (remover o `.sort()`, remover a cláusula `primeira`, trocar `>` por `>=`) passaram a
   ficar **todas verdes**, enquanto o comentário do código dizia, literalmente, que *"apagar o
   `.sort()` muda"*. Frase verdadeira quando escrita e falsa **no mesmo commit**.
2. **O ramo DERIVADO da guarda de taxa negativa estava descoberto** — só a chave explícita tinha
   caso. Removê-lo deixava tudo verde.
3. **A negação `tipo !== 'imediato'` mudava comportamento em silêncio** — no MOTOR
   (`frontend/fluxo-caixa-motor.ts`) e no EDITOR (`frontend/fluxo-pagamento-editor.ts`), não na
   migração. Componente com `tipo` ausente, `null` ou desconhecido — dado que a validação barra
   hoje, mas que pode estar persistido de antes dela — **não** recebia taxa sob a regra da presença
   de chave e passou a receber. Virou `TIPOS_FINANCIADOS`, allowlist explícita, exportada do motor
   e usada nos dois.
   > ⚠️ Este item nomeava arquivo nenhum, e os outros três da lista são sobre a migração — uma
   > lente da rodada 4 leu-o como sendo dela, foi procurar `TIPOS_FINANCIADOS` no `037`, não achou
   > e reportou a afirmação como **falsa**. Ela é verdadeira; a prosa é que induzia ao erro. Fica
   > como lembrete de que ambiguidade em lista numerada custa o mesmo que afirmação errada — quem
   > lê gasta o mesmo tempo, e pode concluir o oposto.
4. **`return` dentro de `for...of`.** Ao trocar `forEach` por `for...of` para tirar a cláusula
   redundante, o `return` que pulava a iteração passou a **abortar a migração inteira** no primeiro
   estudo sem taxa. O harness pegou na hora — 5 dos 9 casos vermelhos de uma vez.

**A cláusula de desempate foi REMOVIDA em vez de coberta.** Ela era redundante com o `.sort()` e
**intestável por construção**: nenhuma fixture consegue derrubá-la. Defesa que não pode ficar
vermelha não é defesa — é decoração que dá a impressão de cobertura. O que protege o desempate hoje
é o caso do estudo 9, que derruba a remoção do `.sort()`.

### A rodada 4 — duas portas de lavagem que a guarda da rodada 3 não fechava

O revisor externo achou as duas, e as duas são a **mesma guarda medida no ponto errado**:

1. **`taxaMensal <= -2` escapava porque o expoente é PAR.** Eu conferia o sinal no valor
   **derivado**: `(1 + m)^12` com `m = -2` devolve `1`, logo `aa = 0` — a sujeira mais grosseira
   virava voto de "0% intencional". Com `m = -3` devolve `4096`, ou seja `409.500%`, que o teto
   limitava a `999,99` e gravava como taxa válida. O sinal passou a ser conferido em `m`, **antes**
   da potência.
2. **`juros_tabela_aa: ''` virava voto de 0%**, porque `Number('')` é `0`. Shape que a validação
   antiga da API deixava passar dentro do `fluxo_pagamento`.

### A rodada 4 achou a MESMA classe pela terceira vez — e desta vez no caso que eu escrevi para provar

O caso 5 do harness — *"a `037` não sobrescreve escolha do autor"* — **passava por ausência de
dado**. O estudo 5 do SEED não tinha nenhuma linha de receita votável, então quem o protegia era
`porTaxa.size === 0`, não o filtro `alvos`. Medido: **remover o filtro inteiro deixava os 11 casos
verdes**. Com uma linha de 20% acrescentada, remover o filtro grava 20 por cima do 9,75 do autor.

E duas entradas ainda viravam voto sem ser percentual: `Number('0x10')` é `16` e `Number('1e3')` é
`1000`. A guarda de string vazia não bastava — `Number()` aceita hexadecimal e notação científica
como "string numérica". Agora o padrão exige um decimal.

> **A lição das quatro rodadas, e é uma só:** cada conserto meu criou o defeito seguinte na **mesma
> classe** — defesa escrita e não exercitada. Rodada 1: três defesas sem teste. Rodada 2: a fixture
> que eu criei para consertar isso nasceu sem exercitar três das suas próprias defesas. Rodada 3: o
> conserto da fixture matou a cobertura de uma quarta, e o comentário envelheceu no mesmo commit
> que o escreveu. **A única coisa que quebrou o ciclo foi rodar a mutação de cada defesa, uma por
> uma, e exigir que cada uma caísse no caso certo** — não "a suíte passa", não "eu declarei o que
> não medi".
>
> A rodada 4 acrescenta a variação mais desconfortável dela: **a guarda existia, era a certa, e
> estava no ponto errado.** Conferir o sinal depois da potência de expoente par é uma verificação
> que roda, passa, e não verifica — indistinguível de uma boa, exatamente como o `CLAUDE.md`
> descreve em "medir o ponto certo".

### A rodada 5 achou o caso que estava FORA do alcance da correção — e a resposta não foi consertar

O revisor externo apontou que uma linha cujo `fluxo_pagamento` não tem `componentes` **não recebe a
taxa do estudo**: o guard de shape em `recebiveisComponentesLinha` devolve `null` e o cálculo cai no
motor legado, que soma entrada/parcelas/repasse sem juros. Todo Grupo recém-criado nasce assim.

**Procede — e mesmo assim o conserto certo não era trocar de motor.** Três medições decidiram:

1. `git show origin/main:frontend/fluxo-caixa-motor.ts` traz a **mesma** guarda (`fd7a9de`). Não é
   regressão deste PR; o que o PR fez foi acrescentar uma frase de tela que a tornou VISÍVEL.
2. Os dois motores **não são equivalentes nem a 0%** — o teste `#458` já mede a divergência de
   *timing*. Rodei a mutação que rotearia o legado pelo adaptador: **7 vermelhos**, entre eles
   `#283 estudo legado sem componentes mantém exatamente o caminho vigente`. Há asserção **explícita**
   no repositório de que esse caminho não muda.
3. O **critério 3** da própria #585 pede que a precedência da chave legada seja **declarada**, não
   alterada.

Então o caso ficou declarado em quatro peças que se sustentam: o aviso `p.plano-legado` no modal (com
caso de render próprio), a badge "Plano não migrado" da #458 passando a dizer também que os juros não
valem ali, um teste que **fixa** a precedência (linha legada: mesma série a 0% e a 12,5%, com
contraprova na canônica) e a issue **#657**, que leva a decisão de desenho ao autor com o custo dos
dois caminhos nomeado.

> **A lição, e ela é nova em relação às quatro rodadas anteriores:** *achado que procede não implica
> conserto dentro do mesmo PR.* As rodadas 1–4 ensinaram a medir o ponto certo; esta ensinou a medir
> **o escopo**. A pergunta que faltava não era "o achado é real?" — era "consertá-lo aqui muda um
> número que ninguém pediu?". A mutação respondeu: sim, sete testes, um deles escrito exatamente para
> proibir essa mudança. Sem rodá-la, eu teria "consertado" o achado e quebrado um contrato do repo
> com o corpo do PR afirmando que estava tudo verde.

⚠️ **Pendente do autor, no ambiente autenticado:** `validar-backend.sh` **não roda nesta sessão**
(aborta na etapa 1/5, portão do SDK, pelo 401). O typecheck do backend, a sincronização do
`schema.json` e a execução real da `037` em Postgres são dele. O harness de migrações
(`scripts/migracoes-harness.mjs`) rodou verde — contrato, banco vazio, reexecução e cadeia
`001 → 037` —, mas harness não é Postgres. **"Não deu para rodar" nunca é "passou".**

---

## Sai o KPI "Resultado após custo financeiro" de Cenários — #596 (2026-08-30)

Decisão do autor: **"deve sair"**. Era o critério de aceite 5 da #596, e o único que o
implementador não podia decidir.

**O número não estava errado** — era leitura legítima, e é por isso que a decisão precisava ser do
autor. O problema é que, depois da #592, a MESMA tela passou a exibir três grandezas próximas:

| Grandeza | Fórmula |
|---|---|
| Fluxo de Caixa Livre (acum.) | `c.fluxoAcumulado[último]` |
| Fluxo de Caixa (acum.) | Livre + entradas − saídas (saídas = principal **+** juros) |
| ~~Resultado após custo financ.~~ | Livre − (juros + retorno de equity) — **nunca o principal** |

A terceira **não** era redundante, e é exatamente por isso que a distinção era invisível: quem
lesse os três rótulos lado a lado não teria como saber que só uma delas ignora o principal.

**Alcance: as DUAS superfícies.** A issue nomeia o card, mas a mesma grandeza vivia também numa
coluna da tabela de cenários ("Resultado após custo financ."), com rótulo abreviado. Remover só o
card deixaria o mesmo número ambíguo na tela e anularia a decisão.

**O que saiu junto, e por que cada um:**

- `_resultadoAposCustoFinanceiro` — único produtor da grandeza;
- o parâmetro `comFunding` de `_linhaReal`/`_linhaCenario` — ficou passado e nunca lido; parâmetro
  morto aparenta significar algo;
- a regra CSS `.fx-kpis urbi-kpi { min-width: 0 }` em `frontend/fluxo-tabela.ts` — o KPI removido
  era o **único** `urbi-kpi` que alcançava `.fx-kpis`, conferido por grep antes de remover;
- a entrada de `tela-cenarios.ts` no inventário de `fmtR$Kpi` — foi a zero chamadas, e entrada com
  `chamadas: 0` seria exceção morta;
- `'urbi-kpi.variante'` do `aceitaNaoReproduzido` do caso de render — **o harness reprovou por
  declaração ociosa**, que é a defesa contra exceção que deixou de ser necessária.

A tabela de leituras de `frontend/proforma-avancado.ts` foi atualizada no mesmo diff, como o
critério 5 manda: ela registra que existiu uma quarta leitura e que ela **saiu de propósito** — para
a pergunta "sumiu o custo financeiro de Cenários?" ter resposta, em vez de parecer regressão.

**Prova de mutação, as duas acusadas:** reintroduzir a entrada no inventário derruba o teste da
#581; devolver a declaração ociosa ao caso de render derruba o caso em Chromium.

⚠️ **Duas armadilhas pagas neste PR, as duas com CRASE.** Escrevi o comentário do CSS com crases
(`` `urbi-kpi` ``) dentro do template literal de `css` — o backtick **fecha o template**, e o guard
acusa *"comentário CSS sem fechar"*, apontando para o lugar errado. Aconteceu **duas vezes**: a
segunda na própria frase que descrevia a armadilha.


## `eficienciaPct`/`roiPct` viram `number | null` — #611 (2026-08-29)

Rodada 10. Fase 2 da issue — a fase 1 foi a #624 (2026-08-28), que só tirou a COR de um
denominador ausente (o autor pediu "por enquanto deixe sem cor então"), deixando o VALOR em `0`.
Esta issue fecha o resto: `eficienciaPct` (Loteamento, `areaVendavel / areaTerreno`) e `roiPct`
(`resultado / investimentoTotal`, nos dois níveis) agora nascem `null` quando o denominador é
`≤ 0` — mesmo padrão que a #571 levou a `margemLiquidaPct`/`custoObrasVgvPct`/
`receitaLiquidaSobreVgvPct`.

**Alcance: os dois motores.** `frontend/proforma.ts` (Preliminar) tem os dois campos;
`frontend/proforma-avancado.ts` (Avançado) só tem `roiPct` — `eficienciaPct` é exclusivo do
Loteamento preliminar. A #604/PR 647 (mergeado antes desta issue) já havia convertido a família
`margemPct`/`pctResultadoMaisPermutaFinanceira`/`pctResultadoMaisPermutas` do Avançado, e
deliberadamente não tocou `roiPct` — deixando um teste nomeado (`frontend/proforma-avancado-vgv-zero.test.ts`,
`'#604 não toca roiPct — ele pertence à #611...'`) atribuindo-o a esta issue. Esse teste foi
reescrito para provar o novo comportamento, não mais a ausência dele.

Consumidores atualizados para `fmtPctOuIndef` (trocam "0,0%" por "—" quando indefinido):
`tela-premissas.ts` (Resumo do Loteamento), `tela-proforma.ts` (KPI "Vendável / gleba"),
`exportar.ts` (PDF). `tela-dashboard.ts` (Painel de estudos, coluna ROI) mantém `?? 0` — mesma
convenção que `margemPct` já usa ali (decisão de desenho de tabela compacta, fora de escopo).
`eficienciaParaFaixa`/`roiParaFaixa` (helpers da #611 fase 1, que separavam VALOR de "há base para
colorir") viram aliases do campo cru — mantidos porque os call sites e os testes de fiação que os
guardam já os nomeiam.

Mutação verificada nos dois motores: reverter `null` para `0` em `proforma.ts` derruba 3 testes de
`proforma.test.ts`; o mesmo em `proforma-avancado.ts` derruba o teste `#351` de
`fluxo-apresentacao.test.ts` (adicionado o par "com investimento" / "sem investimento", igual ao
molde da #604).

Validação: `bash scripts/validar-frontend.sh` verde (typecheck + testes + build + 67 casos de
render, Chromium). Backend/schema não tocados.
## Varredura de `--cor-primaria` (gradiente) em contexto de cor — #633 (2026-08-29)

Rodada 10. Mesma revisão do PR 629 que originou a #632: `--cor-primaria` é `linear-gradient(...)`
nas 4 variantes de tema, inválido em propriedade de cor (`color`/`accent-color`/`border*`/`fill`/
`stroke` — invalid-at-computed-value-time), e `--cor-primaria-solida` é a variante sólida pensada
para isto. O inventário completo do repositório (grep por `var(--cor-primaria[,)]`, excluindo os
sufixos `-solida`/`-fundo`/`-borda`) tinha só 4 ocorrências: 3 em CSS de verdade
(`frontend/tela-cenarios.ts:141,142`, `frontend/tela-analise-mercado.ts:139`) mais uma em contexto
de DADO de gráfico (`frontend/fluxo-graficos.ts:18`, coberta à parte pela #632). Este PR troca as 3
por `--cor-primaria-solida`, mantendo o fallback hex já usado em cada arquivo.

**Critério 3 (avaliar um guard estático) foi avaliado e recusado, com o motivo registrado no PR:**
um guard geral precisaria (a) um parser real de propriedade CSS — `scripts/guard-tokens-css.mjs` já
resolve EXISTÊNCIA de token, não "esta declaração é uma propriedade de cor" — e (b) inspecionar as
4 variantes de tema de cada token para decidir se ele é gradiente. Trabalho real para um problema
medido em 4 ocorrências. No lugar: `frontend/cor-primaria-contexto-cor.test.ts`, teste de fonte que
varre `frontend/` inteiro (regex sobre propriedade CSS + `var()`, mesma técnica de
`fluxo-cenario-series.test.ts`) e trava a volta do padrão em qualquer arquivo, não só nos 2 que este
PR toca.

Mutação: reverter qualquer uma das 3 correções (`-solida` → sem sufixo) derruba o teste novo.

Validação: `bash scripts/validar-frontend.sh` verde — 956 testes, 68 casos de render.
## Cor de série sai do dado, entra em CSS — gráfico econômico do Fluxo de Caixa — #632 (2026-08-29)

Rodada 10. Mesmo diagnóstico da #595 (relatório de encerramento da revisão do PR 629): a #595
consertou só o card "Fluxo acumulado — cenário real × cenário simulado" (aba Cenários,
`comparacaoCenario`), deixando `seriesEconomicasFluxo` (o gráfico "Contratação, Receita Bruta,
Carteira e Repasse" da aba Fluxo de Caixa) no padrão antigo — `cor` como STRING dentro de cada item
de `series`, sem garantia de que o primitivo a honra, e a 1ª série usando `--cor-primaria`
(gradiente nas 4 variantes de tema, inválido em contexto de cor).

`SerieEconomicaFluxo` perdeu o campo `cor`; as 4 cores saem por `--urbi-grafico-cor-1..4` no CSS do
host que renderiza o gráfico (`frontend/tela-fluxo-ver.ts`, seletor `.graf urbi-grafico-linha`), na
mesma ordem das séries, com `--cor-primaria-solida` no lugar de `--cor-primaria`. Teste de fonte
novo (`frontend/fluxo-economico-series.test.ts`), no molde de `fluxo-cenario-series.test.ts`:
contagem de `cor:` no bloco-fonte de `seriesEconomicasFluxo` (zero) + fiação (o `urbi-grafico-linha`
chama `seriesEconomicasFluxo` e as 4 custom properties existem no CSS) + guard contra
`--cor-primaria` sem o sufixo `-solida`.

Mutação: reintroduzir `cor:` no motor derruba o 1º teste; apagar o bloco CSS derruba os outros
dois. Os dois casos de render existentes que cobrem `tela-fluxo-ver.ts` seguem verdes (68/68).

Validação: `bash scripts/validar-frontend.sh` verde — 955 testes, 68 casos de render.
## #634 · paginação de linhas de custo >500 truncava a duplicação de estudo em silêncio (2026-08-29)

`duplicarDadosAvancado` (`backend/rotas/avancado.ts`) lia `avancado_linhas_custo` com
`listar(..., por_pagina: 500)` — pelo backend, `por_pagina` é obedecido como escrito, sem teto de
framework. Um estudo com mais de 500 linhas de custo tinha só as 500 primeiras copiadas na
duplicação, em silêncio: o Orçamento de Custos da cópia nascia incompleto, e `mapaCusto` (que
remapeia `custo_linha_ids` das operações de funding) cobria só as 500 lidas — uma operação cujo
`custo_linha_ids` incluísse uma linha além da página 1 a tratava como órfã e a descartava, mesmo a
linha existindo no original.

**Conserto:** as seis leituras de `duplicarDadosAvancado` sujeitas ao mesmo teto implícito
(tipologias, fases, alocações, linhas de custo, operações de funding, cenários) trocaram
`listar(..., por_pagina: N)` por `varrerTudo(...)` — o verbo da plataforma para "todas as linhas,
custe o que custar o tamanho da tabela" (`docs/shell/banco-de-dados.md` § "varrerTudo", disponível
desde shell 0.53.8, que já era o `shell_min` deste app — nenhum bump de piso, sem migração,
`versao` não bumpa). `avancado_cronograma` (sempre 5 eventos fixos) ficou como `listar` — não é
vulnerável, não há "página 2" possível.

**Varredura do padrão:** `estudo_imoveis` e `preliminar_produtos` (copiados por
`POST /estudos/:id/duplicar` em `estudos.ts`) têm a MESMA classe de defeito (`por_pagina` fixo,
100 e 500 respectivamente) mas baixa probabilidade prática, e tocar `FILHAS_SIMPLES` intersecta
testes estruturais já existentes (`estudos.test.ts`) — declarado como fora de escopo desta issue,
não escondido. `estudo_documentos`/`apelo_comercial_documentos` e `estudo_membros` NÃO são o mesmo
defeito: já são deliberadamente excluídos da cópia, com o motivo documentado no próprio código
(`estudos.ts:213-223`) — decisões do autor, não bugs.

**Prova de fiação de ponta a ponta** (`backend/rotas/estudos-duplicar-rota.test.ts`): Express real,
`rotasEstudos` montada como o shell monta, `POST /estudos/:id/duplicar` HTTP de verdade contra um
fake de `req.dados` cujo `varrerTudo` é um laço GENUÍNO de páginas sobre `listar` (que por sua vez
obedece `por_pagina` como o backend real) — 501 linhas de custo seedadas em memória (sem I/O de
rede), provando (a) a cópia tem as 501 linhas e (b) a operação de funding preserva `custo_linha_ids`
remapeado para a linha 501ª. Confirmado por mutação: revertendo os 6 `varrerTudo` para
`listar(..., por_pagina: N)`, o teste de 501 linhas fica vermelho; um teste de controle com 3
linhas confirma que a duplicação pequena sempre funcionou.

Sem migração → a `versao` não bumpa. `validar-backend.sh` não roda nesta sessão (401 do SDK, etapa
1/5) — testes de backend executados diretamente via `tsx` (170/170 verdes); typecheck do backend
fica pendente do autor no ambiente autenticado.
## ROI geral + retorno por parte na Análise Financeira — #594 (2026-08-29)

Rodada 10, item A10-15. O pedido do autor: *"Acrescentar em Análise Financeira ROI e divisão para ver
o retorno tanto do incorporador quanto para cada tranche de investimento criada, seja dívida ou
equity (menos financiamento à produção)"*.

**O diagnóstico da issue estava certo: metade do cálculo já existia, na tela errada.**
`indicadoresOperacao` (`frontend/funding-motor.ts`) já entregava investimento, retorno, lucro, MOIC,
TIR, VPL e payback **por operação** — só que apenas a tela de Funding os exibia. O que este PR faz é
(a) trazer isso para a Análise Financeira, (b) filtrar o financiamento à produção e (c) criar o que
não existia: o ROI geral e a linha do incorporador. **Nenhuma fórmula nova nasceu.**

**Três decisões, e as três são de rótulo antes de serem de conta:**

1. **O ROI geral é o MESMO da coluna do Painel de estudos.** `roiProjetoAnalise`
   (`frontend/tela-fluxo-ver.ts`) é um alias de `proformaAvancado(c, area).roiPct` — o mesmo valor
   que `tela-dashboard.ts` publica. Um segundo ROI com denominador próprio seria a divergência entre
   listagem e tela que a #443 registrou em VGV e Margem.
2. **O incorporador sai SEM ROI, e a tela diz por quê.** Ele é o resíduo: o total do Fluxo de Caixa
   alavancado, o mesmo número da linha "= Fluxo de Caixa" do card acima (recebido por parâmetro, para
   não haver duas contas). ROI exigiria denominador, e o app **não modela** capital próprio do
   incorporador — a saída (a) da issue. "0,0%" ali seria número inventado.
3. **MOIC é rotulado MOIC.** MOIC = retorno ÷ investimento (1,00× empata); ROI = lucro ÷
   investimento (0 empata). A diferença é exatamente 1, e exibir um chamando o outro é erro de
   rótulo com cara de erro de conta.

> ⚠️ **O filtro do financiamento à produção é ALLOWLIST, não negação.** `tranchesDeInvestimento`
> aceita `'divida' | 'equity'` em vez de recusar `'financiamento_producao'`. `TipoOperacao` é união
> fechada hoje, mas um quarto tipo entraria em silêncio como "investidor" pela negação — e o modo de
> falha caro aqui é dividir resultado com quem não é parte.

**A prova de fiação, com o número medido.** O caso de render `retorno-por-parte` monta a aba em
Chromium com FàP + dívida + equity e exige as linhas na tela; o **teto** do critério 3 ("duas
tranches, não três") é assertado dentro do próprio `montar`, porque `exigir` do harness só tem piso.
Medido: apagando `${this._renderRetornoPorParte(real)}` de `_renderAnaliseFinanceira`, os testes de
lógica pura seguem **963/963 verdes** e só o caso de render fica vermelho (2/2). Teste de função pura não
prova ligação — classe de defeito nº 1 do `CLAUDE.md`.

> ⚠️ **Duas armadilhas de crase, e as duas custaram uma rodada de typecheck cada.** Prosa dentro do
> bloco `css` de um componente Lit **não pode conter crase**: um `` `overflow-x: auto` `` num
> comentário CSS FECHA o template literal, e o arquivo deixa de parsear com `TS1005` a dezenas de
> linhas de distância. O guard de UI acusa como "comentário CSS `/*` sem `*/`", que aponta para o
> lugar errado.

> ⚠️ **`investimentoTotal` de operação não configurada é `-0`, não `0`.** Ele é
> `-round2(Σ entradas)`. `assert.equal(x, 0)` (Object.is) **reprova**, e `-0 < 0` é **falso** — o que
> aqui é o desfecho certo: a tela publica "—" no MOIC em vez de "0,00×", que afirmaria que o
> investidor perdeu tudo.

> 🔴 **O achado P1 do App de revisão, e ele não era do cálculo nem da fiação — era da ESCOLHA DO
> INSUMO.** `_recalcular` recorta as linhas de **receita** pela fase selecionada e mantém **todos**
> os custos. Isso é correto para a tabela e os gráficos, que mostram a fase — e é ruína para um card
> que se anuncia como "do projeto": com uma fase ligada, o ROI da Análise Financeira **deixaria de
> bater com a coluna do Painel de estudos** (o critério 1 que este PR existe para cumprir), e as
> tranches e o resíduo do incorporador mudariam de valor porque alguém mexeu num **controle de
> exibição**. Medido na fixture do caso de render: **29,1% da fase contra 148,3% do projeto**.
>
> O conserto é um segundo par `calcProjeto`/`fundingCalcProjeto`, sempre sem filtro — e **sem filtro
> ele é o MESMO objeto** do par de exibição, então o caminho comum não paga cálculo nenhum a mais
> (asserção de **identidade referencial**, não de igualdade). Os dois cards leem só esse par, e a
> tela **avisa** que o filtro não os afeta.
>
> A lição, que vale além desta issue: um indicador não é definido só pela fórmula. **O insumo é
> metade da definição**, e é a metade que nenhum teste de função pura enxerga — a função estava
> certa nos dois casos.

> 🔴 **O SEGUNDO P1, na rodada 2 — real quando foi achado, e MORTO pelo merge da `main`.** O App
> apontou que `_configFluxo` passava `deflatorAreaAbertaPct` (#462) ao motor e o caminho do Painel
> de estudos (`tela-dashboard.ts`, `_calcularUmAvancado`) **não passava** — logo, num estudo com
> deflator e área privativa aberta, os dois ROIs divergiriam, quebrando o critério 1. O achado
> **procedia** contra a base daquele momento, e o conserto (uma linha no Painel) chegou a ser
> escrito e provado.
>
> **Então a `main` andou:** a **#584** (item A10-07, decisão do autor — *"tirar campo deflator de
> preço"*) **retirou o deflator inteiro**, e `deflatorAreaAbertaPct` deixou de existir no
> `FluxoConfig`. Com isso os dois caminhos passaram a concordar **por construção**, e o conserto
> virou código que **não compila** (campo inexistente) e que `frontend/deflator-retirado.test.ts`
> reprovaria como leitor novo da coluna aposentada. Foi **desfeito** — o diff final deste PR **não
> toca** `tela-dashboard.ts`.
>
> **A lição é sobre PROCESSO, não sobre o defeito:** achado de revisão tem **prazo de validade**, e
> o prazo é o próximo merge da base. Conferir o achado contra a base **de agora** — e não contra a
> que estava no disco quando o revisor leu — é parte de verificá-lo. O mesmo raciocínio da classe
> nº 3 do `CLAUDE.md` ("CI verde sobre base vencida"), pelo avesso: aqui era o **achado** que estava
> sobre base vencida.

**Fora de escopo, e declarado:** as saídas (b) exposição máxima como proxy de capital próprio e (c)
campo de aporte próprio do incorporador dependem de decisão do autor — a issue as registra como tal.

---

## Retirada do deflator de preço da área aberta — #584 (2026-08-29)

Rodada 10, item A10-07. O autor pediu para tirar o campo *"deflator de preço"*, com a ressalva que é
o que dá trabalho: *"se está sendo [usado], mudar para excluir isso sem gerar erros em formulas"*.
Ele **estava** — entrou pela #462 três dias antes, fiado no motor, com `deflatorPct` **obrigatório**
de propósito para que apagá-lo virasse `TS2554` em vez de silêncio.

**Caminho A da issue: coluna INERTE.** A UI e a fiação saem;
`estudos.deflator_area_aberta_pct` fica declarada no `schema.json` **sem leitor**; **não há
migração**, e portanto a `versao` **não bumpa**. O caminho B (`dados.limparColuna`) exigiria migração
que o `validar-backend.sh` **não roda nesta sessão** — o SDK é GitHub Packages privado, o
`pnpm install` dá 401 e o script aborta na etapa 1/5. Entregar migração não validada empurra risco
para o autor. É o mesmo raciocínio que o `CLAUDE.md` registra para a `avancado_capital_instrumentos`:
remover coluna é **escopo**, não falta de mecanismo. A remoção canônica ficou como issue futura.

**O parâmetro SUMIU, não virou opcional com default** — que é exatamente a armadilha que a #462
fechou e que a issue proíbe por escrito. Saiu das 10 funções de `fluxo-shared.ts`, das 12 de
`fluxo-caixa-motor.ts` (incluindo o campo `FluxoConfig.deflatorAreaAbertaPct` e o
`ContextoCusto.deflatorAreaAbertaPct`), das 2 de `fluxo-invariantes.ts` e das 2 de
`analise-mercado.ts`. Os sete consumidores do inventário pararam de ler o campo.

⚠️ **`CAMPOS_SOMENTE_AVANCADO` CONTINUA listando `deflator_area_aberta_pct`**
(`backend/rotas/estudos.ts:58`), e isso é deliberado — não é resto de conserto pela metade.
Aquela entrada nunca foi leitor: é o FILTRO que impede o campo de alcançar o validador do
shell num PATCH de estudo Preliminar, porque a tela reenvia o registro inteiro e o campo
viaja no payload mesmo sem nenhuma tela para editá-lo. Enquanto a coluna existir no
`schema.json`, a linha tem de existir; ela sai junto com a coluna, por migração com
`dados.limparColuna`, e só então. Quem apagá-la antes disso quebra o PATCH do Preliminar.

**A mudança de número está medida, não estimada, e é PARA CIMA.** No insumo real da EVI Urbitá
(fechada 17.530,94390649873 m², aberta 907,466126361201 m², R$ 9.500/m², deflator 50%): o VGV vai de
**R$ 170.854.431,21** (`Areas e Precos!F20`) para **R$ 175.164.895,31** — **+R$ 4.310.464,10
(+2,5229%)** — e o preço médio ponderado **colapsa no preço de tabela** (era 9.266,223655264535,
`!F6`; agora 9.500 exatos, porque as duas áreas valem o mesmo por m²). O efeito **não fica preso no
VGV**: as três séries de recebível sobem **+20%** onde com o deflator de 50% subiam +10% — o degrau
dobra. **Consequência declarada: a app deixa de reproduzir `F20`**, e isso é decisão do autor, não
erro de conta. Estudo com `deflator = 0` — o padrão do schema — **não muda nada**, com teste de
regressão cujo oráculo foi escrito à mão pela fórmula ANTIGA com deflator 0.

**O critério 5 virou trava mecânica.** `frontend/deflator-retirado.test.ts` lê o fonte e fecha nos
DOIS sentidos por contagem exata: leitor novo da coluna reprova, e o sumiço da declaração no
`schema.json` também — o segundo é o que impede a trava de virar decoração no dia em que a coluna
for finalmente removida sem atualizar o teste. Foi escolhido teste-que-lê-fonte, e não mais um teste
de função pura, porque o critério é uma propriedade do **inventário**: os sete consumidores podiam
voltar um a um sem deixar nada vermelho — a classe de defeito nº 1 do `CLAUDE.md`.

**A revisão do próprio PR achou DOIS bloqueantes, e os dois eram invisíveis para a suíte.**

1. **Reassociar a fórmula muda número.** A primeira versão escreveu
   `(fechada + aberta) × preço`. É algebricamente igual à antiga com deflator 0 e **numericamente
   diferente**: reassociar a soma mexe no último bit. Medido em 400.000 insumos plausíveis —
   **31% divergem em float e 0,6% ainda divergem R$ 0,01 DEPOIS do `round2`** (fechada 904,09 m²,
   aberta 1.522,10 m², R$ 6.266,90/m², 485 un. → 7.374.274.703,83 contra ,84). Violaria em silêncio
   o critério 3 da própria issue. **A fixture que estava no teste — 70/12/10.000 — é justamente uma
   das que NÃO divergem**, então ela passou verde sobre o defeito. Conserto:
   `fechada × preço + aberta × preço`, bit a bit idêntica à antiga com deflator 0 (`1 − 0 === 1` e
   `x * 1 === x` são exatos em IEEE-754), e a trava virou **varredura de 20.000 insumos contra a
   fórmula antiga literal, com igualdade ESTRITA**.
2. **`CAMPOS_SOMENTE_AVANCADO` não é lista de leitores, é FILTRO.** Tirar
   `deflator_area_aberta_pct` de lá reabriria uma regressão em tela alheia:
   `frontend/tela-premissas.ts:477` monta o form com `{ ...this.estudo }` e `:1313-1320` reenvia o
   **registro inteiro**, então o campo viaja no payload mesmo sem tela para editá-lo — e num
   Preliminar voltaria a alcançar o validador do shell, o *"Campo X deve ser um número"* que é a
   razão de ser daquela lista. Não dá para medir daqui se o sincronizador do SDK preenche as linhas
   antigas: é a lacuna `contratos=nao-executados`. **A entrada ficou**, com o motivo escrito, e
   morre junto com a coluna. Consequência honesta: **o critério 5 da #584 não está cumprido ao pé
   da letra**, e por isso o PR usa `Sem-fechamento:` em vez de `Closes` — a decisão é do autor.

> ⚠️ **Lição de ferramenta, pequena e cara:** `round2(a) - round2(b)` **não** é um valor de 2 casas.
> O teste do degrau reprovou com `4310464.099999994` contra `4310464.10`. O `round2` tem de envolver
> a SUBTRAÇÃO, não só as parcelas.

> ⚠️ **E a lição grande, que é a mesma da auditoria da Rodada 9 com um caso novo:** as duas
> descobertas vieram de **medir o ponto certo**, não de medir mais. A suíte tinha 900 testes verdes
> sobre as duas. O teste do critério 3 era **verdadeiro** — e respondia à pergunta errada, porque
> uma fixture não decide uma propriedade que vale para todo insumo. Foi preciso trocar a fixture por
> uma varredura contra o oráculo antigo para a pergunta e a medição coincidirem.

Três citações `arquivo:linha` deixaram de resolver por causa do próprio diff (a classe de defeito
nº 2) e foram corrigidas na mesma alteração, apontadas pelo `guard-enderecos-doc`.

**Validação de backend PENDENTE DO AUTOR** — o PR toca `backend/rotas/estudos.ts` e lê o
`schema.json` sem alterá-lo; o `validar-backend.sh` aborta no portão do SDK. "Não deu para rodar"
nunca é "passou".

---

## A Proforma do Avançado exibe "—", não 0,0%, quando o VGV zera — #604 (2026-08-29)

Item da leva Avançado. Mesmo padrão que a #571 já tinha consertado no Preliminar: `0,0%` afirma uma
grandeza medida que vale zero, quando o certo é dizer que ela **não foi medida**. Com `vgv = 0` a
coluna "% VGV" da Proforma do Avançado imprimia `0,0%` em vez de `—`.

**A suíte não era cega ao defeito — ela o PROTEGIA.** `frontend/fluxo-apresentacao.test.ts` tinha uma
asserção da #351 exigindo `pv.margemPct === 0` justamente no caso de VGV zerado. Inverter essa
asserção é o conserto, não afrouxamento: o comportamento que a issue pede é `—`, e a asserção antiga
travava o `0,0%`. O `validar-frontend.sh` e o App do Codex chegaram nela por caminhos independentes —
o Codex publicou como P1.

⚠️ **Uma parte do diff é GUARDA, não conserto de defeito vivo, e isso está declarado porque a prova
de mutação sobreviveu.** A troca de `??` por `!== undefined` na leitura de `pctOverride` **não muda
comportamento em nenhum estado alcançável**: as três bases de `pctOverride` derivam de
`receitaBruta`, e `p.vgv` **é** `receitaBruta`, então `pctOverride === null` implica
`pctVgv === null` e os dois operadores empatam sempre. Reverter deixa 9/9 verdes. O código fica — é o
contrato de três estados que torna seguro existir `pctOverride: null` —, mas **não é contado como
entrega**. Afirmar que era conserto seria a mesma classe de "defesa declarada e inexistente" que a
auditoria da Rodada 9 registra.

Validação: 925 testes de lógica pura + 66 casos de render. Sem migração, a `versao` não bumpa.

---

## Cenários herda a reestrutura do Fluxo de Caixa — #596 (2026-08-29)

Rodada 10, item A10-17. O pedido do autor: *"a mesma mudança que for feita na tabela de Fluxo de Caixa
em Resultados também deve ocorrer no mesmo tipo de tabela que está em Cenários"*.

**A hipótese da issue estava certa, e o trabalho virou PROVAR em vez de implementar.** As duas telas
chamam a mesma função pura `tabelaFluxo`, e a #592 se resolveu inteiramente dentro dela. **Diff de
produção: zero linhas** — o único arquivo não-teste tocado é `frontend/proforma-avancado.ts`, e só em
comentário.

> ⚠️ **Por que o teste da #592 não bastava, com o número que decide.**
> `fluxo-secoes-funding.test.ts` chama `tabelaFluxo` **diretamente**: prova certa para a função,
> **nenhuma prova para as telas**. Medido: apagando a chamada de `tela-cenarios.ts`, ele fica
> **10/10 verde** enquanto o arquivo novo vai a **7 vermelhos**. É a classe de defeito nº 1 do
> `CLAUDE.md` — e é o motivo de a issue existir separada em vez de o PR da #592 ter fechado as duas.

**O truque que prova "é o mesmo componente" sem comparar strings à mão:** o Lit reusa o array
`strings` de um `TemplateResult` **por sítio de template literal**. Então `A.strings === B.strings` —
identidade referencial — prova que as duas telas montaram a tabela a partir do **mesmo** `html\`…\``.
Uma segunda implementação, ainda que idêntica caractere a caractere, teria outro array e reprovaria.
Identidade de sítio prova a **origem**; a igualdade do conteúdo com o mesmo insumo, que é asserida em
seguida, prova os **argumentos**. As duas juntas é que fecham o critério 2.

**O caso que a coordenação mandou medir — "base com funding, cenário sem" — NÃO EXISTE.**
`_fundingCalcDe` decide por `this.operacoes.length === 0`, o **mesmo campo** para as duas leituras da
tela: o que muda entre base e cenário é o **fluxo** simulado, nunca a existência do funding. Virou
**teste**, não parágrafo — se alguém introduzir fonte de operações por cenário, ele reprova e a
análise precisa ser refeita, em vez de a conclusão envelhecer calada.

> 🔴 **O caso de render novo descobriu um defeito PRÉ-EXISTENTE, e ele não é desta issue.** Ao medir
> a tela de Cenários pela primeira vez em Chromium, apareceu transbordo de caixa nos sliders de
> parâmetros: **`div.slider`, 572 > 568 em 600px**. Nenhum caso de render media esta tela até agora —
> é por isso que ninguém sabia. **Não consertei** (R3, outro assunto), e as asserções de geometria do
> caso novo ficam **escopadas à `table.fx`**, declarado no teste como *escopo, não isenção*: o filtro
> não perdoa nada dentro da tabela, que é o objeto da issue.

**O critério 7 era maior do que a issue supunha.** Ela pedia para corrigir números de linha em
`proforma-avancado.ts`; ao abrir, a tabela de desambiguação afirmava que o serviço da dívida vive
*"dentro do subtotal do grupo `financeiro`"* — **verdade até a #592, falsa depois dela**. Doc que
descreve estrutura antiga é pior que doc ausente: manda o próximo leitor procurar no lugar errado e
concluir que sumiu. Corrigido, com os endereços e uma **quarta linha** para a tabela de Cenários.

> **E a resposta à pergunta do critério 7, que vale para outras 138 citações:** o
> `guard-enderecos-doc` **não cobre** endereço sem arquivo (`:363`, continuação de citação anterior).
> Não é falha dele — está **declarado no cabeçalho** como fora de escopo, `CONSERVADOR`, com o motivo
> escrito: *"o arquivo que eles herdam costuma estar num cabeçalho de tabela LINHAS acima — resolver
> isso é adivinhação, e adivinhação errada acusa prosa correta"*. Não passou por baixo do guard;
> passou por uma exceção documentada.

**Ficou pendente de decisão do autor** o critério 5: depois da #592, Cenários exibe **três** grandezas
próximas e legítimas — `Fluxo de Caixa Livre (acumulado)`, `Fluxo de Caixa (acumulado)` e o KPI
`Resultado após custo financeiro` (que subtrai juros + retorno de equity, **nunca o principal**). O
KPI **não é redundante**, mas o rótulo ficou ambíguo ao lado das linhas novas. O PR usa
`Sem-fechamento:` e não muda o KPI.

---

## A tabela mensal fecha em Fluxo de Caixa Livre e só depois em Fluxo de Caixa — #592 (2026-08-29)

Rodada 10, item A10-13 — a issue mais pesada da leva, com ordens de implementação O0 a O7 e a
planilha de referência do autor. As duas pontas do funding saíram do meio da tabela (entradas logo
após a Receita Líquida, saídas dentro de `Custos Financeiros`) e foram para o fim, entre dois
fechos, na ordem da planilha: `Caixa Livre` → fluxos de funding → `Caixa`.

**O motor não foi tocado, e o O0 estava certo ao pedir isso.** `FundingNoFluxo` já expunha
`entradas`, `saidas`, `linhasEntrada`, `linhasSaida`, `fluxoMensal`, `fluxoAcumulado` e
`vplLiquido`; `FluxoCalc` já expunha os desalavancados. O diff inteiro é de apresentação.

**A identidade do O4 fecha com resíduo ZERO, e isso é consequência, não sorte.** O motor compõe o
alavancado com `round2` por mês (`fluxoMensal = fluxoLivreMensal.map((v, t) => round2(v +
entradas[t] - saidas[t]))`), então a tabela publica exatamente a aritmética que o motor executa.
Medido sobre as linhas publicadas — não sobre as séries do motor, que sempre fecharam: pior resíduo
mensal **R$ 0,000000** em 77 meses, total **R$ 0,000000**, e zero também nos meses de borda
(primeiro com liberação, último com amortização). Os testes ainda asseveram com tolerância
(`≤ R$ 0,01` por mês), porque travar em zero exato travaria um detalhe do arredondamento.

**A armadilha de fixture que quase passou.** Sem `pct_retorno`, o equity tem retorno de 0% e **não
produz linha de saída nenhuma**; sem `resultadoFinal` real, idem. A fixture teria as três naturezas
só na ponta das entradas, e a identidade fecharia sobre série zerada justamente na natureza que o
pedido mais destaca. Hoje são 3 linhas de entrada e 3 de saída, e os dois campos estão comentados
com o motivo — é o tipo de omissão que deixa o teste verde medindo o vazio.

**Decisão do O5, declarada:** sem funding, **uma** seção de fecho só, com os rótulos e o VPL de
hoje. Livre e Fluxo de Caixa seriam o mesmo número, e publicar as duas seria a mesma linha duas
vezes — o critério 4 pede que o estudo sem funding renderize *exatamente* como antes.

**Renomeação do critério 7 aplicada** (decisão do orquestrador, reversível em uma linha):
`Fluxo de Caixa (resultado real)` → `Fluxo de Caixa` em `tela-fluxo-ver.ts` e `tela-funding.ts`.
`grep -rn "Fluxo de Caixa real\|resultado real" frontend/` devolve vazio.

**A verificação por render é um caso NOVO** (`tabela-fluxo-funding`), e não o `tabela-fluxo`
existente: as seções só são montadas quando há funding, então no caso antigo nenhum seletor casaria
e a medida seria do vazio. O `exigir` afirma **ordem**, não só presença, pelo combinador de irmão
geral (`A ~ B` só casa se B vem depois de A no mesmo `<tbody>`) — sobre as âncoras `data-linha` que
a #591 introduziu, agora também em `linhaResultado`, porque as quatro linhas de fecho são todas
`tr.resultado` e seletor CSS não casa por texto.

**Três testes existentes mudaram de expectativa, e nenhum afrouxou:** o que exigia as saídas dentro
de `Custos Financeiros` passou a exigir o oposto; a lista de nível 0 da #472 ganhou as quatro
linhas novas na ordem nova; e a #447 trocou de endereço — o grupo que existia só por causa do
funding agora não existe, e a asserção cobra o bloco `Funding — Serviço (saídas)`.

**Sem migração e sem bump de `versao`.** Paridade Loteamento × Incorporação com fixture de cada
padrão, os dois com funding e com as três naturezas.

---

## #590 + #514 · badge "% Obra" tomava 400 e, se só isso fosse consertado, gravaria o número errado (2026-08-29)

Trilho P1 da Rodada 10 — as duas issues descrevem a MESMA badge (`Custos → Obras`, categoria
`Gestão da obra`) e saem juntas porque consertar uma sem a outra embarca um bug: só #590 faz o
`PATCH` passar, mas grava `canonico / vgv × 100`; só #514 acerta a conta, mas o `PATCH` continua
tomando `400`.

**#590 — o backend recusava `orcamento_unidade: 'pct_obra'`.** `schema.json`, a tela e o motor
(`fluxo-shared.ts`, `case 'pct_obra'`) já concordavam; só `UNIDADES_ORCAMENTO`
(`backend/rotas/avancado.ts`) estava sem a entrada — três listas escritas à mão descrevendo o mesmo
enum, uma delas divergindo em silêncio. Clicar na badge (a ÚNICA percentual que `Gestão da obra`
oferece) disparava `400 UNIDADE_INVALIDA`.

**Conserto:** `pct_obra` entrou em `UNIDADES_ORCAMENTO`. Para a divergência não voltar a nascer em
silêncio, `UNIDADES_ORCAMENTO`/`GRUPOS_CUSTO`/`EVENTOS_ANCORA`/`MODOS_DISTRIBUICAO` (avancado.ts) e
`TIPOS_OPERACAO`/`MODOS_RETORNO`/`EVENTOS_ANCORA` (funding.ts) viraram exportadas e ganharam teste de
**igualdade exata de conjunto** contra os `opcoes` do `schema.json`
(`backend/rotas/avancado-schema-enums.test.ts`) — reprova entrada a mais OU a menos, testado nos
dois sentidos. **Varredura dos vizinhos (critério 4 da issue): zero divergências** — só
`orcamento_unidade` estava fora de sincronia; as outras seis listas já batiam, e agora têm guarda de
regressão.

**Prova de fiação de ponta a ponta** (`backend/rotas/avancado-custos-rota.test.ts`): Express real,
`rotasAvancado` montada como o shell monta, `PATCH` HTTP de verdade — não chamada de função pura.
Confirmado por mutação: revertendo o conserto, o teste de `200` e o controle negativo ficam
vermelhos.

**#514 — a badge convertia sobre a base errada.** `CONV_UNIDADE.pct_obra`
(`frontend/tela-fluxo-custos.ts`) usava `link: 'vgv'` enquanto o motor aplica `ctx.totalObra`; erro
de 3,4× no exemplo do autor (Obra R$ 50M, VGV R$ 171,4M — digitar 10% devia gravar R$ 5M, gravava
R$ 17,1M). `LinkKey` (`frontend/premissas-conversao.ts`) nem tinha chave `obra`.

**Conserto:** `LinkKey` ganhou `obra`; `_ctxConversao()` passa a fornecer `obra: this._totalObra`
(o getter já existia, só não alimentava a conversão); `CONV_UNIDADE.pct_obra` passa a usar
`link: 'obra'`. ⚠️ Muda o número EXIBIDO em estudo existente na badge "% Obra" — o canônico não
muda (o motor sempre usou `totalObra`), só o rótulo passa a dizer a verdade.

**Testes** (`frontend/premissas-conversao.test.ts`): `daBase(pct_obra,…)` com o exemplo do autor
devolve `10`, não `2,9163…`; ida e volta grava/lê R$ 5.000.000; `totalObra` ausente/zero não grava
número nem troca a unidade; o invariante dos SEIS destinos (que antes era vácuo para `pct_obra`,
porque `ctx.vgv` sempre existia e mascarava a ausência de `ctx.obra`) agora exerce a conta de
verdade; teste de regressão lendo `tela-fluxo-custos.ts` confirma que `link: 'vgv'` não aparece mais
na declaração. Confirmado por mutação: revertendo para `link: 'vgv'`, esse último teste fica
vermelho.

Sem migração nas duas → a `versao` não bumpa. `validar-backend.sh` não roda nesta sessão (401 do
SDK, etapa 1/5) — testes de backend executados diretamente via `tsx` (módulos tocados não importam
o SDK); typecheck do backend fica pendente do autor no ambiente autenticado.

**Rodada de revisão (Codex, PR #643) achou um P2 real, e ele foi consertado na mesma rodada.**
`_totalObra` contava a PRÓPRIA linha na base ao converter uma linha de Obra (em `rs` ou outra
unidade) para `pct_obra` — ela só sai do filtro por unidade depois que o `PATCH` volta e
`this.custos` é atualizado. Exemplo: Construção R$50M + Gestão R$5M (ambas `rs`); converter Gestão
para `% Obra` gravava `5/(50+5)×100 = 9,09%`, e a tela passava a mostrar `10%` assim que a resposta
chegasse — `orcamento_valor` persistido divergindo do que a tela exibe, o invariante que a #442
existe para proteger. O canônico (R$5M) não era afetado, então o motor de Fluxo de Caixa continuava
correto; o dano ficava contido ao rótulo percentual, numa janela estreita. **Conserto:** `_totalObra`
virou método com `excluirId` opcional; `_ctxConversao` propaga `c.id` nos 5 call sites. Guarda de
regressão por leitura de fonte em `frontend/premissas-conversao.test.ts` (nenhum teste importa o
componente Lit), confirmada por mutação nos 5 pontos.
## A linha de deduções deixa de ser pintada como receita no Fluxo de Caixa — #591 (2026-08-29)

Rodada 10, item A10-12. Pedido do autor, literal: *"Arrumar linha no fluxo de Impostos que aparece
na parte de receitas hoje"*. A linha `(-) Impostos e deduções sobre a receita` saía com a classe
`receita` no `<tr>` e o CSS a pintava com o token de **sucesso**, na mesma faixa verde dos grupos de
VGV logo acima — uma dedução com a cor de receita.

**A saída escolhida foi a D2 da issue (marcar como custo), e a razão não é "é a mais barata": é que
a Proforma do Avançado já classifica ESTA MESMA linha como `custo`.** O Fluxo de Caixa era o lado
divergente. Uniformizar na outra direção teria mudado a Proforma, que estava certa.

**O efeito colateral que a issue previa para a D2 não se materializa, e isso está medido, não
suposto.** A D2 muda cor **e** notação contábil, porque `ehCusto` governa as duas — mas a série de
deduções é `líquida − bruta`, logo ≤ 0, e `negativoContabil` já põe valor negativo entre parênteses
com ou sem `custo`. O teste assere exatamente isso, mês a mês: `celula(v, true) === celula(v,
false)` para os valores reais da linha. O que muda é a cor; o número sai escrito igual.

**Tela e exportação leem a MESMA constante.** `DEDUCOES_RECEITA_EH_CUSTO` mora em
`frontend/fluxo-shared.ts` — **um** dos cinco módulos que `fluxo-tabela.ts` e `exportar.ts` já
importavam, de modo que a constante não cria aresta nova no grafo de imports (o cabeçalho de
`exportar.ts` explica por que a direção dele importa). ⚠️ A primeira redação desta entrada dizia "o
**único** módulo", e era **falsa**: `viab-format.ts` — dono de `celula` e `negativoContabil` — é
igualmente compartilhado e serviria de lar. A escolha é por **assunto** (a constante diz o que a
linha é no fluxo, não como se formata), não por exclusividade. A paridade da #449 passa a ser **estrutural**: não há como mover
uma ponta sem a outra.

**A prova da tela é render, e ela tem dois qualificadores por necessidade.** O caso
`frontend/render/casos/tabela-fluxo.ts` exige `tr.subgrupo.custo[data-linha="deducoes"]`. Sem o
`data-linha` — atributo novo, sem efeito visual, nenhuma regra do CSS o seleciona — o seletor
`tr.subgrupo.custo` sozinho já casa com os subgrupos de custo (Terreno, Obra, …) e **ficaria verde
com o defeito de volta**; sem a classe, o `data-linha` não diz nada sobre cor. Nenhuma camada de
lógica pura deste repositório lê classe de CSS chegando ao DOM.

**A linha irmã `= Receita Líquida do Projeto` continua receita, de propósito** (critério 4): ela é o
total de receita a que a dedução chega, não uma redução. A ordem das duas não muda — é ela que faz
a leitura aritmética de cima para baixo fechar.

**Sem migração e sem bump de `versao`**: é apresentação, nada persistido muda, e estudo antigo com
RET ou permuta financeira passa a exibir certo sem ser reeditado. Paridade Loteamento ×
Incorporação coberta por fixture de cada padrão — `tabelaFluxo`/`linhasFluxo` não ramificam por
padrão hoje, e o segundo fixture é a trava contra alguém introduzir a ramificação depois.

---

## #621 · tabela de Terreno & Áreas do Loteamento transborda abaixo de ~1280px (2026-08-29)

Etapa 5 da Rodada 10, achado colateral do PR 620 (#612): o primeiro caso de render de
`viab-tela-premissas` montado sobre um Loteamento expôs um defeito de layout pré-existente que nunca
tinha ido a DOM.

**Medido antes do conserto** (Chromium, harness `scripts/render-check.mjs`, busca binária): a 600px
de viewport, `div.area-seletor` (3 badges de unidade + `viab-num` de 130px, `flex-wrap: nowrap`) mede
251px contra uma célula de 219px — 6 transbordos de caixa; a 900px a célula mede 245px — mesmos 6
transbordos, mais 6 sobreposições do input sobre a coluna "Área (m²)" ao lado. A 1280px a tela já era
limpa. `table.areas { width: 100% }` deixava o auto-layout espremer a coluna abaixo do conteúdo
mínimo dela em vez de crescer a tabela.

**Conserto:** `min-width` em `table.areas` (`frontend/tela-premissas.ts`), forçando o auto-layout a
respeitar o conteúdo mínimo das colunas antes de espremer; o excedente rola dentro do
`.areas-wrap`, que já tinha `overflow-x: auto` — mesma solução de `.tabela-wrap table.crono`
(Cronograma). Piso varrido por busca binária: limpo a partir de 874px (600px de viewport); 900px é
esse piso com folga, mesma margem que `cronograma-sufixo-mes.render.test.ts` usa (18ch→21ch).

**Paridade (critério 3 da issue):** `table.areas` é o MESMO seletor usado por
`_renderTabelaAreasIncorporacao` — o conserto vale para as duas cascatas. Reconferido em Chromium:
`cascata-areas-incorporacao`, `cascata-areas-incorporacao-deficit` e `alocacao-areas-loteamento`
seguem limpos nas três larguras.

**A restrição `larguras: [1280]`** de `cascata-areas-loteamento-deficit.render.test.ts` (posta pelo
PR 620 exatamente para este defeito alheio não falsear a lente) foi retirada do teste de layout —
volta a rodar 1280/900/600, critério 2 da issue. O teste de cores mantém `larguras: [1280]`, mesma
convenção de `cronograma-sufixo-mes.render.test.ts` (cor não depende de viewport).

**Prova de mutação:** apagar o `min-width` (voltando a `width: 100%` sozinho) deixa
`cascata-areas-loteamento-deficit.render.test.ts` VERMELHO — 12 achados de `transbordoDeCaixa`
(6 a 600px, 6 a 900px) — confirmando que a lente enxerga a regressão.

---

## Funding em `urbi-abas` — #586 (2026-08-29)

Rodada 10, item A10-09a. A tela de Funding tinha três botões no topo que **adicionavam** operações a
um feed único de cards; agora tem **quatro abas** — Operações · Financiamento à produção · Dívida ·
Equity —, com os nomes literais do pedido do autor.

**É chassi, não reescrita, e isso é verificável no diff.** A separação por tipo **já existia** na
camada de campos; o que não existia era na navegação. Os três `_renderCampos*` foram para dentro das
abas **inteiros** — eles não aparecem no diff, e é por isso que o critério 4 (*"nenhum campo é
perdido no caminho"*) se confere por leitura direta dele, não por inventário à mão.

**Sem schema, sem migração → a `versao` não bumpa.** Estudo com operações já criadas abre com todas
distribuídas nas abas certas: a distribuição é `o.tipo`, que sempre existiu na tabela.

**A reordenação passou a ser POR TIPO, e a issue mandava o PR decidir.** Continuar global produziria
defeito visível: com um Financiamento à produção entre duas Dívidas na ordem global, clicar ↑ na 2ª
Dívida trocaria a Dívida com o Financiamento — e a aba Dívida, que **não mostra** o Financiamento,
não mudaria nada na tela. O usuário clica e não acontece nada. Reusar `reordenarCamadas` com o
**subconjunto** do tipo também não serve: ela renumera `ordem` de 0…n−1 sobre a lista que recebe,
então o subconjunto colidiria com as `ordem` dos outros tipos. Entrou `reordenarDentroDoTipo`, que
**troca** a `ordem` entre os dois vizinhos do mesmo tipo — a sequência global continua sendo uma
permutação dos mesmos valores, com teste que afirma exatamente isso.

**A classe `.barra` saiu junto com a barra.** O critério 3 é literal e greppável
(`grep 'class="barra"'` não pode casar). Reusá-la para o botão de dentro da aba faria o grep casar
**e** descreveria errado o que a regra faz — virou `.acao-aba`, e a regra morta `.barra .espaco`
foi removida (o único `span.espaco` desta tela vive em `.op-cab`).

> ⚠️ **Armadilha de linguagem que custou uma rodada inteira de validação, e é fácil repetir:**
> **crase dentro de template literal FECHA o template.** Escrevi comentários com `` `.barra` `` e
> `` `urbi-abas` `` dentro de `` css` `` e de `` html` ``; o arquivo virou 4 erros de sintaxe. Quem
> acusou foi o **guard de UI** — *"o TypeScript nao parseia este arquivo"* —, não o typecheck, que
> nem chegou a rodar naquela ordem. Os comentários foram reescritos sem crase, **com a razão anotada
> dentro deles** para ninguém "melhorar" de volta.

> ⚠️ **E a classe de defeito nº 2 apareceu de novo, com sete citações de uma vez.** O diff empurrou
> as linhas de `tela-funding.ts` e sete endereços `arquivo:linha` — em `render/casos/ind-funding.ts`,
> `tela-resumo.ts`, `tela-fluxo-ver.ts`, `tela-cenarios.ts`, `scripts/conferir-estudo.ts`, neste
> arquivo e no `CLAUDE.md` — deixaram de resolver. Quem pegou foi o `guard-enderecos-doc`, na
> execução do `validar-frontend.sh`. **Conferência à mão não teria pegado**: ela é feita antes do
> último conserto e envelhece nele. (O `CLAUDE.md` fica **fora** do guard da R1 de propósito — o
> próprio `guard-pr-escopo-processo.mjs` o declara —, então a correção de endereço lá não é mudança
> de processo dentro de PR sob revisão.)

**A prova de fiação é de RENDER, e tinha de ser.** `frontend/funding-abas.test.ts` prova a
reordenação (função pura) e o particionamento (a aba Operações é a união exata das outras três,
por id e não só por contagem; e todo tipo de `TIPOS` tem aba, senão um tipo novo sumiria da UI). Mas
**nenhum dos dois enxerga se a tela monta as abas** — apagar o `<urbi-abas>` do `render()` deixa
aquele arquivo verde. Só `frontend/render/casos/funding-abas.ts`, com `exigir` sobre `urbi-abas`,
quatro `urbi-hospedeiro` e `urbi-tabela`, enxerga. É a classe de defeito nº 1.

> **Um detalhe do teste que quase virou falso positivo:** o regex que lia os tipos da fonte era
> `{ valor: 'x', rotulo:` solto sobre o arquivo inteiro — e essa é a forma de **mais três arrays**
> do mesmo arquivo (`MODOS_RETORNO`, `EVENTOS_ANCORA`). Ele devolvia 11 valores e reprovava com
> *"TIPOS mudou"* sobre um `TIPOS` intacto. O conserto foi recortar o **bloco da declaração** antes
> de casar.

**Colisão declarada com a #592**, em execução em paralelo: ela varre a frase *"O Fluxo de Caixa real
é igual ao Livre"*, e este PR **move** essa linha para dentro da aba Operações. A string ficou byte
a byte idêntica; o merge pode exigir resolução manual, e está dito no corpo do PR.

---

## Custos antes de Viabilidade na lista lateral do Avançado — #589 (2026-08-29)

Rodada 10, item A10-10. O pedido do autor é de uma linha: *"Inverter a ordem entre as seções
Viabilidade e Custos"*. O diff de produção **são duas linhas trocadas** em `PAGINAS`
(`frontend/tela-avancado.ts`), e o resto do PR existe para provar que **nada mais andou junto** —
as três armadilhas que a issue nomeia (id interno `'obra'` preservado pela #40, slugs públicos
`custos`/`resultados` com os aliases antigos das #250/#350, e a aba default `'resumo'`, que no
código de produção é um LITERAL, não `PAGINAS[0]`).

**Uma das três armadilhas não é aferível por teste, e isso está medido.** A independência entre a
aba default e a ordem do array **não tem como ser provada de caixa-preta enquanto `resumo` for a 1ª
página**: trocar as duas origens do default (`_aba` inicial e o fallback do setter) por
`PAGINAS[0].id` deixa a suíte inteira verde. O teste mede o que dá para medir — sem URL e com slug
desconhecido a aba resolvida é `resumo` — e o arquivo diz esse limite com todas as letras, em vez
de anunciar uma defesa que não existe.

**A prova ancora na CHAMADA, não na constante.** `PAGINAS` é privada do módulo; testá-la seria
testar a declaração. `frontend/nav-avancado.test.ts` roda o `render()` real de `ViabTelaAvancado` e
lê o valor que o binding `.secoes` de `<urbi-nav>` recebe de fato — quem trocar `PAGINAS` por um
literal escrito à mão no template continua sendo aferido. Localiza o binding pelo **texto estático
que o precede** (`strings`/`values` do `TemplateResult`), não por índice posicional, que qualquer
edição vizinha deslocaria em silêncio. Roda sem DOM porque `render()` só constrói `TemplateResult`s
— mesma constatação de `carregamento-corrida.test.ts:15-17`.

**Por que não é caso de render.** O stub de `scripts/render-check.mjs` não reproduz `.secoes`
(binding de propriedade — o Lit nem escreve atributo): o `<urbi-nav>` sobe sem item nenhum e a
ordem da lista simplesmente **não existe** no DOM medido. Nenhuma camada em Chromium deste
repositório enxerga este requisito.

**Sem migração e sem bump de `versao`** — é ordem de apresentação, nenhum dado persistido muda, e
estudo antigo abre com o menu novo. Paridade Loteamento × Incorporação é estrutural (o Avançado não
ramifica o menu por padrão de estudo) e tem teste que barra a introdução da ramificação.

**Ficou pendente de decisão do autor** o critério 6 da issue: se a inversão equivalente deve
alcançar o Preliminar. Ela não tem tradução literal lá — `frontend/tela-preliminar.ts:35-41` não
tem página "Viabilidade" nem página "Custos" no nível 1 (só Premissas, Resultado, Gráficos e
Análise de Mercado; "Custos" existe como **sub-aba** de Premissas, sem par a inverter). O PR
entrega o Avançado e deixa a pergunta registrada.

---

## #593 · cor por natureza de linha na Proforma do Avançado (2026-08-29)

Item 14 da leva Avançado da Rodada 10. Pedido do autor, literal: *"Modificar tela do proforma para
deixar com as cores que diferenciam os itens de cada linha — mesmo princípio que já acontece no
estudo Preliminar"*.

**O diagnóstico da issue estava certo, e é o tipo de defeito que não fica vermelho em lugar
nenhum:** as classes de natureza (`receita`, `custo`, `resultado`, `informativo`, mais `n0`/`n1`)
**já chegavam ao DOM** — `tela-fluxo-ver.ts` sempre montou `<tr class="n${nivel} ${tipo}">`. O que
não existia eram as REGRAS: no bloco `table.proforma` não havia `tr.receita` nem `tr.custo`, as duas
classes mais numerosas da tabela. Elas chegavam e não pintavam nada.

**A cópia é literal, e isso é a defesa.** As declarações novas são as MESMAS de
`frontend/tela-proforma.ts` (o Preliminar) — mesmos tokens, mesmas proporções de `color-mix`,
mesmos fallbacks —, e `frontend/proforma-cores.test.ts` **confronta os dois arquivos entre si**, par
de regras a par de regras. Comparar contra uma constante escrita no teste deixaria passar
exatamente o defeito que se quer barrar: a constante teria de ser copiada de um dos lados, e a
partir daí os três podem divergir sem nada acusar. É a mesma razão de `proforma-ordem-linhas.test.ts`
comparar tela × exportação.

**A única lógica nova é o sinal.** `sinalLinhaProformaAv` (`frontend/tela-fluxo-ver.ts`) espelha
`sinalSensibilidade`/`ehLinhaReceitaOuResultado` do Preliminar (decisão da #567): só receita e
resultado ganham `pos`/`neg`; custo e informativo, nunca — na Proforma do Avançado o custo é
negativo por construção, e marcá-lo de vermelho diria que o estado normal está errado. O teste
confronta as duas funções valor a valor, em vez de reafirmar a regra.

**As duas camadas de verificação são complementares, e nenhuma sozinha basta.** Apagar o CSS deixa o
teste de comparação vermelho e o caso de render VERDE; apagar a fiação (`class="num ${sinal}"`)
deixa o caso de render vermelho e o teste de comparação VERDE. O caso
`frontend/render/casos/proforma-avancada-cores.ts` é deficitário de propósito, para que `pos` e
`neg` apareçam no mesmo caso — receita positiva, resultado negativo, como o
`proforma-deficitaria.ts` do Preliminar.

**Duas decisões de desenho ficaram declaradas no PR, não escondidas:** o `tipo` do Avançado não
distingue "receita bruta" de "receita consolidada" (o Preliminar pinta a primeira de azul e a
segunda de verde), então as duas linhas de receita saem verdes — separar exigiria um campo novo em
`proforma-avancado.ts`, que o critério 4 proíbe tocar; e o fundo vermelho a 8% das linhas `(-)` vem
da tabela de sensibilidade do Preliminar, porque a tabela PRINCIPAL dele não tinta despesa —
não havia um "mesmo" a copiar, e o mapeamento da issue escolheu essa origem.

Sem migração, `versao` não bumpa: é CSS mais uma classe de apresentação. Nenhum número muda —
`proforma-avancado.ts` não foi tocado.

### Rodada 2 da revisão — a SEGUNDA `table.proforma` estava sem sinal (achado P2 do Codex)

O motor adversarial achou o que a rodada 1 não tinha como achar: `tela-fluxo-ver.ts` tem **duas**
`<table class="proforma">`, e as regras novas foram escritas com o seletor `table.proforma …`, que
alcança as duas. A fiação (`class="num ${sinal}"`), porém, entrou só em `_renderProforma`. A
segunda tabela — a da aba **Análise Financeira** (`_renderAnaliseFinanceira`, `vista: 'analise'`) —
tinha as três células como `<td class="num">`, sem classe de sinal.

**Consequência, e ela é regressão introduzida por este diff:** num estudo com Fluxo de Caixa Livre
**negativo**, a linha "Fluxo de Caixa Livre" passava a ser pintada de **verde**, porque
`table.proforma tr.receita td` casa e o override `td.neg` nunca era aplicado. Antes deste PR não
havia regra nenhuma alcançando aquela tabela; depois dele, havia — e a metade `neg` do par ficou
para trás.

O conserto é a mesma função nas três células, com o mesmo mapeamento do Preliminar (#567):
`livre` como `receita`, `real` como `resultado`, e a linha do efeito do funding como `custo`, isto
é, **sem sinal de propósito** — ali o negativo é o estado normal.

**A causa raiz não era o cálculo, era a AUSÊNCIA de caso de render.** Na base deste PR, `vista:
'analise'` não aparecia em caso NENHUM — os três que fixam a prop fixavam `'proforma'` ou
`'fluxo-caixa'` (`git grep -n "vista:" <base> -- frontend/render/casos/`). Enquanto a aba não for
montada por algum caso, defeito de fiação nela é invisível para a suíte inteira. Daí a defesa ser um caso novo,
`frontend/render/casos/analise-financeira-sinal.ts` (estudo deficitário **com** funding, para que
`livre` e `real` saiam os dois negativos), e não mais um teste de `sinalLinhaProformaAv` — a função
já estava correta e verde o tempo todo, com a chamada ausente.

**Verificação.** `scripts/validar-frontend.sh` verde nas 8 etapas, medido **depois** do merge de
sincronização com a `main`: **890** testes de lógica pura e **65** casos de render. Este PR não
acrescentou teste de lógica pura nenhum ao conserto, e isso está certo pelo mesmo motivo de sempre:
o defeito morava na fiação, e teste de função pura não a alcança.

**Prova de mutação, com controle verde antes e depois:** apagar `${sinal…}` das três células novas
de `_renderAnaliseFinanceira` (voltando a `class="num"`) → **os dois testes do caso
`analise-financeira-sinal` ficam vermelhos e nenhum outro**, rejeitados pelo `exigir` em
`tr.n0.receita td.neg` e `tr.n0.resultado td.neg`. É essa segunda metade — nenhum outro caso muda de
cor — que mostra que a medição é DESTE caso, e não de carona num vizinho.

Duas honestidades sobre o alcance dela. **A célula do funding não é medida por essa mutação**, e não
tem como ser: `sinalLinhaProformaAv({ tipo: 'custo', … })` devolve `''` sempre, então apagar
`${sinalFunding}` produz exatamente o mesmo DOM. Ela está ali para o mapeamento ficar explícito e
greppável junto das outras duas, não porque um teste a segure — e o desfecho correto daquela linha é
justamente *não* ter classe. E a aritmética das três linhas foi conferida à parte, porque agora ela
é o que a cor afirma: na fixture do caso, `livre` = −219.202.399,98, `−custoFunding` = −1.053.567,77
e `real` = −220.255.967,75, com `livre − custoFunding == real`. Os dois `td.neg` são exercitados por
valores de verdade, não por um caso de borda de arredondamento.

---
## Eficiência de aproveitamento vira indicador: medidor no benchmark e métrica na Proforma (2026-08-29)

Issue **#613** (Rodada 10, achado 8 da auditoria #574). **Decisão do autor (2026-08-28), verbatim:**
*"Deveria ter. indicadores no benchmark e as métricas"* — as duas metades, e elas são superfícies
diferentes.

`INDICADORES_SUPORTADOS` tinha 4 campos e nenhum era `eficiencia_aproveitamento`, o **único
benchmark exclusivo do Loteamento** (`backend/rotas/benchmarks.ts`, `benchmarksPadrao`). O número
existia (`p.eficienciaPct`) e já era comparado ao benchmark no Resumo de Premissas, mas na aba
Gráficos caía em `descartados` com motivo genérico e um `console.warn`: a Incorporação desenhava 4
medidores e o Loteamento também 4, faltando exatamente o dele.

**As duas metades entregues.** *Benchmark:* o campo entrou na tabela compartilhada e
`tela-graficos.ts` passa `eficienciaParaFaixa(p)` ao resolvedor — não `p.eficienciaPct` cru, pela
razão da #611 (sem gleba o valor cai em 0 e o ponteiro pousava na banda vermelha, falso alarme sobre
grandeza não medida). *Métricas:* o KPI "Vendável / gleba" entrou nas métricas da **Proforma**, que
é a tela de métricas do Preliminar e era a única superfície do indicador que não o mostrava
(Premissas e PDF já mostravam).

**O rótulo foi unificado, e a escolha tem um motivo além do gosto.** O mesmo número tinha dois nomes
— "Vendável / gleba" na tela, "Eficiência" no PDF. Ficou o da tela **em todo o app**, porque
"Eficiência" sozinho já designa OUTRA razão na especificação (área privativa / área construída, a
eficiência de projeto da Incorporação): adotá-lo plantaria a colisão rótulo↔fórmula que
`frontend/rotulos-indicador.ts` existe para acusar, no dia em que a Incorporação ganhar a dela. O par
está registrado no inventário, cujo teste de wiring confere o texto no fonte de cada arquivo citado.

> **Um efeito colateral que só aparece lendo o resolvedor.** `tela-resumo.ts` (o medidor do
> Avançado) importa a MESMA tabela, mas não calcula eficiência — ele não passa valor para o campo
> novo. Antes da #613 esse ramo era **inalcançável** (as duas telas passavam os 4 campos suportados),
> e o descarte caía no motivo genérico sem custo. Com um 5º campo que só o Preliminar fornece, "sem
> indicador correspondente" viraria **mentira** no `console.warn` — manda procurar um indicador que
> existe. Entrou `SEM_VALOR_NESTA_TELA_MOTIVO` para separar "o app não tem esse indicador" de "esta
> tela não calcula o valor". Não é polimento: é a consequência direta da mudança, e ela não tinha
> quem a acusasse.

**Verificação.** `scripts/validar-frontend.sh` verde nas 8 etapas: **862** testes de lógica pura
(baseline da base **829** medido antes do diff, pelo glob `frontend/*.test.ts`) e **58** casos de
render (baseline **56**) — o caso novo é `medidor-eficiencia-loteamento`, o segundo Loteamento do
harness.

Mutações, **todas com controle verde antes e depois**: apagar `eficiencia_aproveitamento:` de
`_renderMedidores` derruba o caso de render (5 medidores viram 4) e o teste de fiação de
`tela-graficos.test.ts`; trocar `eficienciaParaFaixa(p)` por `p.eficienciaPct` cru derruba o mesmo
teste; apagar o `kpis.push` do ramo do Loteamento derruba `tela-proforma.test.ts`; e apagar o
argumento `lot` da chamada de `_renderKpis` vira **`TS2554` no typecheck** — o parâmetro é
obrigatório de propósito, para a mutação ser erro de compilação em vez de silêncio.

**O que NÃO mudou, e é decisão registrada:** o KPI novo sai **sem cor** (`variante: ''`). A #611
deixou a eficiência sem cor por decisão do autor, e o escopo da #613 é o indicador **aparecer**, não
recolorir card. Trocar o `0,0%` por "—" quando a gleba não foi informada continua dependendo de
`eficienciaPct: number | null` (o padrão da #571) — é o resto da #611, ainda adiado.

---

## #583 · o sufixo de mês não salta mais da caixa do campo no Cronograma (2026-08-28)

Item 6 da leva do Avançado de 2026-08-26 (com screenshot), **P2**. Nos campos Início e Duração da
tela de Cronograma, `jan/27` / `dez/27` eram **pintados por fora da borda arredondada** do campo.

**A causa, medida.** O `.input-wrap` do `viab-num` é um flex de **uma linha** com quatro filhos que
não cedem: o `input` (piso de `min-width: 4ch`, posto pela #245), o `.stepper` e os **dois**
`.afixo` (`sufixo` = a unidade, `sufixo-mes` = o mês). A soma mínima deles dá **139–148px** — e o
teto do campo era `max-width: 18ch`, que na fonte real da tabela (`td` em `0.8125rem`) vale
**128px**. Como o `.input-wrap` não declara `overflow`, `flex-wrap` nem `text-overflow`, o
excedente não é cortado nem quebrado: ele vaza para fora da borda. 11 a 20px por campo.

**É o eixo que a #245 não mediu.** Aquela issue mediu **truncamento** (`scrollWidth > clientWidth`
do input e de cada afixo) e acertou: o número parou de ser cortado. Só que ele parou de ser cortado
**porque os afixos deixaram de ceder**, e o preço foi empurrá-los para fora da caixa — outro eixo,
sem lente nenhuma.

**Como ficou.** O teto de `.campo-mes viab-num` sobe de `18ch` para **`24ch`**. Não se fez os afixos
encolherem (`min-width: 0` + `ellipsis`) porque isso trocaria o transbordo por um mês **amputado**
(`jan/2…`) — perder o dado em silêncio é a mesma classe de defeito que a #245 corrigiu no número.
O piso foi **medido no harness**: com 20ch ainda há campo transbordando; **21ch já sai limpo**;
24ch é esse piso com folga. E continua **abaixo** do `max-content` do `.input-wrap` (~280px), o que
importa porque é o **teto**, e não o conteúdo, que iguala a largura de Início e Duração — "º mês" e
"meses" rendem diferente, e só o teto mordendo os dois mantém o critério da #245.
`.params viab-num` fica em 18ch: nenhum `viab-num` é montado dentro de `.params` hoje.

**A rede nova.** `frontend/render/casos/cronograma-sufixo-mes.ts` + o teste ao lado montam a tela
com valores de 1 a 3 dígitos, linhas travadas e editáveis, fases fixas e customizadas, em
1280/900/600px. `viab-num` é componente **deste** repositório: o harness mede o markup real do
shadow DOM, não um stub.

**As duas lacunas de `scripts/render-check-cronograma.mjs`, e por que ele passava.** A rede manual
da #245 (1) só tinha a lente de **truncamento**, e (2) copiava a tela **sem o `font-size` do `td`**
— então o `ch` do `max-width` resolvia contra os 16px do root e o campo nascia com **183px** ali
contra 128px na tela: largo demais para o defeito caber. As duas foram fechadas: a sonda ganhou a
lente de **transbordo do `.input-wrap`**, e o `td` do fixture ganhou o `font-size` da tela. Com isso
o script passou a **enxergar** o bug (`--largura …max-width:18ch` ⇒ 4 campos, 12px por fora) e a
passar limpo com o conserto.

**Verificação.** `bash scripts/validar-frontend.sh` verde — 871 testes de frontend e **59** casos de
render (baseline da `main` em `3c0a1a9`: 871 e 57; o PR não acrescenta teste unitário, só render).
Mutação com controle antes e depois: `24ch` → `18ch` deixa o caso novo **vermelho com 66 achados**
de `transbordoDeCaixa` (22 por largura, 3 larguras; `scrollWidth` 139–148px contra `clientWidth`
128px), e o controle volta verde ao desfazer. O **piso foi varrido**, não estimado: 18ch e 20ch
vermelhos, 21ch e 22ch limpos. Sem migração → **a `versao` não bumpa**.

> ⚠️ **O `transbordoDeTexto` de um `<text>` do gantt em 1280px é ANTERIOR e alheio** — medido igual
> antes e depois do conserto. Por isso o teste assevera zero em `transbordoDeCaixa` (a lente
> determinística, que é a forma deste bug) e restringe a asserção de texto aos campos de mês, em vez
> de zerar uma lente dependente de fonte sobre uma região que este PR não toca.

## #610 · a sub-aba Cenários ganha o estado vazio da Proforma sem catálogo (2026-08-28)

Achado da auditoria #574, aprovado pelo autor. A **#563** mandou a Proforma para o estado vazio
quando não há catálogo efetivo, mas gateou **só a tabela principal**. O resultado era o mesmo estudo
respondendo coisas opostas em duas abas vizinhas: "não há receita modelada" na Proforma, e
**Bear/Base/Bull inteiros** em Cenários — com os números vindos exatamente da fonte que a #563
tinha acabado de recusar (os pares legados de área × preço, sem campo em tela nenhuma), agora
multiplicados por ±10% em três colunas. **Um número-fantasma estressado continua fantasma.**

**Como ficou.** `_renderSemProdutos` passou a receber o **título do card** e é chamada pelas duas
sub-abas: `'Proforma'` numa, `'Análise de sensibilidade'` na outra. Ícone, mensagem e submensagem
são os MESMOS — é o pedido literal da issue, e a submensagem já nomeia o que falta ver ("VGV,
custos e resultado"), que é o conteúdo das duas tabelas da sensibilidade também. Duplicar o texto
para "adaptá-lo" criaria duas cópias para divergirem.

**O parâmetro é obrigatório de propósito.** Um default deixaria um chamador novo herdar "Proforma"
dentro da aba errada, em silêncio. Sem default, esquecê-lo é `TS2554` — medido: apagar o argumento
das duas chamadas dá erro de compilação nas duas linhas.

**A verificação vem em ordem invertida, e é o que dá valor a ela.** O caso de render
`cenarios-sem-produtos` foi escrito e rodado **ANTES** do conserto, e falhou **pelo motivo certo**:
`faltou "div.pf-vazio": exigia 1 visível(is), achou 0`, com 144 nós já montados — as tabelas da
sensibilidade desenhadas sobre um estudo sem catálogo, em Chromium. Não é dedução a partir do
código: é a tela medida no estado do defeito.

> **A ausência precisava de prova, e o harness não tem asserção de ausência.** `exigir` só sabe
> exigir presença — um ramo que desenhasse o estado vazio **e** as tabelas passaria por ele. A
> tentação era declarar um `seletoresAusentes` no caso; isso teria sido **pior que nada**, porque o
> harness ignora campo que não conhece **em silêncio**, exatamente como a prop inexistente de
> primitivo `urbi-*` que o `CLAUDE.md` descreve. Conferi a superfície real em
> `scripts/render-check.d.mts` antes de confiar: o campo não existe.
>
> A prova saiu do mecanismo que já existe, pelo avesso: o caso **não declara**
> `urbi-select.label`/`.opcoes` em `aceitaNaoReproduzido`. Se a sensibilidade voltar a renderizar
> nesta condição, o `urbi-select` aparece, as duas props entram em uso sem declaração e o
> `naoDeclaradas` fica vermelho. **Medido**, não presumido: com um ramo que desenha as duas coisas,
> o teste reprova com `props NÃO reproduzidas e NÃO declaradas: urbi-badge.cor, urbi-select.label,
> urbi-select.opcoes`.

**Verificação.** `scripts/validar-frontend.sh` verde nas 8 etapas: **842** testes de lógica pura e
**57** casos de render (baseline da `main` em `4ab2b88`: 842 e 56). O teste de lógica pura **não
mudou de número, e isso está certo** — `semProdutos` já é coberto por `frontend/proforma.test.ts`, e
o que faltava não era cálculo, era fiação. Acrescentar teste de função pura aqui seria decoração:
nenhum deles monta a tela, e o gate ausente os deixava todos verdes.

Mutações, com controle verde antes e depois: apagar o gate do ramo `cenarios` (volta ao
comportamento da `main`) → **1 vermelho**; ramo que desenha estado vazio **e** sensibilidade →
**1 vermelho** (pelo `naoDeclaradas`, como acima); apagar o argumento `titulo` → **2 erros TS2554**.
O caso `cenarios-sensibilidade` (COM catálogo) segue verde — o caminho normal não foi tocado.

`docs/viabilidade/formulas.md` dizia que `semProdutos` manda "a Proforma inteira" para o estado
vazio. Era a descrição do que a #563 pretendia, não do que ela entregou; **com esta issue a frase
passou a ser literal**, e o doc agora diz desde quando.

## #595 · a série do cenário simulado no card de comparação (2026-08-28)

Item 16 da leva Avançado da Rodada 10, **P1**, com screenshot. Pedido do autor, literal: "Visual do
gráfico de linha ainda continua errado mesmo após tantas tentativas de arrumar (…) ajuste para que a
linha que se sobressai nessa imagem apareça de fato e com outra cor (hoje são só pontos)".

**O1 — a hipótese de DADOS foi descartada, e com mecanismo, não só medição.** A issue manda checar
primeiro se as duas séries divergem em comprimento ou trazem valor não finito: seria a única causa
que é defeito **deste** repositório, porque coordenada inválida derruba o `path` inteiro e deixa só
os marcadores — exatamente o sintoma. Medido nos dois níveis, nas duas views e em 4 pares de deltas
(inclusive ±30%): **nunca divergem**. E não é coincidência — o horizonte deriva SÓ de tempo
(cronograma, custos, recebíveis, funding, em `calcularFluxo`) enquanto `aplicarCenario` escala SÓ
valores (`preco_m2`, `orcamento_valor`), então `base.prazo === cenario.prazo` por construção.

**O que ERA defeito deste repositório: a crença sem fonte de que a cor viaja no dado.** A tela
entregava `cor: 'var(--cor-primaria, #7c5cff)'` dentro de cada item de `series`. O espelho
`docs/ui-urbiverso/primitivos.json` declara `series` como `Array` e **não declara a forma dos
itens** — não há como afirmar que `cor` é honrada. Pior: `var()` só resolve em **valor de
propriedade CSS**; num **atributo de apresentação SVG** (`stroke="var(...)"`) o valor é inválido, o
agente de usuário descarta o atributo, o traço cai para o inicial (`none` — some a linha) e o
marcador para o `fill` inicial. O comentário de `tela-cenarios.ts` que afirmava
"SerieGrafico só declara { rotulo, valores, cor }" (herdado da #185) era a origem da crença, e foi
**corrigido no mesmo diff** (critério 6): a parte que continua verdadeira — o primitivo não declara
prop de dasharray nem de anotação — segue escrita, com a fonte que a sustenta.

**A saída, sem inventar prop.** O espelho declara, no `:host` de `UrbiGraficoBase`, as custom
properties `--urbi-grafico-cor-1..8`, e o próprio `scripts/guard-tokens-css.mjs` as reconhece como
ponto de customização legítimo. As duas primeiras passam a ser definidas no CSS de
`tela-cenarios.ts`, com tokens do app. É CSS de verdade, onde `var()` resolve, e vale **qualquer que
seja** o tratamento que o primitivo dê a `serie.cor` — por isso `cor` saiu do dado em vez de
conviver: mantê-la só preservaria o único valor que pode ser inválido.

**Função pura nova `comparacaoCenario` (`frontend/fluxo-graficos.ts`)**, que monta eixo e as duas
séries fora do template. O eixo passa a ser o do cenário **mais longo** dos dois (truncar pelo da
base esconderia meses de um cenário que estique o horizonte) e `alinharAcumulado` garante uma
entrada por coluna. Repetir o último valor **não é inventar dado**: numa série ACUMULADA, depois do
último mês em que algo entra ou sai o saldo permanece onde estava. Hoje o reparo é NO-OP — e o teste
assere as duas coisas separadamente, porque "não há divergência hoje" e "o gráfico sobrevive se
houver" são afirmações diferentes.

**O que ficou NÃO EXECUTADO, declarado (critério 4):** se o primitivo desenha as duas séries como
linha é comportamento do markup interno dele. O harness de render usa **stub** gerado do espelho e
não reproduz esse markup; o `dist/index.d.ts` do SDK, que responderia, não existe neste ambiente
(GitHub Packages privado, 401). **Quem confirma é o autor, na instância intermediária (Pinguim)** —
mesma sessão em que ele pode fechar a #264. Por isso o PR **não** declara `Closes #595`.

Validação: `bash scripts/validar-frontend.sh` verde (847 testes, 56 casos de render). Sem migração —
`versao` não bumpa.
## #581 · R$ sem centavos no card de KPI — a única exceção declarada ao C7 (2026-08-28)

Item 4 da leva Avançado da Rodada 10. Pedido do autor, literal: "Ajustar valores em R$ nos
urbi-kpis para não terem casas decimais e quando % para ter uma casa decimal". **Não é bug — é
decisão do autor que abre exceção a um contrato vigente**, e o app estava integralmente conforme ao
C7 antes deste PR (a #449/#281 fecharam justamente essa unificação). Por isso a exceção entra
redigida no `CLAUDE.md` § Contratos inegociáveis, em `docs/viabilidade/formulas.md`
§ Precisão de resultado e na linha C7 do anexo A de `padrao-incorporacao.md` **no mesmo diff** —
senão o próximo revisor acusa o diff como violação do C7, com razão, e o conserto seguinte reverte
o que o autor pediu.

**A metade "%" do pedido já estava atendida e o que faltava era travar.** `fmtPct` é 1 casa com
mínimo e máximo e é o que todo card de percentual chama; `fmtPctEntrada` (2 casas, valor DIGITADO)
tem 3 call sites, nenhum deles card — um banner em `tela-premissas.ts` e duas células `<td>` em
`tela-fluxo-receitas.ts`.

**A metade "R$" é a que mudou.** Função nova `fmtR$Kpi` (`frontend/viab-format.ts`), com
`minimumFractionDigits` E `maximumFractionDigits` em 0 — os dois, pelo mesmo motivo que a #492 fixou
os dois em `fmtR$`: só o máximo entregaria "até 0 casas". **Função própria, não um segundo parâmetro
de `fmtR$`:** parâmetro opcional espalharia a exceção por um argumento que qualquer chamador passa
por engano, que é a classe de defeito que a #449 apagou. Símbolo próprio torna a exceção greppável.

28 call sites, nas 6 telas do inventário da issue: `tela-resumo.ts` (4), `fluxo-tabela.ts` (7, os
`div.kpi-card` monetários de `kpisFluxo`), `tela-cenarios.ts` (1), `tela-graficos.ts` (1),
`tela-premissas.ts` (2 — VGV no ramo Loteamento e Preço médio/unid. no ramo Incorporação, que é a
paridade do critério 8) e `tela-funding.ts` (13 — os `.ind-card` da Visão do investidor mais o
resumo de Financiamento à produção).

**Fora do escopo, por decisão registrada:** o `title` do card "VGV Vendável" (`fluxo-tabela.ts`),
que é uma LISTA de 6 grandezas de detalhe e não a figura do card; e os cards de comparação de
`tela-analise-mercado.ts`, que publicam R$/m² — derivada não monetária, fora do C7, e ausente do
inventário da issue.

**A trava é `frontend/kpi-casas-decimais.test.ts`, e ela lê o FONTE de propósito.** O que a issue
pede é propriedade do INVENTÁRIO (a exceção em todos os cards e em nenhum outro lugar), e isso é
fiação — a classe de defeito nº 1 do `CLAUDE.md`: apagar a chamada no componente deixa a suíte
inteira verde. A lista fecha nos dois sentidos por CONTAGEM EXATA (a menos = card voltou a exibir
centavos; a mais = a exceção vazou), com o motivo escrito por entrada, mais três zeros: `exportar.ts`,
`tela-proforma.ts`, `tela-fluxo-custos.ts`, `tela-fluxo-receitas.ts`, `tela-fluxo-ver.ts` e
`tela-dashboard.ts` não podem conhecer `fmtR$Kpi`, e em `viab-format.ts` a contagem esperada é 1 — a
declaração —, porque 2 significaria que `celula` passou a chamá-la e a exceção entraria em toda
célula de tabela e em todo CSV/PDF.

Vale para estudos existentes: mudança só de apresentação, nada persistido muda, sem migração —
O critério 8 (paridade) ganhou asserção de VALOR além da de inventário: um estudo de Loteamento e
um de Incorporação passam por `calcularProforma`, e o mesmo número sai do card sem centavos e da
tabela com centavos — é o que prova que o arredondamento é de exibição, não de dado.

`versao` não bumpa. Validação: `bash scripts/validar-frontend.sh` verde (850 testes, 56 casos de
render).
## Notação de sinal da Proforma unificada entre tela, CSV e PDF (2026-08-28)

Registro dos PRs 617/618 — achado 10 da auditoria #574, sem issue própria. **Decisão do autor
(2026-08-28), verbatim:** *"se for fácil, implemente isso. Se não, anote e aguarde nova versão"*.
**Veredito: fácil**, e o motivo está abaixo.

A tela decidia parênteses × sinal por `celulaProforma`; o CSV e o PDF formatavam com `fmtR$` **cru**.
Uma Receita operacional negativa saía `-R$ …` no arquivo e `(…)` na tela, **sobre o mesmo número**.
Junto veio um segundo desvio do mesmo eixo, que a auditoria não tinha separado: a coluna **% VGV**
da exportação usava `Math.abs` em **todas** as linhas, inclusive no Resultado — uma margem negativa
aparecia **positiva** no arquivo e negativa na tela.

**Por que era fácil, e por que quase não era.** A dificuldade real não era formatação, era a
**direção do grafo de imports**: `tela-proforma.ts` importa `exportar.ts` (pelos botões de
exportar), então a exportação não podia importar a notação da tela sem fechar um **ciclo de
módulos**. A saída já estava escrita no próprio repositório — `avisoPermutaCapada` mora em
`exportar.ts` exatamente por isso, com o motivo comentado ao lado. `ehLinhaReceitaOuResultado` e
`celulaProforma` **mudaram para `exportar.ts`** e a tela as **reexporta**, então nada que as
importava de lá precisou mudar. Sem esse precedente, o caminho seria criar um módulo novo e mover
mais de cem linhas — e aí a resposta teria sido "anote e aguarde".

**Como ficou.** `LinhaPf` (exportação) passou a carregar `tipo`/`natureza` — os MESMOS campos da
`Linha` da tela, porque são eles que decidem a notação —, e as duas colunas monetárias saem por
`celulaProforma`. A coluna % VGV saiu por `pctVgvProforma`, com a regra da tela (sinal no
Resultado, magnitude nas demais). O símbolo **"R$" saiu das células** do PDF: o cabeçalho da coluna
já o informa, e é o que a tela sempre fez. Os KPIs do topo do PDF mantêm o símbolo — ali não há
cabeçalho que o diga.

**A defesa contra a divergência voltar não compara com um formato escrito à mão.** O teste de
paridade (`frontend/proforma-ordem-linhas.test.ts`) confronta os **dois lados entre si**, célula a
célula, em **quatro** fixtures — mais a classificação `tipo`/`natureza` linha a linha. Comparar
contra uma constante deixaria passar exatamente o defeito que se quer barrar, porque a constante
teria de ser copiada de um dos dois lados.

> **O quarto fixture existe por uma medição, não por simetria.** Os três primeiros (Incorporação
> com e sem permuta, Loteamento) fecham **no azul**, e num estudo lucrativo `Math.abs(v)` é a
> **identidade** — a asserção de % VGV passava sem nunca exercer a única linha em que o sinal
> importa. Medido: com `pctVgvProforma` revertida para `Math.abs` em todas as linhas, os três
> continuavam **verdes**; só o teste direto de notação acusava. Entrou então `INC_DEFICITARIO`
> (terreno de R$ 40M contra VGV de R$ 26,4M), e com ele a mesma mutação passou a derrubar também a
> paridade. A sentinela `notação: o fixture deficitário É deficitário` guarda essa propriedade: se
> um ajuste futuro devolver o estudo ao azul, ela fica vermelha em vez de os dois casos voltarem a
> passar por vacuidade.
>
> É a classe 1 do `CLAUDE.md` com uma volta a mais — o teste **chamava** a função certa, com o
> argumento certo, e ainda assim não media nada: o **fixture** é que não continha o caso.

**Verificação.** `scripts/validar-frontend.sh` verde nas 8 etapas: **856** testes de lógica pura
(baseline da `main` em `c82239e`, medido trocando os dois arquivos de teste pelos da `main`: **842**)
e **56** casos de render. Sem caso de render novo porque **a tela não muda** — a mudança é do
arquivo exportado, que o harness não desenha; quem cobre a tela são os casos
`proforma-deficitaria` que já existiam.

Mutações, todas com **controle verde antes e depois** (29 testes nos dois arquivos): CSV de volta
ao `fmtR$` cru → **2 vermelhos**; PDF de volta → **2**; % VGV de volta ao `Math.abs` → **2**;
"Receita líquida" perder `natureza: 'receita'` → **5**; "Resultado" perder `tipo: 'resultado'` →
**6**.

O merge da `main` também deslocou `_renderKpis` em `tela-proforma.ts` (a saída das duas funções
encurtou o arquivo em 13 linhas), e o `guard-enderecos-doc` **reprovou** a citação
`tela-proforma.ts:477-495` em `frontend/render/casos/kpis-proforma-longos.ts` — corrigida para
`:464-482`. Duas outras citações mudaram de **arquivo**, não só de linha, e o guard não as pega
porque uma não tem número (`frontend/viab-format.ts`) e a outra o tinha errado desde antes
(`padrao-incorporacao.md`): as duas apontavam `celulaProforma` para `tela-proforma.ts`, e agora
apontam para `exportar.ts:69`.

---

## #609 · duplicar um estudo copia absolutamente tudo (2026-08-28)

Achado 2 da auditoria #574, **P1**. `POST /estudos/:id/duplicar` copiava as colunas de `estudos`,
`estudo_imoveis` e — só no Avançado — cronograma/tipologias/fases/alocações/custos/cenários.
**Nada copiava `preliminar_produtos`.** Antes da #563 o fallback dos pares legados mascarava;
depois dela a cópia nascia em **estado vazio** — sem VGV, sem Proforma, sem KPIs — carregando todas
as premissas do original.

**Decisão do autor (2026-08-28), verbatim:** *"o correto é copiar absolutamente tudo, se for
difícil fazer isso me avise"*. Então o escopo passou a ser o inventário INTEIRO das estruturas
filhas, não só o catálogo. O que a varredura achou, além do achado original:

- **`avancado_funding_operacoes` também não era copiada** (tabela viva desde a #355): um Avançado
  duplicado perdia a estrutura de capital inteira, e o fluxo alavancado da cópia nascia diferente
  do original sem aviso;
- **`permuta_tipologia_id` viajava CRU** em `avancado_linhas_custo` — a linha de permuta física da
  cópia apontava para uma **tipologia do estudo original**. Mesma classe do `fase_ancora_id` que a
  #167 já tinha consertado ao lado, e igual de silenciosa: o motor lê a tipologia alheia sem erro;
- **`analise_mercado` e `apelo_comercial`** (uma linha por estudo, dado do estudo) não eram
  copiadas.

**Como ficou.** `FILHAS_SIMPLES` (`backend/rotas/estudos.ts`) declara as filhas de remapeamento
simples com os campos que viajam em cada uma, e `montarCopiasFilhas` — função **pura**, testada —
monta as linhas. `duplicarDadosAvancado` ganhou o mapa `id antigo → id novo` das linhas de custo,
o remapeamento de `permuta_tipologia_id` e a cópia das operações de funding, com `fase_ancora_id` e
`custo_linha_ids` (lista de ids em JSON, `remapearCustoLinhaIds`) reapontados. **Nada na cópia
aponta para o original**; id sem correspondência é descartado, nunca mantido.

`CAMPOS_OPERACAO` **mudou de arquivo** (`funding.ts` → `avancado.ts`, exportada): a duplicação
precisa da mesma lista que a rota grava, e `funding.ts` já importa de `avancado.ts` — declarar lá e
importar de volta fecharia um **ciclo de módulos** por uma lista de strings.

> ⚠️ **DUAS AUSÊNCIAS ESPERAM DECISÃO DO AUTOR — é o "me avise" da decisão.**
>
> · **Arquivos** (`estudo_documentos`, `apelo_comercial_documentos`): a coluna `documento` é do tipo
> `arquivo` e o binário é do **shell**. Copiar a linha com o mesmo id deixa dois registros sobre o
> mesmo arquivo (apagar um pode levar o do outro), e duplicar o binário exige um verbo do SDK que
> **não dá para conferir nesta sessão** (pacote privado, 401). Consequência declarada: a cópia leva
> o apelo comercial sem os documentos que o geraram.
>
> · **Membros** (`estudo_membros`): é ACL, não dado do estudo — copiar concederia acesso a
> terceiros a um estudo que eles não sabem que existe, e dispara notificação. O criador da cópia já
> entra como editor.

**Verificação.** 156 testes de backend (baseline da `main`: 144 — +12), todos verdes; frontend
intocado e verde (824 + 46). Mutações: apagar o laço da rota → **1 vermelho** (e as funções puras
todas verdes — classe 1); tirar `preliminar_produtos` de `FILHAS_SIMPLES` → **2**; não copiar
funding → **1**; `permuta_tipologia_id` cru de novo → **1**; `remapearCustoLinhaIds` mantendo id
órfão → **1**.

> ⚠️ **O typecheck do backend NÃO roda nesta sessão, e o que dá para medir foi medido.** Sem o SDK
> no disco, a augmentação de `Request` não existe e todo `req.dados`/`req.contexto` vira `TS2339`:
> **208 erros na `main`, 212 nesta branch**. O delta é **+4, todos da MESMA classe** (os 4
> `req.dados!` novos) — **nenhuma classe de erro nova**. "Não deu para rodar" não é "passou": a
> validação de backend continua sendo do autor, no ambiente autenticado.
## #582 · rótulos de marco escalonados no gráfico de Fluxo de Caixa (2026-08-28)

Item 5 da leva Avançado da Rodada 10. Pedido do autor, literal: "Sobreposição de palavras no
gráfico de área em Resumo em Fluxo de Caixa Acumulado. Arrumar para nao acontecer em nenhum
campo". `graficoFluxoAcumulado` (`frontend/fluxo-graficos.ts`) não tinha NENHUMA detecção de
colisão para os rótulos de marco do cronograma (Lançamento, Início/Fim Obra), Payback e Exposição
Máx. — as quatro famílias disputavam a mesma faixa superior do SVG com `y` **constante**, e dois
marcos a poucos meses um do outro imprimiam o texto em cima um do outro. `graficoFluxoMensal` já
tinha uma tentativa (`(idx % 2) * 10`), mas só alterna DOIS níveis por paridade de índice — três
marcos próximos ainda colidem dois a dois na mesma paridade, e ela nunca soube da existência do
Payback nem da Exposição Máx.

**Como ficou.** Função pura nova, `resolverColisoesRotulos` (`frontend/fluxo-graficos.ts`):
recebe uma lista de rótulos `{x, y, texto, cor}`, ordena por `x` (desempate por `y`, depois por
`texto` — sem isso o resultado dependia da ORDEM de entrada para itens com `x`/`y` idênticos, o
caso extremo de três marcos no mesmo mês) e escalona verticalmente quem colidiria com um rótulo já
posicionado, com uma estimativa de largura de glifo deliberadamente generosa (a decisão real de
pixel é do Chromium, medida pelo harness). `graficoFluxoAcumulado` agora resolve marcos + Payback +
Exposição Máx. no MESMO pool — é o que impede um marco de colidir com o Payback, não só com outro
marco; `graficoFluxoMensal` trocou o `(idx % 2) * 10` pela mesma função. As linhas verticais
tracejadas (marco/Payback) e o círculo da Exposição Máx. continuam na posição original — só o
TEXTO escalona.

**`frontend/exportar.ts` (a versão do PDF) foi conferida e NÃO precisou de mudança:**
`svgFluxoMensal`/`svgFluxoAcumulado` nunca desenharam rótulo de marco nenhum (só barras/linha +
eixo de meses + o texto de Payback, isolado verticalmente do eixo) — o defeito deste issue não
existe ali. Vale para estudos existentes: mudança só de apresentação, nada persistido muda, sem
migração — `versao` não bumpa.

**Verificação por render, camada nova.** `scripts/render-check.mjs` ganhou a lente
`sobreposicaoTexto`: compara só `<text>` × `<text>` por `getBoundingClientRect`, complementar à
`sobreposicao` de "caixas pintadas" que já existia (e que exclui toda forma de SVG de propósito —
path cruza text por projeto). Caso novo `frontend/render/casos/marcos-fluxo-colados.ts` monta DUAS
instâncias de `viab-tela-resumo` — cronograma de Incorporação com Lançamento/Início Obra a exatos 2
meses (o limite do critério 1) e cronograma de Loteamento com os TRÊS marcos no mesmo mês (o
extremo do critério 2); `marcos()` lê `EventoCrono` sem ramificar por `tipo_empreendimento`, então
as duas instâncias provam paridade por construção.

**Mutação medida:** 8 testes de lógica pura novos (`frontend/fluxo-graficos.test.ts`) cobrem a
função isolada; apagar a chamada de `resolverColisoesRotulos` nos dois gráficos (voltando ao `y`
constante / `(idx % 2) * 10` originais) deixa a lógica pura 832/832 verde — a função continua
correta, só não é chamada — e o caso de render vermelho de verdade: **24 sobreposições de texto
medidas pelo Chromium real** (8 por largura × 3 larguras). É a classe 1 do CLAUDE.md (o defeito
mora na fiação) de novo.

---

## #611 · eficiência e ROI sem cor quando a grandeza não é medida (2026-08-28)

Achado 5 da auditoria #574. A #571 tornou `margemLiquidaPct`/`custoObrasVgvPct`/
`receitaLiquidaSobreVgvPct` `number | null`; **`eficienciaPct` e `roiPct` ficaram de fora** e
continuam caindo em `0`. `eficienciaPct` é o indicador exclusivo do Loteamento: sem área de gleba o
Resumo mostrava `Vendável / gleba = 0,0%` **pintado de vermelho** por `varianteFaixa`, um falso
alarme de benchmark estourado sobre grandeza que ninguém mediu — ao lado de uma margem que já
mostrava "—".

**Decisão do autor (2026-08-28), verbatim:** *"por enquanto deixe sem cor então"*. Só a COR sai
nesta entrega; **o resto da issue continua pendente**, e o PR usa `Sem-fechamento: #611` em vez de
`Closes` — os critérios 1, 2 e 3 pedem `number | null` no motor, `fmtPctOuIndef` nos consumidores e
o "—" no Painel e no PDF, e nada disso foi feito.

**Como ficou.** O motor ganhou duas flags, `eficienciaMedida` e `roiMedido`, **nomeadas ao lado da
própria divisão** e reusadas por ela — assim o predicado ("há denominador") e a conta não podem
divergir. Dois helpers exportados, `eficienciaParaFaixa`/`roiParaFaixa`, devolvem `null` quando a
grandeza não foi medida, e as duas pontas que colorem passaram a chamá-los:
Premissas → Produtos (`varianteFaixa`) e o medidor de ROI da aba Gráficos (`montarMedidor`). As
duas funções já eram null-safes desde a #571 — o conserto é passar o `null`, não mexer nas faixas.

**O valor exibido NÃO muda**, e a separação é deliberada: a tela continua imprimindo `0,0%`. O que
passou a existir é a distinção entre *quanto* o indicador vale (sempre `number`) e se há base para
*julgá-lo*.

**Verificação.** 830 testes de lógica pura (baseline da `main`: 824) e 48 casos de render (baseline:
46), todos verdes. Mutações: reverter a fiação de Premissas → lógica pura **830/830 VERDE**, render
**2/2 VERMELHO** (`achou 5` dos 6 KPIs sem cor); reverter a fiação do medidor de ROI → **1
vermelho**; apagar as flags do objeto devolvido → `TS2739`; fazer a flag mentir
(`eficienciaMedida = true`) → **2 vermelhos**.

> ⚠️ **O caso de render nasceu VERDE sob mutação, e a causa vale registrar.** `viab-tela-premissas`
> tem `estudo` como `@property`: atribuí-lo dispara `_init()`, que refaz o fetch e **sobrescreve**
> `this.benchmarks` com `bm?.dados || []`. O benchmark posto por `forcarEstado` sobrevivia só até o
> `Promise.all` resolver; depois dele `varianteFaixa` não achava medidor e devolvia `''` com e sem o
> conserto. Os outros casos de `viab-tela-premissas` não tropeçam nisso porque declaram
> `benchmarks: []` — o mesmo valor que o fetch devolve. O caso agora **stuba `urbiVerso.api`** e
> espera um segundo ciclo de render. É a segunda vez nesta leva que uma mutação verde revelou teste
> medindo o ponto errado, e a forma é a mesma: o fixture deixava de fornecer a condição que o
> defeito precisa para aparecer.

**Fica pendente, e está dito no PR:** o padrão `number | null` da #571 para os dois indicadores; o
"—" em `frontend/exportar.ts` (PDF) e na coluna ROI de `frontend/tela-dashboard.ts`; e o ROI do
**Avançado** em `frontend/tela-resumo.ts`, que tem a mesma classe de defeito noutra grandeza e por
**dois mecanismos**: o KPI é colorido por sinal (`custoTotal > 0 ? … : 0`, `roiPct >= 0` → fica
**verde** quando não medido), e o MESMO `roiPct` alimenta o medidor de benchmark
(`resolverIndicadoresBenchmark`/`montarMedidor`), que sem custo medido desenha o ponteiro em 0 na
banda **vermelha** — o mecanismo idêntico ao que este conserto apaga em `tela-graficos.ts`. Não
tocado por ser fora do escopo da decisão (grandeza do Avançado; a #611 é do motor Preliminar).
## #579 · o VALOR do KPI para de saltar da caixa, nas 9 telas do inventário (2026-08-28)

Item A10-03 da leva Avançado (2026-08-26), rodada 10 — o defeito IRMÃO da #488: aquela consertou a
CAIXA transbordando a TRACK (`width` imposto de fora a um `urbi-kpi`); esta conserta o VALOR
transbordando a CAIXA (`R$ 171.448.400,00`, 9 dígitos, não cabe na track). Retomada de um WIP
parcial e não validado (commit `427fced`) — o WIP já cobria 7 das 9 linhas do inventário da issue
(as duas de Cenários — o `urbi-kpi` avulso de "Resultado após custo financeiro" e os 9
`.kpi-card` do Fluxo de Caixa — somam UM conserto só, `fluxo-tabela.ts`, contado como 1 lugar na
tabela abaixo); esta sessão completou as **2 linhas que faltavam, as duas do Preliminar**
(**Proforma** e **Premissas**) e consertou um bug de fiação no caso de render de Funding que fazia
o teste montar um elemento inexistente.

**Os 9 lugares, o conserto e o `arquivo:linha` de cada `.kpis`/grade:**

| Onde | Track antes → depois | `arquivo:linha` |
|---|---|---|
| Resumo (Avançado) | `minmax(180px,1fr)` → `minmax(230px,1fr)` | `frontend/tela-resumo.ts:81` |
| Proforma (Preliminar) | `minmax(180px,220px)` → `minmax(230px,260px)` | `frontend/tela-proforma.ts:241` |
| Premissas (Preliminar) — 3 grades (Resumo/aproveitamento #569/área alocada #573) | `minmax(180px,1fr)` → `minmax(230px,1fr)` | `frontend/tela-premissas.ts:359` |
| Fluxo de Caixa / Cenários — `.kpi-card` | `minmax(180px,1fr)` → `minmax(210px,1fr)` + `overflow-wrap`/`word-break` em `.valor` | `frontend/fluxo-tabela.ts:64,97-98` |
| Apelo Comercial | `minmax(170px,1fr)` → `minmax(210px,1fr)` | `frontend/tela-apelo.ts:34` |
| Funding — `.ind-card` | `overflow-wrap`/`word-break` em `.val` (track ficou em 150px, não mudou) | `frontend/tela-funding.ts:182-183` |
| Análise de mercado — `.comp` | `min-width:0`+`overflow-wrap`/`word-break` em `.comp-linha .val` | `frontend/tela-analise-mercado.ts:110` |
| Gráficos — "Resultado" | sem conserto — a track (`minmax(300px,1fr)`, filho solto) já tinha folga | `frontend/tela-graficos.ts:172` |

**Prova de fiação (critério 2 e 3 da issue) — 8 casos novos/estendidos em `frontend/render/casos/`
e 8 testes `#579` em `frontend/render/*.render.test.ts`**, cada um com um valor de 9 dígitos (o
exemplo literal `R$ 171.448.400,00`, ou o equivalente do mesmo comprimento quando a célula não é
R$). Mutação MEDIDA (reverter o conserto e rodar o teste isolado), não presumida:

- **Track sozinha prova** — `kpis-resumo` (rótulo "ROI sobre custo total" estoura em 600px no
  piso antigo de 180px) e `kpis-premissas-resumo` (Preço médio/unid., escopado ao card Resumo —
  o resto da sub-aba tem transbordo de texto PRÉ-EXISTENTE, medido igual nos dois pisos de track,
  documentado e reportado em vez de assegurado).
- **Track sozinha prova, isolada** — `scores-apelo` (`urbi-kpi`, sem `overflow-wrap` possível pelo
  shadow boundary): reverter só a track a 170px reabre o defeito — o rótulo "Segurança jurídica"
  estoura em 600px.
- **`overflow-wrap` sozinho prova** — `ind-funding`: a track do `.ind` nunca mudou (fica em
  150px, `urbi-kpi` não é usado aqui, é markup próprio); apagar só o `overflow-wrap` de
  `.ind-card .val` já reabre o defeito sozinho (2 achados em 900px).
- **Redundantes entre si** — `kpis-fluxo-longos`: track E `overflow-wrap` sozinhas continuam
  verdes (uma cobre a outra); só apagar as DUAS ao mesmo tempo reabre (36 achados, 3 larguras).
  Defesa em profundidade genuína, não decoração.
- **Não fecha vermelho, documentado com o número medido** — `comp-analise-mercado` (a track de
  260px já dava folga antes do conserto: nota já deixada pelo WIP, conferida de novo aqui) e
  `kpis-proforma-longos` (a faixa da Proforma tem só 4 cards de rótulo curto e sem R$ — nem "Nº de
  unidades" em até 12 dígitos sem casas decimais, nem "Área vendável" nos mesmos 9 dígitos do
  exemplo da issue estouram o teto antigo de 220px; só ultrapassei forçando a área a 18 dígitos,
  bem além de qualquer estudo real). Track sobe mesmo assim pelo motivo estrutural que a issue cita
  nominalmente: um teto MENOR que o piso do resto do app.

**Bug de fiação achado e consertado nesta sessão:** `frontend/render/casos/ind-funding.ts` criava
`document.createElement('viab-tela-funding')` — tag que não existe (o componente real é
`@customElement('viab-funding')`, `frontend/tela-funding.ts:108`). Um elemento não-registrado não
tem shadow DOM: o caso "montava" um nó vazio (1 nó, 0 visíveis), e o harness reprovava por
`exigir` não satisfeito — nunca chegou a medir nada. Corrigido para `viab-funding`; o
`aceitaNaoReproduzido` do caso também precisou ser recalibrado (a montagem real, ao contrário do
elemento vazio, renderiza o banner regulatório §17, o checkbox "Distribuir aporte" e o select
"Mês do aporte" — nenhum dos três estava declarado — e não usa `urbi-badge.cor`/os 4
`urbi-botao` de edição, que o WIP tinha declarado sem uso real).

**Endereços `arquivo:linha` reconciliados** (3 citações que a `main` andando desde o WIP tinha
deslocado — `frontend/premissas-conversao.ts`, `frontend/render/casos/ind-funding.ts`,
`frontend/render/casos/comp-analise-mercado.ts`) — achados pelo `guard-enderecos-doc` na
etapa 5/8, não à mão.

**Regras transversais da leva (autor, 2026-08-26), como se cumprem:** "vale para estudos
existentes" — é mudança só de CSS, nenhum valor persistido muda, sem migração, sem bump de
`versao`. "Paridade Loteamento↔Incorporação exceto custos" — nenhuma das 9 grades ramifica por
tipo de empreendimento; os casos de Premissas/Resumo cobrem o ramo Incorporação (o de Loteamento
usa a mesma `.kpis`, mesmo CSS, sem branch de tipo no template).

**Validação:** `bash scripts/validar-frontend.sh` verde — 824 testes de lógica + 53 casos de
render (medido no head do PR, após o merge da `main` que trouxe o PR 620 e seus casos novos),
guards 1-6 e 8 ok, typecheck ok, build ok. Sem migração → `versao` não bumpou.

**Colisão com #578 verificada:** a #578 (listagem de estudos, worktree própria) mexe em
`tela-dashboard.ts`; esta issue não toca esse arquivo — sem overlap de blocos. (#578 mergeou como
#619 enquanto esta sessão estava em andamento — ver a entrada abaixo.)
## #615 · o Loteamento não tem mais fonte legada de preço (2026-08-28)

Residual do achado 1 da auditoria #574, depois de o PR 607 (#570) resolver o caso **com** catálogo.
`estudos.preco_venda_m2` valorava a permuta física do Loteamento pela fonte legada, e o campo **não
tem entrada em tela nenhuma** — o array `PRODUTOS_LOT` que o declarava sobrevive só dentro de
`TODOS_NUM`, para o tipo numérico do Salvar — **nem `padrao` no schema**. Consequência: estudo
criado depois da reestruturação do Preliminar tinha a coluna vazia, a permuta deduzia **área** e não
deduzia **VGV**; estudo antigo, com a coluna preenchida, deduzia. Mesma premissa, resultados
diferentes, sem nada na tela dizendo por quê.

**Decisão do autor (2026-08-28), verbatim:** *"retire isso então"*. Das duas saídas que a issue
listava (dar entrada/`padrao` ao campo, ou declarar a permuta indefinida com aviso), o autor
escolheu uma terceira: retirar o caminho.

**Como ficou.** `precoLot` deixou de existir; `precoR`/`precoNR` são `0` no Loteamento e seguem
legados só na Incorporação. `precoMedioM2` perdeu o ramo `lot` — as duas famílias usam agora
`vgv / areaVendavelLiquida`, e com isso o memo `valorPermutaFisica` e a dedução do VGV passam a
falar o mesmo número (critério 4). `precoSugeridoM2` parou de escrever o campo no override do
Loteamento, que virava movimento de um valor que ninguém lê.

**O campo saiu do `ProformaInput`, e não só do cálculo** — é a defesa que faz a remoção durar:
voltar a lê-lo no motor é `TS2339`, não uma linha que passa na revisão. A coluna continua no
`schema.json` (removê-la é mudança de schema, logo outro escopo) e continua chegando no payload,
inerte.

**Por que zero aqui não é "dedução zerada em silêncio"** (o que o critério 1 proíbe): sem catálogo
efetivo o estudo não tem receita modelada, e desde a #563 a Proforma inteira é estado vazio — sem
VGV, sem tabela e sem o KPI de área permutada ao lado. É a mesma filosofia, no eixo do preço: sem
fonte visível, nenhum número-fantasma. A consequência que sobra — **`permutaCapada` inalcançável
pela fonte legada do Loteamento, por construção** — está **declarada** em
`docs/viabilidade/formulas.md`, que é a saída que o critério 3 oferece.

**Verificação.** 818 testes de lógica pura (baseline da `main`: 815), 42 casos de render, todos
verdes. Mutações medidas: voltar a ler o campo no motor → `TS2339`; restaurar `precoLot` em
`precoR` → **2 vermelhos**; restaurar o ramo `lot` de `precoMedioM2` → **3 vermelhos**.

> ⚠️ **A primeira rodada de mutação deste PR saiu VERDE, e o erro era do teste, não do motor.**
> Restaurar `precoLot` não movia nada porque os casos novos herdavam o fixture `LOT` **sem** a
> coluna legada e **sem permuta física**: `precoLot` dava zero por ausência de DADO, não por
> ausência de CAMINHO. Os testes passaram a injetar a coluna por `as any` — o payload real de um
> estudo antigo — **e** a permuta, que é o multiplicando sem o qual qualquer preço dá zero. É a
> lição da Rodada 9 ("medir o ponto certo") reencontrada pelo avesso: uma medição verdadeira sobre a
> pergunta errada é indistinguível de uma verificação boa.

**Fora de escopo, registrado:** a Incorporação tem a MESMA classe de defeito —
`preco_venda_m2_residencial`/`_nao_residencial` também só sobrevivem em `TODOS_NUM`, sem campo
renderizado —, e lá a fonte legada continua valendo. A assimetria é deliberada (o escopo da #615 é
o Loteamento) e precisa de decisão do autor para ser fechada.

---

## #612 · piso em zero na cascata de áreas do Loteamento (2026-08-28)

Achado 6 da auditoria #574. `calcularCascata` (`frontend/areas-cascata.ts`) subtraía **sem piso**:
deduções somando mais que a poligonal davam Área Líquida de Venda **negativa**, e dela saíam
eficiência negativa, um KPI "Área vendável" em m² negativos e — o pior — infraestrutura no modo
`R$/m²` como **custo negativo**, que reduzia o custo direto e **inflava o resultado**.

**Decisão do autor (2026-08-28), verbatim:** *"Nunca pode ser negativo, não faz sentido ser menor
que zero em nenhum caso."* Das duas alternativas que a issue colocava (piso com aviso × banner de
validação impedindo salvar), o autor escolheu a primeira — a mesma filosofia do cap do VGV da
permuta na #563: **capar e avisar**, com o número honesto na tela.

**Como ficou.** O piso é aplicado na **passada 1** de `calcularCascata`, antes de a linha entrar em
`resolvidosM2` — então é o valor cortado que as linhas seguintes e a âncora 2 enxergam, e o piso
não pode ser contornado por composição. Vale para **todas** as linhas, não só as computadas: um
negativo digitado numa editável também deixa de **inflar** a linha computada seguinte
(`base − (−500)` = `base + 500`, o mesmo defeito pelo avesso). Cada linha devolve em `deficitM2`
(campo **obrigatório** de `LinhaResolvida`) o tamanho do corte; `deficitsDaCascata` filtra pelo
limiar de meio centésimo de m², para resíduo de ponto flutuante não virar banner.

**O aviso** é `urbi-banner.aviso-area-negativa` em Premissas → Terreno & Áreas
(`_renderAvisoAreaNegativa`, `frontend/tela-premissas.ts`), a tela onde se corrige — critério 2 da
issue —, e a linha cortada ganha `tr.deficit` na tabela, para o `0,00 m²` de corte não se confundir
com o de cadastro em branco. **Rodada 1 de revisão (App do Codex + lente):** o aviso passou a ser
das DUAS cascatas — a da Incorporação tem cinco linhas editáveis, e um negativo digitado nelas
também é cortado pelo piso; e o motor (`calcularProforma`) passou a ler as áreas digitadas da
Incorporação pelo MESMO piso (`areaM2`), para tabela e cálculo nunca divergirem. O limiar de corte
virou predicado exportado (`linhaCortada`), usado pelo banner e pela linha `tr.deficit` sem
duplicação.

**Verificação.** 813 testes de lógica pura (+6) e 44 casos de render (+2), todos verdes. Mutações
medidas: apagar `Math.max(0, bruto)` → **5 vermelhos**; apagar `deficitM2` do objeto devolvido →
`TS2322` no typecheck; apagar `${this._renderAvisoAreaNegativa(linhas)}` do template → **813/813
verdes** na lógica pura e **2/2 vermelhos** no render; apagar a classe `deficit` da `<tr>` → o mesmo
placar. É a classe 1 do `CLAUDE.md` (o defeito mora na fiação) exercitada de propósito.

**Achado colateral, NÃO consertado aqui (regra R3).** Este é o primeiro caso de render de
`viab-tela-premissas` montado sobre um **Loteamento**, e ele expôs um defeito de layout que nunca
tinha ido a DOM: `div.area-seletor` (3 badges + `viab-num` de 130px) mede **251px** contra células
de **219px a 600px** e **245px a 900px** — 6 transbordos de caixa e 6 sobreposições do input sobre
a coluna "Área (m²)". A 1280px a tela é limpa. Não é regressão do diff (o piso não move largura
nenhuma) e está declarado no caso de render, com os números medidos. **Vira issue própria.**
## #578 · remover a segmentação "Meus estudos / Equipe" da listagem (2026-08-28)

Item 2 da leva Avançado da Rodada 10. Pedido do autor, literal: "Divisão em Estudos de Meus
estudos e Equipe não faz sentido. Tirar isso e deixar como estava antes, sempre mostra a tabela
com os estudos direto". Os dois chips (`frontend/tela-dashboard.ts`, `_renderEstudos`) escondiam
estudo de outro autor atrás do padrão "Meus estudos" ao abrir a aba — uma peneira só do CLIENTE por
cima do que `GET /estudos` (`backend/rotas/estudos.ts:263-282`) já filtra por membership. Saíram: o
estado `escopo`, o bloco `<urbi-chips-atalho>` e a cláusula `Number(e.autor_id) === Number(eu)` de
`_linhasFiltradas`.

**Regra transversal da leva (autor):** vale para estudo já persistido, não só novo. Como não há
coluna/campo novo envolvido (o filtro era só de apresentação, sem contraparte no schema), não há
migração nem `versao` bumpada — todo estudo antigo já volta a aparecer assim que o filtro de autor
sai, porque o backend sempre devolveu a linha; era o cliente que a escondia.

**Paridade Loteamento↔Incorporação:** a função é ortogonal a `tipo_empreendimento` — mesma tabela,
mesmo filtro para os dois tipos; teste dedicado cobre as 4 combinações de autor × tipo.

**Refatoração de testabilidade:** `_linhasFiltradas` (privado) virou wrapper de
`linhasEstudosFiltradas` (nova, pura e exportada, mesmo padrão de `resumoListagem`/`nivelExibicao`
já estabelecido pela #577) — só assim a remoção do filtro de autor fica testável sem montar o
componente Lit.

**Prova de mutação, controle antes (`frontend/tela-dashboard.test.ts`, 27 testes no arquivo — 8 do
#578 — todos verdes no controle):**

- **Mutação 1 (regra de negócio volta):** reintroduzida a cláusula de autor dentro da função pura
  (parâmetros extras com default, para não quebrar a assinatura da chamada). Resultado medido:
  **20 pass / 7 fail** — os 6 testes de comportamento de `linhasEstudosFiltradas` (segmentação,
  regra transversal, tipo, status, arquivado, paridade) mais 1 acerto incidental do teste de fonte
  (a string `escopo` reapareceu no arquivo pela própria mutação).
- **Mutação 2 (só a FIAÇÃO regride — classe 1 do CLAUDE.md, "o defeito mora na fiação, não no
  cálculo"):** o chip `<urbi-chips-atalho>` com "Meus estudos"/"Equipe" volta ao template, mas
  **sem** tocar `linhasEstudosFiltradas` nem `_linhasFiltradas` (classe UI pura, indistinguível de
  código morto para quem só olha o motor). Resultado medido: **26 pass / 1 fail** — os 6 testes de
  comportamento continuam verdes (a função pura nunca mudou), e só o teste de leitura de fonte
  (`FONTE_DASHBOARD.includes('chips-atalho'/'Meus estudos')`) acusa. Prova que a suíte de função
  pura sozinha NÃO pegaria essa classe de regressão — motivo de ter incluído o teste de fonte
  (técnica de `tela-graficos.test.ts`, comentários removidos antes do `includes`).

Depois de cada mutação, arquivo restaurado do backup (`cp`) e conferido `diff -q` antes de seguir —
controle final: **815 testes de lógica pura + 42 casos de render, 0 falhas**
(`bash scripts/validar-frontend.sh`).

**Caso de render:** não entregue, mesmo motivo estrutural da #577 (critério 5 dela) —
`urbi-tabela`/`urbi-chips-atalho` recebem `colunas`/`linhas`/`opções` por *binding de propriedade*
(`so_propriedade: true`, sem atributo), e o harness de render filtra fora qualquer prop sem
atributo antes de montar o stub (`scripts/render-check.mjs:294`). Como este PR REMOVE conteúdo em
vez de adicionar, um caso de render não teria seletor novo para exigir de qualquer forma — a prova
de "o chip sumiu" é a leitura de fonte acima, não render.

## #574 · auditoria do Preliminar de Loteamento (2026-08-28)

Item 9 da lista de bugs da Rodada 10 — 37 conferências tela a tela e fórmula a fórmula contra
`docs/viabilidade/formulas.md`, com evidência `arquivo:linha` por linha conferida em
`docs/rodada-10/relatorio-574-loteamento.md`. Veredito: **o motor do Loteamento está correto
linha a linha**; o que a auditoria achou é superfície de verificação menor que a da Incorporação
(zero casos de render de Loteamento até este PR) e 11 achados: 2 P1, 5 P2, 2 P3 e 2 registros.

**Consertado no próprio PR:** a pizza "Alocação de áreas da gleba" (`tela-graficos.ts`, ramo
`lot`) lia os 7 campos de "% da gleba" **aposentados pela migração `020`** — estudo novo mostrava
uma fatia só ("gleba 100% vendável"), estudo migrado mostrava a composição congelada de antes da
migração. Agora a composição sai da mesma cascata que Premissas edita, via `itensAlocacaoGleba`
(`areas-cascata.ts`, com `areaTerrenoM2` obrigatório — mutação vira `TS2554`). Junto: a spec de
área do Loteamento em `formulas.md` descrevia a fórmula revogada pela `020` (corrigida) e nasceu
o primeiro caso de render de Loteamento (`alocacao-areas-loteamento`).

**Destinos dos demais achados:** 1 → entregue no PR 607 (#570) com residual na #615; 2 → #609
(duplicar não copia produtos, P1); 3 → #610 (Cenários sem estado vazio); 5 → #611 (eficienciaPct/
roiPct em 0,0% vermelho); 6 → #612 (ALV negativa, exige decisão); 7 → entregue no PR 617 (#572);
8 → #613 (benchmark de eficiência sem medidor); 10 → registro (sinal na exportação, decisão do
autor). A #574 fica aberta de propósito: o critério 3 dela (encerramento da Rodada 10 no mesmo
diff) pertence ao último PR da rodada, com a leva Avançado ainda em execução.

## #572 · ordem das linhas de permuta unificada entre tela e exportação (2026-08-27)

Item 8 da lista de bugs da Rodada 10. Diagnóstico: a tela mostrava "Receita bruta (VGV)" ANTES do
bloco de permuta física ("VGV sem permuta física" + as duas deduções), enquanto a exportação
(CSV/PDF, `frontend/exportar.ts`) já mostrava o bloco de permuta ANTES — lida de cima para baixo,
só a ordem da exportação fecha a identidade real: `VGV sem permuta física − permuta física (R+NR) =
Receita bruta (VGV)`.

**Conserto: a tela passou a seguir a ordem que a exportação já usava** (a exportação não mudou de
ordem — só ganhou o rótulo do achado 7, abaixo). `_linhas` (privado, `frontend/tela-proforma.ts`)
virou uma função pura e exportada, `montarLinhasProforma`, com o bloco de permuta movido para ANTES
do push de "Receita bruta (VGV)". `linhasProformaVisiveis` (nova, exportada) aplica o mesmo filtro
`soLot`/`soInc`/`ocultarSeZero` que `linhasProforma` (exportar.ts) já aplicava internamente —
extraído para não reimplementar o predicado numa terceira cópia; `_renderTabela` chama as duas.

**Nota da auditoria #574, achado 7 — resolvido junto (dentro do escopo desta issue):** a exportação
usava sempre "(-) Permuta física residencial", inclusive no Loteamento, onde a tela já usa
"(-) Permuta física" (sem "residencial") desde a #570. `linhasProforma` (exportar.ts:81-84) ganhou o
mesmo `lot ? … : …` que a tela já tinha — não é rótulo novo, é a exportação parar de divergir.

**Achado 10 da mesma auditoria (notação de sinal da #567 não alcança CSV/PDF, `fmtR$` cru em
`frontend/exportar.ts:137,163`) FICOU DE FORA desta issue** — é consistência de FORMATAÇÃO/sinal, não de
ORDEM, os 4 critérios de aceite da #572 não cobrem isso, e é uma mudança de superfície maior
(toda célula monetária das duas exportações, não só o bloco de permuta). Registrado como
`Sem-fechamento: #574 <achado 10, formatação de sinal fmtR$ cru na exportação — fora do escopo de
ordem da #572>` no corpo do PR; o autor decide se vira issue própria.

**Testes** (`frontend/proforma-ordem-linhas.test.ts`, novo): paridade estrutural tela×exportação
(Incorporação com/sem permuta, Loteamento com permuta) por `assert.deepEqual` da lista de rótulos;
um teste de ORDEM explícito (índice de "VGV sem permuta física" < índice de "Receita bruta (VGV)",
nos dois lados) que é o que pega mutação de reordenação sem depender de mais nada mudar; e a cadeia
aritmética (VGV sem permuta → Receita bruta → Receita líquida → Receita operacional → Resultado)
lida **das próprias linhas** (por rótulo), nos dois lados — não dos campos brutos de `Proforma`.
Mutação verificada manualmente (reverter a ordem em `montarLinhasProforma`): 3 dos 7 testes novos
caem para vermelho (as 2 paridades estruturais com permuta e o teste de índice); os 4 verdes são
os 2 de identidade aritmética (lookup por rótulo, indiferentes a posição), a paridade da fixture
sem permuta (a mutação não a alcança) e o "só filtra, não reordena" — confirma que o teste de
índice é o que prova a fiação da ordem especificamente.
## #573 · indicador de área privativa alocada — produtos × Terreno & Áreas (2026-08-27)

Item 6 da lista de bugs da Rodada 10, aba Produtos. `frontend/proforma.ts` ganha 3 campos
derivados, sempre null-safe: `areaProdutosAlocada` (Σ área média × unidades do catálogo EFETIVO,
Residencial + Não Residencial somados — a mesma soma independente de bucket que
`resumoCatalogoProdutos` usa), `diferencaAreaAlocada` (`alocada − registrada`, SEMPRE definida —
é subtração, não razão) e `pctAreaAlocada` (`null` sem área registrada, nunca "0%" falso — mesmo
padrão de `pctAproveitamentoCoef`, #569). "Registrada" é `areaPrivativa`, a mesma grandeza que o
teto de aproveitamento já usa como "usada" (ALV da cascata no Loteamento; soma das 4 parcelas PVT
na Incorporação) — nenhum campo novo no schema.

`frontend/tela-premissas.ts:_renderAreaAlocada` desenha 3 `urbi-kpi` (alocada / registrada /
diferença) logo abaixo da tabela de Produtos — o KPI de área alocada carrega junto o percentual
(`pctAreaAlocada`) quando há denominador, para o campo derivado ter consumidor de UI (achado da
revisão do PR 616) — com `variante` ecoando o sinal da diferença — em
branco quando tudo alocado, `alerta` quando sobra por alocar, `erro` quando o catálogo excede — e
um `urbi-banner` condicional nos dois estados não neutros. Some da tela só quando os dois lados
estão em zero (estudo recém-criado, nada para comparar ainda); qualquer outro caso — inclusive só
um lado preenchido — desenha.

**Adaptação Loteamento (decisão desta issue, não do corpo original — ele não distinguia os dois
tipos).** A soma R+NR é agnóstica a quantas categorias existem por construção, então nenhum ramo
`lot` foi necessário no motor: o catálogo do Loteamento (bucket único residencial desde o PR 607)
soma do mesmo jeito. Na tela, o rótulo da área registrada ficou genérico ("Área registrada em
Terreno & Áreas", não "privativa de venda") porque o termo "privativa" é da Incorporação — o
Loteamento chama a mesma grandeza de ALV/área vendável. O indicador aparece nos dois tipos.

**Prova de mutação.** Apagar a chamada de `_renderAreaAlocada()` no template: os 3 `urbi-kpi` e o
`urbi-banner` somem do DOM — o caso de render novo (`area-alocada-excedente`) vira vermelho por
seletor ausente, e o caso `catalogo-produtos-tipo` (#565, cujo fixture também fecha em excesso
desde este PR) vira vermelho por "declaração ociosa em `aceitaNaoReproduzido`" — a mesma classe de
prova que `aproveitamento-coeficiente-excedido` usa para o indicador irmão (#569). Nenhum teste de
lógica pura vê o DOM, então a suíte pura sozinha ficaria toda verde com a chamada apagada.

Testes de lógica pura em `frontend/proforma.test.ts` (`#573: ...`): alocada == registrada
(diferença zero, 100%), excesso (diferença positiva), sobra (diferença negativa), sem NADA
registrado (percentual `null`, diferença ainda definida), catálogo e registro ambos zerados
(diferença zero, percentual `null`), e o caso Loteamento (ALV × catálogo bucket único).

**Efeito colateral em teste existente.** O fixture do caso de render `catalogo-produtos-tipo`
(#565) aloca 7.160 m² contra 4.960 m² registrados no `ESTUDO` base — excesso não intencional pelo
próprio propósito daquele caso, mas real: o `urbi-banner.aviso-area-alocada` passou a aparecer ali
também, e a lista `aceitaNaoReproduzido` ganhou `urbi-banner.variante` para não falsear o veredito.

## #577 · A listagem de Estudos mostra Preliminar/Avançado (2026-08-27)

Item 1 da leva Avançado da Rodada 10. A tabela do Painel já **sabia** o `nivel_analise` de cada
linha — usava para escolher a fórmula de VGV/Margem (`numeroTitulo`, `frontend/tela-dashboard.ts`)
— mas só expunha isso via `title` (tooltip nativo), invisível sem passar o mouse. Coluna nova
"Nível" entre `status` e `area_terreno`, badge `Preliminar`/`Avançado` (mesmo padrão de badge da
coluna `status`), sem `largura` fixa — segue o mesmo auto-dimensionamento das outras colunas de
badge/texto da tabela (só `imagem` fixa largura, por ser miniatura quadrada).

**Critério 2 (ambiguidade de nome) — decisão tomada, não deixada em aberto:** a issue propunha duas
saídas e pedia confirmação do autor; escolhi a proposta principal dela mesma, por ser a menos
invasiva e a que o próprio diagnóstico já defendia — coluna nova = "Nível", filtro existente
(que filtra `tipo_empreendimento`, não `nivel_analise`) renomeado de "Tipo de estudo" para "Tipo de
empreendimento" (`frontend/tela-dashboard.ts`, `_renderEstudos`). Os dois deixam de ser homônimos.

**Critério 3 (estudos existentes):** sem migração — `nivel_analise` já tem `padrao: "preliminar"`
no schema, e uma linha antiga sem o campo explícito lê "Preliminar" pela nova função pura exportada
`nivelExibicao(l)`, o mesmo default que `resumoListagem` já assumia para escolher o motor. `versao`
do manifesto **não bumpa** (sem migração, como a issue previa).

**Critério 4 (paridade):** a coluna é sobre `nivel_analise`, ortogonal a `tipo_empreendimento` — é
a MESMA `_colunas()`/tabela para Loteamento e Incorporação, então as 4 combinações resolvem pela
mesma função. Teste dedicado cobre as 4 (`frontend/tela-dashboard.test.ts`).

**Critério 5 (render case) — declarado, não entregue, com motivo estrutural:** `urbi-tabela` recebe
`colunas`/`linhas` por *binding de propriedade* (`so_propriedade: true`, sem atributo —
`docs/ui-urbiverso/primitivos.json`); o harness de render só desenha texto para props `rotulo`/
`valor` (`scripts/render-check.mjs:216`) e filtra fora qualquer prop sem atributo antes mesmo de
gerar o stub (`:294`, `p.props.filter((x) => x.atributo)`). Um caso de render aqui montaria um
`<urbi-tabela>` de caixa vazia — não desenha nenhuma célula, badge ou coluna — provando zero sobre
overflow de largura. **Nenhum caso hoje exercita `urbi-tabela`** (`tabela-fluxo.ts` mede
`viab-fluxo-ver`, que usa `<table>` HTML crua, não o primitivo); criar esse suporte no harness é
mudança de infraestrutura de teste, fora do escopo de uma coluna nova (R3). Mitigação: sem
`largura` fixa (mesmo padrão das outras colunas de texto/badge da tabela — nenhuma delas tem caso
de render hoje).

**Prova de mutação, nos dois sentidos:**
- Lógica: invertendo o `? :` de `nivelExibicao`, **6 dos 19 testes de `tela-dashboard.test.ts`**
  ficam vermelhos.
- Fiação: apagando o bloco da coluna nova dentro de `_colunas()` (privado, só alcançável com o
  componente montado em DOM — que os testes deste arquivo, por convenção do próprio arquivo
  (`resumoListagem` já é assim), nunca fazem), a suíte inteira continua com os **19 verdes** — é a
  classe 1 de defeito que o `CLAUDE.md` nomeia, e a defesa aqui não existe além da revisão visual do
  diff (2 linhas de mudança, adjacentes ao ponto testado): a issue #577 não cria nenhum mecanismo
  novo de wiring que caiba num parâmetro obrigatório, e o caso de render que pegaria isso não
  fecha, pelo motivo do critério 5.

`bash scripts/validar-frontend.sh` verde (controle e final). Sem migração, sem toque em backend —
`validar-backend.sh` não roda. `frontend/proforma.ts`, `tela-proforma.ts`, `tela-premissas.ts` e
`exportar.ts` (fila de merges do Preliminar) não foram tocados — nenhum critério desta issue
exigia.

## #597 · A corrida de carregamento em Proforma e Premissas (2026-08-27)

Achado colateral da revisão do PR 580 (#563): `tela-proforma.ts:_init()` e
`tela-premissas.ts:_init()` marcavam `_idCarregado` **antes** do `await` e gravavam
`benchmarks`/`aliquotaRet`/`produtos` sem reconferir o id ao voltar — mesma classe de defeito que
`tela-graficos.ts` teve. Navegar do estudo A para o B antes de A responder deixava a resposta
atrasada de A sobrescrever o estado de B em silêncio; em Premissas era pior, porque a tela é
editável e um Salvar em cima do estado misturado grava o catálogo errado.

Conserto: reuso de `respostaAindaVale` (`frontend/viab-imagem-principal.ts:41`), o mesmo padrão que
`tela-graficos.ts` já usa — importada, não recopiada. Guarda nos dois pontos de escrita (sucesso e
`catch`, seguindo os três pontos de `viab-imagem-principal.ts:_carregar()`) e `produtos` limpo na
troca de estudo, para o catálogo de A não continuar na tela durante o carregamento de B.

**Varredura do padrão (critério 6 da issue):** as 4 telas com `_idCarregado` no repo são
`tela-graficos.ts` (já corrigida, PR 580), `tela-financeiro.ts` (`_init()` **síncrono**, sem fetch —
sem risco de corrida) e as duas corrigidas aqui. Nenhuma outra tela usa `_idCarregado`.

**Teste da corrida** (`frontend/carregamento-corrida.test.ts`, novo): sem harness de DOM neste repo,
o teste chama `_init()` diretamente nas duas classes reais (`ViabTelaProforma` incorporação,
`ViabTelaPremissas` loteamento — um estudo de cada tipo, critério 8), com `urbiVerso.api` mockado
por promises controláveis. Resolve o estudo B primeiro, depois A com valores diferentes, e confirma
que `produtos`/`benchmarks`/`aliquotaRet` continuam os de B. Mais um par de testes por tela cobrindo
o `catch` guardado. **Prova de mutação (critério 5):** removida cada uma das 4 guardas (sucesso e
catch, nas duas telas) manualmente, uma de cada vez — as 4 mutações deixaram exatamente o teste
correspondente vermelho, suíte restaurada e reconferida verde depois. `docs/viabilidade/formulas.md`
e `frontend/premissas-conversao.ts` tiveram citações `arquivo:linha` corrigidas (deslocadas pelo
diff, acusadas pelo `guard-enderecos-doc`).

Sem mudança de schema/migração — `versao` não bumpou.

## #570 · permutas Física e Financeira sobre o total de CADA categoria (2026-08-27)

Item 3 da lista de bugs da Rodada 10, e o fim do interim que a #315 deixou aberto. Com a
classificação R/NR da #565 no lugar, `frontend/proforma.ts` passou a ler o catálogo **por
categoria** (`totaisPorTipoProdutos`, exportada e testada): VGV, área total, preço médio ponderado
(`Σ VGV ÷ Σ área`) e nº de unidades de cada `tipo`. Sobre esses totais incidem as três coisas que
antes olhavam para a fonte errada:

- **VGV** — `vgvNaoResidencial` era **0 por construção**; agora é o VGV das linhas
  `nao_residencial`, líquido da permuta física delas. `numUnidadesNaoResidencial` idem (o preço
  médio NR aparecia zerado ao lado de um VGV NR que existia).
- **Permuta física** — `% área venda` converte sobre a área do catálogo da categoria (era
  `area_pvt_*_fechada`), e os m² entregues são valorados pelo **preço médio da categoria** (era
  `preco_venda_m2_*`, campos sem tela desde a reestruturação do Preliminar).
- **Permuta financeira** — o `%` NR incidia sobre zero: campo aceitava valor e não deduzia nada.
  É o defeito nominal do item 3.

**Decisão registrada: o cap da permuta física é POR CATEGORIA.** Cada uma capa no VGV bruto da
própria categoria, sem corte proporcional entre as duas — o corte proporcional da #563 existia
porque o cap era global sobre um bucket único, e mantê-lo deixaria o excedente de uma categoria
comendo o VGV da outra, destruindo a base que a permuta financeira daquele tipo precisa. Cada VGV
é o resíduo da sua base quantizada menos a sua permuta quantizada, então as duas identidades por
categoria fecham ao centavo por construção (a invariante da #563, agora em dobro).

Consequência intencional de leitura: no modo `% área venda` o cap deixou de ser alcançável abaixo
de 100%, porque o `%` incide sobre a mesma área que dá o preço médio. O cap segue guardando o modo
m² absoluto, o canônico e o fator de sensibilidade.

**Fonte legada intacta.** Sem catálogo efetivo (`semProdutos`) nada muda: bases e preços legados
como estavam, sem fallback em nenhum dos dois sentidos — a mesma decisão da #315.

**Fiação da tela (critério 5).** `_ctxConversao` de `frontend/tela-premissas.ts` montava o ctx à
mão e lia os campos legados nas duas bases de área — a badge convertia sobre uma base e o motor
calculava com outra. A tradução virou `ctxConversaoPreliminar(p)`
(`frontend/premissas-conversao.ts`), pura, alimentada por duas saídas novas do motor
(`areaBasePermutaResidencial`/`areaBasePermutaNaoResidencial`).

`avisoPermutaCapada` (`frontend/exportar.ts`) foi reescrito: a frase dizia "a receita bruta do
catálogo é X" com X = permuta efetiva, o que só era verdade sob o cap global. Com uma categoria
capando e a outra não, X é menor que o bruto — a frase passou a dizer "a permuta considerada é X"
e a declarar a regra do cap por categoria.

**Prova de mutação.** Controle pós-reconciliação: **771/771 + 39/39 render**. As cinco medidas
abaixo são anteriores ao merge da #568, sobre o glob de então (`frontend/*.test.ts`, 729 testes) e
o controle de então (756/756 + 37/37); a sexta, do ponto de encontro, está no parágrafo acima: neutralizar a separação por categoria → **17 vermelhos**; preço da permuta de volta
ao campo legado → **10**; base de área de volta ao campo legado → **5**; cap de volta a global →
**4**. A quinta é a que só a fiação pega: reverter `_ctxConversao` para o objeto literal deixa
**728 verdes e 1 vermelho** — o teste de fonte de `frontend/premissas-conversao.test.ts`, a única
camada que enxerga "a tela parou de chamar".

**Reconciliação com a #568** (PR 606, mergeado enquanto esta branch estava aberta). Os dois PRs
reescrevem o mesmo trecho do motor, e o acordo é a ORDEM das operações:
`catalogoEfetivo` → `aplicarFatorPreco` (fator clampado em 0 **na fonte**, invariante da #563) →
`totaisPorTipoProdutos` → permutas e cap por categoria. Duas consequências, e as duas viraram
código:

1. `totaisPorTipoProdutos` **deixou de filtrar** — passou a ter o contrato de `totalProdutos`, e
   quem filtra é `calcularProforma`, uma vez, ANTES de reprecificar. Refiltrar depois faria um
   fator 0 zerar os preços, derrubar as linhas no filtro e a categoria perder suas unidades só
   naquele cenário, enquanto `numUnidades` continuaria certo.
2. `precoPermuta*` **NÃO reaplica** `fatorSens('preco')`: `precoMedioM2` sai do catálogo já
   reprecificado, e reaplicar elevaria o fator ao QUADRADO — a permuta escalaria mais rápido que a
   própria base e o cap quebraria. Pela fonte legada (`semProdutos`) o fator entra em
   `precoR`/`precoNR`, como a #568 deixou.

Um teste novo mede só a interação (`#568×#570`, cenário Bear sobre catálogo misto com permuta nas
duas categorias): os dois VGV brutos por categoria escalam pelo fator, a permuta de cada uma escala
**uma vez só**, as duas identidades de cap fecham ao centavo dentro do cenário, a proporção
permuta ÷ base não muda de cenário, e com fator 0 a contagem por categoria sobrevive. Mutação no
ponto de encontro (`porTipo` calculado sobre o catálogo SEM fator): **8 vermelhos em 744** — o
teste novo mais cinco da própria #568, que é o sinal de que as invariantes das duas issues passaram
a se sustentar na mesma linha.

**Conserto da rodada 1 de revisão (P1) — o Loteamento não tem categoria NR.** A separação nova
movia para o bucket NR o produto que alguém marcasse "Não Residencial" no grid, mas a tela de
Permutas do Loteamento só expõe os controles **residenciais** e `areaBasePermutaNaoResidencial` é
zero por construção lá: o produto saía da única base editável, a permuta física passava a
ignorá-lo e o `%` financeiro incidia só sobre o resto — dedução subestimada em silêncio. Consertado
nas **duas pontas**, para UI e motor andarem juntos: o motor normaliza o catálogo do Loteamento
para o bucket residencial antes de separar, e o grid de Produtos deixa de desenhar a coluna "Tipo"
quando o estudo é Loteamento (controle cuja escolha o cálculo ignora não pode ficar editável). O
campo continua no schema e no backend — só não é editável nem exibido ali.

As colunas do grid viraram `colunasProduto(lot)`, exportada, e dela saem `colgroup`, cabeçalho,
corpo e linha de Total — a contagem de células não desalinha por esquecimento de um dos quatro. A
**ausência** de coluna não é provável pelo harness de render (ele só sabe exigir presença), então a
prova mora em teste de unidade sobre a lista, como a #566 fez com `opcoes`. `lot` e `colunas` são
parâmetros **obrigatórios**: apagar o argumento dá `TS2554` (medido).

**Interação com a auditoria do Loteamento (#574), medida na `main` sem este diff.** Lá a permuta
física do Loteamento é valorada por `precoLot = n(e.preco_venda_m2)`, e `estudos.preco_venda_m2`
não tem campo em tela nenhuma nem `padrao` no schema — Loteamento novo tinha permuta que reduzia
área e **não** reduzia VGV. Com catálogo, este diff conserta isso: o preço passa a ser o médio do
catálogo. Teste novo com o campo legado **ausente** do fixture (o `LOT` declara `preco_venda_m2:
1000`, e foi por isso que o defeito atravessou as suítes). Sem catálogo o comportamento continua o
da `main`, sem fallback — o residual é issue própria.

**E a base da ÁREA no Loteamento voltou a ser a ALV da cascata.** A troca de base para o catálogo é
semântica da **Incorporação** (critério 2 da #570): no Loteamento o `%` sempre incidiu sobre a área
loteável, que é grandeza do terreno. As duas fontes convivem lá de propósito — **área** da cascata,
**preço** do catálogo —, e há teste com catálogo de área diferente da ALV para a asserção não ficar
ambígua.

**Sem backend, sem schema, sem migração** — a coluna `tipo` já existia (#565), então a `versao` do
manifesto não bumpa. ⚠️ Fica um comentário obsoleto em `backend/rotas/preliminar-produtos.ts:19-21`
("o motor da Proforma ainda não lê este campo"): não foi tocado porque o escopo da issue exclui
`backend/`, e mexer ali arrastaria a validação de backend, que não roda nesta sessão (SDK 401).

---

## #568 · A sensibilidade alcança o catálogo de Produtos (2026-08-27)

Quarta issue do Trilho A da Rodada 10. `fatorSens('preco')` escalava só os campos legados
`preco_venda_m2*` — que desde a #563 sobraram como preço da **permuta física** —, então com
catálogo presente (o caso normal) Bear/Base/Bull saíam com o **mesmo VGV**. `aplicarFatorPreco`
reprecifica o catálogo efetivo dentro de `calcularProforma`; a filtragem vem **antes** da
reprecificação, para `semProdutos` continuar sendo fato cadastral e não do cenário. Base e permuta
escalam pelo mesmo fator, então o cap do excedente (#563) e os indicadores indefinidos (#571) não
mudam de veredito por causa do cenário.

Junto, o critério 4 da issue: a tabela de cenários formatava com `fmtR$` cru e discordava da tabela
principal sobre a mesma grandeza — passou a usar `celulaSensibilidade`, que **é** `celulaProforma`.

**Rodada 1 de revisão, 1 bloqueante (P2):** o benchmark aceita `variacao_negativa_pct > 100` e a
tela deriva `1 − varNeg/100`, então o Bear podia pedir fator **negativo** — catálogo reprecificado a
preço negativo, VGV bruto negativo, e o cap escolhendo `Math.min(0, negativo)`: a tela mostrava
"VGV" negativo com "Receita bruta" zero, violando o invariante da #563. Piso em 0 aplicado **na
fonte** (`fatorSens`), não dentro de `aplicarFatorPreco`: só na fonte o catálogo e a valoração da
permuta legada recebem o MESMO fator e a identidade do cap continua valendo por construção.

Fixture dourado único (`frontend/fixtures/sensibilidade-catalogo.ts`, VGV do print:
R$ 24.764.117,40 → Bear 22.287.705,66 / Bull 27.240.529,14) servindo motor, notação e o **primeiro
caso de render da sub-aba Cenários** — antes dela `secao: 'cenarios'` nunca tinha sido montado em
Chromium. Medido: neutralizar o fator no motor deixa 6 testes vermelhos; quebrar `_aplicarFator` na
tela deixa os **747 testes de lógica pura verdes** e derruba só o caso de render novo.

---

## #566 · fim da permuta física por seleção de unidade (2026-08-27)

Item 4 da lista de bugs da Rodada 10. A opção "Unidade" (seleção de produto do catálogo +
quantidade, #317) saiu da Permuta física nos dois padrões — Loteamento (`PERMUTA_UNIDADE`) e
Incorporação (`PERMUTA_FIS_R`/`PERMUTA_FIS_NR`, `frontend/tela-premissas.ts`); só `m²` e `% área
venda` sobrevivem. Removido junto: `_campoProdutoQuantidade`/`_editarPermutaProduto` (handlers),
o desvio de render que os chamava, o campo `produto?` da interface `CustoUnidade`, e o CSS
`.cu-produto`. `schema.json` encolheu `opcoes` de `permuta_fisica_modo`/`permuta_fisica_nr_modo`
para `["area_m2","pct_area_venda"]`; as colunas `permuta_fisica_produto_id`/`_quantidade` (e o par
`_nr_`) ficam **inertes** — sem leitor, sem escritor — porque remover coluna é mudança de schema
fora deste escopo (`scripts/guard-tabelas-obsoletas.mjs` não as alcança: o registro dele é por
TABELA, não por coluna).

Migração **`036_fim_permuta_unidade.js`** converte todo estudo com `permuta_fisica_modo`/
`permuta_fisica_nr_modo === 'unidade'` para `'area_m2'`, usando o m² já resolvido no campo
canônico (`permuta_fisica_area_canonica`/`_nr_area_canonica`) — mesmo padrão de backfill de
`015`/`021`. Bump `manifesto.json` `0.1.34 → 0.1.35`.

Estudo salvo ANTES da migração rodar não quebra a tela: nova função pura exportada
`modoEfetivo(cu, valorForm)` trata modo persistido ausente de `cu.opcoes` (o `'unidade'`
aposentado, ou qualquer valor desconhecido) como o `padrao` do campo — a badge cai em `area_m2` e
o valor mostrado vem do canônico, sem indexar `opcoes` fora do array.

**Prova de mutação, nos dois sentidos que a issue exigia:**
- Migração: neutralizando as duas condições `=== 'unidade'` em `036_fim_permuta_unidade.js`, a
  asserção nova de `scripts/migracoes-harness.mjs` (adicionada junto com uma 2ª linha na fixture
  `SEED.estudos`, id 2, com os dois modos em `'unidade'`) fica vermelha — harness confirmado
  36/36 com a migração restaurada.
- Frontend: reintroduzindo `{ valor: 'unidade', ... }` em `PERMUTA_UNIDADE.opcoes`, 2 dos 4 testes
  novos de `frontend/tela-premissas.test.ts` (que importa `PERMUTA_UNIDADE`/`PERMUTA_FIS_NR`/
  `modoEfetivo`, agora exportados) ficam vermelhos; restaurado, 4/4 verdes. Não existe caso de
  render (Chromium) para a badge sumida — o harness de render deste repo só suporta
  `exigir`/`minimo` (prova de presença, nunca de ausência ou contagem exata), então não dá para
  provar mecanicamente "só 2 badges, não 3" por ali; o teste de unidade sobre o array `opcoes` é
  a prova robusta, porque é o MESMO objeto que o template consome (`cu.opcoes.map(...)`) — sem
  gap de fiação possível entre o array e o que renderiza.

`bash scripts/validar-frontend.sh` (8/8) e `node scripts/migracoes-harness.mjs` (36/36) verdes.
Backend/schema não têm typecheck neste ambiente (401 do SDK) — migração `036` real em Postgres
fica para o autor, como todas as anteriores.

---

## Rodada 10 aberta · lista de bugs dos estudos Preliminares (2026-08-26)

O autor enviou `lista_bugs_20260826.xlsx` com 9 itens sobre os estudos Preliminares — 8 de
Incorporação (Premissas: Terreno & Áreas, Produtos, Permutas; Resultado: Proforma e Cenários) e 1
de conferência geral de Loteamento — mais 2 screenshots de produção com a Proforma e a Análise de
sensibilidade erradas. As abas `#38/#39/#45` da planilha são resquícios (decisão do autor); a
`#43` (prints da EVI "PROFORMA INCORPORAÇÃO") é gabarito de cálculo.

**O diagnóstico que abriu a rodada:** o motor não erra a aritmética — o estudo do screenshot tem
**VGV negativo** (catálogo de Produtos presente porém vazio zera a base e a permuta física deduz
sem trava) e a tela imprime módulo nas linhas de receita, o que fabrica a leitura "custo somado em
vez de subtraído". Os "—" da coluna % VGV e os 0,0% dos badges são o mesmo `vgv ≤ 0`. Defeito
independente: o fator da sensibilidade não alcança o catálogo de Produtos — estressar Preço/m² não
move o VGV. Detalhe completo, com evidência, nas issues.

**As 12 issues:** #563 (fonte do VGV/estado vazio/negativo, P1), #567 (notação contábil da tela,
P1), #571 (indefinido ≠ 0,0%, P1), #568 (sensibilidade×catálogo, P1), #572 (ordem tela×export,
P2), #564 (cascata de áreas Incorporação, P2), #569 (indicador de aproveitamento, P2), #565
(classificação R/NR nos produtos, P2 — migração 035), #566 (fim da permuta por unidade, P2 —
migração 036), #570 (permutas por categoria, P2), #573 (área alocada nos produtos, P3), #574
(conferência Loteamento + encerramento, P2). Mapa item→issue e fila de PRs em
`docs/rodada-10/planejamento.md`.

**Decisões do autor (2026-08-26, vinculantes):** VGV nunca negativo (excedente de permuta capado
com aviso); estudo sem produto mostra estado vazio explícito; rótulos da Proforma mantidos como
estão (Loteamento e Incorporação); merge autorizado à sessão, em fila, por PR revisado com zero
bloqueantes; revisão via `@codex review` em todo PR (a conexão existe segundo o autor — o primeiro
PR testa na prática).

Fora do escopo da rodada, seguem abertas de antes: #504, #512, #514, #515.

---

## Onda 1 · A referência de UI do urbiverso vira artefato deste repositório (2026-08-23)

Primeiro PR da onda que existe para fazer correção visual ser **verificável**. Este entrega a
**referência**; os guards e o render-check vêm nos dois seguintes.

### O impasse que ele resolve

A fonte canônica de props `urbi-*` e de tokens é o **bundle do SDK**, e aqui ele **não existe** —
GitHub Packages privado, 401 no `pnpm install` e no `npm view`. Isso já era sabido. O que não estava
escrito é o efeito composto:

- a referência virava **leitura ad-hoc** — um agente abre `ui/src/`, confere uma prop, e o
  conhecimento morre com a sessão;
- a skill de revisão **proíbe** ler o monorepo para compensar a falta do bundle, e **com razão**: o
  `main` está à frente do publicado, e validar contra ele faz a revisão *passar* citando contrato que
  a instância não tem;
- resultado: a lente de UI marcava **NÃO EXECUTADA** em toda revisão, e ninguém cobrava, porque a
  marca parecia normal.

`docs/ui-urbiverso/`, gerado por `scripts/sincronizar-referencia-ui.mjs`, quebra o impasse: a leitura
do monorepo vira **um passo explícito e auditável** — a execução do script, revisável no PR — e o
resultado é **conteúdo deste repositório**. Quem revisa lê daqui, o que respeita a letra da proibição
sem ficar cego.

⚠️ **Ele fecha o eixo do recorte, não o do tempo.** O espelho sai da `main`; a pergunta *"isso está
publicado?"* continua sendo pergunta ao autor. Por isso tudo carrega **carimbo de SHA e data**, e o
`LEIA.md` obriga a citá-lo em qualquer achado.

### O que ele já provou, sozinho

Na primeira execução, o gerador acusou:

```
atenção: padding/border no :host sem box-sizing → urbi-kpi
```

É **o mecanismo exato** do defeito reportado quatro vezes (#176, #262, #326, #352), fechado quatro
vezes, e vivo — agora recuperado como **#488**. Levou cinco passadas humanas para alguém ler a cadeia
do shadow DOM à mão e achar. O espelho acusa **mecanicamente**, em um segundo, e vai continuar
acusando enquanto a plataforma não declarar `box-sizing: border-box` no `:host` do primitivo.

### Detalhes que custam tempo se forem redescobertos

- **`atributo` ≠ `propriedade`.** Vários primitivos declaram `attribute:` e renomeiam — `caixaAlta`
  vira `caixa-alta`. Escrever o nome errado **não dá erro**; o atributo só não faz nada.
- **O parser tira comentário de bloco antes de extrair.** Sem isso, o exemplo de uso no JSDoc de
  `urbi-primitivo-conteudo.ts` — que declara um `export class UrbiMeuWidget` fictício — era capturado
  como se fosse a classe base real, e o **`:host` herdado sumia do espelho**. Justamente o `:host`
  que diz se existe `box-sizing`.
- **Determinístico por SHA:** a data vem do commit do monorepo, não do relógio. Rodar o script duas
  vezes sem o monorepo mudar produz **diff vazio** — ressincronizar sem motivo não suja PR.
- Espelha só os **29 primitivos que o frontend usa**, não os 89 do monorepo. Espelho que ninguém lê
  não protege ninguém.
## As três regras de escopo viram contrato, e a maquinaria de revisão fica pronta (2026-08-23)

PR de processo puro, feito **numa passada só** — que é o que a regra que ele institui manda fazer.
Fecha a **#495** e resolve o que o incidente do PR 494 apurou.

### O que muda para toda sessão futura, em qualquer conversa

As três regras entraram no **`CLAUDE.md` § Processo obrigatório**, e não só no `PROGRESSO.md`. A
diferença importa: o `CLAUDE.md` é lido no começo de **toda** sessão deste repositório; o
`PROGRESSO.md` é memória que alguém precisa abrir.

| | Regra | Como se sustenta |
|---|---|---|
| **R1** | Mudança de processo não entra em PR sob revisão | **Guard no CI** — `scripts/guard-pr-escopo-processo.mjs`, job `escopo-processo` |
| **R2** | O ciclo fecha por convergência: zero bloqueantes pendentes, sem teto de rodadas | Prosa — não é decidível por caminho de arquivo |
| **R3** | Um assunto por PR | Prosa, com a exceção declarada do PR único de documentação (D-Q04) |

O guard da R1 barra o PR que misture `.claude/**` com `frontend/`, `backend/`, `migracoes/`,
`schema.json` ou `manifesto.json`. **O `CLAUDE.md` ficou de fora da lista de propósito:** a regra
vale para uma seção dele, o guard só enxerga caminho de arquivo, e marcá-lo inteiro barraria todo PR
que documenta a própria mudança — que é o que a convenção do monorepo exige. Guard que atrapalha
trabalho legítimo é guard que alguém desliga.

`guard-processo.mjs` passou a exigir o script novo: **20 verificações**, não mais 19.

### A maquinaria de revisão, com os sete consertos da #495

Todos já tinham sido escritos e revisados dentro do PR 494 e foram **revertidos de propósito** —
agora voltam num diff só, com os quatro documentos propagados juntos:

1. **Colisão das duas `revisar-pr-apps`** — desempate **material**, no `CLAUDE.md`, a única
   superfície que nenhuma skill sombreia. ⚠️ A solução óbvia (conferir
   `git rev-parse --show-toplevel`) **não funciona e está registrada como reprovada**: carregar a
   skill do monorepo não muda o diretório da sessão, então a cópia errada passa no teste; e o aviso
   mora na cópia que não é lida quando a outra é servida.
2. **Caminho de recuperação derivado**, nunca cravado — o checkout do Codex fica em `/workspace/…`.
3. **O GitHub App do Codex documentado** no `motor-revisao.md`, que só conhecia o CLI local.
4. **Sequência obrigatória do App** — marcar a linha de base **antes** de acionar, esperar review
   posterior a ela *e* no head certo, colher os threads, verificar, só então atestar.
5. **Timeout deixa o portão vermelho** — `bloqueantes=1`. ⚠️ Omitir a linha de máquina **não serve**,
   e isso também está registrado como reprovado: o job varre todos os comentários do head e
   republica um `success` anterior.
6. **App e fan-out são duas camadas que somam.** O condicional é CLI × nativo, dentro da fan-out.
7. **Nada de contador do estado corrente da revisão** dentro do artefato revisado.

### Por que isto é um PR separado

Porque é literalmente a regra R1. Os arquivos de `.claude/` se referenciam, então toda regra nova
precisa aparecer em todos, e o revisor acusa — com razão — cada um que ficou para trás. Editá-los de
dentro de um PR em revisão produz um ciclo que **não converge por construção**: cada conserto vira o
achado da rodada seguinte. Num PR só, propagados juntos, o ciclo tem onde fechar.

---

## Rodada 9 aberta — e o Bloco 8-A, que a Rodada 8 perdeu no caminho (2026-08-23)

A Rodada 8 fechou em 2026-08-22 com **19.931 linhas** de auditoria em `docs/rodada-8/`, **61 issues** e
**zero linhas de código de app** (o autor autorizou 3 consertos e reverteu; a árvore ficou idêntica à
`main`). Duas issues fecharam por decisão — #461 (D13, fora de escopo) e #480 (D11, sem interruptor)
—, restando **59 abertas**. Ela **não escreveu nada aqui**: `grep "Rodada 8" PROGRESSO.md` dava zero.

### O achado que abriu esta rodada

🔴 **Seis issues foram escritas e nunca criadas.** O `07-consolidado-issues.md` redigiu o **Bloco
8-A** — a dívida da Rodada 7 — completo: título, corpo, mecanismo em `arquivo:linha`, critério de
aceite. **Nenhuma entrou em `25-issues-final.md`**, que é o arquivo que alimenta
`scripts/criar-issues-rodada-8.mjs`. Conferido título por título: `fix(resumo): urbi-kpi` → 0
ocorrências no arquivo final, `fix(proforma): sensibilidade` → 0, `Data de início por mês` → 0,
`larguras da tabela` → 0, `Exposição máxima coerente` → 0. As 59 abertas eram só o Bloco 8-B.

A causa é uma linha de resumo. `LEIA-PRIMEIRO.md` dizia *"8 **não se sustentam** (2, 11, 15, 17, 22,
24, 31, 41)"*, que se lê como "o bug relatado não existe". Os vereditos individuais dizem outra
coisa: `01-verificacao-47-itens.md:199` (item 17) tem título "NÃO SE SUSTENTA" e corpo que prova o
**oposto** — o bug é real, com conserto de uma linha; o que não se sustenta é a **correção da #326**.
Idem `:254` item 24 ("PARCIAL — reaberto"), `:405` item 22, `:435` item 31, `:137` item 11
("parcial"). **Nenhum é "o bug não existe".**

O custo: entre as seis está a do `urbi-kpi` sobrepondo, que o autor reportou em **#176 → #262 → #326
→ #352** — quatro issues fechadas, o bug vivo, e na quinta passada a issue sumiu do backlog. A queixa
dele de que *"issues visuais nunca são realmente resolvidas"* estava literalmente certa: não estavam
na lista.

Recuperadas como **#488–#493**. Correção da linha de resumo e apêndice novo em `25-issues-final.md`
na mesma alteração.

> **Lição:** um resumo que colapsa *"a correção falhou"* em *"o pedido não procede"* apaga trabalho —
> e apaga **calado**, porque ninguém confere um balde de 8 números contra os 8 vereditos que ele
> resume. Vale para todo balde: quem escreve o resumo carrega a semântica de cada item, ou não
> agrupa.

### O mecanismo do `urbi-kpi`, finalmente escrito

`urbiverso/ui/src/urbi-kpi.ts:41-46` põe `padding: 14px 16px` + `border: 1px` no `:host` e **não**
declara `box-sizing: border-box`. A cadeia inteira foi conferida e não há reset em lugar nenhum:
`UrbiPrimitivoDeConteudo.estiloConteudo` (`urbi-primitivo-conteudo.ts:39-48`) só traz
`display`/`flex-direction`/`min-height`; a única ocorrência no arquivo está em `:81`, dentro de
`.estado-erro`, e não alcança o `:host`; `compartilhado/tokens.css` não tem reset global.

`box-sizing` não é herdado. Logo `tela-resumo.ts:67` (`.kpi-cel urbi-kpi { width: 100% }`) define
largura de **conteúdo**, e a caixa mede `100% + 32px + 2px`. O Preliminar acerta porque
`tela-proforma.ts:53` usa **só** `min-width: 0` — grid `stretch` dimensiona a **border box**. O autor
já tinha dado o gabarito: *"nos estudos Preliminares isso já está certo"*.

Duas agravantes de método: o commit `bd1244e` **nomeia o mecanismo na mensagem** e mantém o
`width: 100%`; e o comentário `tela-resumo.ts:63-65` chama `fluxo-tabela.ts:73-74` de "padrão já
comprovado" quando aquele código **não usa `urbi-kpi`** — é uma `<div>` do próprio app. Um `div` da
sua folha é caixa que você controla; um custom element com `:host` estilizado no shadow DOM não é.

### O que mudou de ambiente, e derruba a decisão D4

A D4 da Rodada 8 dizia *"erros visuais sem navegador — não proponha usar browser"*. Ela foi tomada
descrevendo a máquina Windows do autor. **Nesta sessão de nuvem não vale:** Chromium e Playwright
estão instalados (`/opt/pw-browsers/chromium`), e o repositório **já tem**
`scripts/render-check-cronograma.mjs` usando os dois desde a #245. Medido em 2026-08-23: passa verde
na `main` e **sai com código 1** sob regressão injetada (`--largura 148px`). E ele **nunca rodou no
CI**: na `main`, `git grep -n "render-check" -- '*.sh' '*.yml' '*.json' '*.md'` devolvia **zero
ocorrências** — nenhum script de validação, workflow ou doc o invocava.

O autor autorizou o caminho. A Rodada 9 generaliza aquele script; hoje são **408 testes de frontend e
zero tocam DOM**, então um bug de CSS atravessa grep + JSON + tsc + `node --test` + esbuild e sai com
"✅ Frontend validado".

### Baseline medido nesta sessão (números da doc estavam desatualizados)

| | Doc dizia | Medido |
|---|---|---|
| testes de frontend | 411 | **408** |
| testes de backend | 104 | **101** |
| `pnpm` existe? | "NÃO existe nesta máquina" | **existe** (`/opt/node22/bin/pnpm`) |

⚠️ **Para rodar os testes de backend é preciso chamar `scripts/validar-backend.sh` antes**, mesmo
sabendo que ele aborta na etapa 1/5 no portão do SDK: as etapas 0 e 1 rodam primeiro e **linkam o
`express`** do store virtual. Sem isso, os 5 arquivos de `backend/rotas/` falham com
`ERR_MODULE_NOT_FOUND: Cannot find package 'express'` — que **não** é teste quebrado, é a cascata do
401 do `@urbiverso/sdk`. Não confunda um com o outro numa sessão futura.

### Três issues perderam a dependência de instância viva

Decisão do autor: a correção tem de valer para todos, sem depender de teste externo.
**#468** (baseline dos KPIs) deixou de ser um retrato colado dos estudos 5 e 6 de Pinguim e virou
**fixture de regressão no repo** — uma catraca: PR que move KPI sem declarar fica vermelho.
**#469** trocou o cadastro de 3 operações de equity por `POST` por **três casos de teste** que
afirmam as divergências de hoje. **#464** passou a fechar com a função de contagem testada e o
subcomando, com o número virando comentário em vez de critério.

Continua fora de alcance de sessão de nuvem: Pinguim e produção são **inalcançáveis** (403 no proxy
de saída), e o token é do autor.

### Estado dos hooks nesta sessão — a rede do processo estava INERTE

O projeto do Claude Code é `/home/user`, e **`/home/user/.claude/` não existe**: o
`.claude/settings.json` do app mora num subdiretório. `CLAUDE.md` e skills são descobertos em
subdiretório; **hooks e `permissions.deny` não**. Prova empírica: `cd /home/user/urbiverso && node -e
"…"` **executou**, quando `guarda-monorepo.sh:122-124` deveria tê-lo bloqueado com exit 2.

Consequências: não houve linha `[processo]`; não houve lembrete por prompt; **a proteção de escrita
do monorepo esteve desligada** a sessão inteira. E o CI `processo-integro` seguiu **verde**, porque
ele confere que os arquivos existem, não que o harness os carrega — a falha calada de sempre, num
lugar novo. Resolver isso é ação de ambiente do autor, não do repositório.

### Colisão de skills, e por que nada foi apagado

Existem **duas** `revisar-pr-apps` no catálogo da sessão — a do app e a de `/home/user/urbiverso`,
mesmo nome, sem prefixo de caminho na listagem. A do monorepo aplica a regra **upstream** da `versao`
(bumpar quando `shell_min` sobe), que aqui é **invertida** pela #422: invocar a errada acusa
bloqueante inventado em todo PR que suba piso.

Nada foi apagado, e cada caso tem motivo: `acompanhar-revisao` **não existe mais** e
`guard-processo.mjs:100-104` **reprova o CI** se ela voltar (*"a geração de duas sessões foi apagada
de propósito"*); `revisar-pr-shell`, `revisar-pr` e `qa` moram no monorepo, que é somente-leitura e
cujas próprias sessões as usam.

⚠️ **O conserto NÃO entra neste PR — e a razão é a lição mais cara desta sessão.** Ele foi escrito,
revisado dez vezes e **revertido de propósito**; o desenho aprovado e todos os achados estão na
issue de acompanhamento.

**Por que reverter.** Este PR nasceu para recuperar seis issues perdidas. Eu o deixei crescer para
dentro da maquinaria de revisão — `SKILL.md`, `motor-revisao.md`, `CLAUDE.md` —, e aí o ciclo parou
de convergir. O mecanismo é estrutural, não acidente: **os quatro documentos de processo se
referenciam**, então toda regra nova precisa ser propagada aos quatro, e o revisor acusa
corretamente cada um que ficou para trás. Dez rodadas, dezenove achados, **nenhum falso** — e o
gerador era eu, editando o processo dentro do processo.

**A regra que fica, e vale para todo PR deste repositório:** mudança em arquivo de processo
(`.claude/**`, a § *A revisão em si* do `CLAUDE.md`) **não entra em PR que está sob revisão**. Vai
em PR próprio, feita de uma vez, com os quatro documentos propagados no mesmo diff.

> ⚠️ **A segunda metade desta regra foi revogada em 2026-08-23 (PR 507).** Ela dizia "o teto é de
> 2 rodadas por PR, salvo bloqueante de código". **Não há teto** — o upstream nunca teve, e contar
> rodadas trata como igual a rodada que acha defeito novo e a que gira em falso. O ciclo fecha por
> **convergência**: zero bloqueantes pendentes. Ver `CLAUDE.md` § As três regras de escopo.

**O que o ciclo apurou, e não se perde** — está tudo na issue de acompanhamento, com o texto pronto:

- a primeira tentativa (porta de runtime conferindo `git rev-parse --show-toplevel`) **não funciona**:
  carregar a skill do monorepo não muda o diretório da sessão, então a cópia errada **passa** no
  teste; e o aviso mora na cópia que **não é lida** quando a outra é servida;
- o desempate tem de ser **material** e morar no `CLAUDE.md`, a única superfície que nenhuma skill
  sombreia — dois discriminadores (a regra da `versao`, a superfície de contratos) e a precedência
  declarada;
- caminho de recuperação **derivado** de `git rev-parse --show-toplevel`, nunca cravado;
- no timeout do App, publicar `bloqueantes=1`; **omitir a linha de máquina não serve**, porque o job
  varre todos os comentários do head e republica um `success` anterior;
- o predicado de espera precisa exigir review **posterior ao acionamento**, não só com o head certo
  — numa rodada que nasce de comentário o head não muda;
- App e fan-out são **duas camadas que somam**; o condicional é CLI × nativo, dentro da fan-out;
- **não citar contagem de rodadas nem de achados dentro do artefato revisado** — o contador envelhece
  a cada rodada por construção, e foi o que gerou metade dos achados deste ciclo.

### Codex — os três caminhos, medidos

| Caminho | Estado |
|---|---|
| **GitHub App (`@codex review`)** | ✅ **instalado e funcionando — é o caminho normal deste repositório.** Exercitado em rodadas sucessivas no PR 494 (~2 min cada), com achados P1 e P2 reais. O placar vive no PR, não aqui |
| CLI local (`codex exec`), o único que o `.claude/motor-revisao.md` documenta hoje | ✅ funciona em `urbiverso/urbiverso` (PR #2595, `gpt-5.6-terra`/`sol`). ❌ **não sobe aqui** |
| ChatGPT/Codex web sobre a URL do PR | ✅ funciona, e não depende de `OPENAI_API_KEY` |

> 🔴 **Eu afirmei que o App não estava instalado, e estava errado.** A afirmação vinha de
> `commenter:app/chatgpt-codex-connector` → 0 resultados em 40 PRs. A busca estava certa; a
> conclusão, não: zero comentários provava que ele nunca fora **chamado** aqui, não que estivesse
> ausente. Bastou comentar `@codex review`. **Lição de método:** ausência de uso não é ausência de
> capacidade — e o custo de confundir os dois foi quase adotar o motor mais fraco tendo o melhor
> disponível.

Para o **CLI local** faltam **duas** coisas neste ambiente, e a doc do repo só citava a primeira:
`OPENAI_API_KEY` nas variáveis do *cloud environment*, **e** `api.openai.com` liberado na política de
rede — medido: o proxy devolve **403 no CONNECT**, com `connect_rejected` registrado. O ambiente do
`urbiverso` evidentemente libera; este não. **Nada disso é bloqueio**, porque o App não passa por
aqui: ele roda na infraestrutura da OpenAI, acionado pelo GitHub.

**App e lentes nativas somam.** No PR 494 a divisão foi limpa: o Codex achou os defeitos de
**lógica** (uma guarda que não testava o que dizia testar; um caminho absoluto inexistente noutro
layout; uma atestação que podia sair antes da revisão chegar), e as lentes nativas acharam as
**imprecisões factuais** do texto. Nenhum dos dois acharia o conjunto sozinho.

### Também nesta alteração

`release.yml` ganhou `timeout-minutes: 15`. Era o único job dos quatro workflows sem ele,
contrariando a regra que o `CLAUDE.md` chama de "sem exceção" — e sem o timeout o default é **6
horas**, com a API servindo log só de job concluído.

---

## Revisão de PR vira processo fixo, e o monorepo vira só-leitura (2026-08-21)

O autor pediu duas coisas: que **todo** pedido de trabalho neste app passe por PR + revisão, e que
ficasse proibido mexer em `urbiverso/urbiverso`, que ele usa só como referência.

**O que já existia estava morto, não desatualizado.** Os três arquivos portados em 2026-08-18
(`protocolo-revisao-pr.md`, `skills/acompanhar-revisao/`, `skills/revisar-pr-apps/`) implementavam
revisão em **diálogo entre duas sessões**. Duas descobertas mataram a cópia:

1. `revisar-pr-apps/SKILL.md:182` procurava o plugin `codex-companion.mjs` em
   `~/.claude/plugins/cache/*/codex/*/scripts/` e, não achando, mandava **PARAR e perguntar**. O
   plugin **não existe** neste ambiente e não vai existir — a arquitetura do upstream mudou para
   `codex exec` direto. Invocar a skill produzia **uma pergunta, nunca uma revisão**.
2. Ela usava `gh repo clone`, e o `gh` não existe aqui — o próprio `CLAUDE.md` já dizia isso.

E o upstream tinha apagado o modelo inteiro no commit `b0361f6` (PR #2540): *"era o contorno para
despachar revisão a agentes de outro provedor de outra máquina, e o contorno morreu quando a mesma
sessão passou a conseguir isso sozinha."*

**Portada a geração nova**, com `.claude/motor-revisao.md` (motor único: preflight do Codex, fan-out
em Bash de fundo, colheita com guarda contra falha virar laudo limpo, fallback nativo **declarado**)
e `revisar-pr-apps` reescrita. As adaptações estão marcadas `ADAPTADO` **com o motivo ao lado**, para
o próximo port não desfazê-las. A maior: **a regra da `versao`**. O upstream manda bumpar quando o PR
mexe em `shell_min`/`sdk_min`; aqui é o oposto (§ Versão do manifesto, decisão da #422). Sem essa
correção, o revisor acusaria bloqueante inventado em **todo** PR que sobe piso.

**Três achados de ambiente que valem mais que o port:**

- **`npm view @urbiverso/sdk` dá `E401`**, não só o `pnpm install`. Ou seja: a camada de contratos da
  revisão é **estruturalmente inexecutável** aqui, e a checagem *"esse verbo está publicado?"* não
  tem como ser feita. Vira pergunta ao autor no relatório, nunca achado de memória.
- **`node_modules/` não existe** num clone novo — o `CLAUDE.md` afirmava o contrário (§ Validação),
  e o texto estava **vencido**. Consequência real: `validar-backend.sh` aborta na etapa 1/5.
  Corrigido na mesma alteração.
- **O monorepo está clonado em `/home/user/urbiverso` e é gravável**, contrariando o pressuposto de
  `urbiverso/CLAUDE.md` § "Sessão de app não enxerga o monorepo", em que as skills descansavam.

**A rede que torna o processo fixo**, e o que cada peça de fato garante, está na tabela do
`CLAUDE.md` § Processo obrigatório. O resumo honesto: `permissions.deny` **não** alcança `Bash` nem
ferramenta MCP (casa nome de ferramenta, não argumento) e falha **calado** se o padrão de caminho não
casar — por isso o `PreToolUse` `guarda-monorepo.sh` é a peça que realmente sustenta a proibição, com
57 casos de teste versionados. E o guard `revisao-registrada` é **autoatestação**: confere forma,
nunca substância.

Duas decisões de desenho que custaram um erro cada, e vale não repetir:

- A regex do guard casava `request` como verbo de escrita e **bloqueava
  `mcp__github__pull_request_read`** — isto é, quebrava a própria revisão. Falso positivo em guard
  não é inofensivo: guard que atrapalha é desligado. Agora casa por **prefixo** ou sufixo `_write`.
- O `revisao-registrada` é **workflow separado** e o **job sempre passa** — quem reprova é o commit
  status. Se o job falhasse, o check ficaria vermelho e nenhum comentário posterior o pintaria de
  verde; e o gatilho `issue_comment` precisa existir porque o relatório é postado **depois** do
  último push.

**Pendências do autor** (nenhuma dá para fazer daqui):

- ~~`OPENAI_API_KEY` nas variáveis do *cloud environment*~~ — 🔄 **deixou de ser pendência em
  2026-08-23.** O texto dizia que sem a chave a revisão roda no motor nativo *"para sempre"*. **Não
  roda:** o **GitHub App do Codex está instalado** e revisa a `@codex review`, sem chave nenhuma. A
  chave segue sendo o que falta ao **CLI local**, junto com a liberação de `api.openai.com` na
  política de rede (hoje **403 no CONNECT**) — mas o CLI é o fallback, não o caminho.
- **Branch protection** com `revisao/bloqueantes` como required check — sem isso o guard é conselho,
  não portão, e `main` está `protected: false` hoje.
- Decidir se o monorepo continua anexado a estas sessões — a defesa hermética seria não anexar.
- Fazer os hooks do repo carregarem: o projeto do Claude Code é `/home/user`, e o
  `.claude/settings.json` do app mora num subdiretório, então **hooks e `permissions.deny` não são
  lidos** (ver a seção de estado dos hooks, acima).

---

## Retorno declarativo de migração: a `003` sai do `remover_colunas` (2026-08-19)

A auditoria de obsolescências da plataforma acusou **um** arquivo desta app:

```
[migracao-remover-colunas] Retorno declarativo de migração de app (`remover_colunas` /
`remover_tabelas`) — breaking após 2026-08-23
 * migracoes/003_receitas_fases_alocacoes.js
```

`migracoes/003_receitas_fases_alocacoes.js` terminava em
`return { remover_colunas: { avancado_tipologias: ['linha_receita_id'] } }` — o único ponto do repo
com retorno declarativo. Isso é **migração declarando estrutura**, o oposto do que o `schema.json`
passou a garantir: a estrutura de uma app é 100% derivada dele, e migração só toca DADOS.

**Por que não dava para deixar passar.** O item está marcado `"gate": true` em
`sdk/obsolescencias.json`: passado **2026-08-23** ele deixa de ser aviso e **reprova a app na
instalação**. A allowlist de perdão nominal do detector cobre só as 8 migrações históricas que já
estavam no monorepo quando o contrato apertou, e está **congelada** — esta app nunca foi bundled,
então nada aqui casa. O caminho prescrito pela própria plataforma para esse caso é reescrever a
migração no fluxo canônico antes do fim da janela.

**Metade do caminho já estava feita e ninguém tinha reparado:** `linha_receita_id` já não está no
`schema.json`. Faltava só o passo de DADO. A `003` agora faz
`await dados.limparColuna('avancado_tipologias', 'linha_receita_id')`, sem `return`. No boot: o
reconciliador não toca na coluna (ela tem dado) → a migração esvazia → a poda pós-migrações derruba
a estrutura vazia. Numa instância onde a coluna nunca recebeu dado, a poda pré-migrações já a
derrubou e o `limparColuna` vira **no-op com log** — o mesmo release converge nas duas populações.

Reescrever migração já aplicada é seguro: o runner é forward-only e rastreia por número em
`shell.versoes`. Quem já rodou a `003` não a roda de novo; quem está atrasado roda a versão nova e
chega ao mesmo estado final.

### O defeito irmão, que era o pior dos dois

A `003` lia com `dados.listar(..., { por_pagina: 100000 })`. **Até o shell 0.53.8 esse `por_pagina`
era ignorado** e a chamada devolvia **100 linhas**, sem erro e sem aviso. Encostado num
esvaziamento de coluna, isso é a receita que os docs da plataforma marcam como irreversível: migra
100 tipologias e apaga a coluna de **todas**. As duas leituras passaram a `dados.varrerTudo`, que
não tem número para chutar. O aviso de obsolescência não falava disso — apareceu porque a correção
obrigou a olhar o arquivo inteiro.

### `shell_min`: `0.50.3` → `0.53.8`

| Verbo | Piso |
|---|---|
| `dados.limparColuna` | shell **0.53.5** |
| `dados.varrerTudo` | shell **0.53.8** |

O `shell_min = 0.50.3` estava listado como contrato inegociável no `CLAUDE.md`, no
`INSTRUCOES-CODE.md` e no `README.md` — os três foram atualizados na mesma alteração. **O piso
existe para ser honesto**, e não havia alternativa: sem `limparColuna` a remoção não tem passo de
dado. Risco baixo — o monorepo está em `0.53.11`, e o próprio aviso de obsolescência só é emitido
por shell ≥ 0.53.x. `sdk_min` **não** entrou: exige `shell_min ≥ 0.53.10` pareado e um SDK em
versionamento inteiro ("SDK N"), e a app segue pinada em `@urbiverso/sdk 0.50.3`, anterior a esse
esquema. **`versao` intocada** (`0.1.28`): não há migração nova nem mudança de schema, e o guard do
`validar-backend.sh` reprova bump sem migração nova.

### Prevenção — duas defesas, porque uma não bastava

- **`scripts/migracoes-harness.mjs`:** o banco em memória ganhou `varrerTudo`, `limparColuna` e
  `limparTabela`; a etapa 4 passou a **afirmar sobre o efeito** (depois da cadeia,
  `avancado_tipologias.linha_receita_id` tem que estar vazia — a fixture semeia a coluna
  preenchida); e existe uma etapa **5** que executa cada migração e reprova retorno com
  `remover_colunas`/`remover_tabelas`. Conferido que as duas ficam **vermelhas** sem o conserto.
- **`.github/workflows/pr-guards.yml`:** job `migracao-declarativa`, só `grep`, que barra
  `remover_colunas`/`remover_tabelas` **fora de comentário** em `migracoes/`. Fica no CI leve
  porque o `validation.yml` depende do token do SDK e pode nem rodar.

Uma executa, a outra lê o texto: o harness pega o retorno construído de qualquer jeito, o guard
pega o PR mesmo quando o CI pesado não roda.

### Pendente do autor (ambiente autenticado)

- **confirmar que a instância-alvo roda shell ≥ 0.53.8** antes de publicar a release — abaixo disso
  a app é reprovada na atualização com `422`;
- `pnpm exec urbi-empacotar viabilidade`;
- execução real da cadeia `001`→`029` no Postgres (segue nunca rodada em produção).

Issue **#422**. Validado aqui: `guard-json.mjs` ✓ · harness de migrações ✓ (etapas 1–5) · guard de
`versao` ✓.

---

## A app nunca foi instalável do zero — ciclo de FK no `schema.json` (2026-08-18)

O autor tentou instalar a app na **Pinguim** (`homolog.urbiverso.com.br`), para depois removê-la da
**Gondoa** (`dev.urbiverso.com.br`). A instalação reprovou:

```
[dry_run_schema] relation "viabilidade.estudos" does not exist
```

**Causa: ciclo de chave estrangeira.** `preliminar_produtos.estudo_id` aponta para `estudos`
(obrigatório, `cascata`) e `estudos.permuta_fisica_produto_id` / `_nr_produto_id` apontavam de volta
para `preliminar_produtos`. O sincronizador do shell emite a FK **inline no `CREATE TABLE`** e, ao
topar um ciclo, apenas **desiste da aresta** (`sincronizador.ts` — comentário literal
`// Circular reference — skip to avoid infinite loop`): não reprova, não adia a FK, cria as tabelas
fora de ordem. Simulando o algoritmo real contra o nosso `schema.json`, a ordem saía
`mercado_regioes, preliminar_produtos, estudos, …` — `preliminar_produtos` nascia **antes** de
`estudos`, e o seu `REFERENCES viabilidade.estudos(id)` estourava. A mensagem do erro é literalmente
essa linha.

**O que mais importa aqui não é o ciclo, é o que ele revela: a app nunca foi instalável do zero.**
`preliminar_produtos` chegou na migração `021` e os `permuta_fisica_*_produto_id` na `022` — em
instância que já tinha a app, as colunas nasceram por `ALTER TABLE ADD COLUMN`, onde o alvo já
existe. A instalação virgem **pula as migrações** e materializa tudo pelo `schema.json`: é o único
caminho que exercita a ordem de criação. Dev estava verde havia meses sobre um schema que não
instala. Só a primeira instância nova podia acusar — e acusou.

**Correção:** os dois `*_produto_id` viraram `inteiro` (referência lógica, sem FK). O lado forte
(`preliminar_produtos.estudo_id`) ficou como estava. Custo real nenhum: os dois campos são memória
da seleção da UI, não fonte de cálculo — o motor consome o canônico em m² gravado na edição
(`frontend/tela-premissas.ts:719-729`), e nenhum ponto do backend dereferencia o `produto_id`.
`referencia` e `inteiro` são o mesmo `INTEGER` no DDL, e o reconciliador do shell poda sozinho a FK
que deixou de ser derivável — sem migração, sem bump de `versao` (segue `0.1.28`).

**Prevenção:** `scripts/guard-schema-ciclos.mjs`, na etapa 1/5 do `validar-frontend.sh` e como job
`schema-ciclos` no `pr-guards.yml`. Conferi que ele reprova o `schema.json` anterior (aponta o ciclo
por extenso) e passa no corrigido. Esta é a mesma família do guard de aspas curvas e do de JSON
estrito: falha **silenciosa** — typecheck, testes, esbuild e o harness de migrações ficam todos
verdes, e o defeito só aparece na instalação de outra instância. O validador estático do shell não
ajuda: ele reprova ciclo que passe por uma `referencias` **composta**, e diz explicitamente que
"ciclo só de `referencia` simples continua valendo como sempre"
(`docs/shell/banco-de-dados.md`). É um buraco do shell — vale abrir issue em `urbiverso/urbiverso`,
mas não está no caminho crítico.

### Segundo defeito, independente: a release nascia já homologada

O autor notou no GitHub que a release disponível estava com `prerelease=false`. Causa: o
`release.yml` chama `gh release create` **sem `--prerelease`**, enquanto o `urbi-release` do SDK
publica sempre como prerelease. Para a plataforma, "não homologado" ⟺ `prerelease=true`, então toda
release nossa nascia **atestada por ninguém** — e produção, que roda em `aceitacao = 'homologado'`,
passava a enxergá-la na hora. A doc da plataforma já nomeava a virada como pendência do repo do app
(`distribuicao.md`: "a data de corte é por repo: o dia em que o workflow do repo do app passa a
publicar `prerelease: true`").

Acrescentado `--prerelease` ao workflow, com o ciclo documentado em `CLAUDE.md` § "A release nasce
NÃO homologada". Dois pontos que se aprende errado e ficaram escritos: prerelease **não** trava a
primeira instalação (install de app nova é soberano — basta marcar "Incluir não homologadas" na
tela), e o botão **Homologar** só existe numa instância com `aceitacao = 'releases'`.

**Fica com o autor, no ambiente autenticado:** disparar o release (Actions → release → Run
workflow), instalar na Pinguim marcando "Incluir não homologadas", pôr a Pinguim em
`aceitacao = 'releases'`, testar, clicar em Homologar, e desinstalar da Gondoa.

---

## Workflow de revisão de PR em diálogo portado do monorepo (2026-08-18)

Pedido do autor, a partir de um workflow que ele já usa noutras apps: implementar numa sessão,
abrir o PR, disparar a revisão numa **segunda** sessão independente, e deixar as duas
convergirem trocando comentários no PR — merge nunca automático.

O mecanismo (duas skills mais um protocolo de comentário) já existia em
`urbiverso/urbiverso` (`.claude/skills/{acompanhar-revisao,revisar-pr-apps}` e
`.claude/protocolo-revisao-pr.md`), mas invisível para uma sessão que só tem este repo
anexado — regra do próprio `CLAUDE.md` do monorepo (§ "Sessão de app não enxerga o monorepo").
Portei os três arquivos **verbatim** para `.claude/` deste repo (conferido: nenhum caminho de
monorepo vazava neles — `revisar-pr-apps` já é desenhada para rodar contra repo de app externo,
usando o bundle publicado do `@urbiverso/sdk`, não o monorepo). `revisar-pr-shell` ficou de
fora — é exclusiva de PR no próprio `urbiverso/urbiverso`.

Documentado em `CLAUDE.md` § "Revisão de PR em diálogo" (dentro de § Merge). **É cópia, não
link vivo**: se o protocolo ou as skills mudarem no monorepo, a atualização não chega aqui
sozinha — alguém precisa portar de novo.

Não disparei um ciclo de verdade nesta sessão (não havia PR aberto no momento); fica para a
próxima vez que houver uma mudança real a revisar.

---

## Auditoria de issues fechadas sem entrega — 4 lacunas (2026-08-17)

Auditoria pedida pelo autor: procurar issues **fechadas cujo trabalho não foi de fato entregue**,
trazendo só o que fosse certo. Método da triagem de 2026-08-03 — ler o critério de aceite e conferir
contra `arquivo:linha` no código de hoje —, aplicado às 29 "parciais" daquela triagem (hoje todas
fechadas) e à Rodada 7 inteira (#309–#355), a leva menos auditada.

**As 29 parciais quase todas se resolveram**, umas por entrega posterior (#240/#245/#248/#252/#255/
#257/#268/#269/#279/#281/#283), outras por substituição deliberada (#256 revertida pela #335; #241
pela #349; #272–#276 pela reescrita da #355). Descartei também 4 falsos positivos que o código
desmente (#320, #341, #325, #266 — detalhe nos comentários das issues novas).

**Sobraram 4 lacunas certas — e 3 são passos do próprio plano publicado na #355:**

| Issue | Lacuna | Evidência |
|---|---|---|
| **#413** | `docs/viabilidade/fluxo-investidor-formulas.md` **nunca existiu em git**, apesar de `funding-motor.ts:9`, `funding-motor.test.ts:11`, `migracoes/029:4` e `funding-capital-stack.md:17,35,453` a citarem como a spec vigente (link markdown quebrado) | passo **F11.1** |
| **#414** | decisão **D14** — alerta de caixa acumulado negativo após funding — nunca implementada; `validarFunding` só olhava saldo devedor e reconciliação | `fluxo-invariantes.ts:332-368` |
| **#415** | o aviso regulatório da **§17** sumiu: entregue pela #277 (PR #296) em `tela-capital-stack.ts`, não transportado quando a #355 criou `tela-funding.ts` | zero `urbi-banner` na tela nova; §17 não está entre as seções supersedidas |
| **#416** | `CLAUDE.md` e `PROGRESSO.md` ainda diziam "Rodada 7 aberta" e "#355 bloqueada pela D6", com as 47 issues fechadas e o código na `main` | passo **F11.6** |

**As quatro foram corrigidas nesta sessão.** A #414 acrescentou
`CAIXA_ACUMULADO_NEGATIVO_APOS_FUNDING` (severidade `alerta`, um item por estudo, 4 testes) — ele
importa porque `divida` e `equity` pagam **sem checar o caixa do projeto**, e era esse buraco que a
D14 existia para tornar visível. Suíte de frontend: **393 testes verdes**.

Nada aqui toca backend, `schema.json` ou migração → `versao` permanece **0.1.28**.

> **O padrão que a auditoria expôs:** as três lacunas da #355 são passos de **documentação e de
> estado**, não de código. Nenhum teste fica vermelho quando eles são pulados, e o plano que os
> declarava vivia num comentário de issue — que sessão nenhuma lê. Passo de plano que não deixa
> rastro no repo morre calado.

---

## Financiamento à Produção — modelo da planilha implementado (2026-08-11)

Trabalho **fora da Rodada 7**, a partir de um pedido do autor com a planilha `20260730_EVI_Urbita`
anexada. Fecha a dívida que o `funding-capital-stack.md` declarava explicitamente em aberto: as
nuances de financiamento à produção achadas na planilha (exposição mínima antes da 1ª liberação,
cash sweep condicional a flag/fase de Chaves) tinham ficado **fora da Rodada 6 por decisão do autor
em 2026-08-03**. Não é a #355 — aquela é a reescrita do Funding/Capital Stack, que na data desta
entrada seguia bloqueada pela D6 (faltava o `fluxo_investidor_FORMULAS`) e isolada por exigência do
autor. *(Atualização de 2026-08-17: a D6 foi levantada em 2026-08-11 e a #355 entregue pelo PR #412;
o modelo desta entrada foi preservado de propósito — é a §4.3, a única parte vigente do
`funding-capital-stack.md`.)*

**O diagnóstico.** O app já tinha a camada `financiamento_producao`, mas ela liberava dívida
**por necessidade de caixa** (`min(disponível, necessidade)`). A planilha faz o oposto: libera
**incondicionalmente** contra medição de custo. Os dois modelos produzem números diferentes para o
mesmo estudo. Oito divergências decodificadas fórmula a fórmula de `Incorp Individual!BW:CH`:
liberação incondicional · gatilho de exposição mínima · janela de obra/chaves · catch-up retroativo
na 1ª liberação · caixa disponível sem a liberação do próprio mês · teto de amortização sem a
liberação do próprio mês · toggle de amortização antecipada + gate de chaves · ausência de teto de
crédito.

**Decisão do autor (respondendo à D2 do plano):** a regra vale para **todos** os estudos já salvos,
com autorização explícita para apagar campos que deixam de existir. Por isso
`financiamento_producao` passou a ser **sempre** o modelo da planilha — sem seletor de modalidade —
e a migração `028` limpa `sistemaAmortizacao`/`politicaAmortizacao`/`prazoMeses`/`carenciaMeses`/
`vencimentoMes`/`liberacaoProgramada` dessas camadas (são parâmetros de Price/bullet, que §43 do
pedido diz que este produto não tem) e grava os defaults da planilha (exposição 20%, financiado 80%,
amortizar com caixa = sim). `versao` 0.1.26 → **0.1.27**.

**Regressão:** `frontend/financiamento-producao-golden.test.ts` reproduz os 80 períodos do cenário
real da planilha — 1ª liberação R$ 17.108.298,25 no mês 5, juros R$ 168.749,08 no mês 6, pico
R$ 95.884.494,59 no mês 29, quitação no mês 36, totais R$ 83.236.939,35 liberados +
R$ 15.040.168,42 de juros = R$ 98.277.107,77 amortizados. Desvio máximo **R$ 0,12**, todo de
`round2` (contrato C7); tolerância do teste é R$ 0,15. Mais os 7 casos extremos do §42 e a
não-regressão do caminho `por_necessidade`.

> ⚠️ **Achado lateral, corrigido junto:** o glob de teste era `frontend/*.test.ts`, que **não
> alcança subdiretório** — os 16 golden cases do Capital Stack
> (`frontend/fixtures/capital-stack-golden.test.ts`, 269 linhas) **nunca rodaram**, nem em
> `pnpm test` nem em `scripts/validar-frontend.sh`. Estavam escritos, commitados e mortos desde a
> Rodada 6. O glob agora inclui `frontend/fixtures/*.test.ts` nos dois lugares; a suíte foi de 325
> para **424 testes**, todos verdes.

**Pendências do autor:** rodar a migração `028` no Postgres (junto com a cadeia `001`–`027`, que
segue nunca executada em produção) e o `urbi-empacotar`. Nada aqui toca `schema.json` — as premissas
novas moram na coluna `config` (json) da camada, que não exige DDL.

**Nota de ambiente:** `scripts/validar-backend.sh` **não rodou completo nesta sessão** — aborta na
etapa 1/5 porque `node_modules/@urbiverso/sdk` não existe neste clone remoto (o `CLAUDE.md` afirma
que está em disco; nesta máquina não estava). Rodei as duas etapas que não dependem do SDK:
`scripts/migracoes-harness.mjs` verde (contrato, banco vazio, reexecução e cadeia completa, com uma
camada semeada no harness para exercitar a transformação) e o guard de `versao` conferido à mão
(1 migração nova, versão bumpada). O typecheck do backend não foi exercido — mas esta entrega **não
altera nenhum arquivo em `backend/`**.

---

## Rodada 7 — Fases 9–10 concluídas (E41–E46, issues #349–#354), portão antes da Fase 11 (2026-08-11)

Sessão contínua a partir do checkpoint anterior, uma issue de cada vez, mesma disciplina de
branch → PR → CI verde → merge → confirmação de fechamento via `issue_read`.

- **Fase 9 — Avançado: Resultados** (E41–E43, #349–#351): reconstruiu a tabela de fluxo reduzindo-a
  aos blocos pedidos (Receita Bruta + grupos de Receitas, 5 tipos de Custos, Fluxo), absorveu o
  funding do Capital Stack nas categorias de receita/custo via `fundingNoFluxo()` (nova função pura
  em `capital-stack-motor.ts`, fonte única para tabela e exportação), preservando as KPIs
  desalavancadas (§8.1) com uma nova linha "Fluxo de Caixa Livre (antes do funding)"; renomeou a
  seção para "Resultados"; e dividiu em três sub-abas (Fluxo de Caixa · Proforma · Análise
  Financeira), com `proforma-avancado.ts` novo derivando a leitura econômica do mesmo `FluxoCalc` do
  Fluxo de Caixa (não do `proforma.ts` do Preliminar, que precisa de campos fixos que o Avançado não
  tem).
- **Fase 10 — Avançado: Cenários** (E44–E46, #352–#354): variação % dos 6 KPIs de `kpisFluxo()`
  passou a viver DENTRO da caixa do card (D7 — abandonou `urbi-kpi` nesses cards por markup + tokens
  próprios, já que o primitivo não tem slot); Exposição Máxima passou a comparar por MAGNITUDE
  (`Math.abs`, `maiorMelhor=false`) em vez do valor assinado — exposição maior agora é seta pra cima
  + vermelho, menor é seta pra baixo + verde; e o gráfico de Cenários passou a mostrar SEMPRE as duas
  séries (Cenário real × simulado, com `marcadores`), mesmo com os sliders em 0% — fechando o ponto
  que a #264 tinha deixado pendente de confirmação.

**Todas as 6 issues de E41 a E46 estão fechadas** (confirmado via `issue_read` após cada merge).
Nenhum portão de fase pulado.

**Próximo passo — Fase 11 (E47/#355), isolada por exigência explícita do autor**: reescrita do
Funding/Capital Stack. Na data desta entrada continuava **bloqueada pela D6** — faltava o autor
anexar o documento `fluxo_investidor_FORMULAS`, que não estava no repositório. Sessão parou aqui;
não avançou unilateralmente para a última fase sem esse documento.

> ✅ **Desfecho (2026-08-12):** o autor anexou a planilha em 2026-08-11, o diagnóstico exigido pelo
> critério de aceite foi publicado como comentário da #355 antes de qualquer código, e a Fase 11 foi
> entregue pelo **PR #412** — 3 operações independentes (`financiamento_producao` única por estudo ·
> `divida` · `equity` em 2 modos) em `frontend/funding-motor.ts`, `frontend/tela-funding.ts` e
> `backend/rotas/funding.ts`, tabela `avancado_funding_operacoes` (migração `029`), com o Capital
> Stack removido do código. `financiamento_producao` **não** migrou para a matemática de calendário
> da planilha nova: preservou o modelo da #405 (§4.3), por decisão do autor de 2026-08-12.
> A spec entrou no repo só depois, pela **#413** — ver a entrada de 2026-08-17 no topo.

---

## Rodada 7 — Fases 1–8 concluídas (E01–E40, issues #309–#348), portão antes da Fase 9 (2026-08-10)

Sessão contínua, uma issue de cada vez, cada uma com seu próprio branch → PR → CI verde → merge →
confirmação de fechamento (nunca assumido). Sem desvio do plano de execução E01→E47.

- **Fases 1–6** (E01–E26, Preliminar/Mercado-IA/Resumo-KPI/Cronograma/Tipologias): mergeadas em
  segmentos anteriores desta mesma sessão.
- **Fase 7 — Avançado: Custos** (E27–E32, #335–#340): reverteu categorias obrigatórias (D5, com
  alerta de duplicata em vez de bloqueio), achatou a distribuição do Preço num único select, alinhou
  os campos de permuta física lado a lado, somou a área permutada no rodapé de Terreno, acrescentou
  `lancamento` às âncoras de Cronograma (migração `026`, `versao`→`0.1.25`) e o aviso de unidades não
  alocadas em Tipologias.
- **Fase 8 — Avançado: Receitas** (E33–E40, #341–#348): nome padrão "Nº Grupo" por maior sufixo
  (não contagem — corrige colisão pós-exclusão), removida a badge de periodicidade e o texto redundante
  de "100%", campo Nº Parcelas oculto (não só desabilitado) em "Ao longo da obra", repasse travado em
  1 mês após a obra nos três pontos do motor, RET promovido a controle GLOBAL do estudo (migração
  `027`, `versao`→`0.1.26`, saiu do bloco Definições em Receitas para Custos → Financeiro), Absorção
  de vendas passou a acompanhar o Pré-lançamento do Cronograma com soma travada em 100% (frontend e
  backend) e a janela comercial renomeada para "Pós-chaves".

**Todas as 40 issues de E01 a E40 estão fechadas** (confirmado via `issue_read` após cada merge, não
assumido pela existência do PR). Nenhum portão de fase pulado.

**Próximo passo — Fase 9 (E41–E43, #349–#351)**: reconstrução da tabela de fluxo (absorve o Capital
Stack legado nas categorias de receita/custo, cruza a fronteira arquitetural que hoje separa
`fluxoLivreMensal` do funding) e a divisão em três abas (Fluxo de Caixa/Proforma/Análise Financeira).
São os dois itens 🔴 muito alta risco do plano inteiro, fora **E47**/#355. Sessão parou aqui para
confirmar com o autor antes de entrar nessa fase — não é decisão unilateral de continuar.

---

## Rodada 7 — planejamento e abertura das 47 issues (2026-08-10)

O autor entregou `lista_bugs_20260807.xlsx` (47 itens, numerados 1–41 e 43–48 — **o item 42 não
existe na planilha**; 4 abas extras `#38`/`#39`/`#43`/`#45` continham só imagens de referência,
extraídas e anexadas às issues correspondentes). Esta sessão fez o diagnóstico completo de cada
item (3 agentes de exploração em paralelo cobrindo Preliminar, Cronograma/Tipologias/Receitas e
Custos/Fluxo/Cenários/Funding), montou uma ordem de execução em **11 fases com portão de merge**
entre elas (E01→E47, respeitando pré-requisitos), e criou as **47 issues** (`#309`–`#355`) no
GitHub, uma por item, com o diagnóstico `arquivo:linha`, o que fazer e o critério de aceite.

**Ponto de partida:** zero issues abertas antes desta sessão (a Rodada 6 estava de fato encerrada),
`main` em `54d7df0`. A cadeia EVI de recebíveis (bloqueio de rodadas anteriores) já estava integrada
pela #283 — não afeta esta rodada.

**Achados transversais registrados nas issues:**
- Vários itens (15, 20, 47) podem já estar corrigidos na `main` e o autor estar reportando contra a
  **versão publicada**, que segue atrás por causa das pendências crônicas do autor (`urbi-empacotar`,
  sync do `schema.json` pelo SDK, migrações reais no Postgres). As issues correspondentes (#313,
  #329, #354) pedem confirmação contra a instância antes de qualquer mudança de código.
- Causa-raiz comum aos itens 9 e 12 (#310, #320): o campo `*_canonico` sempre ganha do campo por
  unidade (`proforma.ts:100`), mas duas rotinas da tela (VGV sem permuta e a sensibilidade) escalam
  só os campos legados — o resultado é a mesma linha repetida e Bear=Base=Bull.
- `urbi-kpi` (monorepo) não tem slot nem prop de variação — é a causa de #326 (sobreposição) e #352
  (variação fora da caixa); a correção fica inteira no app (wrapper CSS / card próprio), sem exigir
  mudança no SDK nem bump de `shell_min`.
- Seis decisões (D1–D7) ficaram documentadas issue a issue, com o padrão seguido na ausência de
  resposta do autor. A mais bloqueante é **D6**: a #355 (item 48, reescrita do Funding/Capital
  Stack) está formalmente bloqueada até o autor anexar o documento `fluxo_investidor_FORMULAS`
  (não está no repositório) — é a última da fila de qualquer forma, e o próprio autor pediu que
  fosse trabalhada isolada de qualquer outra issue.

**Próximo passo:** implementar E01 em diante, fase por fase, com portão de merge ao final de cada
uma. `CLAUDE.md` § *Estado do backlog* foi atualizado no mesmo commit deste registro.

---

## Por que os problemas se repetem: 4 causas-raiz (2026-08-06)

O autor perguntou por que erros, imprevistos e "issues não implementadas de verdade" continuam
acontecendo, apesar das rodadas anteriores terem sido dadas como concluídas. Investigação do
histórico (git log, `docs/triagem-issues-2026-08-03.md`, o próprio `fluxo-caixa-motor.ts`) cruzada
com o estado atual das issues no GitHub. **O pior já tinha sido corrigido**: das 53 issues
"fantasma" de 2026-08-03, restavam nesta data só **4 abertas** (#252, #264, #268, #269) — o sistema
já tinha reagido ao próprio incêndio. O que faltava era parar de reagir issue a issue e prevenir a
*próxima* rodada do mesmo padrão.

**As 4 causas-raiz, com evidência:**

1. **"Mergeado" virou proxy falso de "entregue"** — sem checagem final linha-a-linha antes de
   fechar. As Rodadas 5–6 foram dadas como concluídas, mas a triagem de 2026-08-03 achou que só
   23/53 issues se sustentavam em `arquivo:linha`; 29 eram "parcial". Ex.: #256 foi dada como
   pronta, mas o `DELETE .../custos/:cid` não recusava a linha oficial de Preço — critério de
   aceite não cumprido, só o commit existia.
2. **Motor construído e testado, mas não ligado ao caminho de cálculo real** ("código morto"
   recorrente). Nove issues (#230, #232–#237, #240, #241) tinham matemática pronta e testada que o
   próprio motor declarava, em `frontend/fluxo-caixa-motor.ts:505-511`, não alimentar
   `calcularFluxo`. **Já corrigido** pela integração da #283 (`f1de233`/`2bf3969`); a varredura por
   marcadores residuais não achou mais nenhuma ocorrência fora de um caso já documentado e
   intencional (`:1905`, decisão de arquitetura sobre a fonte legada de permuta física, não bug).
3. **Falha silenciosa por natureza da plataforma** — cada guard nasceu reativo, depois do
   incidente. Aspas curvas em atributo Lit (#160) e comentário `//` em `schema.json` (derrubou a
   v0.1.19) sobreviveram a rodadas inteiras "validadas ✓" porque nenhuma etapa do pipeline lia
   aquele artefato. `guard-json.mjs` e o grep de aspas curvas só nasceram depois do estrago.
4. **Convenção de processo presumida, nunca imposta mecanicamente até quebrar.** As 53 issues
   fantasma existiam porque a regra "só `Closes #NNN` fecha issue" morava no `CLAUDE.md` do repo
   errado. De ~88 menções a issue em commit, só 6 usaram `Closes` — exatamente as 6 que fecharam.
   Mesmo padrão, de novo, em 2026-08-06: `validation.yml` sem `timeout-minutes` deixou a PR #304
   pendurada até o default de 6h do GitHub (ver seção de CI travado nesta mesma sessão).

**Padrão comum:** o processo tratava "parece pronto" (compila, testa, PR aberto, commit menciona a
issue) como equivalente a "está pronto", e só descobria a diferença via auditoria manual posterior —
nunca por um gate que existisse *antes* do incidente. As causas #2 e #4 já tinham correção mecânica.

**Tentativa e reversão do dia:** a primeira versão desta investigação (branch
`claude/blindar-fechamento-issue`) tentou endereçar #1 e #3 com dois guards novos — uma segunda
exigência de `Evidência: #NNN arquivo:linha` em cima do `guard-issue-fechamento.mjs`, e um guard
inteiramente novo (`guard-divida-conhecida.mjs`) varrendo o diff atrás de frases como "código
morto". **O autor pediu para reverter os dois** no mesmo dia: a ferramenta simples que ele queria já
existia desde 2026-08-03 (o próprio `guard-issue-fechamento.mjs`, que levou o total de issues abertas
de 53 para 4 em três dias) — as duas adições eram complexidade não pedida em cima de algo que já
funcionava, e um guard de texto não confirma critério de aceite mesmo assim (só confere se a linha foi
escrita). **Revertido**: os dois arquivos voltaram ao estado de antes desta sessão. Se a causa #1
precisar de correção mecânica no futuro, vale desenhar de novo — mas simples, e só se o autor pedir.

Causa #3 (falha silenciosa por design da plataforma) permanece sem correção estrutural — é inerente
ao UrbiVerso (prop/atributo inexistente "simplesmente não faz nada") e cada novo caso ainda vai
exigir um guard reativo específico. Registrado aqui para a próxima sessão não redescobrir o padrão do
zero.

**Sobre o `validation.yml`, separadamente:** o autor perguntou se esse workflow (CI de
typecheck/teste/build) era a causa dos problemas recorrentes. Não é — ele só existe desde
2026-08-06 (entrou "de carona" num commit da PR #303, que era sobre a issue #266, não sobre CI),
três dias **depois** das 53 issues fantasma. O único incidente que ele causou (a PR #304 pendurada
por falta de `timeout-minutes`) já foi corrigido no PR #305, mergeado. Ele roda os mesmos dois
scripts (`validar-frontend.sh`/`validar-backend.sh`) que já existiam desde antes de 2026-08-03 como
gate manual — só automatizou o que já era prática documentada. Recomendação: manter.

## CI travado na PR #304 — diagnóstico e blindagem dos workflows (2026-08-06)

**Sintoma.** A PR #304 (`agent/268-permuta-fisica-motor`, `Closes #268`) ficou sem veredito: os
quatro jobs do `pr-guards` fecharam verdes em ~10s, mas o job `validation / Testes, typecheck,
build e validadores` (run `31106430684`) entrou em `in_progress` às 13:33:05 e **nunca concluiu**,
preso no passo `Testes` (`started_at 13:33:17`, sem `completed_at`). Como a API do GitHub só serve
log de job **concluído**, não havia nada para ler — "travado e sem logs".

**Baseline que prova o travamento.** O mesmo job, no run verde imediatamente anterior
(`31105953077`, PR #303): **33 segundos no total**, passo `Testes` em **4s**, suíte inteira com
**325 testes em 2,2s**. Não é lentidão, é não-terminação.

**Causa-raiz ainda em aberto entre duas hipóteses** (o desempate é cancelar e re-rodar o job):
*infra* — corrobora o `pages build and deployment` da `main` (run `31106037967`) ter travado em
`deployment_queued` na mesma janela de 10 min, até `Timeout reached, aborting!`; *código* — o diff
da #304 são 3 arquivos e a função nova `reservarPermutasFisicas` tem laços de limite fixo; o único
`while` do motor é `periodosAnuais` (`frontend/fluxo-shared.ts:79`), que só diverge com `prazo`
infinito, e o prazo destes testes vem do `CRONO` (≈53 meses). Nenhum candidato estático convincente.

**O que foi corrigido aqui** — o defeito de processo, que é independente de qual das duas hipóteses
vencer: *um job podia pendurar por 6 horas sem produzir sinal nenhum*.

- `validation.yml`: `timeout-minutes: 10` (baseline 33s); `concurrency` com `cancel-in-progress`;
  `edited` removido dos `types` (editar a descrição do PR re-disparava a suíte pesada inteira);
  passos soltos `Testes` e `Typecheck` removidos por serem **subconjunto estrito** dos dois
  validadores — `pnpm build` fica, porque é o único passo que gera de fato `backend/rotas.js`.
- `pr-guards.yml`: `timeout-minutes: 5` nos quatro jobs (baseline 6–13 **segundos**).
- `--test-timeout=60000` em todo `node --test` (`package.json`, os dois validadores) **e** um
  `com_limite` (wrapper de `timeout`, com fallback quando o binário não existe) nos dois scripts.
  As duas defesas são necessárias e nenhuma cobre a outra: o `--test-timeout` mata teste
  **assíncrono** pendurado e diz o nome dele, mas **não pega laço síncrono** — `while(true){}`
  bloqueia o event loop e o timer do próprio runner nunca dispara; quem pega esse é o `timeout`,
  que mata o processo inteiro.
- `actions/setup-node@v4 → v7` e `pnpm/action-setup@v4 → v6`, encerrando o aviso de depreciação do
  Node 20 que aparecia em todo run ("forced to run on Node.js 24").

**Regra nova, sem exceção: todo job de CI deste repo declara `timeout-minutes`, e todo
`node --test` declara `--test-timeout`.**

**Pendências do autor** (fora do ambiente Claude Code): cancelar e re-rodar o run `31106430684` para
desempatar infra × código; decidir o **GitHub Pages** em Settings → Pages (desligar, se o site não é
usado — hoje ele deixa um ✗ fixo na `main`; não há workflow de Pages no repo, o deploy é o nativo
por branch); e tirar a #304 de **draft** antes de qualquer merge.

**Já corrigido antes deste diagnóstico, registrado para não reabrir investigação:** o run
`31105745581` falhou com `frontend/tela-fluxo-custos.ts(1033,1): error TS1128` (erro de sintaxe
real, corrigido no commit seguinte) e o run `31105863591` falhou com o binário nativo do esbuild
sendo lido como JS (`SyntaxError: Invalid or unexpected token` sobre o cabeçalho `ELF`) —
resolvido em `f04cd84`, que passou a invocar `"$esbuild_bin"` direto.

## #241 — hierarquia econômica completa no fluxo e exportações (2026-08-05)

O `FluxoCalc` agora expõe séries mensais canônicas de contratação bruta,
desconto e contratação líquida; contratação por Grupo/tipologia; Receita Bruta
por componente comercial (**À vista, Tabela curta, Tabela longa — Obra,
Repasse e Após-chaves**); e Carteira por componente (**Curta, Longa — Obra e
Saldo a repassar**). Estudos legados permanecem matematicamente inalterados e
entram numa categoria explícita, sem reclassificação retroativa.

A tabela mensal/anual ganhou blocos próprios para **Vendas contratadas** e
**Carteira de clientes**, mantendo Receita Bruta, Receita Líquida, custos e
Funding separados. CSV e PDF usam a mesma função de hierarquia; o novo gráfico
econômico compara contratação líquida, Receita Bruta, Carteira e Repasse a
partir dos mesmos arrays. Testes provam o fechamento por Grupo/tipologia e por
componente, agregação anual, grupos colapsáveis, zeros, desconto negativo e
números longos.

## #240 — invariantes e relatório de reconciliação concluídos (2026-08-05)

O módulo puro de validação passou a cobrir e distinguir: estoque/alocação e
permuta por tipologia; baixa mensal e estoque terminal; contratação
bruta/desconto/líquida; Receita Bruta, principal e juros; carteira negativa ou
terminal; repasse repetido ou superior ao recebido; dívida negativa/terminal;
e reconciliação mensal do caixa com fluxo livre e funding. A tolerância
monetária explícita permanece em R$ 0,01.

O relatório deixou de ser código isolado: a tela **Fluxo de Caixa** carrega o
catálogo, executa as invariantes a cada recálculo e mostra o diagnóstico com
código, severidade, linha/mês, esperado, encontrado e diferença. Erros são
quebras de cálculo; lacuna de funding é alerta de premissa agressiva. O mesmo
relatório acompanha CSV e PDF, inclusive com o estado “Tudo reconciliado”.

Os testes dedicados cobrem sucesso e falha de produto, contratação, carteira,
repasse, dívida, caixa e a classificação não bloqueante da lacuna de capital.

## #237 — Receita Bruta canônica concluída; #241 avançada (2026-08-05)

A integração por safras da #283 já produzia `receitaBrutaMensal`, principal,
juros, carteira e repasse, mas a apresentação principal ainda chamava de
“Receita” a série líquida pós-RET e não reconciliava o bruto por linha e
tipologia.

Esta entrega cria `linhasReceitaBruta`, derivada da mesma fonte canônica do
total, com fechamento por Grupo/tipologia; adiciona o KPI **Receita Bruta —
VGV**; separa na tabela e nas exportações **Receita Bruta — VGV** de **Receita
Líquida do Projeto**; e mantém principal, juros, repasse e carteira visíveis.
O teste dedicado prova que RET e corretagem destacada não reduzem a Receita
Bruta e que as tipologias fecham exatamente com o total.

A #241 avança na hierarquia comercial e no compartilhamento das fontes entre
tela, Cenários, CSV e PDF, mas permanece aberta para o redesenho integral de
contratação e funding previsto em seu próprio escopo.

## #255 — matriz de ancoragem de custos executada e documentada (2026-08-04)

A #255 exige a matriz **5 abas × 3 tipos de âncora × (novo | legado)**. Ela existe porque a
correção parcial já aconteceu **duas vezes**: a #120 tratou só a linha Construção, a #167 tratou só
o Início.

**Decisão sobre a dimensão "aba", para não se rediscutir:**

| Camada | A aba importa? | Por quê |
|---|---|---|
| **Backend** | ❌ não | `ancorarLinhaCusto` e `resolverTravamentoCusto` **não recebem `grupo`** — iterar 5 grupos rodaria o mesmo código 5 vezes. Argumento já registrado em `backend/rotas/avancado-ancoragem.test.ts:18-24`, e mantido. |
| **Frontend** | ✅ sim | O regime é decidido por **grupo + categoria**. É aqui que a aba muda o resultado — e era exatamente aqui que não havia teste nenhum. |

**Causa estrutural encontrada:** a classificação estava **inline no `render()` de
`tela-fluxo-custos.ts`, repetida idêntica nas três colunas** (Cronograma, Início, Duração). Essa
repetição É o mecanismo das duas correções parciais — corrigir uma coluna e esquecer as outras.

Extraída para `regimeCronogramaLinha` em `frontend/fluxo-shared.ts`, com 5 regimes:
`sem_cronograma` (Corretagem #121; permuta e Preço distribuído #194) · `fixo_obra` (Construção
#120) · `fase_ancora` (#167) · `evento_fixo` · `customizado`. `eConstrucao` e
`CATEGORIA_CONSTRUCAO` migraram junto, para o lado dos predicados irmãos.

**A matriz, em `frontend/custos-ancoragem.test.ts` (13 testes):** 5 abas × 4 formas de ancorar
(evento fixo, fase do Cronograma, customizado e **legado sem o campo gravado** — o caso que a issue
relatava descoberto); as exceções legítimas com seus números de origem; a precedência entre elas; e
robustez a entrada nula/parcial.

**Garantia da extração:** um teste reproduz literalmente o `if`-chain original e exige concordância
em **960 combinações** (5 abas × 4 categorias × 3 subcategorias × 4 modos de distribuição × 4
âncoras). Reordenar as condições em `regimeCronogramaLinha` quebra esse teste — que é o ponto.

266 testes de frontend verdes. Sem migração, sem schema: `versao` segue `0.1.19`.

---

## Triagem executada: 23 fechadas, 30 seguem abertas com o que falta (2026-08-03)

> 📌 **Tudo nesta entrada é o estado de 2026-08-03 e ficou como está, de propósito** — é registro
> histórico, não descrição do runtime. **Três afirmações dela venceram**, e ficam listadas aqui em
> vez de serem editadas frase a frase no corpo (foi tentado; o resultado foi um texto que se
> contradizia em dois parágrafos):
>
> | O que a entrada diz | O que vale hoje |
> |---|---|
> | as funções de safra "NÃO estão ligadas a `calcularFluxo`" e **"nenhum estudo real passa por elas"** | a **#283** ligou: `recebimentoBrutoMensal` consulta `recebiveisComponentesLinha` primeiro (`fluxo-caixa-motor.ts:1353`) e o `FluxoCalc` agrega as séries (`:2040-2046`) |
> | a #283 está **"não implementada de propósito"** | implementada e mergeada |
> | o que resta da #281 é **`exportar.ts:10` ter o seu próprio formatador** | `exportar.ts` passou a **importar** `fmtR$`; o que resta são `fluxo-tabela.ts:34`, `tela-proforma.ts:314` e `tela-fluxo-receitas.ts:382-383` |

Conferência das 53 issues **contra o código da `main`**, critério de aceite a critério de aceite.
Relatório com evidência `arquivo:linha` por issue: `docs/triagem-issues-2026-08-03.md`.

| Veredito | Qtd | Issues |
|---|---:|---|
| ✅ CONFIRMADA — fechada com comentário de evidência | **23** | #220–#229, #231, #244, #246, #247, #249, #253, #258, #261, #265, #267, #270, #271, #278 |
| 🟡 PARCIAL — segue aberta, com comentário do que falta | **29** | #230, #232–#238, #240, #241, #245, #248, #252, #255–#257, #259, #260, #266, #268, #269, #272–#277, #279, #281 |
| ⚪ NÃO É CÓDIGO — depende do autor | **1** | #264 |

**Menos da metade se sustenta no código.** Fechar as 53 em bloco teria enterrado 29 pendências
reais. Confirmado no GitHub após a execução: **31 issues abertas** (30 + a #283 nova), exatamente o
previsto.

**Achado estrutural — a #283 nasceu daqui.** Nove issues da cadeia EVI de recebíveis (#230,
#232–#237, #240, #241) têm a matemática construída e testada, mas **não ligada ao cálculo real**.
Não é inferência: `frontend/fluxo-caixa-motor.ts:505-511` declara que as funções "NÃO
estão ligadas a `receitaMensalLinha`/`calcularFluxo`" e que "o motor legado continua sendo o único
caminho de cálculo real". `pmt`, `pagamentosPrazoFixo`, `pagamentosAteMarco`, `pagamentosConcentrado`,
`receitaBrutaSafra`, `jurosSafra`, `componentesEfetivosSafra` existem, têm teste, e **nenhum estudo
real passa por elas**.

A **#283** (`[EVI-023] ligar o motor de componentes/safras ao calcularFluxo`) foi aberta com o
escopo, o raio de impacto (10 módulos consumidores, fixtures Calliandra a revalidar) e a
**precondição de UI**: `frontend/tela-fluxo-receitas.ts:748+` ainda edita o modelo legado
(`entrada`/`pct`/`parcelas`), e `ComponentePagamento` não aparece em tela nenhuma. Não implementada
de propósito — ligar o motor muda o resultado de todo estudo existente e exige decisão de
compatibilidade do autor.

**Correção de doc pega pela triagem:** o `CLAUDE.md` afirmava que `fmtR$` usava
`maximumFractionDigits: 0`. Falso desde `e72c111` — `viab-format.ts:14` usa 2 casas. A nota foi
corrigida; o que resta da #281 é `exportar.ts:10` ainda ter o seu próprio formatador.

**Confiabilidade da triagem:** 6 verificadores em paralelo, um por família de issues, cada um
conferindo contra o código. **11 vereditos ✅ foram re-conferidos manualmente** antes de qualquer
fechamento — todos bateram. Regra anti-carimbo aplicada: ✅ sem `arquivo:linha` vira 🟡.

---

## 53 issues implementadas continuavam abertas — faltou a keyword de fechamento (2026-08-03)

**Sintoma:** o autor tinha **53 issues abertas** no GitHub descrevendo trabalho já feito, mergeado e
declarado concluído neste arquivo e no `CLAUDE.md` — as Rodadas 5 (EVI, #220–#241) e 6 (lista de
bugs, #244–#281) inteiras.

**Causa raiz (confirmada por contagem em `origin/main`):** os commits citam a issue como **menção**,
nunca como keyword de fechamento:

```
fix(terreno): garantir uma única linha Preço obrigatória, também em legados (#256)
feat(financeiro): motor dos 4 instrumentos + waterfall (FIN-04+05+06+07, #273-276)
feat(financeiro): aba Capital Stack — editor de camadas (FIN-08+09, #277+278)
```

| keyword na `main` | ocorrências | issues fechadas |
|---|---|---|
| `Closes #NNN` | 6 | **6** (#239, #250, #251, #254, #262, #263) |
| `Fixes` / `Resolves` | 0 | 0 |
| menção `(#NNN)` sem keyword | ~82 | **0** |

As 6 que usaram `Closes` são exatamente as 6 que fecharam. **A falha é silenciosa** — não há erro, o
PR mergeia, e a lista de pendências passa a mentir sobre o estado do projeto.

Duas armadilhas específicas, que uma regra genérica não pega: **intervalo/composto** (`#273-276`,
`#277+278`) não fecha nem com keyword — o GitHub exige a keyword repetida por issue; e
`Closes #1, #2` fecha só a **#1**.

**Por que a regra não pegou:** ela existe, escrita em detalhe — mas no `CLAUDE.md` do monorepo
`urbiverso/urbiverso`. O `CLAUDE.md` **deste** repo, o único que uma sessão trabalhando no app lê,
não dizia nada sobre fechamento de issue.

**Prevenção implementada:**
- `scripts/guard-issue-fechamento.mjs` (novo) — barra PR que cita issue sem declarar o que faz com
  ela. Detecta menção sem keyword, intervalo/composto e keyword seguida de lista. Escape consciente
  para citação legítima: `Sem-fechamento: #NNN <motivo>`. Não obriga a fechar — obriga a **decidir**.
  Node puro, sem dependência, mesmo padrão do `guard-json.mjs`.
- Job `issue-fechamento` no `.github/workflows/pr-guards.yml`, lendo corpo do PR **e** mensagens dos
  commits (o GitHub fecha pelos dois; foi na mensagem de commit que as 53 foram citadas).
- `CLAUDE.md` — seção nova **§ Fechamento de issue** com a tabela das formas que falham caladas, e
  correção da § Estado do backlog, que declarava as rodadas concluídas sem dizer que as issues
  seguiam abertas.

**Verificado:** 9 casos de fixture nos dois sentidos (entrega com `Closes`, menção nua, intervalo,
lista, `Sem-fechamento:`, `Fecha` em português, auto-referência da própria PR, PR sem issue,
multi-keyword) · **contraprova histórica**: o guard reprova os 4 commits reais que causaram o
problema (`4f920a6`, `bbf87eb`, `1b6eea9`, `e7d11f4`), apontando `#273-276` pelo nome.

**PENDENTE — não feito nesta sessão, por decisão do autor (custo de tokens):** conferir os critérios
de aceite das **53 issues** uma a uma contra o diff e **fechar as cumpridas**. O levantamento já
está pronto: **todas as 53 têm commit de implementação mergeado na `main`** (mapeamento
issue→commit feito nesta sessão), e uma amostra foi validada em profundidade (#244 →
`montarCopiaEstudo` em `backend/rotas/estudos.ts`, com 3 testes dedicados, critérios atendidos).
**Mas "tem commit" ≠ "critério de aceite cumprido"** — a conferência real continua devendo. Duas
exceções já conhecidas: a **#254** (epic de rastreio, sem diff próprio) já fechou, e a **#264** tem
critério de aceite que não é código (confirmação da versão publicada na instância).

---

## Release v0.1.19 reprovada na instalação — comentário `//` no `schema.json` (2026-08-03)

**Sintoma:** o modal "Atualizar Estudo de Viabilidade" mostrava `v0.1.19_b57117c` (rótulos
`schema · roda migração`, `homologada`, `recomendada`) e recusava com **"Pacote reprovado na
validacao"**.

**Causa raiz (confirmada rodando o validador do shell, não por hipótese):** a fase 4 da cascata de
áreas (commit `4041d1f`) inseriu um bloco de **8 linhas de comentário `//`** no `schema.json`
(linhas 46–53, descrevendo a tabela de áreas em cascata). **JSON não tem comentário.** O shell faz:

```
shell/backend/src/validacao/schema.ts
  try { raw = JSON.parse(conteudo); }
  catch (e) { return [{ check: 'schema', detalhes: `JSON invalido: ${e.message}` }] }
→ validacao.ok = false
→ instalacao-apps.ts:463  falhar('validacao', 422, 'Pacote reprovado na validacao')
```

O pacote era reprovado **antes de o shell olhar uma única tabela** — nada a ver com a migração 020,
com o bump `0.1.18→0.1.19` (que está correto) nem com conflito de dado no banco (esse teria a
mensagem diferente, "Pacote reprovado no dry-run de schema"). Era a primeira vez em toda a história
do repo que o `schema.json` continha comentário: o commit anterior (`9e577df`) tinha zero.

**Por que atravessou tudo em verde** — é a mesma família do #160/#162 (falha silenciosa que nenhuma
etapa enxerga): `tsc`, os 334 testes, o `esbuild` e o harness de migrações **não leem o
`schema.json`**. Quem lia era o `scripts/validar-schema.mjs` (que faz `JSON.parse` estrito, criado
depois do pacote `0.1.12` reprovado por `"tipo": "logico"`) — mas ele é a **etapa 2/5** do
`validar-backend.sh`, e a **etapa 1/5 aborta com `exit 1` quando `node_modules/@urbiverso/sdk` não
existe**, que é a regra do ambiente Claude Code (SDK privado, 401). Ou seja: o único parse estrito
do repo nunca chegava a rodar aqui.

**Correção:**
- `schema.json` — as 8 linhas de comentário removidas. Diff de **8 deleções e nada mais**: nenhuma
  tabela, coluna, tipo ou índice mudou. O conhecimento que o comentário carregava já vive nos
  lugares certos — a semântica `_modo`/`_valor` no cabeçalho de `frontend/areas-cascata.ts`, e a
  soma de `faixas_nao_edificaveis_pct`/`areas_privativas_nao_vendaveis_pct` no cabeçalho da
  `migracoes/020_areas_cascata_loteamento.js`.
- `scripts/guard-json.mjs` (novo) — guard de JSON estrito para `schema.json` e `manifesto.json`.
  **Não depende de SDK, rede nem `node_modules`**, que é exatamente o que fazia o check existente
  ser pulado. Quando reprova, aponta a linha e lista as linhas de comentário.
- Ligado em **três** pontos, para não depender de ninguém lembrar: etapa 1/5 do
  `validar-frontend.sh` (o script que sempre funciona neste ambiente), etapa **0/5** do
  `validar-backend.sh` (**antes** do portão do SDK que abortava cedo) e job `json-estrito` no
  `.github/workflows/pr-guards.yml` (só `node`, sem credencial — pega quem não rodou nada local).

**Verificado nesta sessão:** o `validador-schema.ts` real do shell rodado contra o `schema.json`
corrigido (via `node --experimental-strip-types`, os dois arquivos são TS só de anotação) →
**19 tabelas, zero erros**; harness de migrações verde (contrato, banco vazio, reexecução e cadeia
001→020); guard reprovando o estado anterior e passando no corrigido (contraprova com `git stash`).

**`versao` continua `0.1.19`** — e tem que continuar: a `versao` descreve o **schema**, e o schema
não mudou (só saiu comentário). Como não há degrau de versão, a plataforma só instala este build
pelo caminho **mesma versão com `build_sha` à frente**, o que exige a tag carregando o sha:
`viabilidade-v0.1.19_<sha8>`. Disparar o `release.yml` por **workflow_dispatch** (Actions → release
→ Run workflow), que gera a tag com sha sozinho. Tag sem sha trava o upgrade dentro da mesma versão.

---

## Fase 10 — Fechamento da trilha: Rodadas 5 (EVI) e 6 (lista de bugs) ENCERRADAS (2026-08-02)

Em 2026-08-01 o autor aprovou uma **trilha única de 10 fases** unificando a Rodada 5 (EVI,
#220–#241) e a Rodada 6 (lista de bugs, #238/#239/#244–#281 — 37 destinos), plano em
`~/.claude/plans/me-ajude-a-criar-crystalline-wombat.md` (fora do repo). Esta entrada fecha a
trilha; o detalhe de cada fase individual não foi registrado neste arquivo fase a fase — só nesta
entrada de fechamento — porque as sessões da trilha inteira ocorreram em sequência contínua.

### O que foi entregue, por fase

- **Fase 0** — aprovação das 12 emendas da revisão Calliandra (issues #220,#227,#229,#230,#231,
  #232,#233,#234,#236,#237,#240,#241), com 4 decisões de autor resolvidas (`N_s≤0` bloqueia,
  corretagem sobre bruto/VGV, modelo de 4 componentes, juros no mês da contratação default falso).
- **Fase 1** — ganhos rápidos de UX/navegação, zero matemática: #244, #245, #247, #250+#251, #262,
  #263, #264 (sem diff — ver nota abaixo), #265.
- **Fase 2** — portões #220 (fixtures dourados Calliandra) e #221 (inventário de dados legados).
- **Fase 3** — nomenclatura (#222, #223) + cronograma (#224→#225→#226) + custos (#249+#261, #255,
  #252, #246).
- **Fase 4** — fundação comercial/fiscal/temporal EVI: #227→#228→#229, #230, #231.
- **Fase 5** — recebíveis por safra, o núcleo matemático: #232, #233 (corrige a premissa publicada
  errada — 1ª parcela é `s+1`, não no mês da venda), #234, #236, #237, #235.
- **Fase 6** — valor canônico + terreno: #259→#281→#260→#256→#257→#258(#266→#267→#268)→#253. 4
  migrações novas, `versao` 0.1.12→0.1.16.
- **Fase 7** — #238, permuta financeira bruta/líquida do terreno. 1 migração, `versao`→0.1.17.
- **Fase 8** — #240 (invariantes), #269 (reconciliação permuta física), #241 (apresentação/KPIs),
  #248 (editor de pagamento por componentes).
- **Fase 9** — epic #239 (Programa Financeiro / Capital Stack) + FIN-01…FIN-10 (#270–#279), em 4
  grupos. 1 migração (019), `versao`→0.1.18. Motor dos 4 instrumentos (§4), prioridade de funding
  (§5) e waterfall (§6) — promovido do oráculo de 16 golden cases do #270 em vez de reimplementado,
  por não existir planilha real de Capital Stack para comparar.
- **Fase 9 (segunda verificação, pedida pelo autor após o merge)** — releitura linha a linha de
  tudo contra `docs/viabilidade/funding-capital-stack.md`. **3 defeitos reais corrigidos:** ordem
  principal×remuneração invertida no §6.1 (Preferred Equity modo A pagava a remuneração antes do
  principal); migração 019 gravava `preferred_equity` com um shape que o motor nunca lê
  (`aporteValor`/`retornoTipoLegado` em vez de `aportes`/`modo`) — todo instrumento migrado do
  Bloco G ficaria permanentemente inerte mesmo após ativação; `prioridade_pagamento` (coluna real,
  campo do §9) nunca era lida pelo motor nem editável na UI. Nenhum dos 16 golden cases exercia os
  3 cenários (exigem caixa insuficiente concorrente ou 2+ instrumentos do mesmo tipo). **2 lacunas
  documentadas, não corrigidas** (decisão de produto pendente): só um Sponsor Equity é simulado por
  vez; ambiguidade de leitura §3.1×§7 sobre a ordem de aportes vs. cálculo de necessidade.
- **Fase 10 (esta entrada)** — fechamento: confirmado que as 59 issues distintas das duas rodadas
  estão mergeadas na `main`, exceto #254 (fecha por rastreio, sem diff próprio) e #264 (ver nota).
  Suíte completa (313 testes), harness de migrações e build (esbuild) verdes na `main` pós-merge.
  `CLAUDE.md` atualizado declarando as duas rodadas encerradas.

### Nota sobre #264

O último release publicado antes da trilha era `viabilidade-v0.1.12_6655ac74` (2026-07-29). A `main`
já mostra as duas séries de Cenários quando qualquer slider sai do zero, e o estado 0% é decisão
explícita das #131/#132 — não sobrou bug de código. O critério de aceite restante da #264 é o autor
confirmar, no ambiente autenticado, que a instância publicada roda uma versão que inclui todo o
trabalho desta trilha (senão o sintoma reaparece por build desatualizado, não por regressão).

### Pendências do autor no ambiente autenticado (consolidado)

`urbi-empacotar`; sincronização do `schema.json` pelo SDK (`analise_mercado`/`mercado_regioes`/
`mercado_coletas` + a tabela nova `avancado_capital_instrumentos`); execução real da cadeia
completa de migrações `001`–`019` no Postgres (nunca rodada em produção); confirmação de que o
shell descobre `export { rotinas }` em `backend/rotas.ts`; configuração de
`mercado_busca_url`/`mercado_busca_chave`; e a confirmação de versão publicada da #264.

---

## Planejamento da lista de bugs — 24 itens, Rodada 6 aberta (2026-08-01)

Branch `claude/viabilidade-buglist-matrix-t2yjz3`, a partir de `c0586ef`. Sessão **documental e de
backlog**, conforme autorização explícita do autor. **Diff só em `.md`** —
`git diff --stat c0586ef -- ':!*.md'` volta vazio. Sem schema, sem migração, sem backend, sem
frontend, sem `manifesto.json`; `versao` **não muda**.

### O que foi feito

A planilha `lista_bugs_revisada_para_issues_todos_itens.xlsx` trouxe **24 itens**. Cada um foi
conferido **contra a `main`**, com evidência em `arquivo:linha`, e recebeu um destino GitHub
individual. **Zero itens sem destino; zero implementações duplicadas.**

| | |
|---|---:|
| Novas issues, epics e trackers | **22** (#244–#265) |
| Sub-issues da epic de permuta física | **4** (#266–#269) |
| Issue existente emendada (item 16) | **#238** |
| Issue existente convertida em epic (item 24) | **#239** |
| Sub-issues do programa financeiro | **10** (#270–#279) |
| Issues implementadas | **0** |

Mapa mestre em `docs/lista-bugs-planejamento-2026-07-31.md`; especificação do item 24 em
`docs/viabilidade/funding-capital-stack.md`.

### Cinco correções ao diagnóstico recebido

O backlog anexado à planilha divergia do código em cinco pontos. **Todas as issues foram abertas já
com a versão corrigida** — e a razão de cada divergência ficou registrada, para não se reintroduzir:

1. **#249 (item 6) — a assimetria Início × Duração é de backend também.** O diagnóstico dizia que
   "a tela não aplica a regra". A rota **aceita deliberadamente** sobrescrever a duração derivada
   (`backend/rotas/avancado.ts:1130,1144` — `if (req.body.duracao_meses === undefined)`) enquanto
   trava o início com 422 (`:1134,1148`). Corrigir só a UI deixaria a API divergente. Pior: quando
   o Cronograma muda, `reancorarCustos` reescreve as duas grandezas e apaga sem aviso a duração
   editada.

2. **#257 (item 14) — a regra de migração proposta era insustentável.** O backlog mandava migrar
   por `distribuicao_modo` (`unit_delivery`→física, `sales_revenue`→financeira). Mas
   `fluxo-caixa-motor.ts:385` trata **toda** linha `Preço/Permuta` como permuta *financeira*, e
   `distribuicao_modo` é curva de rateio (`tela-fluxo-custos.ts:163-167`: receita em caixa × VGV
   vendido). A permuta física vem de `unidades_permutadas` nas Tipologias. A regra proposta
   removeria a dedução de caixa de linhas financeiras e contaria a permuta física em dobro.
   **Regra aprovada pelo autor: toda `Permuta` legada → `Permuta financeira`.**

3. **#259 (item 17) — "o Preliminar já está correto" precisava de ressalva.** São **duas
   arquiteturas**: Premissas guarda um campo por unidade e tem a heurística de round-trip da #119
   (`tela-premissas.ts:334-358`), que falha quando o campo companheiro está dessincronizado; Custos
   guarda **um único** `orcamento_valor` + `orcamento_unidade` e arredonda à precisão de exibição a
   cada clique (`tela-fluxo-custos.ts:873-875,882-896`), sem preservação nenhuma. Não dá para
   "copiar a regra do Preliminar" — o contrato canônico tem de cobrir as duas.

4. **#262 (item 20) — escopo reduzido.** A parte de "empurrar cards vizinhos" **já foi corrigida
   pela #176** (`min-width:0`, `fluxo-tabela.ts:53-57`). O que sobra é `.kpi-var` em
   `position:absolute` (`:58-63`) sobrepondo o valor dentro do card.

5. **#265 (item 23) — é reversão de decisão, não correção de descuido.** `table.cen{width:auto}` foi
   introduzido de propósito pela #187 (ver a entrada dela mais abaixo neste arquivo: "tabela deixou
   de esticar a 100%"). A issue registra isso e pede a reversão consciente.

### Diferença de release — descartada como causa, com prova

O último release publicado é **`viabilidade-v0.1.12_6655ac74`** (2026-07-29 15:18).
`git log 6655ac74..origin/main` devolve **somente commits de documentação**.

> **Não há código na `main` além do que já foi publicado.** Se o autor ainda vê o sintoma dos itens
> 2, 20, 22 e 23 no app instalado, a instância está rodando **build anterior** (v0.1.4 ou mais
> velho) — não é a `main` que está atrás.

Isso muda o item 22 de "bug" para "verificação + decisão": a `main` **já mostra as duas séries**
quando qualquer slider sai do zero (`tela-cenarios.ts:250-260`); o estado 0% é decisão explícita das
#131/#132. O trabalho real da #264 é confirmar a versão instalada e registrar/testar a decisão do 0%.

### Decisões do autor nesta sessão

1. **Alvo do item 24 = `Viabilidade → Financeiro`** (`tela-financeiro.ts`, o Bloco G), conforme a
   especificação §1 e a #239. A planilha registrava "Seção: Custos · Aba: Financeiro", mas o
   conteúdo do pedido é o do Bloco G. `Custos → Financeiro` permanece grupo de custos operacionais —
   a FIN-10 (#279) declara isso ao encerrar o programa.
2. **Taxonomia GitHub = prefixo no título** (`[BUGLIST-0NN]`, `[FIN-0N]`), labels só
   `bug`/`enhancement`. Nenhum label novo — mesmo padrão de `[EVI-0NN]`, preservando o que a
   auditoria da Rodada 5 registrou.
3. **Migração da `Permuta` legada = toda para `Permuta financeira`** (ver correção 2 acima).

### Contrato de precisão monetária — a decisão que fechou a #259

Ao rever a dúvida da #259, o autor fixou o princípio geral:

> **Todo valor monetário que é resultado de fórmula tem 2 casas decimais** — na apresentação, na
> entrada e no motor. Representações derivadas **não monetárias** (`% do VGV`, `R$/m²`) carregam
> **precisão plena** internamente e arredondam **só para exibir**.

Isso responde a pergunta arquitetural: **o canônico é o valor monetário, a 2 casas**; percentual e
R$/m² são derivados dele. Reproduzir o caso relatado deixa de ser pré-requisito e vira caso de teste.

Registrado como convenção **C7** (`padrao-incorporacao.md`, Anexo A) e replicado no `CLAUDE.md`, no
`INSTRUCOES-CODE.md`, em `modelo-de-dados.md` (§ Regras de precisão, agora separando **precisão de
persistência** de **precisão de resultado**) e em `formulas.md`.

**Ao verificar o alcance do princípio no código, apareceu uma violação que não estava em issue
nenhuma:**

| Ponto | Casas hoje | |
|---|---|---|
| `frontend/viab-format.ts:8` — `fmtR$`, **53 usos em 11 telas** | **0** | ❌ |
| `frontend/tela-fluxo-custos.ts:638,873-875` — Orçamento em `rs` | **0** | ❌ |
| `frontend/exportar.ts:9` — `toFixed(2)` | 2 | ✅ |
| `frontend/fluxo-caixa-motor.ts` — resultados monetários (`Math.round` só em meses) | float | ❌ |

**A tela e a exportação mostram números diferentes para o mesmo estudo hoje** — a persistência nunca
foi o problema (`decimal(12,2)` desde sempre). Como `fmtR$` é definido num ponto só, a correção é
pequena, mas muda **toda** a apresentação monetária do app de uma vez; por isso ganhou destino
próprio — **#281** (`BUGLIST-017-A`), sub-issue da #259 — em vez de virar ajuste pontual. A
quantização dos resultados do motor entrou no escopo da **#260**.

Emendas aplicadas: **#259** (contrato + dúvida resolvida + sub-issue) e **#260** (quantização no
motor + fechamento de soma). Total de destinos da Rodada 6 passa de 36 para **37**.

### Pendências deixadas em aberto

- **#256 e #258** — dependem do inventário de produção (**#221**): quantos estudos têm linha `Preço`
  sem `obrigatoria=true`, e quantos têm `unidades_permutadas > 0`. Não é verificável neste ambiente.
- **#266** — base de valoração quando a mesma tipologia tem `preco_m2` diferente por Grupo.
  **Não usar média implícita**; ADR antes de código.
- **As 12 emendas EVI continuam pendentes.** A autorização desta sessão cobria editar apenas #238 e
  #239. As demais ficam como estão no GitHub, agora rastreadas pela epic **#254** — que existe
  justamente para impedir o padrão #165–#169 (backlog preparado que ninguém pega).

### Declaração

Nenhuma linha de runtime foi alterada. `frontend/`, `backend/`, `schema.json`, `migracoes/`,
`manifesto.json` e `scripts/` estão intactos. Nenhuma issue foi fechada. As #220–#241 continuam
**todas abertas, nenhuma implementada**. PR **draft**, sem merge, sem keyword de fechamento — este
PR não fecha issue nenhuma, ele as cria.

---

## Revisão de recebíveis por safras — referência Calliandra (2026-07-31)

Branch `claude/cashflow-formulas-rules-km5538`, a partir de `519bfbf`. Sessão **documental e
diagnóstica**, conforme instrução de sessão recebida do autor. **Diff só em `.md`** —
`git diff --stat 519bfbf -- ':!*.md'` volta vazio. Sem schema, sem migração, sem backend, sem
frontend; `versao` **não muda**; `validar-frontend.sh`/`validar-backend.sh` não se aplicam.

### A conclusão

> **Cada mês de contratação cria uma safra própria.** O caixa mensal é a soma dos pagamentos
> imediatos das vendas do mês com as parcelas e liquidações de todas as safras anteriores ainda
> ativas — e a **primeira parcela recorrente vence em `s + 1`**, não no mês da venda.

Isso **derruba uma premissa que estava escrita no repo**: o padrão anterior dizia
`prazo da safra = último mês da Obra − mês da venda + 1`, com a primeira parcela no mesmo mês. O
modelo correto é `N_s = M − s` com primeira parcela em `s + 1`. A premissa errada já tinha sido
copiada para o corpo da issue **#233 / EVI-013**, inclusive no critério de aceite.

Também ficou claro que **a "tabela longa" não é um modelo único**: prazo fixo (120 parcelas) e até
marco (parcelas até o fim da Obra + repasse concentrado) são regras temporais distintas.

### O que foi conferido, não presumido

O cenário de **prazo fixo** foi reconciliado contra `20250820_EV_Calliandra_rg_1.xlsx` (aba `Fluxo`,
coluna `Receita Total (VGV)`) e bate **exatamente** nos 10 meses de controle. A mecânica foi
reproduzida por construção: taxa mensal `1,15^(1/12) − 1 = 1,1714917%`, à vista
`20% × 0,95 × contratado`, PMT com primeira parcela em `s + 1`, N = 36 e N = 120. O mês 13 fecha em
`4 × 11.059,94 + 8 × 8.294,95 = 110.599,40` na curta.

O cenário **até Obra + repasse** vem de outro arquivo, não fornecido. Os inputs que faltavam foram
reconstruídos por engenharia reversa e fecham nos três pontos de controle: base
R$ 28.547.740,29 uniforme em 12 meses (R$ 2.378.978,36/mês), 15% / 15% / 70%, taxa zero.

**Achado crítico:** nenhum dos dois cenários trazia base contratada nem curva de absorção — sem
elas a fixture dourada de **#220**, que é o portão da Rodada 5 inteira, não era construível. Os
inputs verificados entraram no Anexo G do padrão funcional e na §11 da inteligência EVI.

**Sobre a `Venda Casas`:** ela é **1 de 53 lotes** (1,8868%) e tem regra própria — 240 parcelas com
30% de sinal — que **não aparece nas colunas de receita do fluxo**. As três modalidades
representadas somam **98,1132%**, não 100%. A fixture precisa isolar a base ou modelar a quarta
regra; não force fechamento artificial. Calliandra, note-se, é um **loteamento**: o que se importa
dele é a mecânica de recebíveis, não produto nem custo.

### Arquivos alterados

| Arquivo | O que mudou |
|---|---|
| `docs/viabilidade/inteligencia-evi-incorporacao.md` | Substituído pela versão revisada + inputs dos cenários, origem da referência e detalhe da `Venda Casas` |
| `docs/viabilidade/padrao-incorporacao.md` | Substituído pela versão revisada + as mesmas correções, âncora do Anexo F, ponteiro EVI-015/#235 e restauração do detalhe do comportamento vigente em §11.6.1 |
| `docs/revisao-recebiveis-calliandra-2026-07-31.md` | **Novo.** Nota de revisão com a reconciliação completa e as emendas que a spec precisaria receber |
| `docs/rodada-5-evi-2026-07-31.md` | Auditoria original **preservada**; nova §2.1 com 8 linhas de divergência e correção dos ponteiros de seção que a renumeração do Doc 2 invalidou |
| `docs/issues-evi-propostas-2026-07-31.md` | Corpos originais **intactos** + nova seção *Emendas pendentes de aprovação* |
| `docs/viabilidade/modelo-de-dados.md` | Seção consultiva *Evolução de domínio prevista para recebíveis* |
| `docs/viabilidade/formulas.md` | Aviso de onde vivem as fórmulas do fluxo por safras + proibição de copiar carteira do Urbitá |
| `docs/viabilidade/exportacao.md` | Linhas previstas como evolução dependente de #241 |
| `docs/viabilidade/visao-geral.md` | Nível Avançado deixou de ser descrito como "v2"; ponteiro para o modelo de referência |
| `CLAUDE.md` | Nota das 12 issues que exigem emenda; anexos A–G; nota de ambiente sobre PR via MCP |

### ⚠️ Doze issues precisam de emenda antes de serem implementadas

**#220, #227, #229, #230, #231, #232, #233, #234, #236, #237, #240 e #241.** Os corpos publicados
no GitHub **não foram tocados** — a instrução da sessão proíbe abrir, fechar, editar ou comentar
issue, e o autor confirmou essa escolha. As emendas propostas estão em
`docs/issues-evi-propostas-2026-07-31.md`, seção *Emendas pendentes de aprovação*, **pendentes de
aprovação do autor**.

A pior é a **#233**: seu critério de aceite afirma *"a 1ª parcela ocorre no mês da venda"*.
Implementá-la pelo corpo atual produz a regra errada **com aparência de aderência ao documento**.

A Rodada 5 continua com **22 issues, todas abertas, 0 implementadas**. A ordem dos portões não
mudou.

### Nada de runtime mudou

Nenhuma linha de `frontend/`, `backend/`, `schema.json`, `migracoes/` ou `manifesto.json`. O modelo
por safras **não está implementado** e nenhum documento afirma que esteja. A decisão do autor
sobre #190/#191 (Anexo F) continua vigente como comportamento do runtime: a mudança de
entendimento **não autoriza refatoração antecipada**.

---

## Alinhamento documental EVI + backlog preparado (2026-07-31)

Branch `claude/viabilidade-incorporacao-padroes-vksjs7`, a partir de `8ff6679`. Sessão
**documental e diagnóstica**, conforme instrução de sessão recebida do autor.
**Diff só em `.md`** — `git diff --stat 8ff6679 -- ':!*.md'` volta vazio. Sem schema, sem migração,
`versao` **não muda**; `validar-backend.sh` não se aplica.

### O que entrou

O commit `8ff6679` tinha largado dois documentos grandes **na raiz do repo**, fora do framework de
documentação. Esta sessão os colocou no lugar:

1. **Documento 1** → `docs/viabilidade/inteligencia-evi-incorporacao.md`. Regra de **mínima
   intervenção**: só frontmatter, comentário do framework, aviso de status consultivo e
   `Veja também`. **Nenhuma linha do conteúdo econômico foi alterada** — nenhum erro inequívoco foi
   encontrado para corrigir.
2. **Documento 2** → **integrado** em `docs/viabilidade/padrao-incorporacao.md`, que agora tem a
   espinha de 27 seções do padrão funcional. O material específico do app foi **preservado nos
   anexos A–E** (convenções de cálculo, dicionário de campos reais, modelo de dados, armadilhas
   conhecidas, API), não descartado. Cada divergência entre documento e código está rotulada como
   **Comportamento vigente** / **Modelo funcional de referência** / **Evolução dependente de
   issue** — 21 blocos ao todo. O texto usa **Grupo** e **Após-chaves**; a nomenclatura legada da
   tela está registrada, e **nada foi renomeado no código**.
3. `docs/rodada-5-evi-2026-07-31.md` — matriz de aderência, com status e classe de impacto
   (D0/U1/M2/P3/I4) por conceito e evidência em `arquivo:linha`.
4. `docs/issues-evi-propostas-2026-07-31.md` — **21 corpos de issue prontos**.

### ⚠️ As issues NÃO foram abertas

A instrução exige aprovação explícita do autor antes da abertura, e receber o documento não
equivale a aprovar. **Nenhuma issue existe no GitHub** — a consulta confirmou 0 abertas. O
`CLAUDE.md` foi atualizado na mesma alteração para registrar que existe lista preparada aguardando
decisão, justamente para não repetir o caso #165–#169.

### Achados que mudaram a lista original

- **EVI-005 encolheu**: a #165 já ancorou o Pré-lançamento ao fim do Planejamento. Sobra a **Obra**,
  cujo `inicio_mes` continua livre em `recalcularTravados`.
- **`receitaBrutaVgv` mede outra coisa**: `vgvTotal − vgvPermutaFisica` é o VGV vendável, não a soma
  dos recebimentos que o nome promete (#188). Vira EVI-009 + EVI-017.
- **Corretagem sobre base errada**: `ctxCusto.receitaTotal` parte de `vgvLinha` (VGV bruto), então
  comissão e RET incidem sobre unidade permutada fisicamente, que nunca gera caixa — enquanto a
  receita usa `vgvVendavelLinha`. Vira EVI-008.
- **Horizonte empilha sobra**: `saida[saida.length - 1] += valor` deposita no último mês tudo que
  não cabe, e o prazo derivado ignora parcelas. Vira EVI-011, **portão** para EVI-012/013.
- **Financiamento à produção é feature invisível**: os 5 campos `financiamento_*` existem no
  `schema.json` e têm controle em `tela-financeiro.ts`, mas o motor **nunca os lê**. Viola "UI e API
  andam sempre juntas" — EVI-019 tem de **decidir** entre integrar ou remover as duas pontas.
- **Não há fixture dourada** em nenhum dos 11 arquivos de teste → EVI-001 confirmada como portão.

### Validação

`bash scripts/validar-frontend.sh` verde (guard de aspas curvas + typecheck + **124 testes** +
build). `git diff --check` limpo. Links relativos de `docs/viabilidade/` todos resolvem; nenhum
`.md` sobrando em link de slug; `ordem:` removido dos dois docs tocados (o campo foi retirado do
framework).

### Limpeza dos mapas mestres antigos

A pedido do autor, os quatro mapas de backlog fechado foram **apagados**:
`docs/lotes-bugs-2026-07-20.md`, `docs/etapas-bugs-2026-07-22.md`,
`docs/sessoes-bugs-2026-07-25.md` e `docs/rodada-4-planilha-2026-07-27.md`.

Auditoria feita antes de apagar: **nenhum código, workflow, `manifesto.json`, script ou teste os
referencia** — o acoplamento era só documental (`CLAUDE.md` e entradas datadas deste arquivo). Todas
as issues das quatro rodadas estão mergeadas, então os mapas não disparavam mais trabalho.

O que **ainda valia** foi migrado antes: as decisões do autor que não se relitigam (#185 sobre a
limitação de `SerieGrafico`, #190/#191 sobre as parcelas ancoradas no cronograma da Obra, #192 sobre
a linha `Projetado`) viraram o **Anexo F** de `docs/viabilidade/padrao-incorporacao.md`, e o
detalhamento das parcelas "ao longo da obra" virou a §11.6.1. As causas raiz que a Rodada 4
descrevia já haviam sido corrigidas pelas próprias issues.

> ⚠️ **As entradas antigas deste arquivo continuam citando os quatro caminhos apagados.** Isso é
> proposital: elas são registro datado do que existia à época e não foram reescritas. Quem
> encontrar um `docs/<rodada>.md` numa entrada anterior a 2026-07-31 deve procurar no `git log`, não
> no working tree.

### 2ª auditoria: conferir cada corpo contra o código

O autor pediu a verificação dos 21 corpos contra o app real. **Quatro tinham premissa factualmente
errada** e foram reescritos; cinco tinham lacuna de dependência. Achados:

- **O recebível do Avançado já é líquido.** `receitaMensalLinha` aplica
  `fator = vglLinha(vgv, fp) / vgv`, e `vglLinha` subtrai comissão destacada e RET. Logo
  `receitaMensal` **não é** "recebimento do cliente", e o invariante da Receita Bruta não fecharia
  nem com taxa zero. Quebrava EVI-017, EVI-018 e EVI-019 de uma vez → virou **EVI-022**, a issue
  raiz da Onda 2.
- **`pos_obra` tem dois papéis.** É janela comercial **e** âncora de linha de custo, e
  `ancorarLinhaCusto` copia início **e duração**. Travar a duração em 12 travaria a manutenção
  junto. EVI-007 foi reescrita para **desacoplar** a janela do evento, o que resolve sem migração.
- **A aba Financeiro inteira é inerte** — não são 5 campos, é o Bloco G (financiamento, estrutura de
  capital, investidor, regime tributário, correção). EVI-019 foi ampliada e o eixo fiscal migrou
  para EVI-022.
- **Corretagem pode dobrar:** existe em `fluxo_pagamento.comissao` e como linha de custo obrigatória
  `pct_vgv` (#121). Com "Destacada" é contada duas vezes.
- **`cronogramaPadrao()` viola a regra da EVI-005** — cria `obra` no mês 17.
- **Lançamento pode terminar depois da Obra**, e nenhuma issue tratava o caso.

### Rodada 5 aberta — #220 a #241

Com autorização do autor, as **22 issues foram abertas**. Correspondência `EVI-0NN → #NNN` no mapa
mestre; o `CLAUDE.md` foi atualizado **na mesma alteração**, como a regra exige.

As pendências antigas (#199, #200) seguem inalteradas.

---

## #201 — Sinais de risco e insights + ENCERRAMENTO DA RODADA 4 (2026-07-29)

Branch `claude/r4-201-riscos-insights`. Não é portão. Pré-requisitos #199 e #200 já na `main`.
**Só frontend** (+ um ajuste de prompt) — sem schema, sem migração, `versao` **não muda** (o guard
do `validar-backend.sh` confirma: "0 migrações novas, versao coerente").

### A issue

Reordena e completa a tela conforme a referência visual, e fecha o requisito que o #200 deixou
gravado mas não exibido: **procedência por indicador**.

1. `frontend/analise-mercado.ts` — `lerIndicador(analise, campo)` (pura, 6 testes novos): o #200
   grava o valor em coluna própria E o bloco de procedência em `resultado.indicadores`; a tela
   precisa dos dois. Devolve `valor: null` quando falta origem — **número sem procedência é
   tratado como ausente**, que é o critério de aceite. Snapshot legado (sem o bloco) não quebra.
2. `frontend/tela-analise-mercado.ts`:
   - **cabeçalho** com a localidade da análise + data de referência + data da geração, e o aviso
     de isenção (obrigatório, não decorativo);
   - **sinais de risco subiram para o topo**, logo abaixo do cabeçalho — antes ficavam depois dos
     indicadores, contrariando a referência;
   - **limitação explícita** como cidadã de primeira classe: "Sem dado no nível da cidade —
     análise limitada a `<abrangência>`" + o texto de `limitacoes` da IA, em vez de a seção
     simplesmente sumir;
   - cada card mostra **origem + badge de confiança**, e o **insight da IA junto do indicador que
     ele explica** (`observacao`), não num bloco solto no rodapé;
   - **macro passou pelo mesmo crivo**: indicador sem fonte identificada não aparece; se nenhum
     tiver, a seção mostra estado vazio explicando, em vez de sumir.
3. `backend/mercado-ia.ts` — o prompt passa a dizer que `observacao` é o insight **daquele**
   indicador (o campo já existia no schema e já era normalizado; faltava pedir).

### Encerramento da Rodada 4

Com a #201 mergeada, **as 35 issues (#165–#169 + #172–#201) estão na `main`**. O `CLAUDE.md`
obriga quem encerra uma rodada a atualizar a seção de backlog **na mesma alteração** — feito:

- § Estado do backlog: Rodada 4 marcada como concluída, sem backlog ativo, com o aviso de que
  quem abrir/encerrar uma rodada atualiza a seção (foi a falha que originou a própria Rodada 4);
- § Merge: a autorização de auto-merge de portões **era escopada à Rodada 4 e expirou com ela** —
  não há autorização permanente hoje. Registrada também a nota de que o `gh` CLI não existe neste
  ambiente, para a próxima sessão não redescobrir;
- lista das pendências do autor no UrbiVerso, consolidada.

**Validação:** `validar-frontend.sh` verde (typecheck + **124** testes + build) e
`validar-backend.sh` verde (typecheck + 44 testes + 13 migrações + guard).

**Merge:** não é portão; mergeada a pedido explícito do autor ("resolva a última issue... pode
prosseguir e atualizar tudo no main").

---

## #200 — Rota de IA + coleta diária de mercado (2026-07-29) · PORTÃO

Branch `claude/r4-200-mercado-ia-agenda`. **Portão** (→ #201). Pré-requisito #199 já na `main`.
Traz migração (`013`) e bumpa a `versao` `0.1.11` → `0.1.12`.

Escopo **ampliado pelo autor** além da issue: além da rota de IA, entram os dois frameworks do
UrbiVerso — **IA** e **agenda (rotinas)** — para uma coleta diária de notícias e anúncios das
regiões cadastradas.

### O achado que definiu o desenho

**O framework de IA do UrbiVerso não navega na web.** `ia.consultar()` recebe texto e devolve JSON
estruturado — não há tool-use, busca nem `fetch` para o modelo (conferido em
`node_modules/@urbiverso/sdk/dist/index.d.ts`: `IAHelper` tem só `consultar`, `extrairConteudo` e
as variantes async). Levado ao autor, que escolheu **fonte externa plugável**.

Consequência, e é a decisão mais importante do PR: **sem fonte externa configurada a rotina NÃO
pergunta à IA "o que você sabe sobre a região"** — registra `sem_fonte_externa` e não grava nada.
Conteúdo de memória de modelo entraria no app com cara de notícia apurada e alimentaria a
viabilidade. Há teste garantindo que a IA sequer é chamada nesse caso.

### Frameworks usados (contratos conferidos no `index.d.ts`, não presumidos)

- **IA** — `manifesto.json` já tinha `"ia": true`. `SlotIA` inclui **`'barato'`**, usado na triagem
  diária (volume, todo dia, toda região); a análise do estudo usa o slot padrão.
- **Agenda** — `rotinas.coleta_mercado_diaria` com `frequencia: "diaria"` no manifesto;
  `HandlerRotinaApp = (ctx: ContextoListener) => Promise<ResultadoRotinaApp>` em
  `backend/rotinas.ts`, reexportado por `backend/rotas.ts` (`export { rotinas }`), que é a única
  entrada de backend do build.

### O que entrou

1. `schema.json` — `mercado_regioes` (região + palavras-chave + status da última coleta),
   `mercado_coletas` (itens com procedência), `estudos.regiao_mercado_id` e, em `analise_mercado`,
   `gerado_em` + `modelo`. Migração `013`, aditiva.
2. `backend/mercado-ia.ts` (puro) — schemas de structured output, prompts e **a trava
   anti-invenção**. `EIXOS_RELEVANCIA` reusa os 6 fatores do Apelo Comercial: o app já definiu por
   quais parâmetros se avalia uma região.
3. `backend/rotinas.ts` — a rotina diária, com fonte externa plugável, timeout, corte de payload e
   isolamento por região (uma região quebrada não derruba as outras).
4. `backend/rotas/analise-mercado.ts` — `POST` da análise (editor + `422 IA_INDISPONIVEL`), PATCH da
   região do estudo, CRUD de regiões (admin) e GET de coletas.
5. Frontend — botão "Analisar mercado" (sob demanda), seletor de região, sinais de risco, lista do
   material coletado; nova tela de config `viabilidade-config-mercado`.
6. `docs/viabilidade/analise-mercado.md` §7.

### Dois bugs que os testes pegaram (e um risco evitado)

- **`Number(null)` é `0`, e `0` é finito.** A primeira versão de `normalizarIndicador` aceitaria um
  indicador com `valor: null` como **R$ 0,00/m²** na tela — o número inventado que a camada existe
  para barrar. Corrigido com guarda de tipo explícita.
- **`scripts/validar-backend.sh` só varria `backend/rotas/*.test.ts`**, então os 16 testes novos de
  `backend/mercado-ia.test.ts` passaram batido na primeira rodada. Glob corrigido no script **e** no
  `package.json`, que tinha o mesmo buraco.
- **`urbi-textarea` evitado:** o SDK confirma `urbi:input-change` mas não expõe o nome do evento do
  textarea. Usar o palpite deixaria o campo de palavras-chave mudo sem erro nenhum — o campo de que
  a coleta inteira depende. Ficou `urbi-input` com separador por vírgula (`termosBusca` já aceita
  vírgula, `;` e quebra de linha). Trocar por textarea quando o evento for confirmado no monorepo.

**Validação:** `validar-frontend.sh` verde (typecheck + **118** testes + build) e
`validar-backend.sh` verde (typecheck + **44** testes + 13 migrações + guard "1 migração nova,
versao coerente").

**Fica para o autor no UrbiVerso:** `urbi-empacotar`; sincronização do `schema.json`; execução da
migração; **confirmar que o shell descobre `export { rotinas }` no módulo de entrada do backend**
(o `index.d.ts` documenta `export const rotinas = { nome: fn }` mas não o arquivo); e configurar
`mercado_busca_url`/`mercado_busca_chave` para a coleta sair do modo `sem_fonte_externa`.

**Merge:** portão (`Portão? = SIM` → #201) — mergeado pela sessão após validação verde.

---

## #199 — Análise de Mercado: schema e tela (2026-07-29) · PORTÃO

Branch `claude/r4-199-analise-mercado`. **Portão** (`Portão? = SIM` → destrava #200 e #201). Sem
pré-requisito. **Traz migração e bumpa a `versao`** (`0.1.10` → `0.1.11`).

### Antes: validação de backend passou a rodar aqui

A regra "backend só roda no ambiente autenticado do autor" era conservadora demais. Descoberto
nesta sessão:

- o `@urbiverso/sdk` **já está** em `node_modules/@urbiverso/sdk` com o `dist/index.d.ts`. O que
  toma 401 é *reinstalar* o pacote; o typecheck só precisa dos tipos, que estão no disco;
- só `backend/rotas.ts` importa o SDK (augmentação de tipo do Express). O resto do backend depende
  só do `express`, que é público e está no store do pnpm;
- os testes de backend importam apenas funções puras das rotas — rodam com `tsx`, sem servidor.

Criados `scripts/validar-backend.sh` (typecheck do backend + testes de rota + migrações + guard de
`versao`) e `scripts/migracoes-harness.mjs` (banco em memória: contrato, instalação virgem,
reexecução e cadeia completa). O guard barra os dois erros simétricos: migração nova sem bump e
bump sem migração — o primeiro já aconteceu de verdade na `004_fases_gantt.js`.

No caminho, os **2 únicos erros de typecheck do backend**, pré-existentes na `main`, foram
corrigidos para o portão nascer utilizável: o `PATCH /avancado/parametros` não tratava o `null` de
`atualizar()` e devolvia **500** onde cabia **404** — mesmo tratamento que o PATCH de curvas já
dava no mesmo arquivo. `CLAUDE.md` atualizado com o fluxo novo.

### A issue

**Decisão de navegação (o item crítico):** a aba "Análise de mercado" renderizava o **Apelo
Comercial**, que é outra coisa — o Apelo pontua o *ativo* (localização, infraestrutura, vetor de
crescimento), não compara o projeto com o mercado. Adotada a opção recomendada pela issue: a aba
virou a análise de verdade e o **Apelo ganhou página própria**, mesmo componente e mesmo backend.
Nada foi removido.

1. `schema.json` — tabela **`analise_mercado`** (`acesso_externo: restrito`): preço/custo por m²,
   `vso_pct`, macros (IPCA/Selic/INCC + Focus), `riscos` e `resultado` JSON, `abrangencia`
   (município/UF/nacional), `localidade`, `origem`, `data_referencia`. Guarda **só o lado
   mercado**.
2. `migracoes/012_analise_mercado.js` — aditiva, sem transformação (a entidade nasce aqui); seed
   fora da migração por contrato. `manifesto.json` `0.1.10` → `0.1.11`.
3. `frontend/analise-mercado.ts` (novo, puro) — deriva o lado **projeto**, que **não é digitado nem
   persistido**: preço = VGV ÷ área privativa (ponderado pela área, não média dos `preco_m2`);
   custo de obra = Σ grupo obra ÷ mesma área, usando as linhas **já resolvidas pelo motor** (mesmo
   argumento do #192 — a resolução de unidade mora num lugar só); VSO = absorção lida como
   velocidade, ponderada pelo VGV das fases. Tudo devolve **`null`, nunca `0`**, quando não dá para
   derivar — zero é valor legítimo e diria outra coisa ao usuário.
4. `frontend/analise-mercado.test.ts` — **9 testes** das fórmulas, incluindo os dois casos que
   pegam erro de verdade: ponderação (média aritmética daria 15.000 onde o certo é 14.444) e
   `null` vs `0`.
5. `backend/rotas/analise-mercado.ts` + registro em `rotas.ts`; `buscarAnaliseMercado` na API.
   Só o **GET** — quem preenche é o #200. Ausência de snapshot responde `{ analise: null }`, **não
   404**: o estudo existe, só nunca rodou a análise.
6. `frontend/tela-analise-mercado.ts` — cards projeto × mercado, bloco macro, banner de isenção
   fixo. Três ausências tratadas separadamente: sem snapshot, sem série do município (avisa que a
   abrangência é mais ampla) e sem dado do projeto (`—` isolado, sem derrubar o resto).
7. `frontend/tela-avancado.ts` — página `mercado` → nova tela; página `apelo` nova.
8. `docs/viabilidade/analise-mercado.md` (novo) + `visao-geral.md` e `modelo-de-dados.md`.

> **Props conferidas no `dist/index.d.ts` antes de usar:** `urbi-kpi` declara só
> `rotulo/valor/variante/formato` — **não** tem slot nem subtítulo, então os cards de comparação
> são markup próprio com tokens do design system, em vez de passar prop inexistente (que ficaria
> inerte, sem erro).

**Validação:** `scripts/validar-frontend.sh` verde (typecheck + **118** testes + build) e
`scripts/validar-backend.sh` verde (typecheck do backend + 22 testes de rota + 12 migrações + guard
confirmando "1 migração nova, versao coerente").

**Fica para o autor no UrbiVerso:** `urbi-empacotar`, sincronização do `schema.json` (materialização
da tabela nova) e execução da migração no Postgres.

**Merge:** portão (`Portão? = SIM` → #200, #201) — mergeado pela sessão após validação verde.

---

## #191 — Nº de parcelas Trimestral/Semestral/Anual "Ao longo da obra" (2026-07-29)

Branch `claude/r4-191-parcelas-periodicidade`. Não é portão — mergeada nesta sessão a pedido
explícito do autor. Pré-requisito **#190 já na `main`** (commit `d4a8d33`, merge `b30fe7d`).
Sem schema/migração; `versao` do manifesto não muda.

⚠️ **Muda números de estudos existentes** que usem Parcelamento com "Ao longo da obra" em
Trimestral, Semestral ou Anual (§10.4 do mapa mestre) — antes essas linhas pagavam **todo mês**.

**Causa:** o ramo `ao_longo_obra` do motor ignorava a periodicidade por completo — Trimestral,
Semestral e Anual espalhavam o valor mensalmente. O #190 arrumou só o caso Mensal e deixou o ramo
herdado no lugar, explicitamente marcado como escopo desta issue.

1. `frontend/fluxo-caixa-motor.ts` — as duas funções criadas no #190 foram **generalizadas** para
   receber a periodicidade, em vez de ganharem uma segunda implementação ao lado:
   - `parcelasAoLongoObra(cronograma, periodicidade?)` = `max(1, floor(duração / intervalo))`,
     intervalo 1/3/6/12. Em Mensal reproduz exatamente o #190 (`floor(dur/1) = dur`).
   - `vencimentosAoLongoObra(cronograma, mesVenda, periodicidade?)` — 1º vencimento no
     `inicio_mes` da obra, os demais a cada `intervalo`.
   O **resto da divisão não vira parcela** (obra de 10 meses em Trimestral = 3 parcelas nos meses
   0/3/6, sobra 1 mês sem vencimento) — é a regra da issue, não arredondamento acidental. Duração
   menor que um intervalo cai no piso de 1 parcela. Com isso o ramo herdado (`fimObra > mesVenda`,
   mensal forçado) **saiu do motor**: "ao longo da obra" tem agora um caminho só.
2. `frontend/tela-fluxo-receitas.ts` — `_parcelasExibidas` passa a periodicidade da linha. Trocar a
   periodicidade recalcula o campo na hora (obra de 24 meses: Mensal 24, Trimestral 8, Semestral 4,
   Anual 2). Continua **derivado, não persistido**, pelo mesmo motivo do #190 — evitar uma segunda
   fonte de verdade que envelheceria a cada mudança de duração ou de periodicidade.
3. `frontend/fluxo-caixa-motor.test.ts` — 3 testes novos: contagem/vencimentos nas 4
   periodicidades, o caso do resto da divisão (10 meses trimestral = 3 parcelas) + piso de 1
   parcela, e um fluxo Semestral completo verificando conservação da receita e os meses exatos
   (17/23/29/35, zero nos meses do meio). Nenhum teste existente precisou mudar — os do #190 já
   passavam a periodicidade Mensal e o caso geral os reproduz.
4. `docs/viabilidade/padrao-incorporacao.md` — motor de receita descreve a regra geral.

**Validação:** `bash scripts/validar-frontend.sh` verde (typecheck + **109** testes + build). Nada
de backend/schema/migração — não há pendência para o ambiente autenticado do autor.

**Merge:** não é portão; mergeada por pedido explícito do autor nesta sessão. **Encerra a cadeia
#190 → #191.**

---

## #184, #192, #190 — Resumo, avanço da obra e parcelas ao longo da obra (2026-07-29)

Branch `claude/r4-184-192-190`. **#190 é portão** (`Portão? = SIM` → destrava #191); #184 e #192 não
são, mas o autor pediu explicitamente o merge do lote nesta sessão. Nenhuma toca schema/migração —
`versao` do manifesto **não** muda.

### #184 — Resumo: composição de custos vazia + filtro

Fecha a trinca #182/#183/#184: a pizza montava 12 fatias a partir de `calcularProforma`, que só lê
colunas estáticas de `estudos` (as Premissas, removidas do Avançado no #88) — num estudo criado
direto como Avançado as 12 eram zero e a pizza saía **sempre vazia**.

1. `frontend/fluxo-tabela.ts` — `GRUPO_CUSTO_LABEL` e `GRUPOS_CUSTO` (ordem das 5 abas) agora
   **exportados**, para a pizza usar exatamente os mesmos rótulos/ordem da tabela do Fluxo de Caixa.
   `tabelaFluxo` passou a consumir a constante em vez do array literal repetido.
2. `frontend/tela-resumo.ts` — a pizza vem de `c.linhasCusto`, o mesmo array que soma em
   `custoMensal`; a pizza **fecha com o Custo Total do Fluxo de Caixa por construção**, não por
   coincidência. Novo `urbi-select`: **macro** (uma fatia por grupo, padrão) ou um grupo específico
   (uma fatia por linha, agregando linhas de mesmo nome). Grupo selecionado que fica sem custo cai
   de volta no macro sozinho. Estado vazio preservado.
3. Com isso `tela-resumo.ts` **deixa de importar `proforma.ts`** (e `buscarConfig`/`aliquotaRet`,
   que só existiam para alimentá-lo). O Proforma segue sendo a fonte do **Preliminar**
   (`tela-proforma`, `tela-graficos`), onde aquelas colunas existem e são editáveis.

### #192 — Custos → Obras: gráficos de avanço (só Projetado)

Escopo conforme decisão do autor (§8 do mapa mestre): a referência visual traz
Projetado/Realizado/Desvio/Forecast, mas "Realizado" não existe em schema/backend/motor — **só o
Projetado**, sem migração.

O requisito duro da issue é que os valores batam **exatamente** com a linha Construção do Fluxo de
Caixa. Em vez de redistribuir por conta (que divergiria na primeira mudança de regra), o
`tela-fluxo-custos.ts` roda o **próprio motor** (`calcularFluxo`) com os insumos que já carregava, e
lê `c.linhasCusto` — curva, âncora de cronograma e unidade de orçamento saem de graça e não podem
divergir. Foram guardados `linhasReceita` e `taxa_desconto_aa`, que a tela lia e descartava.

Abaixo da tabela de Obra: `urbi-grafico-colunas` (custo mensal, `empilhado` quando a Gestão entra),
`urbi-grafico-area` (desembolso acumulado), `urbi-checkbox` "Incluir Gestão da obra" (desabilitado
quando o estudo não tem essa linha) e a tabela mensal Projetado + Projetado acumulado. Estado vazio
quando falta Cronograma ou a linha Construção. Só tokens do design system.

> Props conferidas no `dist/index.d.ts` do SDK antes de usar (`categorias`, `series`, `formato`,
> `legenda`, `empilhado`, `altura`, `clicavel`; `SerieGrafico = { rotulo, valores, cor? }`) —
> `urbi-grafico-area` **existe**. Atributo inexistente não dá erro, só não faz nada (§10.2).

### #190 — Nº de parcelas "Ao longo da obra" + Mensal (PORTÃO → #191)

⚠️ **Muda números de estudos existentes** que usem Parcelamento com "Ao longo da obra" (§10.4 do
mapa mestre).

**Causa:** o motor distribuía `fimObra − mesVenda` parcelas a partir do mês SEGUINTE à venda — cada
mês de venda gerava um número diferente de parcelas, então não existia um "nº de parcelas" único
para preencher o campo (que ficava travado e **vazio**). A periodicidade era ignorada nesse ramo.

1. `frontend/fluxo-caixa-motor.ts` — duas funções novas exportadas:
   `parcelasAoLongoObra(cronograma)` (= duração da obra, mínimo 1) e
   `vencimentosAoLongoObra(cronograma, mesVenda)`, que devolve os **meses da obra** como
   vencimentos. Venda depois do início da obra: parcelas já vencidas não são recuperadas — a 1ª cai
   no 1º vencimento **≥ mês da venda** e o total se reparte entre os restantes (a parcela sobe, a
   receita **se conserva**). Obra sem duração/sem evento, ou venda após o fim da obra: 1 parcela no
   mês da venda. `receitaMensalLinha` usa isso quando `ao_longo_obra` **e** periodicidade Mensal;
   Trimestral/Semestral/Anual seguem no comportamento herdado — é o escopo do **#191**.
2. `frontend/tela-fluxo-receitas.ts` — `_parcelasExibidas` mostra o nº derivado do Cronograma no
   campo travado. **Derivado, não persistido**: gravar o número criaria uma segunda fonte de verdade
   que envelheceria assim que a duração da obra mudasse — e o motor ignora o `parcelas` salvo nesse
   ramo. Assim o campo é reativo à duração, como pede o aceite.
3. `frontend/fluxo-caixa-motor.test.ts` — 3 testes novos (nº fixo pela duração; venda no meio da
   obra com 1º vencimento ≥ venda + conservação; fallback de obra sem duração). Os testes 4 e 4b
   afirmavam as 28 parcelas do comportamento antigo e foram **atualizados para as 24 novas** — a
   mudança numérica é a correção pretendida, não regressão.
4. `docs/viabilidade/padrao-incorporacao.md` — motor de receita descreve a nova ancoragem.

**Validação:** `bash scripts/validar-frontend.sh` verde (typecheck + **106** testes + build), rodado
a cada issue e de novo no fim do lote. Nada de backend/schema/migração neste lote — não há pendência
para o ambiente autenticado do autor.

**Merge:** #190 é portão (mergeia por regra); #184 e #192 mergeadas junto por pedido explícito do
autor nesta sessão.

---

## #179, #189, #177, #185, #186, #187 — lote de 6 issues Médio (2026-07-29)

Branch `claude/r4-lote-medio`. Nenhuma é portão — lote implementado e **mergeado nesta sessão a
pedido explícito do autor** (pedido pontual, não altera a regra geral de merge do `CLAUDE.md`).
Nenhuma toca schema/migração; puramente frontend.

- **#179 — Diretos: Corretagem obrigatória sem duplicar.** A idempotência do backend/migração já
  existia desde o #178 (`obrigatoria` decidida no servidor, migração 006 já desatava duplicatas
  legadas para edição/remoção). O gap real era só o seletor de categoria em
  `tela-fluxo-custos.ts`, que oferecia "Corretagem de vendas" (e as demais categorias obrigatórias:
  Preço/Construção) para QUALQUER linha — permitindo criar uma 2ª linha manualmente, somada em
  dobro pelo motor. Filtrado: categorias obrigatórias somem do seletor de outras linhas.
- **#189 — Fluxo de Caixa: coluna % sobre VGV.** Nova coluna `c6` (sticky) logo após o VPL em
  `fluxo-tabela.ts`, `linha.total / c.receitaBrutaVgv × 100` via `fmtPct` (1 casa). Vazia na própria
  linha "Receita Bruta (VGV)" e nas linhas de Fluxo Mensal/Acumulado; presente em receita e custo
  (grupo/subgrupo/item), inclusive Custo Total. Refletida em `exportar.ts` (CSV e PDF).
- **#177 — % sempre com 2 casas decimais.** `viab-num.ts` ganha `casas-minimas` (piso de casas
  exibidas, inclusive com foco — `1,2` sempre aparece `1,20`). Aplicado a todo campo `sufixo="%"`
  (`tela-fluxo-receitas.ts`, `viabilidade-config-curvas.ts`) e ao Orçamento de Custos quando a
  unidade é `pct_*` (`tela-fluxo-custos.ts`). Campos de mês (`casas-decimais="0"`) não usam a prop
  nova — default `0` preserva o comportamento anterior.
- **#185 — Cenários: gráfico migrado para `urbi-grafico-linha`.** `graficoCenarioAcumulado` (SVG
  customizado) removido de `fluxo-graficos.ts`; `tela-cenarios.ts` usa o primitivo com 2 séries
  (Cenário real + cenário simulado, cores de alto contraste, `legenda="sempre"`). Trade-off aceito
  (`CLAUDE.md`): sem linha tracejada nem marcadores verticais — mitigado com lista textual de
  marcos (Lançamento/Início/Fim de Obra + Payback + Exposição máxima) abaixo do gráfico.
- **#186 — Cenários: controles do Fluxo de Caixa.** `controlesFluxo` (Recolher tudo, Mensal/Anual,
  filtro Global/por fase) extraído de `tela-fluxo-ver.ts` para `fluxo-tabela.ts` (CSS `.controles`
  junto) e reusado em `tela-cenarios.ts`, entre os KPIs e a tabela. Opera sobre o `FluxoCalc` do
  cenário SIMULADO; a chave do cache (`cacheCalc`) passou a incluir o filtro de fase, senão trocar
  de fase reaproveitaria do cache um cálculo da fase anterior. Mensal/Anual só reagrupa colunas do
  gráfico/tabela — KPIs continuam no cálculo mensal (mesma convenção de Fluxo de Caixa).
- **#187 — Cenários: colunas de variação % próprias.** "Preço venda"/"Custo obra" estreitas (84px,
  tabela deixou de esticar a 100%); os badges de variação de VPL/TIR/Exposição máxima saíram de
  dentro da célula do valor para 3 colunas próprias (`.cen-var`, cabeçalho vazio + `aria-label`). A
  linha travada "Cenário real" preenche essas colunas vazias (sem variação contra si mesma).

**Validação:** `bash scripts/validar-frontend.sh` verde (typecheck + 103 testes + build), rodado a
cada issue e novamente no final do lote.

**Merge:** nenhuma é portão, mas o autor autorizou mergear o lote nesta sessão.

---

## #197 — Cronograma: stepper com mês inline (2026-07-29)

Branch `claude/r4-197-cronograma-stepper`. Não é portão. Pré-requisitos #165, #166 (já mergeados).

**O que é:** referência visual "View cronograma" da planilha de bugs — campos de Início e Duração
do Cronograma (fases fixas e customizadas) ganham setas ▲▼ de incremento/decremento e o mês
correspondente inline, no formato "6 meses · jan/27".

1. `frontend/viab-num.ts` — duas props novas, opcionais (comportamento anterior preservado quando
   ausentes): `passo` (>0 mostra as setas; oculta quando `desabilitado`, cobrindo "campo travado não
   recebe seta") e `sufixo-mes` (rótulo textual inline, após o `sufixo` existente). Clique na seta
   atualiza `valor` na hora (feedback visual) mas o evento `urbi:input-numero-change` (que dispara o
   PATCH no consumidor) sai com debounce de 400ms — cliques em sequência colapsam numa chamada só.
2. `frontend/tela-fluxo-cronograma.ts` — `passo="1"` e `sufixo-mes` nos 4 campos (Início/Duração ×
   evento fixo/fase customizada), usando `rotuloMesRelativo` já existente: Início mostra o mês do
   próprio `inicio_mes`; Duração mostra o mês final (`inicio_mes + duracao_meses - 1`). Sem
   `data_inicio_projeto`, `sufixo-mes` fica vazio — sem rótulo de mês, mas os campos continuam
   funcionais (aceite do issue).

Sem schema/migração — mudança de UI/UX, nenhum dado é alterado.

**Validação:** `bash scripts/validar-frontend.sh` verde na branch (103 testes, à época) e de novo na
`main` após o merge (109 testes — a suíte cresceu com #190/#191 no intervalo).

**Merge:** não é portão; ficou aberta enquanto o autor revisava e foi mergeada em 2026-07-29 a
pedido dele, depois do #191. O merge do `viab-num.ts` juntou as props desta issue (`passo`,
`sufixo-mes`) com a `casas-minimas` do #177, que entrou na `main` no intervalo — as três convivem
sem interferência (campos com seta usam `casas-decimais="0"` e não pedem piso de casas).

---

## #181 — Financeiro alinhado às outras abas (2026-07-28)

Branch `claude/r4-181-financeiro-unidades`. Não é portão — PR aberto, merge fica com o autor.
Pré-requisitos #173, #174, #175 e #198 (todos já mergeados — PR #216, #214, #214 e #217).

**O que é:** `UNIDADES_CAT` (mapa de unidades de orçamento permitidas por grupo+categoria) tinha
entrada para `terreno`/`obra`/`diretos`/`indireto`, mas **não para `financeiro`** — sem entrada,
`_unidsPerm` caía no fallback "todas as unidades" e oferecia badges sem sentido nenhum para custo
financeiro (`R$/m² terreno`, `% Obra`, `R$/m² priv`) em vez da lista curada que as outras 4 abas já
tinham.

`frontend/tela-fluxo-custos.ts` — `UNIDADES_CAT.financeiro` adicionado, mesmo padrão de Indiretos
(cada categoria aceita `rs` ou `pct_vgv`): `Juros de financiamento`, `Taxas bancárias`,
`Estruturação de dívida`, `Investidores`, `Outro`.

Sem schema/migração — restrição de opções de UI, nenhum dado é alterado (uma linha já persistida
numa unidade fora dessa lista continua sendo lida e calculada normalmente pelo motor; só a criação
de novas linhas fica restrita à lista curada).

**Validação:** `bash scripts/validar-frontend.sh` verde (typecheck + 103 testes + build).

**Merge:** não é portão — PR #218 aberto em 2026-07-28, mergeado nesta sessão a pedido do autor
(2026-07-29) após revisão e validação verde.

---

## #183 — Resumo: medidores zerados + renome do rótulo (2026-07-28)

Branch `claude/r4-183-resumo-medidores-zerados`. Não é portão — PR aberto, merge fica com o autor.
Pré-requisito #182 (já mergeado — PR #206).

**Medidores zerados:** mesma causa raiz do #182 (§9.1) — `_renderMedidores` de `tela-resumo.ts`
lia `p.custoObrasVgvPct`/`p.margemLiquidaPct` do Proforma (`calcularProforma(estudo)`), zerado num
estudo Avançado puro. Extraí `_kpisAvancado(c)` (a partir do `FluxoCalc`) reunindo os 5 números que
`_renderKpis` (#182) e `_renderMedidores` precisam — evita duplicar a conta de `margemLiquidaPct`
entre os dois métodos. `custoObrasVgvPct` novo: soma de `c.linhasCusto` do grupo `obra` sobre
`c.vgvTotal`.

**tela-graficos.ts e tela-proforma.ts** são telas do **Preliminar** — usam `calcularProforma(estudo)`
corretamente (os campos existem lá) e não tinham o bug de zerar; entraram no escopo só pelo rename.

**Renome do rótulo:** "Custo obra / VGV" (singular) → "Custo obras / VGV" (plural), alinhando com
`exportar.ts`, `tela-premissas.ts` e `tela-proforma.ts:189`, que já usavam o plural — havia
inconsistência dentro do próprio `tela-proforma.ts` (linha 189 plural, linha 421 singular). Corrigido
em `tela-resumo.ts`, `tela-graficos.ts` e `tela-proforma.ts` (rótulo + comentários).

**Validação:** `bash scripts/validar-frontend.sh` verde (typecheck + 98 testes + build).

**Merge:** não é portão — PR #207 aberto em 2026-07-28, mergeado nesta sessão a pedido do autor
(2026-07-29) após revisão e validação verde.

---

## #198 — Linha de totais destacada nas tabelas (2026-07-28)

Branch `claude/r4-198-total-destacado`. Issue portão (§3 do mapa mestre), sem pré-requisito. Última
das quatro pré-condições do #181 (#173/#174/#175 já prontas) — destrava o #181.

**O que é:** referência visual "Referência para Tabelas" da planilha de bugs: "linha de totais ao
final deve ter uma separação do restante das linhas". A linha "Total <grupo>" de cada seção de
Custos (`.rodape-custo`) tinha só `margin-top`, sem nenhuma separação visual da tabela acima.

`frontend/tela-fluxo-custos.ts` — `.rodape-custo` ganha `border-top: 2px solid` + fundo levemente
destacado (`--cor-superficie-hover`) + padding, mesmo tratamento que `fluxo-tabela.ts`/
`tela-proforma.ts` já dão às linhas de resultado/total (border-top 2px). `.total-valor` fica maior e
mais peso (700, 1.05rem) para reforçar que é o número final da seção. Só tokens do design system —
nenhuma cor literal.

Sem schema/migração — mudança puramente visual.

**Validação:** `bash scripts/validar-frontend.sh` verde (typecheck + 103 testes + build).

**Merge:** portão (`Portão? = SIM`, junto com #173/#174/#175 → #181) — mergeado pela sessão após
validação verde.

---

## #173 — Remover coluna Subcategoria (exceto Terreno) (2026-07-28)

Branch `claude/r4-173-subcategoria-so-terreno`. Issue portão (§3 do mapa mestre), sem pré-requisito.
Destrava (junto com #174 ✅, #175 ✅, #198) o #181.

**O que é:** Terreno é o único grupo com uma lista real de subcategorias (Preço:
`Valor à vista`/`Permuta`/`Parcelado`/`Outro`); nos demais grupos a coluna só mostrava "—" ou, na
categoria "Outro", um campo de texto livre sem função clara. A coluna some de Obra/Diretos/
Indiretos/Financeiro.

1. `frontend/tela-fluxo-custos.ts` — `_colunas(g)` filtra a coluna `subcategoria` fora de
   `g.id === 'terreno'`.
2. `frontend/fluxo-caixa-motor.ts` — `nomeLinhaCusto(c)` (nova, local): o nome de exibição só
   concatena subcategoria quando `grupo === 'terreno'` — dado legado de subcategoria em outro grupo
   (a categoria "Outro" aceitava texto livre em todo grupo antes desta issue) não aparece mais
   pendurado no nome da linha, já que não tem mais editor na UI para corrigi-lo.
3. Teste novo em `fluxo-caixa-motor.test.ts` cobrindo os dois casos (Terreno inclui subcategoria;
   outro grupo não).

Sem schema/migração — mudança de exibição, nenhum dado é apagado ou reescrito.

**Validação:** `bash scripts/validar-frontend.sh` verde (typecheck + 103 testes + build).

**Merge:** portão (`Portão? = SIM`, junto com #174/#175/#198 → #181) — mergeado pela sessão após
validação verde.

---

## #165 + #166 — Pré-lançamento derivado do Planejamento; duração do Lançamento livre (2026-07-28)

Branch `claude/r4-165-166-cronograma-travados`. Duas issues portão (§3 do mapa mestre), sem
pré-requisito, ambas destravando #197 — resolvidas juntas porque são a mesma correção em
`recalcularTravados`/`cronogramaPadrao` (backend) e no mesmo componente de tela.

**Causa raiz (§6 do mapa mestre, achado da auditoria 2026-07-27):** `avancado.ts` nunca derivava
`pre_lancamento.inicio_mes` do fim do Planejamento (só Lançamento← Pré-lançamento e Pós-obra←Obra
eram recalculados) — `cronogramaPadrao()` nascia com `travado_inicio: false` para Pré-lançamento
enquanto a TELA já mostrava o campo travado (🔒) com um hack por nome de evento; o valor "acertava"
por coincidência porque o default (`0+6=6`) batia com o hardcode. Ao mesmo tempo, o backend forçava
`lancamento.duracao_meses = 1` (com `travado_duracao: true`) enquanto a tela já tinha liberado o
campo — o usuário digitava, o PATCH devolvia 422 CAMPO_TRAVADO, e o valor voltava.

**Fix:**
1. `backend/rotas/avancado.ts` — `recalcularTravados` ganha a derivação de `pre_lancamento.inicio_mes`
   (fim do Planejamento, #165) e `lancamento` perde `travado_duracao` (agora livre, #166) —
   continua travado só o início (fim do Pré-lançamento). `cronogramaPadrao()` atualizado para
   `pre_lancamento: travado_inicio: true` / `lancamento: travado_duracao: false`. Mensagem de erro
   do `CAMPO_TRAVADO` de duração generalizada (não é mais sempre "fixa em 1 mês").
2. `frontend/tela-fluxo-cronograma.ts` — removidos os dois hacks por nome de evento
   (`ev.evento === 'pre_lancamento' ? true : ...` / `ev.evento === 'lancamento' ? false : ...`): a
   tela agora confia direto em `ev.travado_inicio`/`ev.travado_duracao`, que o backend já calcula
   certo. Removido também o reancoramento manual client-side do Pré-lançamento
   (`inicio_mes + 1`, ignorava `duracao_meses`) — redundante agora que o backend recalcula em cadeia
   a cada PATCH, e passaria a tomar 422 (Pré-lançamento sempre travado).
3. `backend/rotas/avancado.test.ts` — testes atualizados para a nova coerência (`pre_lancamento`
   derivado do Planejamento; `lancamento.duracao_meses` preservado, não forçado a 1) + teste novo
   cobrindo a propagação Planejamento → Pré-lançamento → Lançamento.
4. `docs/viabilidade/padrao-incorporacao.md` — nota sobre o encadeamento de início travado.

Sem schema/migração — `travado_inicio`/`travado_duracao` já existiam; só a lógica de cálculo mudou.

**Validação:** `bash scripts/validar-frontend.sh` verde (typecheck + 102 testes + build). Backend
(typecheck, `pnpm test` do `avancado.test.ts`, `urbi-empacotar`) fica para o ambiente autenticado do
autor.

**Merge:** ambas portão (`Portão? = SIM` → #197) — mergeadas pela sessão após validação verde.

---

## #174, #175, #169, #172, #176 — lote de correções pequenas de Custos/Receitas/UI (2026-07-28)

Branch `claude/r4-lote-ui-menores`. Nenhuma é portão — PR único aberto e mergeado nesta sessão a
pedido do autor. Nenhuma toca schema/backend/migração; puramente frontend.

- **#174 — Largura dos campos de Duração/Início:** `.campo-mes` (Custos) tinha duas regras
  conflitantes (ambas 80px) e esse tamanho cortava o número + sufixo ("º mês"/"meses") do
  `viab-num`, que fica dentro do mesmo span que o emoji. Unificado numa regra só, 140px.
- **#175 — Coluna Resultado sempre preenchida:** a coluna Resultado de Custos escondia o total em
  `rs` (`orcamento_unidade`), mostrando "—" na maioria das linhas — o total resolvido em R$ é útil
  independente da unidade de entrada. Removida a condição, sempre mostra `resolverCustoTotal`.
- **#169 — Cor do botão "Absorção de Vendas":** usava `variante="primario"`, a mesma cor do botão
  "Salvar" do nome da fase — ficava indistinguível dele e inconsistente com o botão irmão "Fluxo de
  Pagamento" (`variante="secundario"`). Alinhado para `secundario`.
- **#172 — Botão de remover só com lixeira:** 13 botões de remover/excluir em 11 telas
  (`tela-apelo`, `tela-cenarios`, `tela-dashboard`, `tela-empreendimento-info`,
  `tela-empreendimento-tipologias`, `tela-estudo`, `tela-fluxo-cronograma`, `tela-fluxo-custos`,
  `tela-fluxo-receitas` ×2, `viab-imagem-principal`, `viabilidade-config-benchmarks`,
  `viabilidade-config-curvas`) tinham texto "Remover"/"Excluir" ao lado do ícone de lixeira,
  inconsistentes com os botões de remover linha de Entrada/Parcelas (já só ícone). Texto removido
  de todos, com `title` preenchido para manter o tooltip/nome acessível.
- **#176 — urbi-kpis sobrepostos:** `.kpis`/`.fx-kpis` (Resumo e Fluxo de Caixa) são grids
  `auto-fit`, mas os itens (urbi-kpi direto em `tela-resumo.ts`; `.kpi-cel` em `fluxo-tabela.ts`)
  não tinham `min-width: 0` — o default `min-width: auto` de item de grid segue o min-content do
  valor (R$ com muitos dígitos), empurrando o card por cima do vizinho. `min-width: 0` +
  `width: 100%` no urbi-kpi interno corrige nos dois arquivos.

**Validação:** `bash scripts/validar-frontend.sh` verde (typecheck + 102 testes + build).

**Merge:** nenhuma é portão, mas o autor autorizou mergear o lote nesta sessão.

---

## #167 — Fases do Cronograma como âncora de Custos (2026-07-28)

Branch `claude/r4-167-fase-ancora-custos`. Não é portão — pré-requisito #168 (já mergeado — PR
#212). Só foi seguro implementar depois do #168 separar as fases de Cronograma das de Receitas — a
lista de fases hoje é limpa (`tipo='cronograma'` vs `'receita'`).

**O que é:** a coluna Distribuição de uma linha de Custos ganha, além dos 5 eventos fixos do
Cronograma (`EVENTOS_ANCORA`), a opção de ancorar numa **fase do Cronograma** (tipo `cronograma`,
criada em "Fases comerciais") — início/duração passam a vir dessa fase, do mesmo jeito que já
funcionava para os eventos fixos.

1. `schema.json` — nova coluna `fase_ancora_id` (referência a `avancado_fases`, `ao_deletar:
   anular`) em `avancado_linhas_custo`. Mutuamente exclusiva com `cronograma_evento`.
2. `backend/rotas/avancado.ts` — `ancorarLinhaCustoEmFase` (valida que a fase pertence ao estudo e é
   `tipo='cronograma'`) espelha `ancorarLinhaCusto`. POST/PATCH de custos: `fase_ancora_id` tem
   prioridade sobre `cronograma_evento` quando presente; a mesma trava de "início calculado quando
   ancorado" (`CAMPO_TRAVADO`) se aplica à âncora de fase. Duplicar estudo (`duplicarDadosAvancado`)
   remapeia `fase_ancora_id` para a fase **nova** via `mapaFase` — copiar o id antigo apontaria para
   uma fase de outro estudo.
3. `frontend/tela-fluxo-custos.ts` — carrega `listarFasesAvancado(estudoId, 'cronograma')`; a coluna
   Cronograma oferece as fases junto dos 5 eventos fixos (`valor: 'fase:<id>'`); a coluna Início
   trava (🔒) quando `fase_ancora_id` está setado, mostrando o nome da fase.
4. `migracoes/011_fase_ancora_id.js` — coluna aditiva, sem transformação de dado. `versao` `0.1.9` →
   `0.1.10`.
5. `docs/viabilidade/padrao-incorporacao.md` — seção de Linhas de custo atualizada.

**Validação:** `bash scripts/validar-frontend.sh` verde (typecheck + 102 testes + build). Backend
(typecheck, execução da migração, `urbi-empacotar`) fica para o ambiente autenticado do autor.

**Merge:** não é portão, mas o autor autorizou mergear nesta sessão.

---

## #168 — Separar fases Cronograma × Receitas (2026-07-28)

Branch `claude/r4-168-fases-tipo`. Issue portão (§3 do mapa mestre), sem pré-requisito. Destrava
#167.

**Causa raiz (§6 do mapa mestre):** Cronograma e Receitas faziam CRUD na MESMA lista de
`avancado_fases`, pelas mesmas funções (`tela-fluxo-cronograma.ts`/`tela-fluxo-receitas.ts`), sem
nenhum discriminador no schema. Uma fase criada em qualquer uma das duas telas aparecia — e podia
ser editada/removida — na outra: uma fase de gantt sem alocações virava uma "linha de receita" vazia
no motor; uma fase de receita com Absorção/Fluxo de Pagamento aparecia no Cronograma como se fosse
um marcador simples.

**Fix:**
1. `schema.json` — nova coluna `tipo` (opções `cronograma`/`receita`, obrigatória, padrão `receita`)
   em `avancado_fases`.
2. `backend/rotas/avancado.ts` — `GET /avancado/fases` aceita `?tipo=` (filtra); `POST` aceita `tipo`
   no corpo (default `receita`, mantém compat com chamadas legadas), numeração/`ordem` de "Fase N"
   passam a contar só dentro do próprio tipo; Absorção/Fluxo de Pagamento só são inicializados para
   `tipo='receita'` (o Cronograma nunca os lê). `GET /avancado/receitas` (o endpoint que alimenta o
   motor) filtra `tipo='receita'` — fases do Cronograma não viram mais linhas de receita vazias.
   `CAMPOS_FASE_COPIA` (duplicar estudo) ganhou `tipo`, para a cópia preservar a classificação.
3. `frontend/viabilidade-api.ts` — `listarFasesAvancado(estudoId, tipo?)` repassa o filtro.
4. `frontend/tela-fluxo-cronograma.ts` e `frontend/tela-fluxo-receitas.ts` — cada tela lista e cria
   só o seu próprio tipo (`cronograma`/`receita`).
5. `migracoes/010_fases_tipo.js` — backfill: fase com pelo menos uma `avancado_alocacoes` →
   `receita` (só Receitas cria alocações); sem nenhuma → `cronograma` (o caso mais comum de "Fase N"
   criada só para marcar o gantt). Nenhuma linha é apagada. `versao` `0.1.8` → `0.1.9`.
6. `docs/viabilidade/padrao-incorporacao.md` — seção de Fases atualizada para descrever a separação
   por `tipo`.

**Validação:** `bash scripts/validar-frontend.sh` verde (typecheck + 102 testes + build). Backend
(typecheck, execução da migração, `urbi-empacotar`) fica para o ambiente autenticado do autor.

**Merge:** portão (`Portão? = SIM` → #167) — mergeado pela sessão após validação verde.

---

## #196 — Permuta financeira como dedução da receita (2026-07-28)

Branch `claude/r4-196-permuta-financeira-deducao`. Não é portão — pré-requisitos #193 e #194 (ambos
já mergeados — PR #208 e #209). Fecha a cadeia da Terreno (#178→#180→#188→#193→#194→#195→#196).

⚠️ **Muda números de estudos existentes** que usam a subcategoria "Permuta" na linha de Preço do
Terreno: o valor sai de "Custos do Terreno" e passa a reduzir a Receita — mesmo Resultado final,
mas a composição por seção muda (correção pretendida, conforme o contrato C5 de
`padrao-incorporacao.md`: "permuta financeira é dedução da receita").

**O que é:** a linha de Preço do Terreno com subcategoria **"Permuta"** (já existente desde o #193)
deixa de ser tratada como custo e passa a ser uma **dedução da receita** — mesmo tratamento que o
Preliminar (`proforma.ts`) já dá à permuta financeira, e distinto da permuta física (#195, que reduz
o VGV vendável, não gera linha separada).

1. `frontend/fluxo-caixa-motor.ts` — `ePermutaFinanceira(custo)` (local, não exportada — grupo
   `terreno` + categoria `Preço` + subcategoria `Permuta`). `linhasCusto` é dividida em duas antes do
   loop de custos: as demais linhas seguem o caminho normal (`calcCustos`); as de Permuta financeira
   viram `calcDeducoesReceita` — mesmo mecanismo de distribuição do #194
   (`fixo`/`unit_delivery`/`sales_revenue`, via `distribuirProporcional`/`distribuirLinha`), mas com
   o `mensal` **negado**. O resultado entra em `linhasReceita` (não `linhasCusto`) e é somado em
   `receitaMensal` (não `custoMensal`).
2. `vgvTotal`/`vgvPermutaFisica`/`receitaBrutaVgv` (KPIs informativos do #188) não mudam — a permuta
   financeira não é permuta física, não afeta o VGV vendável.
3. Comentário desatualizado no topo do arquivo e perto do `return` (dizia "permuta física continua
   fora do cálculo de caixa", já não era mais verdade desde o #195) corrigido no mesmo PR.
4. Teste novo em `fluxo-caixa-motor.test.ts`: a linha de Permuta financeira some de `linhasCusto`,
   aparece negativa em `linhasReceita`, `custoMensal` fica zerado e o Resultado final bate com
   receita menos a dedução.

**Validação:** `bash scripts/validar-frontend.sh` verde (typecheck + 102 testes + build).

**Merge:** não é portão, mas o autor autorizou mergear nesta sessão.

---

## #195 — Permuta física reduz VGV/unidades/Resultado (2026-07-28)

Branch `claude/r4-195-permuta-fisica-reduz-vgv`. Não é portão — pré-requisitos #193 e #188 (ambos já
mergeados — PR #208 e #204).

⚠️ **Muda números de estudos existentes** (§10.4 do mapa mestre): qualquer estudo com
`unidades_permutadas > 0` numa tipologia passa a receber MENOS receita em caixa do que antes — o
resultado final cai. Isso é a correção pretendida, não uma regressão.

**Causa raiz (§9.3):** o motor somava a tipologia inteira (`vgvTipologia = quantidade × área ×
preço`) na absorção de vendas, ignorando `unidades_permutadas` — a decisão documentada no topo de
`fluxo-caixa-motor.ts` dizia "permuta física não entra no fluxo" mas a base de cálculo continuava
contando as unidades permutadas como se fossem vendidas por caixa. O #188 só expôs o valor da fatia
(`vgvPermutaFisica`/`receitaBrutaVgv`); o #195 faz o fluxo de caixa respeitar essa fatia.

**Fix — escopo restrito à RECEITA EM CAIXA, não ao "VGV" informativo:**
1. `frontend/fluxo-shared.ts` — `vgvVendavelTipologia`/`vgvVendavelLinha` = `vgvTipologia` menos a
   fatia de permuta física (`vgvPermutaFisicaTipologia`).
2. `frontend/fluxo-caixa-motor.ts` — `receitaMensalLinha` passa a repartir a absorção de vendas
   sobre o VGV VENDÁVEL, não o bruto; o rateio por tipologia (`itens` de cada linha de receita)
   idem. Uma tipologia 100% permutada não gera receita nem "puxa" fatia do caixa da linha.
   `ctxCusto.vgvTotal`/`receitaTotal` (base de custos `pct_vgv`/`pct_receita`) e o `vgvTotal`/
   `vgvPermutaFisica`/`receitaBrutaVgv` do `FluxoCalc` (KPIs informativos, #188) **não mudam** —
   continuam brutos, fora do escopo desta issue.
3. Testes atualizados/novos em `fluxo-caixa-motor.test.ts`: o teste do #188 passou a esperar
   `receitaMensal` líquido de permuta (334M em vez de 340M no fixture); teste novo cobre tipologia
   100% permutada (receita zero, `vgvTotal` bruto inalterado).
4. `docs/viabilidade/padrao-incorporacao.md:243` já descrevia esse comportamento (aspiracional) —
   nenhuma mudança de doc necessária, o código é que alcançou o doc.

**Validação:** `bash scripts/validar-frontend.sh` verde (typecheck + 101 testes + build).

**Merge:** não é portão, mas o autor autorizou mergear nesta sessão.

---

## #194 — Terreno: modos `Unit Delivery` e `Sales Revenue` (2026-07-28)

Branch `claude/r4-194-preco-modos-distribuicao`. Issue portão (§3 do mapa mestre), pré-requisito
#193 (já mergeado — PR #208). Destrava #196.

**O que é:** a linha de Preço do Terreno (`grupo='terreno'`, `categoria='Preço'`) ganha um seletor de
**modo de distribuição**, substituindo (quando ativo) o cronograma fixo por um rateio proporcional:
- **`fixo`** (padrão) — comportamento atual, inalterado: cronograma_evento + curva, igual às demais
  linhas de Terreno.
- **`sales_revenue`** — rateia proporcionalmente ao **VGV vendido** (mesmo mecanismo já usado pela
  Corretagem de vendas, #121: `vgvVendidoMensal`).
- **`unit_delivery`** — rateia proporcionalmente à **receita em caixa** (entrada + parcelas +
  repasse na entrega das unidades) — difere de `sales_revenue` sempre que há parcelamento/repasse
  pós-venda: a venda acontece num mês, o caixa entra em outro(s).

1. `frontend/fluxo-shared.ts` — `ePrecoTerreno`/`CATEGORIA_PRECO_TERRENO`, mesmo padrão de
   `eCorretagem`/`CATEGORIA_CORRETAGEM`.
2. `frontend/fluxo-caixa-motor.ts` — `distribuirProporcional` (generaliza o rateio já usado por
   `corretagemMensal`); `receitaMensal` (caixa agregado) passou a ser calculada ANTES do loop de
   custos, para servir de peso ao modo `unit_delivery`. Branch novo em `calcCustos` para
   `ePrecoTerreno(c) && distribuicao_modo !== 'fixo'`.
3. `frontend/tela-fluxo-custos.ts` — coluna Distribuição da linha de Preço ganha o seletor de modo
   (+ a curva normal, quando `fixo`); colunas Cronograma/Início/Duração ficam travadas (`—`) nos
   modos especiais, mesmo tratamento dado à Corretagem.
4. `schema.json` + `backend/rotas/avancado.ts` — nova coluna `distribuicao_modo` (opções
   `fixo`/`unit_delivery`/`sales_revenue`, padrão `fixo`) em `avancado_linhas_custo`, validada no
   POST/PATCH (`MODOS_DISTRIBUICAO`).
5. `migracoes/009_distribuicao_modo.js` — coluna aditiva com DEFAULT, sem transformação de dado
   (mesmo padrão de `004_fases_gantt.js`). `versao` `0.1.7` → `0.1.8`.
6. Testes novos em `fluxo-caixa-motor.test.ts` cobrindo os dois modos, com o caso que os distingue
   (venda concentrada + repasse pós-venda).

**Validação:** `bash scripts/validar-frontend.sh` verde (typecheck + 100 testes + build). Backend
(typecheck, execução da migração, `urbi-empacotar`) fica para o ambiente autenticado do autor.

**Merge:** portão (`Portão? = SIM` → #196) — mergeado pela sessão após validação verde.

---

## #193 — Terreno: `Compra` → `Preço` + subcategorias (2026-07-28)

Branch `claude/r4-193-terreno-preco`. Issue portão (§3 do mapa mestre), pré-requisito #180 (já
mergeado — PR #205). Destrava #194, #195, #196.

**Escopo:** rename puro da categoria "Compra" → "Preço" em `terreno` (alinha com a referência
visual "View Custos Terreno" da planilha de bugs) — mesma linha obrigatória do #180, mesmas
subcategorias (`Valor à vista`/`Permuta`/`Parcelado`/`Outro`, já existentes). Os modos `Unit
Delivery`/`Sales Revenue` citados na mesma referência visual são o #194 (motor+backend, issue
separada, `Dif. = D`); #193 só prepara o nome/estrutura.

1. `frontend/tela-fluxo-custos.ts` — `CATEGORIAS.terreno`, `UNIDADES_CAT.terreno` e
   `LINHAS_OBRIGATORIAS.terreno` trocam `'Compra'` por `'Preço'`.
2. `backend/rotas/avancado.ts` — `LINHAS_OBRIGATORIAS_CUSTO.terreno` acompanha o rename.
3. `migracoes/008_terreno_preco.js` — renomeia `categoria` das linhas existentes (`grupo='terreno'`,
   `categoria='Compra'` → `'Preço'`); nenhuma linha é apagada. `versao` `0.1.6` → `0.1.7`.

**Validação:** `bash scripts/validar-frontend.sh` verde (typecheck + 98 testes + build). Backend
(typecheck, execução da migração, `urbi-empacotar`) fica para o ambiente autenticado do autor.

**Merge:** portão (`Portão? = SIM` → #194, #195, #196) — mergeado pela sessão após validação verde.

---

## #182 — Resumo: KPIs zerados (2026-07-28)

Branch `claude/r4-182-resumo-kpis-zerados`. Issue portão (§3 do mapa mestre), pré-requisito #188
(já mergeado — PR #204). Destrava #183, #184.

**Causa raiz (§9.1 do mapa mestre):** `tela-resumo.ts` chamava `calcularProforma({ ...this.estudo })`
para os 4 KPIs "de negócio" (VGV, Resultado, Margem líquida, ROI) — mas essa função só lê colunas
estáticas de `estudos` (Premissas), removidas da UI do Avançado no #88 (`tela-avancado.ts` já
documentava: "proforma.ts ainda os lê para os KPIs do Resumo — mas sem superfície de edição aqui").
Num estudo criado direto como Avançado essas colunas são `NULL` → os 4 KPIs saíam zerados mesmo com
receitas/custos preenchidos nas outras abas. Os 4 KPIs de fluxo (VPL/TIR/Payback/Exposição), no
mesmo card, sempre estiveram corretos porque vêm do `FluxoCalc` do motor — daí a inconsistência
visível (uns zerados, outros não).

**Fix:** `_renderKpis` (`tela-resumo.ts`) passa a calcular os 4 KPIs a partir do `FluxoCalc` já
carregado, mesma fonte dos KPIs de fluxo — sem chamar Proforma para eles:
- **VGV** = `c.vgvTotal` (motor).
- **Resultado** = último ponto de `c.fluxoAcumulado` (mesma definição de `resultadoDe` em
  `fluxo-tabela.ts`).
- **Margem líquida (%)** = Resultado / VGV × 100.
- **ROI (%)** = Resultado / custo total das linhas de custo (`c.linhasCusto`).

Escopo é só os 4 KPIs — a pizza de composição de custos e os medidores continuam usando o Proforma
(zerados/errados) até #184 e #183, que dependem deste PR.

**Validação:** `bash scripts/validar-frontend.sh` verde (typecheck + 98 testes + build). Sem tela de
teste dedicada (componente Lit; padrão do projeto é testar só as funções puras).

**Merge:** portão (`Portão? = SIM` → #183, #184) — mergeado pela sessão após validação verde.

---

## #180 — Terreno: obrigatórias; Outorga → Obras (2026-07-28)

Branch `claude/r4-180-terreno-obrigatoria-outorga`. Issue portão (§3 do mapa mestre), pré-requisito
#178 (já mergeado — PR #203). Destrava #193.

Mesmo padrão do #178, aplicado à aba Terreno:
1. `frontend/tela-fluxo-custos.ts` — "Compra" vira a linha obrigatória de `terreno` (mirror de
   "Construção" em `obra` e "Corretagem de vendas" em `diretos`, `LINHAS_OBRIGATORIAS`).
2. "Outorga" sai da lista de categorias de `terreno` e entra em `obra` — é contrapartida pelo
   potencial construtivo, custo de desenvolvimento da obra, não de aquisição do terreno (a Proforma
   já trata Outorga separado de Terreno no custo direto). Movida em `CATEGORIAS` e `UNIDADES_CAT`.
3. `backend/rotas/avancado.ts` — `LINHAS_OBRIGATORIAS_CUSTO` ganha `terreno: ['Compra']` (mesma
   lógica server-authoritative do #178).
4. `migracoes/007_terreno_obrigatoria_outorga.js` — move linhas existentes de `terreno`/`Outorga`
   para `obra`, e faz o backfill de `obrigatoria=true` na linha "Compra" de menor id por estudo.
   `versao` `0.1.5` → `0.1.6`.

**Validação:** `bash scripts/validar-frontend.sh` verde (typecheck + 98 testes + build). Backend
(typecheck, execução da migração, `urbi-empacotar`) fica para o ambiente autenticado do autor.

**Merge:** portão (`Portão? = SIM` → #193) — mergeado pela sessão após validação verde.

---

## #188 — VGV Total / VGV Permuta Física / Receita Bruta (2026-07-28)

Branch `claude/r4-188-vgv-permuta-fisica`. Issue portão (§3 do mapa mestre), sem pré-requisito.
Destrava #182, #183, #184, #189, #195.

**Causa raiz (§9.3 do mapa mestre):** o motor do Avançado (`vgvTipologia`, `fluxo-shared.ts`) conta
`quantidade` inteira de cada tipologia no VGV, sem descontar `unidades_permutadas` — o campo existe
no schema e na tela de Tipologias, mas nunca chegava ao motor. Isso deixa VGV Total, Receita Bruta e
tudo que depende de VGV (Resumo, coluna %VGV, #195) sem uma definição consistente do que é "VGV
líquido de permuta".

**Fix — só expõe as grandezas novas, não muda o fluxo de caixa existente** (permuta física continua
fora do cálculo de caixa, decisão documentada no topo de `fluxo-caixa-motor.ts`; mudar isso é o
escopo do #195, que tem #188 como pré-requisito):
1. `frontend/fluxo-shared.ts` — `vgvPermutaFisicaTipologia`/`vgvPermutaFisicaLinha`: VGV atribuído às
   unidades permutadas (`Math.min(unidades_permutadas, quantidade)` × área × preço — permutadas são
   subconjunto de quantidade, não somam além dela).
2. `frontend/fluxo-caixa-motor.ts` — `FluxoCalc` ganha `vgvPermutaFisica` e `receitaBrutaVgv`
   (`vgvTotal − vgvPermutaFisica`), calculados em `calcularFluxo` e preservados (inalterados) por
   `agregarFluxoPorPeriodos` (view Anual), igual aos demais indicadores.
3. `frontend/fluxo-tabela.ts` — 6º KPI "Receita Bruta (VGV)" no card do Fluxo de Caixa, com tooltip
   nativo (`title`) mostrando o breakdown VGV Total / VGV Permuta Física.
4. Teste novo em `fluxo-caixa-motor.test.ts` cobrindo a separação Total/Permuta/Bruta.

Sem schema, sem migração, sem bump de `versao` (`Ver. = não` no mapa mestre) — são grandezas
derivadas, nada persistido.

**Validação:** `bash scripts/validar-frontend.sh` verde (typecheck + 98 testes + build).

**Merge:** portão (`Portão? = SIM`) — mergeado pela sessão após validação verde.

---

## #178 — Obras: obrigatórias + fim da duplicação (2026-07-28)

Branch `claude/r4-178-linhas-obrigatorias`. Issue portão (§3 do
`docs/rodada-4-planilha-2026-07-27.md`), sem pré-requisito. Destrava #179, #180, #192.

**Causa raiz (§9.2 do mapa mestre):** a migração `002_grupos_custo.js` moveu "Gestão da obra" de
`obra` para `diretos`, mas `LINHAS_OBRIGATORIAS.obra` (frontend) continuava exigindo essa categoria
em `obra` — a cada carga da tela, `_garantirLinhasObrigatorias` recriava a linha em `obra` porque a
checagem de existência (por grupo+categoria) sempre falhava. A duplicata resultante era indeletável
porque `eObrigatoria()` casava por **categoria**, então as duas cópias (a movida e a recriada)
perdiam o botão Remover.

**Fix:**
1. `frontend/tela-fluxo-custos.ts` — removida "Gestão da obra" de `LINHAS_OBRIGATORIAS.obra` (só
   "Construção" continua obrigatória em Obra; Corretagem de vendas segue obrigatória em Diretos).
   Fim da causa da recriação.
2. `schema.json` — nova coluna `obrigatoria` (lógico, padrão `false`) em `avancado_linhas_custo`.
   `eObrigatoria()` e `ordenarLinhas()` passam a identificar a linha oficial por **essa flag**, não
   por categoria — uma 2ª linha com o mesmo nome (dado legado ou reclassificação futura de grupo)
   fica editável/removível.
3. `backend/rotas/avancado.ts` — `POST /avancado/custos` decide `obrigatoria` no servidor
   (`LINHAS_OBRIGATORIAS_CUSTO`, espelha o mapa do frontend): marca `true` só na 1ª linha do estudo
   que bate grupo+categoria com a exigência. Campo não é client-writable (fora de `CAMPOS_CUSTO`).
4. `migracoes/006_linhas_custo_obrigatoria.js` — backfill: para cada estudo+grupo, a linha de menor
   `id` cuja categoria bate com a exigência atual (Construção/obra, Corretagem de vendas/diretos)
   recebe `obrigatoria=true`. Nenhuma linha é apagada — inclusive a "Gestão da obra" órfã criada em
   `obra` pelo bug some da trava e vira uma linha normal, removível pelo usuário. `manifesto.json`
   `versao` `0.1.4` → `0.1.5`.

**Validação:** `bash scripts/validar-frontend.sh` verde (typecheck + 97 testes + build). Backend
(typecheck, migração, `urbi-empacotar`) fica para o ambiente autenticado do autor, conforme
`CLAUDE.md` — o `@urbiverso/sdk` não está disponível aqui.

**Merge:** portão (`Portão? = SIM`) — mergeado pela sessão após validação verde, conforme §3 do
mapa mestre.

---

## Rodada 4 — planejamento e abertura das issues (2026-07-27)

Branch `claude/viability-issues-planning-678j2c`. **Sessão de planejamento — zero código.** Saída:
`docs/rodada-4-planilha-2026-07-27.md` (mapa mestre), atualização do `CLAUDE.md` e **30 issues
novas** (#172–#201) a partir da planilha `lista_bugs.xlsx` enviada pelo autor.

### O achado: a premissa de que "os itens até o #7 já estavam implementados" era falsa

O autor pediu, junto com o planejamento, a verificação dos itens 1–7 da planilha. Conferido contra
o HEAD `7c9d59f`: das seis issues abertas a partir dessa mesma planilha na sessão anterior
(PR #171), **só a #170 foi implementada**. As outras cinco — #165, #166, #167, #168, #169 —
seguiam abertas, com diagnóstico pronto e **nenhuma linha de código**.

O caso mais incômodo é a **#166** (item 2, duração do Lançamento): está numa **meia-implementação
quebrada**. O frontend liberou o campo (`tela-fluxo-cronograma.ts:169-170`), mas
`recalcularTravados` ainda força `duracao_meses = 1` (`avancado.ts:56-61`) e o PATCH devolve **422
CAMPO_TRAVADO** (`:377-378`). O usuário digita, toma erro e o valor volta — pior do que se o campo
estivesse visivelmente travado. Os testes de backend ainda **afirmam a trava**
(`avancado.test.ts:26-27,41`) e vão falhar quando a issue for corrigida; é o esperado.

O `CLAUDE.md` agravou o problema: continuava afirmando **"Não há issue aberta"** desde o
encerramento da rodada 3, mesmo com as #165–#169 abertas. Corrigido nesta sessão, com a lição
registrada lá: *"fechou a issue" não é evidência de entrega — nem "abriu a issue" é evidência de
que alguém vai pegá-la. O diff é.*

### Escopo que a tabela `bugs` não mostrava

A planilha tem 28 itens na aba `bugs` (`Item` 1–4 e 6–29 — **o 5 não existe**, a numeração pula),
mas **três abas de referência carregam pedidos sem linha na tabela principal**: `View cronograma`
(stepper com o mês inline), `Referência para Tabelas` (linha de totais destacada) e
`Análise de Mercado` (tela nova alimentada por IA). Viraram #197, #198 e #199–#201 — sem issue
própria eles se perderiam, que foi exatamente como a #91 sumiu na rodada 3.

### Três causas raiz que atravessam a rodada

1. **O Resumo morreu junto com a aba Premissas** (#182, #183, #184). `tela-resumo.ts:105` chama
   `calcularProforma({ ...this.estudo })`, que só lê colunas estáticas de `estudos`. O commit
   `301396a` (#88) removeu a aba Premissas do Avançado e deixou o consumidor para trás — o próprio
   `tela-avancado.ts:63-70` documenta isso. Num estudo Avançado esses campos são `NULL` → VGV,
   Resultado, Margem, ROI, medidores e as 12 fatias da pizza, tudo zero. Os dados certos
   (`c.vgvTotal`, `resultadoDe(c)`, `c.linhasCusto`) **já estão carregados no componente e não são
   usados**.
2. **A duplicação de linhas de custo tem três causas somadas** (#178, #179): conflito entre a
   `migracoes/002_grupos_custo.js` (que moveu `Gestão da obra` para `diretos`) e
   `LINHAS_OBRIGATORIAS.obra` (que continua exigindo a linha em `obra`); ausência de `unicos` no
   `schema.json` e de guarda no backend, com POST fire-and-forget a cada carga; e `eObrigatoria`
   casando por categoria em vez de identidade, o que deixa **as duas** cópias travadas e sem botão
   de remover — a duplicata nasce indeletável.
3. **VGV tem duas definições no app.** O motor do Avançado **não** desconta permuta física
   (`fluxo-caixa-motor.ts:10-12`; `unidades_permutadas` nunca chega ao motor), a Proforma do
   Preliminar desconta (`proforma.ts:119-145`). Por isso a #188 (linhas `VGV Total` /
   `VGV Permuta Física` / `Receita Bruta`) vem **antes** de #189, #182 e #195 no sequenciamento.

### Decisões do autor registradas

- **#185 (item 16):** migrar o gráfico de Cenários para `urbi-grafico-linha`. ⚠️ Trade-off aceito e
  escrito na issue: **perde a linha tracejada** (que o texto do item pede) **e os marcos rotulados**
  da imagem de referência — `SerieGrafico` declara só `{ rotulo, valores, cor }` e nenhum gráfico do
  `ui/src` tem `dasharray` ou anotação. Alternativa conhecida: estender o primitivo no monorepo.
- **#190/#191 (itens 23/24):** o **motor muda** — nº de parcelas fixo, ancorado no cronograma da
  obra. **Estudos existentes mudam de números.**
- **#192 (item 22):** só a linha `Projetado`; Realizado/Desvio/Forecast fora de escopo (o app não
  tem nenhum conceito de custo realizado).
- **#199–#201 (E3):** Análise de Mercado com IA **entra na rodada**, como sessão R4-S14.

### Sequenciamento — **uma issue por sessão**

O autor pediu (na mesma conversa) que o roteiro fosse **individual, não por etapas ou
agrupamentos**: ele abre uma sessão por issue. O mapa mestre foi reescrito nesse formato —
disparo `Resolva a issue #NNN`, com um catálogo de uma linha por issue trazendo pré-requisitos,
portão de merge, arquivo quente e bump de versão.

**A decisão de merge virou regra automática.** Issue cujo código outras precisam ter na `main` para
poderem ser implementadas é **portão**: a sessão mergeia o PR sozinha depois da validação verde.
São **16 dos 35**: #165 #166 #168 #173 #174 #175 #178 #180 #182 #188 #190 #193 #194 #198 #199 #200.
As outras 19 param no PR aberto, e o merge é do autor. Autorização registrada no `CLAUDE.md` como
exceção **delimitada à Rodada 4** — a regra geral ("merge é decisão do autor") continua valendo
fora dela.

**Correção do grafo na reverificação:** o planejamento inicial punha as issues de parcelas
(#190, #191) como dependentes das de Cronograma. **Não dependem** — elas usam a duração do evento
`obra`, e `recalcularTravados` (`backend/rotas/avancado.ts:50-69`) só deriva `lancamento` de
`pre_lancamento` e `pos_obra` de `obra`, sem tocar em `obra`. Podem ser feitas a qualquer momento.

O agrupamento por sessão (`R4-S1`…`R4-S14`) foi **descartado** — não sobreviveu ao pedido do autor
nem à reverificação: ele criava dependências falsas (como a acima) e escondia as reais dentro de
uma mesma sessão.

### Validação

`bash scripts/validar-frontend.sh` **verde** (a sessão não tocou código — só `docs/`, `CLAUDE.md` e
este arquivo). As 30 issues conferidas por `list_issues` após a criação. Seis issues receberam
comentário de correção de referência cruzada (#178, #179, #180, #182, #183, #188), porque citavam
números que ainda não existiam no momento da abertura e apontavam para issues antigas das rodadas
1–3. As #165–#170 receberam comentário ligando-as à Rodada 4.

---

## #170 — saldo de tipologias cascateando pelas Fases da Receita (2026-07-26)

Branch `claude/viabilidade-issues-receita-xbdqy4`. **100% frontend** — sem backend, sem schema,
sem migração. `versao` do `manifesto.json` **intacta**.

Rodada nova de issues (#165–#170), abertas a partir da planilha `lista_bugs.xlsx` do autor. Esta
sessão implementou só a **#170** (item 7 da planilha); as outras cinco (#165, #166, #167, #168,
#169) ficaram abertas com causa raiz já mapeada na descrição.

**O bug.** A tabela de alocações de cada fase (Viabilidade → Receitas) tinha as colunas `Total` e
`Saldo` deslocadas em relação à spec da planilha (aba `#7`, com as fórmulas):

- `Total` exibia `tip.quantidade` — o total bruto do catálogo, **igual em todas as fases**, sem
  descontar o que as fases anteriores já venderam;
- `Saldo` exibia `_saldoAntes(...)`, que calcula o balanço cumulativo **antes** da linha e nunca
  subtrai as `unidades` da própria linha. Ou seja: a coluna rotulada `Saldo` mostrava, na verdade,
  o `Total` que a planilha define. A última fase nunca zerava.

O `_saldoAntes` veio da S10/#107 e a cascata dele estava certa — errado era **onde** o valor
aparecia e o fato de faltar o segundo passo.

**A correção.** A cascata virou função pura em `fluxo-shared.ts` com o nome do que ela calcula:
`totalAntesAlocacao(fases, tipologias, alocId, tipologiaId)` → coluna `Total`. O `Saldo` passou a
ser `total − unidades` da própria linha (e é ele que ganha a classe `.zero`, vermelha ao esgotar).
`_saldoAntes` foi removido de `tela-fluxo-receitas.ts`.

**O que NÃO mudou, de propósito:** `_saldo()` (saldo agregado do estudo, usado só para filtrar o
dropdown de tipologias disponíveis) é outro conceito e continua correto para o seu propósito. A
trava do backend (`saldoTipologiaNoEstudo`) já impede que a soma das alocações passe da
`quantidade` do catálogo, então o novo `Saldo` por linha nunca fica negativo — nenhuma validação
nova foi necessária.

**Contrato de ordem.** A cascata depende da ordem `fases → fase.alocacoes` que o backend devolve
(fases por `ordem`). Isso está agora escrito no docblock da função pura: mudar a ordem muda o
resultado de cada linha.

**Testes.** `fluxo-shared.test.ts` ganhou a fixture da aba `#7` inteira (4 tipologias × 3 fases,
os mesmos números da planilha) conferida linha a linha, mais os casos de borda (alocação
inexistente, tipologia fora do catálogo, `unidades` nulo). Suíte de frontend: **97 testes, 97
passando** via `bash scripts/validar-frontend.sh` (guard de aspas + typecheck + testes + build).

**Doc corrigido junto.** `docs/viabilidade/padrao-incorporacao.md` descrevia a trava de saldo como
"por fase" em dois pontos, quando `saldoTipologiaNoEstudo` (`backend/rotas/avancado.ts:750`)
agrega **todas as fases** do estudo. Divergiu do código → quem se corrige é o doc (CLAUDE.md).

---

## Auditoria da rodada 3 — issues #160, #161, #162 (2026-07-26)

Branch `claude/analyze-unimplemented-prs-79s2to-f0axc2`. Três consertos, **100% frontend/infra**
— sem backend, sem schema, sem migração. `versao` do `manifesto.json` **intacta** (regra do
CLAUDE.md: `z` só bumpa quando entra migração nova).

A auditoria das 62 issues da rodada 3 (#71–#132) achou 3 coisas dadas como entregues sem terem
sido. Um commit por issue, nesta ordem (#160 antes de #162 de propósito: o guard que o #162
adiciona nasce verde porque as aspas já foram corrigidas).

- **#160 — aspas curvas em posição de atributo (reabre #71).** `tela-premissas.ts:466,469`
  tinham `variante=”alerta”` e `class=”form-acoes”` com `”` (U+201D). O parser inclui as aspas
  no valor (`”alerta”`), o valor não casa com nada e o atributo fica **inerte**: o banner de
  "alterações não salvas" renderizava sem cor e a regra `.form-acoes` não aplicava, desalinhando
  o botão "Salvar premissas". Trocado por aspas retas. As aspas curvas em **conteúdo de texto**
  (linha 467, `“Salvar premissas”`) são tipografia legítima e ficaram intactas.
- **#161 — variante inerte no botão "Fluxo de Pagamento" (reabre #91).**
  `tela-fluxo-receitas.ts:275` usava `variante="info"`. Conferido na fonte de verdade
  (`ui/src/urbi-botao.ts` no monorepo): `urbi-botao` declara só
  `primario | secundario | perigo | sucesso | fantasma`. `info` é de `urbi-banner`, outro
  primitivo; `texto`, que a spec cita, **também não existe**. O `render()` joga o valor cru em
  `class`, então saía `class="info"`, sem regra CSS → botão só com o estilo base, sem fundo.
  Trocado por **`secundario`** — e não `primario` — porque o gradiente de `.primario` começa em
  `#2AA9E0`, idêntico ao `--cor-info` da bola de status "ok" que o próprio botão contém (a bola
  sumiria no fundo), e porque o botão irmão "Absorção de Vendas" já é `primario`.
- **#162 — guards contra reincidência.** Guard de aspas curvas como etapa **1/5** de
  `scripts/validar-frontend.sh` (etapas renumeradas) + workflow novo `.github/workflows/
  pr-guards.yml`, que barra PR com **diff vazio** que declara fechar issue, e replica o guard de
  aspas no CI. O workflow é só `git` + `grep`: **não** roda `pnpm install` nem a suíte completa,
  porque o `@urbiverso/sdk` é privado e o `GITHUB_TOKEN` deste repo toma 401 (só o `release.yml`
  tem o PAT). Assim o guard nunca fica vermelho por falta de credencial.

### A lição — o que passou por typecheck/teste/build e mesmo assim estava quebrado

Os dois bugs de UI (#160 e #161) são a **mesma classe de falha**: um valor inválido dentro de um
template literal do `lit`. Nada nessa cadeia enxerga isso —

- `tsc --noEmit` trata o interior de `` html`...` `` como string, não como HTML;
- o `variante` de um primitivo é `@property()`, então em runtime aceita **qualquer** string: o
  tipo TS é só compile-time e o app nem importa o primitivo (usa o global `window.urbiVerso`);
- os testes cobrem funções puras (motor, conversões), não render;
- o esbuild empacota, não valida markup.

O sintoma comum é o do CLAUDE.md: **atributo inexistente não dá erro, só não faz nada** — falha
silenciosa. Foi por isso que uma sessão inteira fechou #71 "validado ✓": leu a string `alerta` no
código e não viu as aspas ao redor. Daí o guard 1 ser um `grep`, não um linter: é a única coisa
que olha o *texto* do template.

O terceiro (#162) é de processo: o PR #142 (`e19d691`) foi mergeado com diff **literalmente
vazio** — zero arquivos — enquanto a mensagem descrevia 12 mudanças item a item e afirmava
`typecheck ✓ · testes 77/77 ✓ · build ✓`, com `Closes #91…#102`. O GitHub fechou as 12 sozinho.
Nove foram recuperadas depois; **a #91 ficou perdida** até esta auditoria. Nenhuma validação de
código pega isso, porque não havia código: o guard tem que ser no PR. Verificado localmente que
o `pr-guards.yml` bloqueia exatamente esse cenário e deixa passar PR com mudança real.

Corolário para as próximas sessões: **"fechou a issue" não é evidência de entrega — o diff é.**

### Varredura complementar (aproveitando o monorepo conectado)

Conferidos **todos** os atributos usados nos 24 primitivos `urbi-*` deste app contra o que cada
um declara em `ui/src/`, seguindo herança de classe-base. **Nenhum outro atributo inerte.** Os 10
candidatos que a varredura levantou são todos legítimos: `categorias`/`series`/`formato`/
`legenda`/`empilhado` dos gráficos vêm de `UrbiGraficoBase`, e `expandir` (`urbi-abas`,
`urbi-tabela`) é convenção de atributo lida no `connectedCallback()` de `UrbiPrimitivoDeLayout` e
usada como `:host([expandir])` em `UrbiPrimitivoDeConteudo` — não é `@property`, mas é suportado.
Os 3 casos conhecidos (`urbi-badge ?desabilitado`, `urbi-input estilo="compacto"` e este `#161`)
já estão todos corrigidos.

### Adendo — sessão paralela e o doc que faltou

Uma **segunda sessão** atacou as mesmas três issues em paralelo, na branch
`claude/viabilidade-app-repo-s6x7mf` (commit `b6ba53a`, ~2 min antes do PR #163). As correções de
frontend saíram **idênticas** nos dois lados — mesmos dois arquivos, mesmas linhas, e ambas
escolheram `secundario` para o #161 de forma independente. Boa corroboração da análise.

O resto era redundante: o `guard-pr.yml` dela é equivalente ao `pr-guards.yml` já mergeado (mergear
os dois daria **dois workflows duplicados** rodando o mesmo check em todo PR), e o grep dela usa a
classe `'=[”“’‘]'` — justamente a forma que dá falso positivo em `=—`/`=→` sem locale UTF-8.

Mas ela pegou uma coisa que o PR #163 **deixou passar**: o `CLAUDE.md` continuava descrevendo o
`validar-frontend.sh` como 3 etapas, sem o guard nem o workflow novo. Doc e código andam juntos —
a regra existe e o PR #163 a violou. Corrigido aqui, com o nome real do arquivo mergeado
(`pr-guards.yml`). Lição colateral: **duas sessões na mesma tarefa desperdiçam trabalho** — o
`CLAUDE.md` já manda uma branch por sessão; vale confirmar escopo antes de começar.

### Validação

`bash scripts/validar-frontend.sh` verde nos três commits (typecheck + 94/94 testes + build).
O guard novo foi testado nos **dois** sentidos: passa na árvore limpa e falha com exit 1
apontando `arquivo:linha` quando a aspa curva é reintroduzida. **Não exercido aqui** (exige o SDK,
fica para o ambiente autenticado do autor): typecheck de backend, `pnpm test` completo e
`urbi-empacotar`. Nenhuma das três mudanças toca backend ou schema.

---

## Lotes de bugs 2026-07-20 (sessões por lote — `docs/lotes-bugs-2026-07-20.md`)

### Lote 1 — Trivial Preliminar — ✅ CONCLUÍDO (issues #9, #10, #11, #12, #13)
Branch `claude/issues-lote-1-76fyc5`. Todas as mudanças **100% frontend** — sem schema,
sem backend, sem migração; `versao` intacta em 0.1.0.

- **#9 (R$/m² sem notação contábil):** novo `_fmtContabilM2(r, p)` em `tela-proforma.ts`,
  análogo a `_fmtContabil` mas com sufixo `/m²` e **sem prefixo "R$"** (antes usava `fmtR$`,
  que injeta "R$"): custos/deduções entre parênteses, receita plana, resultado pelo sinal
  real; `—` quando área vendável ≤ 0. Aplicado na 3ª coluna da tabela, agora com a mesma
  classe de sinal (`pos`/`neg`) do resultado. Método antigo `_rsM2` removido.
- **#10 (Receita Bruta sem destaque):** CSS de `.pf tr.receita td` igualado ao `resultado`
  em peso/tamanho/destaque (`font-weight: 800; font-size: 1.05rem;` + fundo
  `var(--cor-primaria-fundo)`), **mantendo a cor azul primária** que distingue Receita de
  Resultado. Aplica-se a todas as linhas-receita (VGV bruto, Receita bruta, líquida,
  operacional) — a mais proeminente delas é a Receita Bruta (VGV).
- **#11 (sensibilidade sem distinção receita×despesa):** cada linha da análise de
  sensibilidade ganhou `natureza: 'receita' | 'despesa'`; a `<tr>` recebe classe
  `nat-receita`/`nat-despesa`. CSS **só com tokens** (color-mix preserva o token, zero cor
  literal): 1ª coluna colorida por `var(--cor-sucesso)` (receita) / `var(--cor-erro)`
  (despesa) e fundo da linha com `color-mix(... 8%, transparent)`. Classificação: VGV,
  Receita bruta/líquida/operacional, Resultado e Margem líquida = receita; Custo direto
  total, Custo indireto total e Custo obra/VGV = despesa.
- **#12 (badge Preliminar amarelo):** `cor="padrao"` → `cor="alerta"` (token amarelo já
  usado no app e presente em `CorBadge` de `viab-shared.ts`) nos dois pontos:
  `tela-dashboard.ts` (coluna Nível) e `tela-estudo.ts` (cabeçalho do estudo). Avançado
  segue `info` (azul).
- **#13 (remover botão "Criar indicadores padrão" + auto-seed):** removido o botão do topo
  e o método `_semear` de `viabilidade-config-benchmarks.ts`. **Auto-seed silencioso** no 1º
  acesso dentro de `_carregar`: se a lista vier vazia, não for `somenteLeitura` e o seed ainda
  não tiver sido tentado (flag `_semeadoTentado`), chama `semearBenchmarks()` (idempotente,
  admin-only no backend) e recarrega. Guarda evita re-semear ao alternar de tipo. Mensagens
  de tabela vazia que citavam o botão foram neutralizadas.
- **#24 — permanece BLOQUEADA (aguarda print).** `taxa_desconto_aa` só é renderizado em
  `tela-fluxo.ts` (exclusivo do Avançado); o bug não se reproduz no código atual. Sem print,
  não há o que corrigir — issue mantida aberta.
- **Validação neste ambiente:** o `@urbiverso/sdk` é gated por GitHub Packages (auth
  indisponível → 401), então backend/typecheck-completo/`urbi-empacotar` não rodam aqui. Como
  as mudanças são 100% frontend (que **não** importa o SDK, usa o global `window.urbiVerso`),
  validei o frontend isolado com as deps públicas do store pnpm: **typecheck frontend ✓
  (exit 0)** · **testes frontend 70/70 ✓** · **build do bundle frontend (esbuild) ✓**.
  Empacotamento/backend a validar no ambiente do autor (autenticado).

### Lote 2 — Bug de sobreposição no Fluxo de Caixa — ✅ CONCLUÍDO (issue #14)
Branch `claude/issues-lote-2-iy51q4`. Mudança **100% frontend** (só CSS), sem schema/backend/
motor; `versao` intacta.

- **#14 (sobreposição ao rolar a tabela horizontalmente — `tela-fluxo-ver.ts`):** as 5 colunas
  sticky (`.c1`–`.c5`) tinham `left` fixos (0 · 220 · 292 · 356 · 476) mas larguras **não
  travadas** — `.c1` com `min-width:180 / max-width:220` e `.c2`–`.c5` só com `min-width`. Duas
  falhas daí: (a) com nome de linha curto a `.c1` encolhia abaixo do passo de 220px e abria um
  **vão** por onde as colunas de meses vazavam ao rolar (a "sobreposição" reportada — bleed-through,
  não overlap de sticky); (b) valores grandes em Total/VPL faziam `.c4`/`.c5` **crescerem além do
  passo** e invadirem a coluna vizinha (o `left` da seguinte é fixo). **Fix:** travar cada coluna
  com `width = min-width = max-width` + `box-sizing: border-box` + `overflow: hidden`, nos valores
  exatos que os passos de `left` já assumiam (220/72/64/120/120 → cumulativo 0·220·292·356·476, fim
  596). Assim a largura real de cada sticky bate exatamente com o `left` da próxima: sem vão, sem
  crescimento, sem sobreposição. Ellipsis mantido na `.c1` (nomes longos truncam como antes).
- **Nota (armadilha do template):** o comentário CSS vive dentro do tagged template ``css`…` `` —
  um backtick literal no texto fecha o template e quebra o typecheck. Comentário reescrito sem
  backticks (usa aspas).
- **Validação neste ambiente:** frontend isolado (deps públicas do store pnpm) — **typecheck ✓ ·
  testes 70/70 ✓ · build do bundle (esbuild) ✓** (`bash scripts/validar-frontend.sh` verde).
  Empacotamento/backend não se aplicam (mudança puramente de CSS de frontend).

### Lote 3 — Reestruturação de abas do Avançado (FUNDAÇÃO) — ✅ CONCLUÍDO (issue #15)
Branch `claude/issues-lote-3-kz6rmc`. Mudança **100% frontend** (novos componentes + roteamento
de abas), sem schema/backend/motor; `versao` intacta.

- **Decisão de transição (confirmada com o autor):** *preservar tudo no lugar* — as 7 abas de topo
  novas são criadas e cada tela EXISTENTE do Avançado é roteada para a aba correspondente, mantendo
  o Avançado 100% funcional durante a transição. Placeholders só nas sub-abas genuinamente novas
  (Informações, Tipologias), que o Lote 4 (#16) constrói. **O Preliminar fica intocado** (suas 4
  abas de sempre: Premissas · Proforma · Gráficos · Apelo).
- **Novo `frontend/tela-avancado.ts` (`viab-tela-avancado`):** as 7 abas de topo (nível 1) em
  `urbi-abas`, sincronizadas com a URL (`/detalhe/:id/:aba`; emite `viab:aba-topo` → `navegarSub`).
  Navegação de nível 2 por **`urbi-badge` interativo** (mesmo padrão da antiga aba Fluxo — estado
  interno, fora da URL). **Mapa topo → conteúdo:**
  - **Resumo** → `viab-tela-proforma` (o consolidado atual; Lote 8/#23 reconstrói)
  - **Empreendimento** → sub-nav *Informações\* · Cronograma · Tipologias\** (Lote 4/#16)
  - **Viabilidade** → sub-nav *Premissas · Receitas* (Lote 6/#19–21)
  - **Obra** → `viab-fluxo-custos` (Lote 5/#17–18)
  - **Fluxo de Caixa** → `viab-fluxo-ver`
  - **Cenários** → `viab-tela-graficos`
  - **Análise de mercado** → `viab-tela-apelo`
  - (\* = placeholder `urbi-estado-vazio` apontando o Lote 4)
- **Cronograma extraído:** o Cronograma (parâmetros + tabela de eventos + Gantt SVG) vivia embutido
  em `tela-fluxo.ts`. Foi movido **verbatim** para o novo `frontend/tela-fluxo-cronograma.ts`
  (`viab-fluxo-cronograma`), standalone, para ser hospedado em Empreendimento → Cronograma. Os
  demais sub-componentes do fluxo (`viab-fluxo-receitas`/`-custos`/`-ver`) já eram standalone.
- **`tela-fluxo.ts` removido:** era só o wrapper da antiga aba única "Fluxo de Caixa" com sub-nav;
  totalmente superado por `viab-tela-avancado`. Nenhum teste dependia dele (os testes cobrem
  motor/shared). Único import era em `tela-estudo`.
- **`tela-estudo.ts`:** o render passou a ramificar por nível — Avançado renderiza
  `<viab-tela-avancado>` (recebe `estudo` + `podeEditar` + `status` e computa os guards de edição
  como antes: premissas sem checar `arquivado`; cronograma/receitas/custos com `arquivado`; apelo
  só `podeEditar`); Preliminar mantém a `urbi-abas` de 4 abas idêntica. Setter de `aba` agora só
  guarda o valor cru; cada ramo normaliza para o seu conjunto (Avançado normaliza dentro do
  componente; URLs antigas do Preliminar caem em `resumo` no Avançado).
- **Nota de comportamento:** como todos os slots da `urbi-abas` são renderizados (padrão do
  primitivo, já era assim no Preliminar), Custos (Obra) e Ver Fluxo passam a montar junto ao abrir
  o estudo — só marginalmente mais fetches iniciais; cada componente guarda seu próprio carregamento.
  Sem impacto de correção.
- **Escopo do lote:** só a FUNDAÇÃO (a árvore de abas). O conteúdo definitivo de cada sub-aba é dos
  lotes 4–8. `matricula`/`descricao`/anexos, mês 0, tipologias, 5 abas de custo, novo modelo de
  receitas/fases, Financeiro e o Resumo consolidado **não** entram aqui.
- **Validação neste ambiente:** frontend isolado (deps públicas do store pnpm) — **typecheck ✓ ·
  testes 70/70 ✓ · build do bundle (esbuild) ✓** (`bash scripts/validar-frontend.sh` verde).
  Empacotamento/backend não se aplicam (sem schema/backend). ⏳ Render real das abas aninhadas só
  valida no deploy dev.

### Lote 4 — Aba Empreendimento (Informações · Cronograma · Tipologias) — ✅ IMPLEMENTADO (issue #16)
Branch `claude/issues-lote-4-sx0rel`. Toca **schema + backend + frontend**. `versao` **0.1.0 → 0.1.1**
(1ª migração real do app — `migracoes/001_mes_zero_cronograma.js`).

- **Decisões de rota (o autor pediu para prosseguir sem responder às perguntas — registrado):**
  1. **Tipologias: só realocadas, mantidas ACOPLADAS às linhas de receita** (`linha_receita_id`
     segue obrigatório). O modelo de **catálogo desacoplado** é do **Lote 6 (#19)**, que exige spec
     conjunta — não pré-emptado aqui. A sub-aba apresenta as tipologias de todas as linhas numa única
     tabela; adicionar a 1ª cria uma linha de receita padrão ("Vendas") se não houver nenhuma.
  2. **`taxa_desconto_aa`: editor REMOVIDO da tela de Cronograma** (conforme #16). O valor persiste no
     schema e o motor usa o padrão 12% a.a. até a realocação (**Financeiro, Lote 7 — bloqueado**).
  3. **Mês 0 com migração de dados existentes** (forward-only, desloca −1).
- **(2) Cronograma — convenção mês 1 → 0 (mês 0 = início do projeto):** mudança sistemática no motor
  puro (`fluxo-shared.ts`, `fluxo-caixa-motor.ts`) — rótulos e índices 0-based (índice do array =
  número do mês); horizonte derivado com `+1`; `recorte` devolve o índice direto e o gate de exibição
  passou a ser por **duração** (mês 0 é válido, não pode ser falsy). Consumidores ajustados:
  `tela-fluxo-ver.ts` (eixos/marcos/payback `M+`), `tela-fluxo-cronograma.ts` (Gantt, banner, guarda
  `>= 0`), `exportar.ts` (CSV/PDF). Backend: `cronogramaPadrao` 0-based (0·6·12·17·41), validação
  `inicio_mes >= 0`, default de custo `inicio_mes 0`. Schema: `avancado_cronograma.inicio_mes` e
  `avancado_linhas_custo.inicio_mes` padrão → 0. **Migração 001** desloca em −1 os `inicio_mes`
  persistidos (cronograma + custos) e os `absorcao.meses[].mes` (absorção personalizada). NÃO toca
  `duracao_meses`, `absorcao.blocos` (por evento) nem `fluxo_pagamento` (offsets relativos). Os **18
  testes de motor/shared** foram reancorados a 0-based (70/70 verde).
- **(1) Informações:** novos campos `matricula` (texto) e `descricao` (texto_longo) em `estudos`
  (passam pelo PATCH por blocklist); nova tabela **`estudo_documentos`** (espelha
  `apelo_comercial_documentos`, FK `estudo_id` cascata, coluna `categoria` =
  imagem_principal/render/planta, `documento` tipo `arquivo` com mimes imagem+PDF). Backend novo
  `backend/rotas/empreendimento.ts` (GET/POST/DELETE dos anexos, registrado em `rotas.ts`). Frontend
  `frontend/tela-empreendimento-info.ts` (`viab-empreendimento-info`): nome/matrícula/descrição
  editáveis + área do terreno read-only + upload por categoria (mesmo fluxo `__upload` do Apelo).
- **(3) Tipologias:** nova coluna `unidades_permutadas` (inteiro, padrão 0) em `avancado_tipologias`
  (+ `CAMPOS_TIPOLOGIA` no backend). Frontend `frontend/tela-empreendimento-tipologias.ts`
  (`viab-empreendimento-tipologias`): tabela consolidada com colunas **Nome · Tipo · Área privativa ·
  Dormitórios · Vagas · Unidades · Un. permutadas** (loteamento oculta Tipo/Dorm/Vagas) + **linha de
  consolidado** (total de unidades, área total = Σ área×un, total de vagas, total permutadas).
  **Decisão:** `areaPrivativaTotalLinhas` do motor **não** foi alterada (segue Σ área×quantidade, usada
  no custo `rs_m2_priv` e travada por teste); o efeito de `unidades_permutadas` sobre VGV/área líquida
  é do **Lote 6** (rework de Receitas) — aqui a coluna é coletada e somada no consolidado.
- **`tela-avancado.ts`:** os placeholders de Informações e Tipologias foram substituídos pelos novos
  componentes; `_placeholder` removido (sem uso).
- **Validação neste ambiente:** frontend isolado — **typecheck ✓ · testes 70/70 ✓ · build (esbuild)
  ✓** (`bash scripts/validar-frontend.sh` verde; bundle 209→223kb). ⏳ **Pendente do autor
  (ambiente autenticado, SDK gated):** typecheck do backend, suíte de backend, `urbi-empacotar` e a
  **execução da migração 001** contra dados reais. Render real dos primitivos de upload/tabela só
  valida no deploy dev.
- **Não copiado no duplicar (nota):** `estudo_documentos` (anexos) não é copiado por
  `duplicarDadosAvancado` (blobs de arquivo); `matricula`/`descricao` viajam com a cópia do estudo
  (não estão no blocklist de cópia). Ajustar se o autor quiser duplicar anexos.

### Lote 5 — Custos em 5 abas + seletor de unidade unificado — ✅ IMPLEMENTADO (issues #17, #18)
Branch `claude/lote-5-issues-msebmq`. Toca **schema + backend + frontend**. `versao` **0.1.1 → 0.1.2**
(migração `migracoes/002_grupos_custo.js`). Pré-requisitos #15 e #16: concluídos.

- **Decisões do autor (perguntadas no início — respostas registradas):**
  1. **Divisão dos grupos ("Obra = tudo de construção"):** o menu de categorias da aba **Obra**
     mantém toda a obra física (Obra · Decoração · Gestão da obra · Contingência · Outro); **Diretos**
     nasce como grupo novo p/ o usuário cadastrar (entrega do produto: Decoração · Gestão da obra ·
     Stand de vendas · Comissão de vendas · Outro); **Financeiro** novo (Juros de financiamento ·
     Taxas bancárias · Estruturação de dívida · Investidores · Outro). Terreno e Indiretos: menus
     intactos.
  2. **Migração dos dados existentes ("Reclassificar por categoria"):** linhas em `obra` com categoria
     **Decoração** ou **Gestão da obra** → `diretos`; o resto de `obra` fica em `obra`; `terreno` e
     `indireto` ficam onde estão. `financeiro` sem dado legado.
  - **Reconciliação das duas respostas (nota):** a resposta 1 deixa o menu da aba Obra permissivo
    (oferece Decoração/Gestão) enquanto a 2 migra as linhas *já cadastradas* dessas categorias p/
    Diretos. Coerente: o menu é a oferta futura; a migração pré-classifica o dado existente. Para as
    linhas migradas renderizarem certo, o menu de **Diretos** também inclui Decoração/Gestão da obra.
- **#17 (5 grupos + seletor por badge):**
  - **Schema:** `avancado_linhas_custo.grupo.opcoes` 3→5 (`terreno`/`obra`/**`diretos`**/`indireto`/
    **`financeiro`** — mantido o valor legado `indireto` p/ não migrar linhas de indireto). Backend
    `GRUPOS_CUSTO` idem (valida POST/PATCH). **Migração 002** forward-only (obra+categoria → diretos).
  - **Seletor de unidade unificado com o Preliminar:** a coluna Orçamento trocou o `urbi-select` por
    **`urbi-badge` interativos** (5 unidades: R$ · R$/m² priv · R$/m² terreno · % VGV · % Receita) com
    **conversão automática de valor** ao trocar (mesmo padrão de `_custoUnidade` do Preliminar). Como a
    linha de custo guarda **um só par** `orcamento_valor`/`orcamento_unidade` (≠ Preliminar, que tem
    coluna por unidade), a troca converte o valor e persiste unidade+valor num só PATCH. Descritores
    `CONV_UNIDADE` batem com o motor (`resolverCustoTotal`): identidade / por_area(areaPrivativa) /
    por_area(areaTerreno) / pct(vgv) / pct(receita←fallback vgv). Reusa `converterUnidade` de
    `premissas-conversao.ts`, agora com as chaves `areaTerreno`/`receita` no `LinkKey` (e
    `CtxConversao` virou `Partial` — chave ausente = não converte).
- **#18 (formato de tabela + 5 abas):** os 5 grupos viraram **5 sub-abas** da aba de topo **Obra**
  (nível-2 `urbi-badge`, declaradas em `tela-avancado.ts` `SUBABAS.obra`), cada uma renderizando
  `viab-fluxo-custos` com a prop nova **`grupo`** (filtra p/ 1 grupo; vazio = todos, fallback). Colunas
  já batem com a spec (Categoria single-select por aba · Orçamento · Distribuição · Cronograma · Início ·
  Duração) + **subcategoria mantida** (aditiva, útil) + **consolidado por aba** (rodapé já existente).
  Regra 🔒 do Cronograma (evento trava Início/Duração) preservada.
- **Validação neste ambiente:** frontend isolado — **typecheck ✓ · testes 73/73 ✓** (+3 de conversão
  areaTerreno/receita) **· build (esbuild) ✓** (`bash scripts/validar-frontend.sh` verde; bundle
  ~225kb). ⏳ **Pendente do autor (SDK gated):** typecheck do backend, suíte de backend, `urbi-empacotar`
  e a **execução da migração 002** contra dados reais. Render real dos badges/sub-abas só no deploy dev.
- **Pré-existente não tocado (fora do escopo):** em `tela-fluxo-custos.ts` o campo Início customizado usa
  `Number(c.inicio_mes) || 1`, que exibe 1 quando o valor é o mês 0 (convenção do Lote 4). Bug latente de
  exibição do default, não do dado salvo; deixado para uma varredura própria.

### Lote 6 — Receitas + Fases + Absorção/Fluxo (spec conjunta) — ✅ IMPLEMENTADO (issues #19, #20, #21)
Branch `claude/lote-6-issues-b21wlr`. Toca **schema + backend + frontend + motor**. `versao` **0.1.2 → 0.1.3**
(migração `migracoes/003_receitas_fases_alocacoes.js`). Pré-requisitos #15 e #16: concluídos.

- **Decisões do autor (perguntadas no início — respostas registradas):**
  1. **Modelo de dados:** **Fase nova + Alocações** — `avancado_fases` (nome, ordem, `absorcao`, `fluxo_pagamento`)
     e `avancado_alocacoes` (fase_id, tipologia_id→catálogo, unidades, preco_m2). `avancado_tipologias` virou
     **catálogo do estudo** (desacoplado — `linha_receita_id` removido). `avancado_linhas_receita` **aposentada**
     (migrada p/ fases+alocações; preservada vestigial no schema para não exigir drop de tabela).
  2. **Integridade tipologia (#19):** **bloquear exclusão** de tipologia com alocações (422 `TIPOLOGIA_EM_USO`);
     a alocação guarda só unidades+preço e lê nome/área do catálogo **ao vivo** (edição reflete).
  3. **Trava de saldo:** **por fase** — saldo = `quantidade` da tipologia − Σ unidades alocadas **naquela fase**
     (a mesma tipologia pode ser realocada por inteiro noutra fase).
- **#19 (novo modelo de Receitas):** a aba **Viabilidade → Receitas** virou **1 card por Fase**; dentro, uma tabela
  de **alocações** (tipologia do catálogo · unidades · preço/m² · área read-only · preço unit/total · saldo). O
  `urbi-select` de tipologia só oferece as com **saldo > 0 na fase** (trava). Empreendimento → Tipologias virou o
  **cadastro do catálogo** (`tela-empreendimento-tipologias.ts` reescrita, endpoints estudo-level).
- **#20 (Absorção + Fluxo):** **Absorção** só **Distribuído** em 3 períodos — P1 = **Pré-lançamento+Lançamento**,
  P2 = Obra, **P3 = Pós-obra derivado** (`100 − p1 − p2`, período do Cronograma). Removidos `linear`/`personalizado`
  da UI, o campo **VGL** e a validação de soma=100%. **Fluxo de Pagamento** com **múltiplas linhas** de Entrada e
  Parcelamento; **Repasse derivado** (`100 − Σentrada − Σparcelas`), sem mensagem de soma.
- **#21 (Fases estruturadas):** `fase_label` (texto) virou entidade `avancado_fases`, dona da Absorção e do Fluxo;
  as alocações são organizadas **por fase**.
- **Motor (compat):** `fluxo-shared.ts` — `absorcaoMensal` distribuído reescrito p/ os 3 períodos (novos
  `faixasAbsorcao`/`pctPosObraDerivado`; `periodoAbsorcao` agora começa no Pré-lançamento). `fluxo-caixa-motor.ts`
  — `receitaMensalLinha` aceita Entrada/Parcelas em **lista** com Repasse derivado (`pctRepasseDerivado`,
  `normalizarLinhasPagamento`); **backward-compat** para o shape objeto legado. `GET /avancado/receitas` devolve as
  **fases no formato do motor** (fase = "linha de receita"; alocações joinadas ao catálogo = "tipologias"), então
  `tela-fluxo-ver`/gráficos/`exportar` seguem sem mudança.
- **Backend (`backend/rotas/avancado.ts`):** novas rotas — catálogo de tipologias (estudo-level, DELETE bloqueia se
  em uso), Fases (CRUD com `absorcao`/`fluxo_pagamento` validados sem soma), Alocações (CRUD nested por fase, trava de
  saldo por fase em POST/PATCH). Validadores `validarAbsorcao`/`validarFluxoPagamento` relaxados (sem soma=100).
  `duplicarDadosAvancado` reescrita (catálogo → mapa id, fases + alocações remapeadas). `montarLinhasReceita` exportada.
- **Migração 003 (forward-only):** cada `avancado_linhas_receita` → `avancado_fases` (absorção convertida p/ distribuído,
  fluxo p/ multi-linha); cada `avancado_tipologias` legada → uma `avancado_alocacoes` na fase da sua linha; drop de
  `avancado_tipologias.linha_receita_id` via `remover_colunas`. Numa instância virgem o runner faz baseline (inócua).
  > ⚠️ **Vencido em 2026-08-19 (#422):** o `remover_colunas` saiu. A `003` hoje esvazia a coluna com
  > `dados.limparColuna` e a poda do reconciliador derruba a estrutura vazia no mesmo boot — ver a
  > entrada do topo deste arquivo.
- **Decisão registrada (área p/ custos `rs_m2_priv`):** a área privativa total do motor passa a somar as **alocações**
  (unidades × área do catálogo), mantendo VGV e base de custo consistentes entre si. Se o autor quiser a área do
  **catálogo inteiro** (construído, não só vendido) para custo de obra, ajustar `montarLinhasReceita`/motor num passo próprio.
- **Validação neste ambiente:** frontend isolado — **typecheck ✓ · testes 76/76 ✓** (+ absorção 3-períodos,
  fluxo multi-linha, `montarLinhasReceita`) **· build (esbuild) ✓** (`bash scripts/validar-frontend.sh` verde;
  bundle ~224kb). ⏳ **Pendente do autor (SDK gated):** typecheck do backend, suíte de backend (inclui os testes
  novos de `validar*`/`montarLinhasReceita`), `urbi-empacotar` e a **execução da migração 003** contra dados reais.
  Render real dos modais (Absorção 3 períodos, Fluxo multi-linha) e da trava de saldo só valida no deploy dev.

### Lote 7 — Financeiro (sub-abas de Viabilidade) — ✅ IMPLEMENTADO (issue #22)
Branch `claude/lote-7-issues-y8gvh9`. Toca **schema + frontend** (sem motor, sem migração). `versao`
**mantida** — só colunas aditivas em `estudos` (precedente da Etapa 3: adição de coluna não bumpa `versao`
nem exige migração; o sincronizador cria as colunas com seus padrões).

- **Destravamento do lote:** o issue estava 🚫 bloqueado por falta de spec dos campos. O autor forneceu a
  spec via **prints de uma ferramenta profissional de incorporação** (abas Juros/Taxas · Impostos ·
  Financiamento à Produção · Securitização) + 2 ajustes: (a) `taxa_desconto_aa` mora em **Custos Financeiros**;
  (b) a **Correção** tem 2 fatores — índice + taxa (% a.a.) digitada. Proposta rascunhada por mim e aprovada
  "com ajustes".
- **Decisões do autor (registradas):**
  1. **Motor:** "só persistir + realocar existentes" — os campos novos são **gravados/exibidos mas NÃO entram
     em nenhuma fórmula** agora. `proforma.ts`/`fluxo-caixa-motor.ts`/`fluxo-shared.ts` **intocados**. Entrada
     de juros/financiamento no fluxo é passo futuro (spec de motor à parte).
  2. **Layout:** `Financeiro` como **3º badge de Viabilidade** (`Premissas · Receitas · Financeiro`); as 5
     seções são **urbi-card empilhados (seções roláveis)**, não um 3º nível de aba — a alternativa que o
     próprio #22 sugeriu.
  3. **Overlap com Obra→Financeiro:** a seção Custos Financeiros aqui é **paramétrica**; as linhas manuais de
     custo financeiro seguem no grupo **Obra → Financeiro** (Lote 5) — papéis distintos, sem duplicar dado.
- **Avaliação severa dos prints (o que foi CORTADO):** rejeitados por exigirem motor temporal (adiado) ou por
  obsolescência — **CPMF** (extinto desde 2007), IOF adicional, curvas de liberação/amortização,
  financiamentos associativos CEF/MCMV, securitização de recebíveis, e as matrizes por-conta "Encargos sobre
  Incorridos"/"Projeção Inflacionária". Mantidos só os campos-cabeçalho que cabem barato no schema e ficam
  persist-only.
- **Schema (`estudos`, ~29 colunas aditivas):** Estrutura (`estrutura_capital_proprio_pct`,
  `estrutura_financiamento_pct`, `estrutura_investidores_pct`, `taxa_juros_valor_futuro_aa`); Custos Financeiros
  (`tarifas_bancarias_pct`, `taxa_adm_carteira_pct`, `taxa_estruturacao_divida_pct`, `taxa_gerenciamento_obra_pct`
  — + `taxa_desconto_aa` já existente, só realocado); Juros (`juros_financeiros_aa`, `juros_inicio_cobranca_mes`,
  `indice_correcao` [enum], `indice_correcao_taxa_aa`); Taxas e Impostos (`regime_tributario` [enum],
  `aliquota_pis_pct`, `aliquota_cofins_pct`, `aliquota_csll_pct`, `aliquota_irpj_pct`, `aliquota_itbi_pct`,
  `imposto_sobre_permuta_fisica` [bool] — reusando `sujeito_ret`/`imposto_percentual`); Financiamento &
  Investidores (`financiamento_obra_pct`, `financiamento_juros_aa`, `financiamento_sistema_amortizacao` [enum],
  `financiamento_prazo_meses`, `financiamento_carencia_meses`, `investidor_aporte_valor`,
  `investidor_retorno_tipo` [enum], `investidor_juros_aa`, `investidor_carencia_meses`, `investidor_parcelas`).
  Precisão seguindo o precedente local do `estudos`: % → `decimal(5,2)`, R$ → `decimal(12,2)`, meses/parcelas →
  `inteiro`.
- **Frontend:** novo `frontend/tela-financeiro.ts` (`viab-tela-financeiro`) — 5 urbi-card, `viab-num` (com
  `casas-decimais=0` p/ inteiros), `urbi-select` p/ os enums, `urbi-checkbox` p/ RET e permuta física, salvar via
  `atualizarEstudo` (coerção '' → null nos numéricos). `tela-avancado.ts`: `financeiro` adicionado ao `SUBABAS.viabilidade`
  e ao `_renderSubConteudo` (editável = guard de premissas). `taxa_desconto_aa` volta a ter editor (sumira no Lote 4).
- **Realocação sem duplicar dado:** `sujeito_ret`/`imposto_percentual` seguem editáveis também em Premissas
  (componente `viab-tela-premissas` é compartilhado com o Preliminar — **não** mexido para não afetar o Preliminar);
  editar em qualquer tela grava a mesma coluna. Registrado como dupla-superfície consciente.
- **Check de não-regressão (pedido do autor):** confirmado por `git diff` que **nenhum arquivo de motor** foi
  tocado (proforma/fluxo/conversão) → todas as fórmulas seguem idênticas; **typecheck ✓ · testes 76/76 ✓ · build
  (esbuild) ✓** (`bash scripts/validar-frontend.sh` verde; bundle ~234kb). Como os campos são inertes ao cálculo,
  não há fórmula nova para quebrar.
- ⏳ **Pendente do autor (SDK gated):** typecheck do backend, suíte de backend, `urbi-empacotar` e a criação real
  das colunas aditivas (sincronizador) contra dados reais. Render real dos `urbi-select`/acordeões só valida no
  deploy dev.

### Lote 8 — Aba Resumo consolidada (ÚLTIMO) — ✅ IMPLEMENTADO (issue #23)
Branch `claude/lote-8-issues-jp59cw`. Mudança **100% frontend** — sem schema/backend/motor/migração;
`versao` intacta. Pré-requisitos (lotes 1–7): todos concluídos.

- **Seleção de itens (definida com o autor, conforme #23 "definida em conjunto"):**
  - **8 KPIs:** do Fluxo de Caixa → **VPL · TIR · Payback · Exposição máxima**; do Proforma →
    **VGV · Resultado · Margem líquida · ROI**.
  - **4 gráficos-chave:** **Fluxo de Caixa Acumulado** (curva S, com payback + exposição) ·
    **Fluxo de Caixa Mensal** (barras) · **Composição dos custos** (pizza) · **Indicadores vs.
    benchmark** (medidores).
- **Novo `frontend/tela-resumo.ts` (`viab-tela-resumo`):** frontend puro, **sem entrada própria** —
  consome os resultados das outras abas. Carrega os dados do Avançado (receitas, custos, curvas,
  cronograma, parâmetros) + benchmarks + config numa única `_carregar`, computa o **motor de fluxo**
  (`calcularFluxo`) e o **Proforma** (`calcularProforma`, com `aliquota_ret_pct` da config) e renderiza
  os 8 KPIs + os 4 gráficos. `urbi-estado-vazio` quando ainda não há receitas/custos.
- **Reuso, não reinvenção (headline):** os SVGs de fluxo (mensal + acumulado) foram **extraídos** de
  `tela-fluxo-ver.ts` para o novo módulo puro **`frontend/fluxo-graficos.ts`** (`graficoFluxoMensal`/
  `graficoFluxoAcumulado`, + `abrevR$` e os marcos do cronograma). `tela-fluxo-ver` passou a importar
  essas funções (removidas as cópias privadas `_graficoMensal`/`_graficoAcumulado`/`_marcos` e o
  `abrevR$` local; import de `svg` removido). Assim **Resumo e Fluxo de Caixa renderizam gráficos
  idênticos** a partir da mesma fonte. Os medidores reusam `montarMedidor` (`medidor-faixas.ts`) e a
  pizza reusa `urbi-grafico-pizza` com a mesma lista de custos do Proforma que a aba Cenários
  (`tela-graficos`).
- **`tela-avancado.ts`:** a aba **Resumo** deixou de renderizar `viab-tela-proforma` (placeholder do
  Lote 3) e passou a renderizar **`viab-tela-resumo`**; import de `tela-proforma` removido daqui (o
  Preliminar segue registrando-o via `tela-estudo`). Comentário do mapa de abas atualizado.
- **Validação neste ambiente:** frontend isolado — **typecheck ✓ · testes 76/76 ✓ · build (esbuild) ✓**
  (`bash scripts/validar-frontend.sh` verde; bundle ~239kb). Sem schema/backend → empacotamento não se
  aplica. ⏳ Render real dos `urbi-kpi`/`urbi-grafico-*` só valida no deploy dev.

---

## Rodada 3 — Sessões (2026-07-25) — `docs/sessoes-bugs-2026-07-25.md`

### Sessão S5 — Empreendimento Cronograma: Regras e bug Gantt — ✅ IMPLEMENTADA (issues #84, #85, #86)
Branch `claude/sessao-s5-rx8lrh` (PR #139). Mudança **100% frontend** (`frontend/tela-fluxo-cronograma.ts`) —
sem schema/backend/migração; `versao` intacta. Sem pré-requisitos.

- **#84 (Pré-lançamento derivado de Planejamento):** `pre_lancamento.inicio_mes` agora é sempre
  travado na UI (flag forçado para `true` no frontend, independente do servidor). Ao salvar
  `planejamento.inicio_mes`, o componente faz um segundo PATCH automático para `pre_lancamento` com
  `inicio_mes = planejamento.inicio_mes + 1`. O array `crono` é atualizado com o retorno do segundo PATCH.
- **#85 (Duração do Lançamento editável):** para o evento `lancamento`, `travadoDur` é forçado para
  `false` no frontend — o campo passa a ser editável como as demais fases, removendo a trava que vinha
  do flag do servidor.
- **#86 (Estrela à esquerda da barra):** a estrela ⭐ era renderizada em `x + 4` (em cima do início
  da barra). Corrigida para `x - 4` com `text-anchor="end"` — imediatamente à esquerda. Também
  adicionado suporte à estrela no branch `rect` (duração > 1 mês), já que após #85 o Lançamento pode
  ter qualquer duração.
- **Validação:** frontend isolado — **typecheck ✓ · testes 77/77 ✓ · build (esbuild) ✓**
  (`bash scripts/validar-frontend.sh` verde). Sem schema/backend → empacotamento não se aplica.
  ⏳ Render real do Gantt e do cascade-save só valida no deploy dev.

### Sessão S6 — Empreendimento: Bugs difíceis — ✅ IMPLEMENTADA (issues #87, #88)
Branch `claude/sessao-s6-votd43`. Mudança **100% frontend** — sem schema/backend/motor/migração;
`versao` intacta. Sem pré-requisitos.

- **#87 (campos de texto apagam ao digitar rápido — race de PATCH stale):** raiz do bug é uma
  resposta de PATCH antigo chegando **depois** e sobrescrevendo o valor atual do campo. Fix nos
  dois arquivos-alvo:
  - `frontend/viabilidade-api.ts`: `atualizarEstudo(id, dados, signal?)` ganhou 3º parâmetro
    **`AbortSignal` opcional** (repassado ao `fetch` via `RequestInit.signal`). Chamadas existentes
    (2 args) seguem idênticas.
  - `frontend/tela-empreendimento-info.ts`: os campos de texto (Nome · Matrícula · Descrição) agora
    fazem **auto-save com debounce (500ms) + AbortController**. Cada disparo **aborta o PATCH
    pendente anterior** antes de iniciar o novo (`_salvarCampos`), então a resposta de um PATCH
    obsoleto nunca volta para clobberar o campo; o componente também **nunca reescreve** o valor a
    partir da resposta da API. O botão "Salvar informações" continua (faz *flush* do debounce e
    grava tudo — texto + terreno/coeficientes — num único PATCH). Auto-save é silencioso; o botão
    mantém o toast de confirmação. `disconnectedCallback` limpa o timer e aborta o controller;
    `_agendarSalvarTexto` só dispara quando `editavel`.
- **#88 (remover todo o conteúdo da aba Premissas no Avançado):** revisita e **supera** a decisão da
  Etapa 7/#54 (que mantivera Premissas no Avançado). Remoção exclusiva do Avançado; Preliminar
  100% intocado.
- **Validação:** frontend isolado — **typecheck ✓ · testes 77/77 ✓ · build (esbuild) ✓**
  (`bash scripts/validar-frontend.sh` verde; bundle ~266.7kb). Sem schema/backend → empacotamento
  não se aplica.

### Sessão S9 — Receitas: UI & Validação — ✅ IMPLEMENTADA (issues #103, #104, #105, #106)
Branch `claude/sessao-s9-rs5ndx` (PR #143). Mudança **100% frontend** (`frontend/tela-fluxo-receitas.ts`) —
sem schema/backend/motor/migração; `versao` intacta. Pré-requisito S5: concluído.

- **#103–#106:** coluna Total, botões secundario, regras de parcelamento, lixeiras perigo.
- **Validação:** frontend isolado — **typecheck ✓ · testes 77/77 ✓ · build (esbuild) ✓** (~266.7kb).

### Sessão S3 — Preliminar Proforma: Bugs de exibição — ✅ IMPLEMENTADA (issues #77, #78)
Branch `claude/sessao-s3-hcnifg` (PR #136). Mudança **100% frontend** (`frontend/tela-proforma.ts`) —
sem schema/backend/motor/migração; `versao` intacta. Sem pré-requisitos.

- **#77 (receita com notação contábil negativa):** **Receita líquida** e **Receita operacional** são
  consolidados de receita (`tipo: 'consolidado'` + `natureza: 'receita'`), mas o fallback de
  `_fmtContabil`/`_fmtContabilM2` envolvia qualquer não-receita/não-resultado em parênteses, incluindo-os.
  Agora ambos os formatadores testam também `natureza === 'receita'` → exibem valor **plano (absoluto
  positivo)** nas colunas R$ e R$/m². `proforma.ts` **não** foi tocado (os valores já vinham corretos; o
  bug era só de exibição).
- **#78 (títulos da sensibilidade desalinhados):** os números da tabela monetária herdavam
  `text-align: right` da regra global `.num`, enquanto o cabeçalho (badge do cenário) é centralizado via
  `.sens-cab`. Fix: `.pf.sens td.num` agora **centralizado** (casa com o cabeçalho, como já ocorria na
  tabela de indicadores) + **`colgroup` compartilhado** (rótulo 40% + 3 cenários 20%) e
  `table-layout: fixed` para as colunas bear/base/bull terem a mesma geometria nas duas tabelas.
- **Armadilha do template (relembrada):** backtick literal dentro do `` css`…` `` fecha o tagged template
  e quebra o typecheck — comentário reescrito sem backticks (usa aspas). Ver Lote 2.
- **Validação:** frontend isolado — **typecheck ✓ · testes 77/77 ✓ · build (esbuild) ✓**
  (`bash scripts/validar-frontend.sh` verde; bundle ~265.8kb). Sem schema/backend → empacotamento não se
  aplica. ⏳ Render real do alinhamento só valida no deploy dev.

### Sessão S10 — Saldo de unidades + Absorção 4 períodos — ✅ IMPLEMENTADA (issues #107, #108)
Branch `claude/sessao-s10-fbqwwv`. Mudança **100% frontend** (`frontend/fluxo-shared.ts`,
`frontend/tela-fluxo-receitas.ts`, testes) — sem schema/backend/migração; `versao` intacta.
Pré-requisito: S5 (concluída).

- **#107 (Saldo de unidades: cálculo de cima para baixo):** introduzido `_saldoAntes(alocId, tipologiaId)`
  em `tela-fluxo-receitas.ts` — percorre `this.fases` em ordem e acumula unidades até encontrar a alocação
  alvo, retornando `quantidade - usado_acima`. O `_saldo()` simples (total restante) permanece para o campo
  readonly final. `_renderAlocacao` agora usa `_saldoAntes(a.id, a.tipologia_id)` para exibir o saldo
  disponível no momento daquela alocação específica.
- **#108 (Absorção: separar Pré-lançamento e Lançamento — 4 períodos):** `faixasAbsorcao` em
  `fluxo-shared.ts` agora retorna 4 faixas separadas (`pre_lancamento`, `lancamento`, `obra`, `pos_obra`).
  `pctPosObraDerivado` subtrai os 4 inputs. `absorcaoMensal` modo `distribuido` espalha cada período
  separadamente; faixa vazia (fim < inicio) quando Pré-lançamento ausente do cronograma. Modal de absorção
  em `tela-fluxo-receitas.ts` atualizado para 4 linhas/entradas. Backward-compat: bloco `pos_obra` com
  `pct: 0` se torna derivado de `100 − pré − lanc − obra`.
- **Testes:** `fluxo-shared.test.ts` e `fluxo-caixa-motor.test.ts` atualizados para o novo formato de 4 períodos.
- **Validação:** frontend isolado — **typecheck ✓ · testes 78/78 ✓ · build (esbuild) ✓**
  (`bash scripts/validar-frontend.sh` verde). Sem schema/backend → empacotamento não se aplica.

### Sessão S11 — Custos: Texto, CSS & Layout — ✅ IMPLEMENTADA (issues #109–#114)
Branch `claude/sessao-s11-*` (PR #145). Mudança **100% frontend** — sem schema/backend/migração;
`versao` intacta. Sem pré-requisitos.

- **Validação:** frontend isolado — **typecheck ✓ · testes 78/78 ✓ · build (esbuild) ✓**.

### Sessão S12 — Custos: Regras & Formatação — ✅ IMPLEMENTADA (issues #115, #116, #117)
Branch `claude/sessao-s12-0jed3r`. Mudança **100% frontend** (`frontend/tela-fluxo-custos.ts`) —
sem schema/backend/migração; `versao` intacta. Pré-requisito S11: concluído.

- **#115 (Construção obrigatória — 1ª linha travada):** categoria "Obra" renomeada para "Construção"
  em `CATEGORIAS.obra`. Constante `OBRA_OBRIGATORIAS` define as 2 linhas obrigatórias do grupo Obra
  em ordem (`Construção` · `Gestão da obra`). Função `eObrigatoria(c)` identifica essas linhas.
  Ao carregar (modo editável), `_garantirLinhasObra()` cria as linhas faltantes via POST. Na coluna
  Categoria, linhas obrigatórias exibem `<strong>` (texto travado) em vez de `urbi-select`. Botão
  "Remover" omitido para essas linhas. Função `ordenarLinhasObra()` garante que Construção e Gestão
  da obra apareçam sempre nas posições 0 e 1, independente da `ordem` do servidor.
- **#116 (Gestão da obra obrigatória — 2ª linha travada):** implementado em conjunto com #115 via
  o mesmo mecanismo (`OBRA_OBRIGATORIAS`). A lógica é idêntica: categoria travada, posição fixada,
  não removível.
- **#117 (Orçamento em % com 2 casas decimais):** o `viab-num` da coluna Orçamento recebe
  `casas-decimais="2"` quando `modo.startsWith('pct_')`, e `casas-decimais="0"` nas demais unidades.
  Aplica-se a todas as abas de Custos (mesmo componente).
- **Validação:** frontend isolado — **typecheck ✓ · testes 78/78 ✓ · build (esbuild) ✓**
  (`bash scripts/validar-frontend.sh` verde; bundle ~273.3kb). Sem schema/backend →
  empacotamento não se aplica. ⏳ Render real das linhas travadas e formatação % só valida no deploy dev.

### Sessão S13 — Custos: Lógica multi-arquivo — ✅ IMPLEMENTADA (issues #118, #119, #120)
Branch `claude/sessao-s13-sfftnq`. Mudança **100% frontend** (`frontend/tela-fluxo-custos.ts`) —
sem schema/backend/migração; `versao` intacta. Pré-requisito S12: concluído.

- **#118 (coluna Resultado — multiplicação correta por unidade):** a coluna Resultado já usava
  `resolverCustoTotal` (motor puro em `fluxo-shared.ts`), mas o `ContextoCusto` montado na UI **não
  preenchia `receitaTotal`** — então linhas em **`% Receita`** caíam no fallback do motor
  (`ctx.receitaTotal ?? ctx.vgvTotal` → VGV) e **divergiam** do que o Fluxo de Caixa efetivamente
  computa (o motor em `fluxo-caixa-motor.ts` usa a receita líquida real). Fix: `_carregar` passou a
  calcular `receitaTotal` **exatamente como o motor** — Σ `vglLinha(vgvLinha(tipologias), fluxo_pagamento)`
  (VGL líquido de comissão destacada e RET) — e a incluí-lo no `ctxCusto`. Agora as 5 unidades batem
  com o motor: R$ direto · R$/m² priv × área privativa · R$/m² terreno × área do terreno · % VGV × VGV
  · % Receita × VGL · % Obra × total de Obra. `_ctxConversao()` também passou a usar a receita real
  (VGL) na chave `receita`, deixando a conversão por badge coerente com o cálculo do Resultado.
- **#119 (arredondamento de unidade igual ao padrão de Premissas):** a troca de badge já convertia o
  valor via `converterUnidade` (a mesma função das Premissas), mas arredondava só a 2 casas
  independentemente da unidade de destino — deixando **centavos ocultos** numa unidade inteira (R$,
  R$/m²) e desestabilizando o round-trip. Fix: `_trocarUnidade` passou a arredondar o valor convertido
  à **precisão de exibição da unidade de destino** (`_casasUnidade`: % → 2 casas, R$/R$-m² → 0), a
  mesma precisão do `viab-num` daquela unidade (#117). Assim o valor guardado é idêntico ao exibido/
  digitado e a ida-e-volta entre unidades não acumula drift.
- **#120 (Construção: Cronograma fixo em "Obra", Início/Duração derivados e bloqueados):** helper
  `eConstrucao(c)` (grupo obra + categoria Construção). Na coluna **Cronograma**, a linha Construção
  exibe **"Obra" travado** (texto + 🔒, sem `urbi-select`). **Início** e **Duração** passam a ser
  **derivados do evento Obra do cronograma** (getter `_eventoObra` sobre o `crono` já carregado por
  `buscarCronogramaAvancado`) e renderizados **bloqueados** (📅/🕐 + 🔒). Para o motor distribuir o
  custo no mesmo intervalo exibido, `_sincronizarConstrucao()` (chamado no `_carregar`, modo editável,
  idempotente) faz PATCH da linha Construção quando `cronograma_evento`/`inicio_mes`/`duracao_meses`
  divergem do evento Obra. `buscarCronogramaAvancado` já existia e foi reutilizado (sem mudança na API).
- **Validação:** frontend isolado — **typecheck ✓ · testes 78/78 ✓ · build (esbuild) ✓**
  (`bash scripts/validar-frontend.sh` verde; bundle ~274.6kb). Sem schema/backend →
  empacotamento não se aplica. ⏳ Render real das colunas travadas, do sync da Construção e do
  Resultado em `% Receita` só valida no deploy dev.

### Sessão S14 — Custos Diretos: Motor de Corretagem — ✅ IMPLEMENTADA (issue #121)
Branch `claude/sessao-s14-svgouc`. Mudança **100% frontend** (`fluxo-shared.ts`, `fluxo-caixa-motor.ts`,
`tela-fluxo-custos.ts` + testes) — sem schema/backend/migração; `versao` intacta.
Pré-requisitos S13 e S10 (#108): concluídos e já na `main`.

- **Regra de negócio (#121):** a **Corretagem de vendas** não é um custo distribuído no tempo como os
  demais — ela é paga **integralmente no mês em que a unidade é vendida**. Logo a linha não tem
  Distribuição, Cronograma, Início nem Duração: quem define o calendário dela é a **absorção das
  vendas** (o mesmo `absorcaoMensal` das 4 faixas do #108).
- **Motor (`fluxo-shared.ts`):** dois primitivos puros novos — `vgvVendidoMensal(linhasReceita, crono,
  prazo)`, que soma o **VGV vendido mês a mês** repartindo o VGV de cada linha de receita pela sua
  própria curva de absorção; e `eCorretagem(custo)` + `CATEGORIA_CORRETAGEM`, que identificam a linha
  (grupo `diretos` + categoria "Corretagem de vendas") — um único predicado compartilhado entre motor
  e UI, sem duplicar a regra.
- **Motor (`fluxo-caixa-motor.ts`):** `corretagemMensal(custo, linhasReceita, crono, prazo, ctx)`
  aplica o **% de corretagem sobre o VGV vendido em cada mês** (unidade `pct_vgv`, a única oferecida
  na UI). Dado legado em outra unidade cai no mesmo calendário: o total resolvido é rateado
  proporcionalmente ao VGV vendido no mês. Sem vendas no horizonte → nenhum desembolso.
  Em `calcularFluxo`, a linha de corretagem **desvia de `distribuirLinha`**: `inicio`/`duracao` vêm do
  **recorte das vendas** (não dos campos persistidos, que passam a ser ignorados) e `total` é a soma do
  próprio mensal — ou seja, o que de fato entra no fluxo de caixa.
- **UI (`tela-fluxo-custos.ts`):** a máquina de "linhas obrigatórias" do grupo Obra (S12/S13) foi
  **generalizada por grupo** (`LINHAS_OBRIGATORIAS`, `obrigatoriasDoGrupo`, `ordenarLinhas`), e o grupo
  **Diretos** ganhou a Corretagem como **1ª linha obrigatória**, em `pct_vgv`: categoria travada
  (texto, sem seletor), **sem botão Remover** e com **Distribuição / Cronograma / Início / Duração
  sem campo** — Distribuição exibe "Mês da venda 🔒" (com tooltip da regra) e as outras três, "—".
  `_garantirLinhasObrigatorias` (ex-`_garantirLinhasObra`) cria a linha que faltar em qualquer grupo,
  já com a unidade fixa; a Corretagem nasce com `cronograma_evento: 'customizado'`, pois não se ancora
  em evento nenhum. `ordenarLinhas` passou a comparar por **identidade**, então uma 2ª linha legada com
  a mesma categoria continua listada em vez de sumir da tabela.
- **Validação:** frontend isolado — **typecheck ✓ · testes 82/82 ✓ (4 novos) · build (esbuild) ✓**
  (`bash scripts/validar-frontend.sh` verde; bundle ~275.9kb). Sem schema/backend →
  empacotamento não se aplica. ⏳ Render real da linha travada em Custos Diretos e a conferência da
  corretagem na tabela do Fluxo de Caixa só validam no deploy dev.

### Sessão S15 — Fluxo de Caixa: Visual & Layout — ✅ IMPLEMENTADA (issues #122, #123, #124)
Branch `claude/sessao-s15-096661`. Mudança **100% frontend** (`frontend/fluxo-tabela.ts`) —
sem schema/backend/migração; `versao` intacta. Pré-requisitos S13/S14: concluídos.

- **#122 (sobreposição de colunas fixas ao rolar horizontalmente):** `--cor-superficie` é
  translúcida no design system (~4% alpha); ao usar `background: var(--cor-superficie)` nas
  células não-fixas, o conteúdo dos meses aparecia por cima das colunas sticky (cujo fundo
  era opaco mas ficava "atrás" visualmente). Fix: alterado `table.fx th, table.fx td` para
  usar `--cor-superficie-elevada` (opaca) em todas as células. As regras de row-color (#123)
  também usam `color-mix` com base opaca, reforçando a correção.
- **#123 (cores de fundo por tipo de linha no Proforma do Fluxo):** função `linhaTabela`
  ganhou classe `receita`/`custo` no `<tr>` (adicionada via template literal). CSS com seis
  regras `color-mix` de especificidade `[0,2,1]` (supera a regra de sticky `.c1`/`.c4`/`.c5`
  `[0,1,0]`), então a cor da linha aparece também nas colunas fixas:
  - Receita grupo (15%) → subgrupo/fase (8%) → subitem/tipologia (4%) em verde sucesso
  - Custo grupo (15%) → subgrupo/agrupamento (8%) → item (4%) em vermelho erro
  Linhas `resultado` e `divisoria` mantêm o fundo padrão.
- **#124 (ocultar colunas Início e Duração):** verificação confirmou que `inicio` e `duracao`
  são exibidos apenas para referência — o motor não os usa para calcular VPL. Fix via CSS:
  `.c2 { display: none }` e `.c3 { display: none }`. Ajustados os `left` das colunas
  subsequentes: `.c4` 356→220 px, `.c5` 476→340 px. Comentário de cumulativo atualizado.
  Células `.c2`/`.c3` permanecem no DOM (estrutura da tabela preservada; conteúdo oculto).
- **Validação:** frontend isolado — **typecheck ✓ · testes 82/82 ✓ · build (esbuild) ✓**
  (`bash scripts/validar-frontend.sh` verde; bundle ~276.6kb). Sem schema/backend →
  empacotamento não se aplica. ⏳ Render real das cores de linha e do scroll sticky só
  valida no deploy dev.

### Sessão S16 — Fluxo de Caixa: Estrutura & VPL — ✅ IMPLEMENTADA (issues #125, #126)
Branch `claude/sessao-s16-3scr7u`. Mudança **100% frontend** (`fluxo-caixa-motor.ts`,
`fluxo-tabela.ts`, `exportar.ts`) — sem schema/backend/migração; `versao` intacta.
Pré-requisito S15: concluído e na `main`.

- **#125 (renomear "Receita" + acrescentar Obras e Financeiro no Proforma do Fluxo):**
  1. A linha-grupo de receita passou de **"Receita"** para **"Receita Bruta (VGV)"** (mesmo rótulo
     no export CSV/PDF).
  2. O Proforma do Fluxo só listava **3 grupos de custo** (`terreno`/`obra`/`indireto`), mas as abas
     de Custos têm **5** (Terreno · Obra · Diretos · Indiretos · Financeiro, desde o Lote 5). A causa:
     o motor **colapsava** `diretos`/`financeiro` em `indireto` ao montar `LinhaCalc.grupo`. Fix:
     - `fluxo-caixa-motor.ts`: `LinhaCalc.grupo` ampliado para os 5 grupos; o `map` de custos agora
       **preserva o grupo real** (grupo desconhecido/legado ainda cai em `indireto` por segurança).
     - `fluxo-tabela.ts`: `GRUPO_CUSTO_LABEL` e a lista de `grupos` cobrem os 5, **na ordem das abas
       de Custos**. Rótulo de `obra` corrigido de "Custos Diretos" (herança do modelo antigo de 3
       grupos) para **"Custos de Obra"**; `diretos` = "Custos Diretos"; `financeiro` = "Custos
       Financeiros". `chavesColapso` inclui `custo-diretos`/`custo-financeiro`.
     - `exportar.ts` (não estava na lista de alvos, mas **consome `LinhaCalc.grupo`**): mesma expansão
       de rótulos/ordem — senão as linhas de `diretos`/`financeiro` **sumiriam** do CSV/PDF depois que
       o motor parou de remapeá-las para `indireto`.
- **#126 (VPL faltando em algumas linhas do Fluxo de Caixa):** o motor **já** calcula `vpl` por linha
  (receita, tipologia, custo). O que faltava eram as linhas **agregadas/subtotais e de resultado**, que
  a tabela montava sem `vpl` → coluna VPL vinha vazia em: **Receita Bruta (VGV)** (grupo), **Custo
  Total** (grupo), cada **subtotal de grupo de custo**, e **Fluxo de Caixa Mensal/Acumulado**
  (resultado). Fix (VPL é **linear** no fluxo mensal, então VPL do agregado = Σ VPL das linhas):
  - `fluxo-tabela.ts`: helper `somaVpl(linhas)`; passado `vpl` para a linha de Receita Bruta
    (Σ receitas), Custo Total (Σ custos) e cada subtotal de grupo (Σ do grupo). `linhaResultado` ganhou
    parâmetro `vpl` e renderiza o **VPL do projeto** (`c.vpl`) nas duas linhas de resultado (com classe
    `pos`/`neg`). Consistência garantida: VPL(Fluxo Mensal) = VPL(Receita) − VPL(Custo) = `c.vpl`.
  - `exportar.ts`: mesmos agregados ganharam `vpl` (a coluna VPL do CSV/PDF já renderizava quando
    presente), mantendo export e tela idênticos.
- **Validação:** frontend isolado — **typecheck ✓ · testes 82/82 ✓ · build (esbuild) ✓**
  (`bash scripts/validar-frontend.sh` verde; bundle ~277.1kb). Sem schema/backend →
  empacotamento não se aplica. ⏳ Render real das novas seções (Diretos/Financeiro) e da coluna VPL
  preenchida só valida no deploy dev.

### Sessão S18 — Cenários: Texto & KPI — ✅ IMPLEMENTADA (issues #128, #129)
Branch `claude/sessao-s18-suhtuj` (PR #155). Mudança **100% frontend** (`frontend/tela-cenarios.ts`,
`frontend/fluxo-tabela.ts`) — sem schema/backend/migração; `versao` intacta. Pré-requisito S16:
concluído e na `main`.

- **#128 (remover placeholder do campo Nome):** Removido o atributo `placeholder` do `urbi-input`
  do campo "Nome do cenário" em `tela-cenarios.ts`.
- **#129 (adicionar KPI Resultado):** Adicionado o KPI "Resultado" como primeiro indicador da função
  `kpisFluxo` em `fluxo-tabela.ts`. O valor é calculado como o final do fluxo acumulado
  (`fluxoAcumulado[fluxoAcumulado.length - 1]`), com variante de cor (sucesso se ≥ 0, erro se < 0).
- **Validação:** frontend isolado — **typecheck ✓ · testes 82/82 ✓ · build (esbuild) ✓**
  (`bash scripts/validar-frontend.sh` verde; bundle ~277.2kb). Sem schema/backend → empacotamento
  não se aplica.

### Sessão S8 — Receitas: CSS, Layout & Texto — ✅ IMPLEMENTADA (issues #91–#102)
Branch `claude/sessao-s16-3scr7u`. Mudança **100% frontend** (`frontend/tela-fluxo-receitas.ts`) —
sem schema/backend/migração; `versao` intacta. Sem pré-requisitos.

- **Contexto:** auditoria (a pedido do autor) revelou que a S8 nunca fora rodada como sessão — 11 das
  suas issues seguiam abertas e sem entrada no PROGRESSO. #91 já estava fechada; #96 (título "VGV") e
  #98 (texto "4 períodos") já estavam satisfeitas no código por trabalho anterior. As **9 restantes**
  foram implementadas aqui.
- **#92 (cores das bolas de status):** `.stat` (pendente) de `var(--cor-alerta)` → **`var(--cor-erro)`**
  (vermelha) e `.stat.ok` (aplicado) de `var(--cor-sucesso)` → **`var(--cor-info)`** (azul). Só tokens.
- **#93 (largura da coluna Tipologia):** `col.c-tipo` de `width: auto` → **`190px`**.
- **#94 (largura de "Preço / m²"):** `col.c-preco` `110px` → **`140px`** (cabe 5 dígitos + 2 casas + sufixo).
- **#95 (remover prefixo "R$"):** colunas Preço unitário e VGV trocaram `fmtR$` por **`fmtNum`** (mesma
  formatação de milhar, sem "R$"). `fmtNum` adicionado ao import.
- **#96 (título "Preço total" → "VGV"):** já estava no código (header "VGV"). Sem mudança.
- **#97 (botão "Adicionar Alocação" → "Adicionar tipologia"):** label trocado.
- **#98 (texto da Absorção p/ 4 períodos):** refinado para **nomear** os períodos — "Pré-lançamento,
  Lançamento, Obra e Pós-obra (calculado automaticamente)".
- **#99 (remover "(calculado)" do Pós-obra):** removido o `<span>` no label da tabela de Absorção.
- **#100 (reduzir campos % e nº parcelas no Fluxo de Pagamento):** `.pag-linha viab-num` `120px` → **`92px`**.
- **#101 (remover "(calculado)" do Repasse + fórmula):** label "Repasse (calculado)" → "Repasse" e
  removida a linha `<p>Repasse = 100% − entradas − parcelas.</p>`.
- **#102 ("Comissão" → "Corretagem" no modal):** label do `urbi-checkbox` trocado (a chave interna de
  dados `comissao` **não** mudou — só o texto visível).
- **Validação:** frontend isolado — **typecheck ✓ · testes 82/82 ✓ · build (esbuild) ✓**
  (`bash scripts/validar-frontend.sh` verde; bundle ~277.1kb). Sem schema/backend → empacotamento não
  se aplica. ⏳ Render real das cores de status, larguras e textos só valida no deploy dev.

### Sessão S17 — Fluxo de Caixa: View Mensal/Anual — ✅ IMPLEMENTADA (issue #127)
Branch `claude/sessao-s17-bus1bk`. Mudança **100% frontend** (`fluxo-shared.ts`, `fluxo-caixa-motor.ts`,
`fluxo-graficos.ts`, `tela-fluxo-ver.ts`, `exportar.ts`) — sem schema/backend/migração; `versao` intacta.
Pré-requisito S16: concluído e na `main`.

- **#127 (badges Mensal/Anual para alternar a view do Fluxo):** dois `urbi-badge` **interativos e
  exclusivos** (`cor="info"`, `?ativo`) ao lado do botão Expandir/Recolher tudo — um deles **sempre**
  ativo, porque o estado é um enum `visao: 'mensal' | 'anual'` (default `mensal`), não dois booleanos.
  Mesmo padrão de chip já usado em `tela-dashboard.ts` (nível de análise) e `tela-fluxo-custos.ts`.
- **Arquitetura — agregação é de EXIBIÇÃO, não recálculo.** O motor continua calculando **mês a mês**;
  a view Anual só reagrupa as colunas do resultado. Duas funções puras novas, ambas testadas:
  - `fluxo-shared.ts` · **`periodosAnuais(dataInicio, prazo)`** → faixas de meses por **ano-calendário**
    (`{ rotulo, inicio, fim }`). O corte segue o calendário real: com início em `abr/2027`, o 1º período é
    2027 e cobre só abr→dez (9 meses); o último é truncado no fim do horizonte. As faixas são **contíguas
    e cobrem exatamente todos os meses** — é o que garante que a soma anual bata com a mensal. Sem
    `data_inicio_projeto` válida degrada para blocos de 12 meses rotulados "Ano 1", "Ano 2"… (mesma
    degradação de `rotuloMesRelativo`).
  - `fluxo-caixa-motor.ts` · **`agregarFluxoPorPeriodos(calc, periodos)`** → novo `FluxoCalc` com
    `prazo`/`meses` por período. **Séries de fluxo** (receita, custo, fluxo, cada linha e cada tipologia):
    **soma** dos meses da faixa → `Σ colunas = Σ meses` em **toda** linha, e cada linha continua batendo
    com a sua coluna "Total". **Acumulado**: **último** mês da faixa (somar acumulados contaria o mesmo
    caixa várias vezes) — é o saldo no fim do ano.
- **O que NÃO muda com a view (decisão de negócio):** `vpl`, `tir`, `paybackMes`/`paybackData`,
  `exposicaoMaxima`, `vgvTotal` e o `total`/`vpl` de cada linha. São grandezas do fluxo **mensal** — o VPL
  desconta mês a mês e a exposição máxima é o pior saldo de um **mês**, não de um fim de ano. Os 4 KPIs do
  topo seguem lendo o `FluxoCalc` mensal. `inicio`/`duracao` das linhas também continuam em **meses**
  (é o calendário real da linha); quem desenha as colunas converte para índice de período.
- **Gráficos:** rótulos do eixo X passaram de `rotuloMesRelativo(dataInicio, i)` para **`c.meses[i]`** —
  no-op na view mensal (é literalmente o mesmo valor) e correto na anual. Marcos do cronograma e a linha
  de payback continuam em meses e são posicionados por um mapeador mês→coluna (`colunaDoMes`), com
  **fração dentro do ano** para não grudarem no início da coluna. O marcador de **exposição máxima** só
  aparece quando o pior saldo cai no fim de um período (`indexOf` em `fluxoAcumulado`) — assim ele nunca
  é desenhado em cima de um ponto que não é o mínimo real.
- **Exportações seguem a view** (CSV e PDF exportam as mesmas colunas da tela). `exportarFluxoPDF` ganhou
  o parâmetro opcional `rotuloColunas` ("Meses"/"Anos") só para o rodapé de paginação; as colunas
  Início/Duração e os KPIs do PDF continuam em meses.
- **Escopo intocado:** a aba **Cenários** (`tela-cenarios.ts`, que reusa `tabelaFluxo`/`kpisFluxo`) e a aba
  **Resumo** seguem 100% mensais — a issue é da tela Fluxo de Caixa. `fluxo-tabela.ts` **não precisou de
  mudança**: recebendo o `FluxoCalc` agregado, a tabela já renderiza uma coluna por período.
- **Doc:** `docs/viabilidade/padrao-incorporacao.md` § 3.2 ganhou o parágrafo das views Mensal/Anual.
- **Validação:** frontend isolado — **typecheck ✓ · testes 88/88 ✓ · build (esbuild) ✓**
  (`bash scripts/validar-frontend.sh` verde; bundle ~278.9kb). **6 testes novos**: 4 de `periodosAnuais`
  (anos parciais, ano cheio, degradação sem data, cobertura sem furo/sobreposição) e 2 de
  `agregarFluxoPorPeriodos` (soma anual = soma mensal em todas as linhas e tipologias; acumulado =
  saldo do último mês do ano + indicadores inalterados). Sem schema/backend → empacotamento não se
  aplica. ⏳ Render real dos badges e das colunas anuais só valida no deploy dev.

### Sessão S19 — Cenários: Tabela de Salvos — ✅ IMPLEMENTADA (issue #130)
Branch `claude/sessao-s19-merge-prs-7q8wuz`. Mudança **100% frontend** (`frontend/tela-cenarios.ts`) —
sem schema/backend/migração; `versao` intacta. Pré-requisito S16: concluído e na `main`.

- **#130 (linha do Cenário real travada como primeira linha da tabela de Cenários salvos):** nova
  `_linhaReal(base)` renderiza uma `<tr class="linha-real">` sempre em primeiro na tabela `table.cen`,
  usando o `FluxoCalc` **base** (`{ precoVendaPct: 0, custoObraPct: 0 }`) já calculado em `render()` —
  o mesmo cenário sem alterações que alimenta o gráfico "base × cenário". Colunas Preço venda/Custo
  obra mostram `—` (não são deltas aplicáveis à base) e a última coluna (ação) fica vazia — **sem**
  botão Remover, tornando a linha não removível. Ícone `fa-solid fa-lock` + destaque visual
  (`font-weight: 700` + fundo `var(--cor-primaria-fundo)`, tokens já usados em `tela-proforma.ts`).
- **Tabela sempre visível:** antes, `cenarios.length === 0` trocava a tabela inteira por
  `urbi-estado-vazio`; agora a tabela **sempre** renderiza (a linha real é permanente), e o estado
  vazio vira uma mensagem complementar **abaixo** da tabela só quando não há cenários salvos pelo
  usuário ainda.
- **Validação:** frontend isolado — **typecheck ✓ · testes 88/88 ✓ · build (esbuild) ✓**
  (`bash scripts/validar-frontend.sh` verde; bundle ~279.6kb). Sem schema/backend → empacotamento
  não se aplica. ⏳ Render real da linha travada só valida no deploy dev.

### Sessão S20 — Cenários: Gráfico Tracejado & Variação % — ✅ IMPLEMENTADA (issues #131, #132) — **ÚLTIMA DA RODADA 3**
Branch `claude/sessao-s20-issues-finais-9qwt68`. Mudança **100% frontend** (`frontend/tela-cenarios.ts`,
`frontend/fluxo-graficos.ts`, `frontend/fluxo-tabela.ts` + novo módulo puro `frontend/cenario-variacao.ts`
e seu teste) — sem schema/backend/migração; `versao` intacta. Pré-requisitos S16/S19: concluídos e na `main`.

- **#131 (linha tracejada em tempo real ao mover os sliders):** a segunda curva já existia desde a
  Etapa 8/#56 (`graficoCenarioAcumulado` desenhava base cheia + cenário tracejado) e o redesenho já
  era automático (os deltas moram em `@state`, então cada `input` do slider re-renderiza o SVG). O que
  faltava — e é o que S20 entrega — são as **duas falhas que tornavam esse comportamento inútil na
  prática**:
  1. **Tracejada fantasma na base.** Com os sliders em zero a curva do cenário era idêntica à da base e
     desenhada **por cima** dela, escondendo a linha sólida e sugerindo que havia dois cenários quando
     só havia um. Agora `graficoCenarioAcumulado` aceita `cenario: FluxoCalc | null` e o hospedeiro
     passa `null` enquanto `precoPct === 0 && custoPct === 0`: **a tracejada nasce ao mover o primeiro
     slider**, exatamente como o issue descreve. A legenda acompanha (só "Cenário real" na base) e
     ganhou o **rótulo com os deltas vivos** (`Cenário · preço +5% · obra -3%`) via novo parâmetro
     `rotuloCenario`; foi movida para o canto superior **esquerdo** para caber rótulo longo.
  2. **Redesenho não era barato o bastante para ser "tempo real".** Cada quadro do arraste recalculava
     o motor para a base, para o cenário vivo **e para cada cenário salvo** da tabela — N+2 execuções de
     `calcularFluxo` por pixel arrastado. Novo `cacheCalc: Map<string, FluxoCalc>` em `tela-cenarios.ts`
     memoiza por par de deltas (`"preco|custo"`): base e cenários salvos são calculados **uma vez**, e
     arrastar de volta a um valor já visitado é lookup. Cache limitado a `LIMITE_CACHE = 240` entradas
     (esvazia ao estourar) e **zerado em `_carregar`**, já que um `baseConfig` novo invalida tudo.
- **#132 (seta ↑/↓ + variação % nos KPIs e badge na tabela de salvos):** genuinamente novo.
  - **Novo módulo puro `frontend/cenario-variacao.ts`** — `calcularVariacao(novo, base, maiorMelhor)`
    → `{ pct, melhor, texto }` ou `null`. A regra que exigia teste é a **direção**: ela não vem do
    sinal da variação, vem do indicador. Os quatro KPIs afetados são "maior é melhor" — **inclusive a
    Exposição máxima**, que é `min(fluxoAcumulado)` e portanto negativa: ir de −1.000 para −800 é
    **melhora** de +20%. Por isso a variação normaliza pelo **módulo** da base (senão o sinal
    inverteria em indicadores negativos). Devolve `null` — nada é pintado — quando algum valor não é
    finito, quando a base é zero (sem denominador) ou quando |pct| < 0,05 (arredondaria para 0,0%).
    **6 testes novos** cobrem cada um desses ramos.
  - **KPIs:** `kpisFluxo(c, base?)` ganhou 2º parâmetro **opcional**. Com ele, Resultado · TIR · VPL ·
    Exposição máxima exibem `urbi-icone` de seta + o percentual no canto superior direito do próprio
    card, verde se melhor / vermelho se pior. **Payback ficou de fora de propósito**: é uma data, não
    um escalar comparável. Sem o 2º parâmetro o componente renderiza **exatamente como antes** — as
    abas Fluxo de Caixa (`tela-fluxo-ver`) e Resumo seguem intactas.
  - **Tabela de salvos:** `urbi-badge` (`sucesso`/`perigo`) à direita do valor em VPL, TIR e Exposição
    máxima de cada cenário salvo, comparando contra a linha do Cenário real (S19/#130). A própria
    linha real não recebe badge — ela **é** a referência.
- **Decisão registrada (por que não mexer no `urbi-kpi` do shell):** `urbi-kpi` só expõe
  `rotulo`/`valor`/`variante` e **não renderiza slot**, então não há como injetar a seta por dentro do
  primitivo. O caminho "correto" pelo `ui.md` seria estender o primitivo no monorepo — mas isso
  obrigaria a **bumpar `shell_min` (0.50.3)**, que é contrato inegociável do app, por um indicador de
  uma única tela. Os dois issues escopam explicitamente `frontend/tela-cenarios.ts`. Optei por ancorar
  o indicador na **célula do grid** (`.kpi-cel { position: relative }` + `.kpi-var` absoluto), CSS que
  vive no `static styles` do próprio app — mesmo padrão de `.fx-kpis`/`.fx-wrap` já usado aqui. **Se
  o padrão se repetir noutra app, aí sim vale promover `variacao` a prop do `urbi-kpi`.**
- **Faxina de contrato (varredura final):** o único `<i class="fa-solid fa-lock">` do frontend (linha do
  Cenário real, introduzido em S19) virou `<urbi-icone classe="...">` — o `ui.md` do shell proíbe
  `<i class="fa-...">` cru no consumidor. Varredura confirma **zero** ocorrências de `<i class=` e zero
  emoji unicode de status no frontend. As cores literais restantes em `exportar.ts` **não são
  violação**: são o CSS de documentos HTML autônomos de impressão/PDF, abertos fora do escopo das
  variáveis do shell, onde `var(--cor-*)` não resolve.
- **Validação:** frontend isolado — **typecheck ✓ · testes 94/94 ✓** (88 + 6 de `cenario-variacao`)
  **· build (esbuild) ✓** (`bash scripts/validar-frontend.sh` verde; bundle ~282.5kb). Sem
  schema/backend/migração → `urbi-empacotar` e suíte de backend não se aplicam a esta sessão.
  ⏳ Render real da tracejada, das setas nos KPIs e dos badges só valida no deploy dev.

---

## 🏁 Rodada 3 (bugs.xlsx) — CONCLUÍDA

As **62 issues #71–#132** das **20 sessões** de `docs/sessoes-bugs-2026-07-25.md` estão todas
implementadas e fechadas. Nenhuma issue aberta resta no repositório ao fim da S20.

**Pendências herdadas que permanecem com o autor (ambiente autenticado, SDK gated) — não são desta
sessão, mas seguem valendo antes de publicar:**
- `pnpm typecheck` completo (backend), suíte de backend e `pnpm exec urbi-empacotar viabilidade`.
- **Execução das migrações 001–005** contra dados reais (`versao` do manifesto está em **0.1.4**).
- Render real no deploy dev de tudo que só se vê no shell: primitivos `urbi-*`, uploads, Gantt,
  modais, tabelas sticky e os gráficos SVG.

### Verificação final de encerramento (2026-07-26)

Varredura estática do repo inteiro antes do release. **Nada quebrado encontrado**; dois atributos
inertes corrigidos e uma dívida histórica documentada.

**Integridade estrutural — tudo verde:**
- **JSON:** `schema.json` (15 tabelas), `manifesto.json`, `package.json`, `tsconfig.json` parseiam.
- **Componentes:** 22 `@customElement` declarados; **36/36 arquivos de frontend alcançáveis a partir
  de `index.ts`** (zero órfãos); zero tags `viab-*` usadas sem definição; zero componente definido em
  arquivo não importado. `telas_config` do manifesto aponta para componentes que existem.
- **Primitivos:** os **24** `urbi-*` usados pela app existem no `ui/` do shell (conferido um a um).
- **Eventos:** todo `@urbi:*` / `@viab:*` ouvido pela app é emitido por alguém — zero handler morto.
- **Rotas:** 40 rotas de backend × 44 chamadas do frontend cruzadas; nenhuma chamada sem rota. As
  únicas rotas não chamadas pela UI são falsos positivos (`Map.get('obra')` etc.) e a
  `POST /manutencao/arquivar-inativos`, que é **de agendador/admin por desenho** (ver pendência
  histórica do arquivamento automático, abaixo).
- **Contratos:** zero `instanceof` no backend · build sem `--packages=external` · `shell_min`
  `0.50.3` · nenhuma rota com o prefixo `/api/viabilidade` hardcoded (só em comentário) · nenhum
  `INSERT`/seed dentro de migração · `.gitignore` cobre `dist/`, `node_modules/`,
  `frontend/index.js` e `backend/rotas.js`, e nenhum output de build está rastreado — o **gate Git
  do `urbi-release`** (que aborta com árvore suja) passa.

**Dois atributos inertes corrigidos** (falha silenciosa: prop inexistente num primitivo não dá erro,
simplesmente não faz nada):
- `tela-fluxo-receitas.ts` — `<urbi-badge ?desabilitado=…>` nos chips de periodicidade. `urbi-badge`
  só declara `cor`/`interativo`/`ativo`, então a periodicidade já usada por outra linha **parecia
  clicável**. O clique já era barrado pelo próprio handler (comportamento estava correto); faltava o
  sinal visual. Trocado por `class="indisponivel"` + CSS local (`opacity`/`cursor`). **Sem** mexer no
  primitivo — `urbi-badge` não tem conceito de desabilitado e criá-lo exigiria bump de `shell_min`.
- `tela-fluxo-cronograma.ts` — `<urbi-input estilo="compacto">`. `urbi-input` não declara `estilo`;
  atributo removido (era no-op).

**Dívida histórica documentada (não corrigida de propósito):** a migração `004_fases_gantt.js` entrou
na Etapa 4 (commit `85a6429`) **sem bump de `z`** — viola "toda migração nova acompanha bump de `z`"
(`docs/shell/distribuicao.md` § Identidade dupla). **Não há dado em risco:** o runner é sequencial
por número e aplica todas as pendentes, então a 004 subiu junto com a 005 no bump 0.1.3 → 0.1.4 da
Etapa 8. Corrigir agora (bumpar para 0.1.5 sem migração nova) só criaria um degrau vazio e seria
*outro* desvio da mesma regra. Fica registrado como precedente a não repetir.

### Prontidão para o release (verificada)

Último release publicado: **`viabilidade-v0.1.4_79cbe46c`** (2026-07-22). **Toda a rodada 3 está
fora dele** — 40 commits desde então.

- **Versão continua 0.1.4, e isso está certo.** `git diff 79cbe46c..main -- migracoes/ schema.json
  manifesto.json` é **vazio**: a rodada 3 foi 100% frontend. A regra é `z` só bumpa com migração —
  não bumpar é o comportamento correto.
- **O upgrade é elegível assim mesmo.** A plataforma instala por versão maior **ou** por mesma
  versão com `build_sha` à frente (ancestralidade git). Verificado: `79cbe46c` **é ancestral** da
  `main` atual → o `compare` do GitHub devolve `ahead` → upgrade do tipo **`build`**.
- **Como publicar:** Actions → `release` → **Run workflow** (`workflow_dispatch`). O workflow deriva
  a tag `viabilidade-v0.1.4_<sha8>` sozinho, **com o sha** — indispensável, porque tag sem sha trava
  o upgrade dentro da mesma versão. Precedente na prática: já houve `0.1.0` e `0.1.4` publicados
  várias vezes com sha8 diferente, e o canal repo reconheceu cada um.

---

## Rodada 2 — Etapas (2026-07-22)

### Etapa 8 — Cenários — ✅ IMPLEMENTADA (issue #56)
Branch `claude/etapa-8-npe1vk`. Toca **schema + backend + frontend + motor**. `versao` **0.1.3 → 0.1.4**
(migração `migracoes/005_cenarios.js` — tabela nova `avancado_cenarios`). Pré-requisitos #39 (Etapa 3) e
motor de fluxo: ambos concluídos. Última etapa da rodada 2.

- **Decisão-chave (não repurposar `viab-tela-graficos`):** `viab-tela-graficos` é **dual-use** — é a aba
  **Gráficos** do **Preliminar** (`tela-estudo.ts`) *e* era a aba **Cenários** do Avançado (`tela-avancado.ts`).
  Reconstruir a Cenários dentro dela quebraria o Preliminar (que não tem fluxo/receitas/custos do Avançado).
  Por isso criei um componente **novo** `frontend/tela-cenarios.ts` (`viab-tela-cenarios`) só para o Avançado
  e reapontei o `case 'cenarios'` de `tela-avancado.ts` para ele. **O Preliminar segue intocado** com
  `viab-tela-graficos` (pizza/barras/áreas/medidores).

- **#56 (reconstrução da página Cenários):**
  - **Motor reparametrizado** (`fluxo-caixa-motor.ts`): nova função pura `aplicarCenario(config, {precoVendaPct,
    custoObraPct})` que devolve uma **nova** `FluxoConfig` escalando o `preco_m2` de **todas** as tipologias
    (preço de venda) e o `orcamento_valor` das linhas `grupo==='obra'` (custo de obra). `calcularFluxo(aplicarCenario(...))`
    dá o fluxo do cenário. Função **não muta** a base (testado). `0/0` = base.
  - **Sliders (esquerda):** `<input type="range">` (não há primitivo `urbi-slider` no shell) com limites vindos
    dos **benchmarks de sensibilidade** — `campo === 'preco'` e `campo === 'custo_obras'`, faixa `[-variacao_negativa_pct,
    +variacao_positiva_pct]` (padrão ±15% sem benchmark). Arrastar recalcula o fluxo em tempo real.
  - **Gráfico de linha (direita):** novo `graficoCenarioAcumulado(base, cenario, …)` em `fluxo-graficos.ts` —
    fluxo acumulado com **base (linha cheia)** + **cenário (linha tracejada roxa, `--cor-primaria`)** na mesma escala,
    com legenda e marcos do cronograma.
  - **Fluxo do cenário (largura inteira):** os **mesmos campos da aba Fluxo de Caixa** — KPIs + tabela mensal sticky.
    Para não duplicar ~150 linhas, extraí a tabela/KPIs para o módulo puro **`frontend/fluxo-tabela.ts`**
    (`estiloFluxoTabela`, `kpisFluxo`, `tabelaFluxo`, `chavesColapso`) e **refatorei `tela-fluxo-ver.ts`** para consumi-lo
    (mesmo padrão do Lote 8, que extraiu `fluxo-graficos.ts`). Fluxo de Caixa e Cenários renderizam tabela idêntica.
  - **Tabela de cenários salvos (fim):** persistem **permanentemente** no estudo (nova tabela `avancado_cenarios`).
    Colunas = indicadores (Preço venda · Custo obra · VPL · TIR · Payback · Exposição máx.), **recomputados** por
    `aplicarCenario` a cada render; cada linha com **botão remover** (modal de confirmação). Salvar + nomear na mesma
    área dos sliders (botão "Salvar cenário"; nome default derivado dos deltas se vazio).

- **Schema/backend (validação no ambiente do autor — SDK gated):**
  - `schema.json`: nova tabela **`avancado_cenarios`** (`estudo_id` FK cascata, `nome`, `preco_venda_pct` decimal(6,2),
    `custo_obra_pct` decimal(6,2), `ordem`).
  - `migracoes/005_cenarios.js`: forward-only, `CREATE TABLE IF NOT EXISTS` (rede de segurança; o sincronizador do SDK
    também materializa a tabela do schema). Tabela nova → não transforma dado existente.
  - `manifesto.json`: `versao` 0.1.3 → **0.1.4**.
  - `backend/rotas/avancado.ts`: CRUD `GET/POST/PATCH/DELETE /estudos/:id/avancado/cenarios` (mesmo padrão de custos;
    `CAMPOS_CENARIO`), + cópia no `duplicarDadosAvancado` (cenários viajam com a duplicação do estudo).
  - `frontend/viabilidade-api.ts`: `listarCenarios`/`criarCenario`/`atualizarCenario`/`removerCenario`.

- **Validação neste ambiente:** frontend isolado — **typecheck ✓ · testes 77/77 ✓** (+ `aplicarCenario`:
  escala preço/obra, terreno intacto, pureza, cenário-zero = base) **· build (esbuild) ✓**
  (`bash scripts/validar-frontend.sh` verde; bundle ~263.8kb). ⏳ **Pendente do autor (SDK gated):** typecheck do
  backend, suíte de backend, `urbi-empacotar` e a **execução da migração 005** contra dados reais. Render real dos
  sliders/gráfico de cenário só valida no deploy dev.

### Etapa 7 — Redistribuição de Premissas — ✅ IMPLEMENTADA (issues #53, #55, #54)
Branch `claude/etapa-7-pu7kqg`. Mudança **100% frontend** (sem schema, sem backend, sem migração).
`versao` intacta. Pré-requisitos #39 (Etapa 3) e Etapa 4: ambos concluídos.

- **#53 (Terreno → Empreendimento → Informações, só Avançado):**
  - `frontend/tela-empreendimento-info.ts`: adicionado **card "Dados do terreno"** abaixo do card
    de Informações. Para `origem_terreno === 'nucleo'`, exibe `viab-terreno-nucleo` (componente
    self-contained). Para `manual`, exibe `terreno_manual_nome` (urbi-input) + `terreno_manual_area`
    (viab-num, m²) editáveis. Para Incorporação (qualquer origem), adiciona `coef_aproveitamento_basico`
    e `coef_aproveitamento_maximo` no mesmo card. Botão "Salvar informações" (após o card de Terreno,
    antes dos Anexos) persiste tudo via `atualizarEstudo` incluindo os novos campos de terreno. `form`
    expandido para incluir `terreno_manual_nome`, `terreno_manual_area`, `coef_aproveitamento_basico` e
    `coef_aproveitamento_maximo`; `updated()` os inicializa a partir de `this.estudo`. Importados
    `./tela-terreno-nucleo.js` e `./viab-num.js`. Campo de área lido só (da versão anterior) removido
    do card de Informações (agora está no card de Terreno).
  - `frontend/tela-premissas.ts`: seção `Terreno` (grupo-a completo com nome, área, coeficientes e
    viab-terreno-nucleo) fica **oculta quando `nivel_analise === 'avancado'`** — o Preliminar não é
    afetado (a seção continua aparecendo normalmente).

- **#55 (Taxa de Desconto na aba Financeiro — double-check):**
  - `taxa_desconto_aa` **já estava** na aba Financeiro desde o Lote 7 — card "Custos Financeiros",
    `tela-financeiro.ts` linha 194. Nenhuma alteração de código necessária.
  - Backend: `CAMPOS_SOMENTE_AVANCADO` em `backend/rotas/estudos.ts` **já inclui** `taxa_desconto_aa`
    (linha 28) — ao salvar Premissas de um Preliminar, o campo é ignorado antes da validação do shell.
    Double-check confirmado: o campo não interfere no Preliminar.
  - Issue fechada por confirmação; nenhuma regressão introduzida.

- **#54 (Avaliar e excluir a aba Premissas — só Avançado):**
  - **Avaliação realizada.** Após #53, a aba Premissas em Viabilidade ainda contém: Áreas (pvt R/NR
    fechada/aberta, comum), Produtos (num_unidades, preco_venda_m2), Custos (construção, decoração,
    etc.), Impostos (sujeito_ret), Deduções (corretagem, marketing) e Permuta física R/NR.
  - **Decisão: MANTER a aba Premissas** para o Avançado. Motivo: `tela-resumo.ts` chama
    `calcularProforma({ ...this.estudo, ... })` (linha 105) para os KPIs de VGV, Resultado, Margem
    líquida e ROI e para a pizza de custos e os medidores de benchmark. Remover a aba eliminaria a
    superfície de edição desses campos → o Resumo exibiria zeros ou valores obsoletos nesses 4 KPIs e
    nos gráficos. A remoção completa exigiria refatorar o Resumo para derivar esses números do motor
    de fluxo (`calcularFluxo`), em vez das premissas estáticas — passo futuro a especificar à parte.
  - Issue fechada como "avaliada: manter Premissas até refatorar o Resumo".

- **Validação neste ambiente:** frontend isolado — **typecheck ✓ · testes 76/76 ✓ · build (esbuild) ✓**
  (`bash scripts/validar-frontend.sh` verde; bundle ~252.7kb). Sem schema/backend/migração →
  empacotamento não se aplica. ⏳ Render real da nova seção Terreno em Informações só valida no
  deploy dev.

### Etapa 3 — Fundação de navegação — ✅ IMPLEMENTADA (issues #39, #40)
Branch `claude/etapa-3-r86dld`. Mudança **100% frontend** (só o chassi de navegação do
Avançado; sem schema/backend/motor/migração). `versao` intacta. Pré-requisito das Etapas 4–8.

- **#39 (urbi-nav lateral + urbi-abas no topo):** `frontend/tela-avancado.ts` trocou o chassi
  de navegação do Avançado. **Nível 1 (páginas)** deixou de ser `urbi-abas` de topo e virou
  **`urbi-nav` lateral** (lista à esquerda), na ordem pedida: Resumo · Empreendimento ·
  Viabilidade · **Custos** · Fluxo de Caixa · Cenários · Análise de mercado. **Nível 2 (seções)**
  deixou de ser `urbi-badge` de sub-nav e virou **`urbi-abas` no topo da página**, com **nome +
  ícone** (FontAwesome via `icone`) por aba — só nas 3 páginas com múltiplas seções
  (Empreendimento: Informações/Cronograma/Tipologias; Viabilidade: Premissas/Receitas/Financeiro;
  Custos: Terreno/Obra/Diretos/Indiretos/Financeiro). **Nenhuma tela de conteúdo foi reescrita** —
  o roteamento de `_renderSubConteudo` (lotes 4–8) é o mesmo; só o container mudou.
- **Sync de URL preservado:** a página ativa continua vindo da prop `.aba` (URL
  `/detalhe/:id/:aba`) e o `urbi:nav-selecionar` re-emite o **mesmo** evento `viab:aba-topo` que
  `tela-estudo.ts` já escuta → **`tela-estudo.ts` não precisou mudar**. A aba de nível 2 segue
  como estado interno (`subAtiva`), fora da URL, como antes. Layout: flex-row (nav 210px sticky +
  conteúdo `flex:1`), que **empilha** (nav vira barra superior) em telas ≤900px.
- **#40 (renomear "Obra" → "Custos"):** o **rótulo** da página passou a **"Custos"** em `PAGINAS`.
  **Decisão (baixo risco):** o `id`/slug de rota permanece **`obra`** — muda-lo quebraria URLs
  salvas, a chave `SUBABAS.obra` e o roteamento `.grupo` de `viab-fluxo-custos`. Só o texto visível
  mudou, que é o que a issue pede ("renomear a página").
- **Contrato dos primitivos (confirmado nos docs do shell):** `urbi-nav` (`.secoes`
  `UrbiNavSecao[]`, `ativo`, evento `urbi:nav-selecionar {id}`) — `docs/shell/ui-componentes-conteudo.md`;
  `urbi-abas` (`icone` FontAwesome por aba, `urbi:aba-selecionar {id}`) —
  `docs/shell/ui-componentes-layout.md`. Nenhuma mudança no shell. Nota: `UrbiNavItem` não tem
  campo de ícone (só label/descricao/indicador) → a lista lateral é textual; o ícone mora nas abas.
- **Validação neste ambiente:** frontend isolado — **typecheck ✓ · testes 76/76 ✓ · build (esbuild)
  ✓** (`bash scripts/validar-frontend.sh` verde; bundle ~240.8kb). Sem schema/backend →
  empacotamento não se aplica. ⏳ Render real do `urbi-nav`/`urbi-abas` aninhados só valida no
  deploy dev.

### Etapa 4 — Cronograma + Tipologias — ✅ IMPLEMENTADA (issues #41, #42, #43, #44, #45)
Branch `claude/etapa-4-cronograma-tipologias-0dhw04` (commit `85a6429` mergeado direto na `main`).
Toca **schema + backend + frontend** (migração `migracoes/004_fases_gantt.js` — colunas aditivas
`inicio_mes`/`duracao_meses` em `avancado_fases`). Pré-requisito #39 (Etapa 3): concluído.

- **#41 (5 fases padrão com cores distintas):** `EVENTO_COR` em `fluxo-shared.ts` ganhou 5 tokens
  semânticos distintos — `planejamento` → `--cor-info`, `pre_lancamento` → `--cor-alerta`,
  `lancamento` → `--cor-sucesso`, `obra` → `--cor-primaria-solida`, `pos_obra` → `--cor-erro`. A tabela
  de cronograma exibe `border-left` colorida pelo token de cada fase; o ponto-cor (bolinha) cresceu de
  8px para 10px. `corFaseExtra(idx)` reusa a mesma paleta de 5 tokens ciclicamente para fases extras.

- **#42 (CRUD de fases comerciais no Cronograma):** colunas `inicio_mes` (int, padrão 0) e
  `duracao_meses` (int, padrão 12) adicionadas a `avancado_fases` via **migração 004** (forward-only,
  `ADD COLUMN IF NOT EXISTS`). Backend PATCH atualizado (`CAMPOS_FASE`). Frontend
  `tela-fluxo-cronograma.ts` — seção "Fases comerciais" abaixo das 5 fixas: edição inline de
  nome/início/duração e botão Remover por linha; botão "Adicionar fase" no rodapé; fases aparecem
  como **barras tracejadas** no gantt SVG com paleta de tokens cíclica.

- **#43 (emojis no gantt):** ⭐ posicionado acima da barra do evento `lancamento` (sempre 1 mês —
  renderizado como círculo); 🔑 ao final (`xFim + 4`) da barra do evento `obra`. Ambos renderizados
  como `<text>` no SVG, sem dependência externa.

- **#44 (largura/alinhamento das colunas de Tipologias):** `table-layout: fixed` + `<colgroup>` com
  larguras explícitas (Nome `auto` · Tipo 160px · Área 130px · Dorm/Vagas 90px · Unidades 100px ·
  Permutadas 200px · Ação 90px). Cabeçalho e células alinhados uniformemente; `overflow: hidden` nas
  células.

- **#45 (texto calculado de permutadas):** à direita do campo `unidades_permutadas`, um
  `<div class="perm-calc">` (0.72rem, `--cor-texto-sec`) com **% de unidades permutadas** e **m²
  permutados**, exibidos só quando `perm > 0`. Rodapé de totais também mostra a área total permutada
  (`Σ permutadas × área`).

- **Validação neste ambiente:** frontend isolado — **typecheck ✓ · testes 76/76 ✓ · build (esbuild) ✓**
  (`bash scripts/validar-frontend.sh` verde; bundle ~225kb). ⏳ **Pendente do autor (SDK gated):**
  typecheck do backend, suíte de backend, `urbi-empacotar` e a **execução da migração 004** contra dados
  reais (ADD COLUMN IF NOT EXISTS — sem risco para dados existentes). Render real das barras do gantt
  e do alinhamento das tabelas só valida no deploy dev.

### Etapa 5 — Custos (unidade por categoria + coluna de resultado) — ✅ IMPLEMENTADA (issues #46, #47)
Branch `claude/etapa-5-p24nm1`. Toca **schema + frontend + motor** (sem backend, sem migração).
`versao` intacta — só adição de opção ao `orcamento_unidade` (genesis; sincronizador aplica).
Pré-requisitos #39 e #40: concluídos (Etapa 3).

- **#46 (unidade dependente da categoria):** o seletor de unidades por badge passou a ser **filtrado
  por categoria** via o mapa `UNIDADES_CAT` (Partial Record por grupo+categoria). Por aba:
  - **Terreno:** Preço → `R$`/`R$/m² terreno`; Outorga/Outro → `R$`/`% VGV`; Registro → `R$`/`R$/m² priv`.
  - **Obras:** Obra/Decoração → `R$`/`R$/m² priv`; Gestão da obra → `R$`/`% Obra` (nova unidade!);
    Contingência/Outro → `R$`/`% VGV`.
  - **Diretos** (categorias **atualizadas**): Marketing & Publicidade → `R$`/`% VGV`; Comissão de
    vendas → somente `% VGV`; Projetos/Licenças e Aprovações → `R$`/`R$/m² priv`; Outro → `R$`/`% VGV`.
  - **Indiretos** (categorias **atualizadas**): Marketing global/Stand de vendas/Gestão/Outro → `R$`/`% VGV`.
  - **Financeiro:** sem restrição (todas as unidades).
  - Quando a **categoria muda**, a unidade atual é verificada: se não estiver na lista permitida,
    reseta para a primeira da lista (`_salvarCategoria` + `_unidsPerm`). Evita dados incoerentes.
- **Nova unidade `% Obra`:** aplicada a "Gestão da obra" no grupo Obras. O `%` multiplica o
  **total do grupo Obra** (soma das linhas com `grupo=obra` excluindo as próprias linhas `pct_obra`).
  - `schema.json`: `orcamento_unidade.opcoes` += `pct_obra` (genesis aditivo; sem migração).
  - `fluxo-shared.ts`: `ContextoCusto` += campo opcional `totalObra`; `resolverCustoTotal` trata
    `case 'pct_obra'`.
  - `fluxo-caixa-motor.ts`: computa `ctxCusto.totalObra` (2ª passagem sobre linhas de obra
    excluindo `pct_obra`) antes do loop de custos — sem circularidade.
  - `tela-fluxo-custos.ts`: getter `_totalObra` reusa o mesmo cálculo; `_ctx()` injeta no contexto.
  - ⚠️ **Backend**: o validador de `orcamento_unidade` no genesis ainda não inclui `pct_obra`
    explicitamente — o schema.json foi atualizado mas o backend gated precisa rodar
    `urbi-empacotar` para aplicar o genesis. **Validação de backend no ambiente do autor**.
- **#47 (coluna Resultado + ajuste de larguras):**
  - Nova coluna **Resultado** imediatamente após Orçamento: exibe `fmtR$(resolverCustoTotal(c, ctx))`
    quando `orcamento_unidade !== 'rs'`; mostra `—` quando a unidade já é R$.
  - Largura do `viab-num` do Orçamento: 130px → **110px** (coluna mais estreita para caber o Resultado).
  - Largura do `viab-num` da Duração: 100px → **80px** (campo de no máx. 2 dígitos).
- **CATEGORIAS atualizadas — nota de migração:** os registros existentes no DB com as categorias
  antigas de Diretos (Decoração, Gestão da obra, Stand de vendas) e Indiretos (Projetos, Licenças,
  Marketing, Administração) continuarão exibindo seus valores no campo (o DB guarda string livre),
  mas a unidade não será filtrada para eles (UNIDADES_CAT não mapeia os nomes antigos → retorna
  todas as unidades como fallback). Sem perda de dado; só o dropdown de nova entrada muda.
- **Validação neste ambiente:** frontend isolado — **typecheck ✓ · testes 76/76 ✓ · build (esbuild)
  ✓** (`bash scripts/validar-frontend.sh` verde; bundle ~248.2kb). ⏳ **Pendente do autor (SDK
  gated):** typecheck do backend, suíte de backend (inclui genesis com `pct_obra`) e `urbi-empacotar`.

### Etapa 6 — Receitas (layout, status, cores, save, saldo) — ✅ IMPLEMENTADA (issues #48–#52)
Branch `claude/etapa-6-69jii4`. Toca **frontend + backend** (sem schema, sem migração — a flag
`aplicado` mora dentro das colunas JSON `absorcao`/`fluxo_pagamento` já existentes). `versao` intacta.
Pré-requisito #39 (Etapa 3): concluído. Arquivo-alvo único no frontend: `frontend/tela-fluxo-receitas.ts`.

- **#48 (largura/alinhamento das colunas — mesmo bug do #44):** a tabela de alocações passou a usar
  **`table-layout: fixed` + `<colgroup>`** com larguras por coluna (Tipologia `auto` · Área 120 · Unidades 92 ·
  Saldo 68 · Preço/m² 110 · Preço unit. 120 · Preço total 120 · ação 92) + `overflow: hidden` em th/td,
  exatamente o padrão introduzido no #44 (Tipologias). Os campos (`viab-num`/`urbi-select`) passaram a
  `width: 100%` da célula, então **cabeçalho e campo alinham por coluna** (some o descasamento a partir de
  Unidades) e Área privativa fica encostada à esquerda com respiro em relação à Tipologia.
- **#49 (bola de status amarela→verde em Absorção/Fluxo):** cada botão ganhou um `<span class="stat">`
  (slot do `urbi-botao` herda os estilos deste componente). **Amarelo** (`var(--cor-alerta)`) = pendente,
  **verde** (`var(--cor-sucesso)`) = aplicado. O estado "aplicado" é persistido **dentro do próprio JSON da
  seção**: `_aplicarAbsorcao` grava `absorcao.aplicado = true` e `_aplicarPagamento` grava
  `fluxo_pagamento.aplicado = true`. Numa fase recém-criada os JSONs vêm sem a flag → bola amarela até o
  1º "Aplicar". Sem coluna nova (a flag é um campo aditivo no JSON, inócuo ao motor).
- **#50 (cores dos botões — Absorção roxo, Fluxo azul):** `Absorção de Vendas` → `variante="primario"`
  (roxo, cor primária/brand do UrbiVerso, token `--cor-primaria`); `Fluxo de Pagamento` → `variante="info"`
  (azul, token `--cor-info`). Só variantes do `urbi-botao` — nenhuma cor literal.
- **#51 (letras somem ao digitar + botão Salvar):** a raiz era o `nome` da fase persistir a **cada tecla**
  (`urbi:input-change` → PATCH assíncrono → re-render com `.valor` do servidor sobrescrevendo teclas mais
  novas). Agora o input escreve num **rascunho local** (`draftNome[faseId]`, estado do componente): digitar
  só atualiza o rascunho (sem round-trip), e o `.valor` sempre reflete o que foi digitado — nenhuma tecla se
  perde. Um botão **"Salvar"** (aparece só quando o nome está sujo, padrão dirty do #36) persiste via
  `_salvarFase` e limpa o rascunho. Demais campos são `viab-num`/`urbi-select` (numéricos/enum, sem o problema
  de digitação livre) — mantidos no fluxo de save direto.
- **#52 (saldo deve somar por TODAS as fases):** revê a decisão do Lote 6 ("trava por fase"). `_saldo` no
  frontend agora **agrega as alocações de todas as fases** por tipologia (quantidade do catálogo − Σ unidades
  em qualquer fase); `_tipologiasDisponiveis` e as opções do `urbi-select` seguem o mesmo saldo global.
  **Backend (`backend/rotas/avancado.ts`):** `saldoTipologiaNaFase` → **`saldoTipologiaNoEstudo`** (lista
  `avancado_alocacoes` por `tipologia_id`, que já é único por estudo, e soma tudo); POST/PATCH de alocação
  usam a nova trava, com mensagens de erro ajustadas ("somando todas as fases"). Assim não se aloca, no total,
  mais unidades do que o cadastrado em Tipologias.
- **Validação neste ambiente:** frontend isolado — **typecheck ✓ · testes 76/76 ✓ · build (esbuild) ✓**
  (`bash scripts/validar-frontend.sh` verde; bundle ~250.3kb). ⏳ **Pendente do autor (SDK gated):** typecheck
  do backend, suíte de backend e `urbi-empacotar` (a mudança de `saldoTipologiaNoEstudo` toca só lógica de
  validação, sem schema/migração). Render real dos botões coloridos/bolas de status só valida no deploy dev.

### Etapa 1 — Correções rápidas de UI (parcial: #34 e #36) — ✅ IMPLEMENTADA (issues #34, #36)
Branch `claude/etapa-1-sensibilidade-dirty-check-nm8x70`. Mudança **100% frontend** (sem
schema/backend/motor/migração). `versao` intacta.

**Nota:** #33, #35 e #37 já estavam implementados no código (commits anteriores da rodada);
apenas #34 e #36 foram o foco desta sessão.

- **#34 (indicadores da sensibilidade em tabela separada):** o código já separava corretamente
  as linhas em `linhasMonetarias` e `linhasIndicadores` e renderizava duas `<table class="pf
  sens">` distintas (a 2ª com `.sens-indicadores { margin-top: 20px }`). Confirmado por
  inspeção — nenhuma alteração necessária. Issue fechada.

- **#36 (dirty check por snapshot em Premissas):** a implementação anterior usava um booleano
  `_dirty = true` em qualquer chamada a `_set()`, mas **não desfazia o dirty** se o usuário
  revertesse o campo ao valor original. Implementado **deep comparison via snapshot**:
  - `_snapshot: Record<string, any>` (campo privado, não reativo) guarda uma cópia do form
    no momento do carregamento/save.
  - `_formDifereSnapshot()`: compara campo a campo (tratando `''`/`null`/`undefined` como
    equivalentes via `String(null)`) — retorna `true` só quando existe diferença real.
  - `_set()` agora atribui `this._dirty = this._formDifereSnapshot()` em vez de `= true` —
    assim reverter um campo ao valor original limpa o dirty automaticamente.
  - Após save bem-sucedido: `this._snapshot = { ...this.form }` atualiza o snapshot para
    refletir o estado recém-persistido → banner some.
  - `_init()` inicializa `_snapshot = { ...this.estudo }` junto com o form.

- **Validação neste ambiente:** frontend isolado — **typecheck ✓ · testes 77/77 ✓ · build
  (esbuild) ✓** (`bash scripts/validar-frontend.sh` verde). Mudança puramente de frontend
  → empacotamento/backend não se aplicam.

### Etapa 2 — Backend & dados — ✅ IMPLEMENTADA (issues #24, #38)
Branch `claude/etapa-2-pykm15`. Toca **backend + frontend** (sem schema, sem migração).

- **#24 (campos do Avançado validados ao salvar Preliminar):** a raiz do bug é que ao
  salvar Premissas de um estudo Preliminar o frontend envia TODOS os campos do objeto
  estudo (incluindo os da aba Financeiro/Avançado, que chegam como `null`). O shell,
  ao receber `campo_numerico: null` no payload, dispara "deve ser um número". **Fix
  backend (`backend/rotas/estudos.ts`):** nova constante `CAMPOS_SOMENTE_AVANCADO` (28
  campos — `taxa_desconto_aa`, estrutura de capital, juros, impostos, financiamento,
  investidor etc.); no handler `PATCH /estudos/:id`, quando `nivel_analise ===
  'preliminar'`, campos dessa lista são ignorados antes de chegar ao validador do shell.
  Assim, salvar Premissas de um Preliminar nunca mais envia valores `null` para campos
  exclusivos do Avançado.
- **#38 (lista do Núcleo incompleta + paginação):** `listarGlebasNucleo` /
  `listarLotesNucleo` em `viabilidade-api.ts` agora aceitam `pagina` e `porPagina`
  (padrão 100 itens/página) e repassa esses parâmetros ao shell. O componente
  `viab-terreno-nucleo` ganha estado `_pagina` e `_totalItens`; exibe indicador
  "Página X de Y (Z glebas/lotes)" + botões Anterior/Próxima quando há mais de uma
  página. Reset para página 1 ao trocar de estudo.
- **Validação neste ambiente:** frontend isolado — **typecheck ✓ · testes 76/76 ✓ ·
  build (esbuild) ✓** (`bash scripts/validar-frontend.sh` verde). ⏳ **Pendente do
  autor (SDK gated):** typecheck do backend, suíte de backend e `urbi-empacotar`.

---

## Mapa de repositórios (na máquina)

| Repo | Caminho | Papel |
|---|---|---|
| **viabilidade-real-estate** | `C:\Users\Rafael.gualberto\viabilidade-real-estate` | **Este repo** — a app sendo construída (app na raiz) |
| **urbiverso** (monorepo shell) | `C:\Users\Rafael.gualberto\urbiverso` | Fonte de verdade: `docs/shell/*.md`, `nucleo/`, `shell/`, `apps/` |
| **urbiverso-apps-gestao** | `C:\Users\Rafael.gualberto\urbiverso-apps-gestao` | Apps vivas modelo: `okr/`, `recrutamento/`, `dd/` — **copiar padrão, não reinventar** |

> ⚠️ O `sdk/README.md` citado no README **não existe** localmente no monorepo. O `@urbiverso/sdk` só está disponível via GitHub Packages (`npm.pkg.github.com`). Contratos de `req.*` foram lidos de `docs/shell/*.md` e das apps modelo.

> ℹ️ O monorepo da plataforma mudou de endereço: `UP-Urbita/urbiverso` → **`urbiverso/urbiverso`** (mesma org do SDK e das apps). URLs antigas ainda redirecionam; atualizar remotes/bookmarks. Só o endereço mudou — issues/PRs/branches vieram junto.

---

## Rodada correção 2026-07 — plano (`lista_bugs.csv`)

> Nova rodada de refinamento, guiada pelo documento `prompt-correcao-viabilidade`.
> **Uma etapa por sessão.** Numeração dos itens é a da `lista_bugs.csv` — **independente**
> da rodada "lista bugs.xlsx" (2026-07-15) mais abaixo, cujos `#N` são outra lista.
> 14 itens em escopo; **itens 12 e 16 removidos do escopo pelo autor** — não tocar.

**Baseline Etapa 0 (verde):** typecheck ✓ · build ✓ (frontend 102.7kb · backend 841.2kb) ·
test 25/25 ✓ · empacotar ✓ (via PowerShell; o `tar` do Git Bash falha em paths `C:` —
**usar PowerShell para `urbi-empacotar` neste ambiente**).

| Item | Descrição | Etapa | Área |
|---|---|---|---|
| 1 | Benchmark vira aba de topo (nível de Estudos/Terrenos), fora do detalhe do Estudo | **1** | manifesto/nav + frontend |
| 2 | Separar Indicador de **Benchmark** (meta, `regra_comparacao`) de Indicador de **Sensibilidade** (`variacao_*_pct` → cenários) | **1** | schema/frontend |
| 3 | Botão de Membros com UI errada → seguir contrato `urbi-botao` | **2** | frontend (UI) |
| 4 | Label de campo em 2 linhas desalinha a fileira → alinhar por grid/altura fixa | **2** | frontend (UI) |
| 6 | Padronizar `urbi-input*` em **3 larguras** (%/R$m²/coef · área/moeda · texto/select) | **2** | frontend (UI) |
| 5 | **Troca de unidade por badge interativa** com recálculo correto (CRÍTICA) | **3** | frontend + engine |
| 7 | Detalhar nº e preço médio por unidade **R e NR** em Premissas e Proforma | **4** | frontend + engine |
| 8 | Nova **coluna de descrição** na Proforma (2ª col, texto menor itálico) | **5** | frontend (tabela) |
| 9 | Linhas de consolidação: inverter posições + adicionar **"Deduções sobre VGV"** | **5** | frontend + engine |
| 10 | **Permuta física detalhada** (m² e % área privativa; R e NR em linhas separadas) | **5** | frontend + engine |
| 13 | Remover memo "Permuta física entregue" + renomear "Gestão e outros indiretos" → "…custos indiretos" | **5** | frontend + premissas |
| 11 | Cenários **Bear/Base/Bull** em `urbi-badge` estático colorido | **6** | frontend (UI) |
| 14 | **Pizza de alocação de áreas** (Loteamento e Incorporação; Inc com subgrupo geral+macro) | **7** | frontend (gráficos) |
| 15 | **Medidores de indicadores** por benchmark (Custo obra/VGV invertido) | **7** | frontend (gráficos) |
| ~~12~~ | ~~fora do escopo (decisão do autor)~~ | — | — |
| ~~16~~ | ~~fora do escopo (decisão do autor)~~ | — | — |

**Etapa 8:** fechamento + empacotamento. Não bumpar `versao` salvo migração de schema.

### Etapa 0 — ✅ CONCLUÍDA (reconhecimento + baseline)
Fontes de verdade confirmadas no monorepo `C:\Users\Rafael.gualberto\urbiverso\urbiverso\`
(`docs/shell/ui-componentes-conteudo.md`, `ui-componentes-layout.md`, `nucleo.md`, `ia.md`,
`sdk/src/contrato.ts`) e apps-modelo em `urbiverso-apps-gestao/`. Nenhuma correção feita.

### Etapa 1 — ✅ CONCLUÍDA (itens 1 e 2 — navegação + separação benchmark/sensibilidade)
- **Item 1 (Benchmark como aba de topo):** a aba de topo `/benchmarks` **já existia e
  funcionava** no dashboard (`tela-dashboard.ts` aba `benchmark` → `viabilidade-config-benchmarks`),
  honrando o `nav`/`telas_config.benchmarks` do manifesto. O que sobrava era a **5ª aba
  "Benchmarks" dentro do Estudo** (introduzida como #12 na rodada 2026-07-15). Removida de
  `tela-estudo.ts`: tirado o item de `_abas`, o `<urbi-hospedeiro slot="benchmarks">`, o
  `Aba`='benchmarks', o import e o helper `_ehAdmin` (que só servia àquele slot). Benchmark
  agora é **exclusivamente** aba de topo, no nível de Estudos/Terrenos.
- **Item 2 (separar os dois indicadores):** `viabilidade-config-benchmarks.ts` agora exibe **duas
  seções distintas** sobre as mesmas linhas da tabela `benchmarks` (genesis intacto):
  1. **Indicador de Benchmark** — colunas Indicador · Valor · Regra (`valor` + `regra_comparacao`);
     é a meta que alimenta os avisos verde/vermelho e a comparação de resultado.
  2. **Indicador de Sensibilidade** — colunas Indicador · Var + (%) · Var − (%)
     (`variacao_positiva_pct`/`_negativa_pct`); é a faixa dos cenários Bear/Base/Bull.
  Schema confirmado: a tabela `benchmarks` já suporta os dois papéis na mesma linha. Leitura já
  era separada — comparação de meta lê `valor`; os cenários leem os campos do **estudo**
  (`estudos.sensibilidade_variacao_*_pct`, fallback 10). **Decisão registrada:** não reconectei o
  cálculo dos cenários para consumir `benchmarks.variacao_*_pct` (risco de regressão e fora do
  escopo "UI/leitura" do item 2); as faixas globais servem como referência/padrão por tipo.
- **Nota de rota:** esta etapa **reverte** a decisão #12 da rodada "lista bugs.xlsx" (benchmark
  dentro do estudo). Conforme regra do documento, os itens desta rodada vencem.
- **Validado (verde):** typecheck ✓ · build ✓ (frontend 102.7→103.0kb · backend 841.2kb) ·
  test 25/25 ✓ · empacotar ✓ (PowerShell). Sem alteração de schema/migração; `versao` intacta.

### Etapa 2 — ✅ CONCLUÍDA (itens 3, 4, 6 — layout de formulário em Premissas)
- **Item 3 (botão de Membros com UI errada):** o contrato de `urbi-botao`
  (`docs/shell/ui-componentes-conteudo.md` §urbi-botao) só admite `variante` =
  `primario|secundario|perigo|sucesso` — **`fantasma` não existe** no contrato. O botão Membros
  usava `variante="fantasma"`; trocado para **`secundario`** (padrão das apps-modelo: 56 usos de
  `secundario` para ações secundárias). ⚠️ **Observação (não corrigida — fora do escopo do item 3):**
  há outros botões `fantasma` espalhados (tela-estudo "Devolver ao rascunho", tela-dashboard,
  config-benchmarks). Se forem inválidos em runtime, tratar numa varredura própria.
- **Item 4 (label de 2 linhas desalinha a fileira):** `viab-num` e o campo composto (`.cu-rotulo`)
  agora reservam **altura fixa de 2 linhas** no rótulo (`min-height: 2.4em; line-height: 1.2`),
  ancorado ao rodapé (`align-items: flex-end`) — o espaço de reserva fica acima do texto, mantendo
  o gap rótulo→campo constante e alinhando todos os campos da fileira, com label de 1 ou 2 linhas.
  Só afeta `viab-num` **com label** (exclusivo de Premissas); células de tabela/`cu-valor` não têm
  label. Nota: `urbi-input` (texto) tem label interno do primitivo, fora do nosso alcance — na
  prática os poucos labels de texto (p3) são de 1 linha, então o alinhamento se mantém.
- **Item 6 (três larguras de campo):** o `.grid` de Premissas deixou de ser `grid auto-fill 1fr`
  (largura uniforme) e virou **flex-wrap com 3 larguras fixas** por classe: **p1 (165px)** para
  `%`/`R$/m²`/coeficientes; **p2 (210px, default)** para área (`m²`)/moeda (`R$`) e numéricos sem
  sufixo; **p3 (330px)** para texto livre e o campo composto com select. Classe derivada em
  `larguraClasse(campo)` a partir do sufixo/tipo (coef marcados com `w:'p1'`). `max-width:100%`
  evita overflow em telas estreitas. `urbi-input`/`urbi-input-numero` não têm prop de largura — o
  controle é do container (confirmado no contrato).
- **Validado (verde):** typecheck ✓ · build ✓ (frontend 103.0kb estável · backend 841.2kb) ·
  test 25/25 ✓ · empacotar ✓ (PowerShell). Frontend puro (CSS/tokens); sem cálculo, schema ou
  migração; `versao` intacta.

### Etapa 3 — ✅ CONCLUÍDA (item 5 — troca de unidade por badge interativa) — ETAPA CRÍTICA
- **Mecanismo de badge (headline):** `_custoUnidade` (tela-premissas) trocou o `urbi-select` de
  unidade por **`urbi-badge` interativos com seleção mútua** — só uma `?ativo` por vez; clicar troca
  o `<modoKey>` e recalcula ao vivo. Contrato confirmado (`ui-componentes-conteudo.md` §urbi-badge):
  `interativo` dá cursor/chip/cinza-quando-inativo e Enter/Espaço já disparam o mesmo `click` (sem
  `keydown` manual). Aplicado a: infra, construção, projetos e permuta física.
- **Infra do loteamento com 3 unidades (#5):** era `%VGV`/`R$/m²`; agora `%VGV` / **`R$` (fixo)** /
  `R$/m²`. Schema: `infra_modo` opcoes += `valor_fixo` e nova coluna `infra_valor_fixo` (aditivo, o
  sincronizador cria; sem migração). Motor: `infra_modo==='valor_fixo' → infra_valor_fixo`; `valor_m2
  → custo_infra_m2 × área vendável (= privativa dos lotes)`.
- **Permuta financeira R e NR como badge (#5):** as duas saíram das Deduções-plain-% e viraram
  campos com toggle **`% VGV` ↔ `R$`**. Schema aditivo: `permuta_financeira_{residencial,
  nao_residencial}_{modo,valor}`. Motor: `modo==='valor_fixo' → valor absoluto`, senão `pct × VGV do
  tipo`. **Correção de borda:** a permuta financeira NR fica oculta no **loteamento** (não há produto
  NR; no modo % era inócua ×0, mas no modo R$ deduziria valor espúrio).
- **Cálculo R$/m² travado por teste:** construção `R$/m² × área privativa TOTAL` (R+NR, fechada+aberta);
  infra `R$/m² × área vendável`. +5 testes (infra 3 modos, permuta financeira R$, construção total).
- **Memos da Proforma cientes do modo** (tela-proforma): `infra`/permuta financeira mostram
  "valor fixo" no modo R$ em vez de "% do VGV" enganoso. (Tabela completa é da Etapa 5.)
- **DECISÃO DE ROTA (reportada):** o **split R/NR da permuta física** (2 campos separados) foi
  **adiado para a Etapa 5 / item 10**, dona das "linhas separadas R e NR" na Proforma — evita
  duplicar schema/engine e mantém a etapa crítica isolada. Permuta física segue como campo único
  com badge (m²/% área venda) por ora.
- **Schema:** +5 colunas aditivas em `estudos` (`infra_valor_fixo`,
  `permuta_financeira_{residencial,nao_residencial}_{modo,valor}`) + 1 opção nova em `infra_modo`.
  Backend PATCH usa **blocklist** (não allowlist) → colunas passam e são validadas contra o genesis;
  sem alteração no backend. **`versao` mantida em 0.1.0** (só adição de coluna, sem migração — segue
  o precedente da rodada anterior).
- **Validado (verde):** typecheck ✓ · build ✓ (frontend 103.0→105.3kb · backend 841.2kb) ·
  **test 28/28 ✓** (+3) · empacotar ✓ (PowerShell).

### Etapa 4 — ✅ CONCLUÍDA (item 7 — separação Residencial / Não Residencial)
- **Estado de partida:** Premissas **já coletava** os 4 campos R/NR (`num_unidades_{res,nao_res}`,
  `preco_venda_m2_{res,nao_res}` em `PRODUTOS_INC`) e a Proforma **já exibia** o card "Unidades e
  preço médio por tipo" (`_renderUnidadesTipo`, herança do #11). A engine já somava R+NR no VGV
  (`vgv = vgvResidencial + vgvNaoResidencial`). O gap real: a **Premissas** só mostrava totais no
  resumo, e as métricas por tipo eram calculadas ad-hoc na Proforma (não no motor).
- **Motor (fonte única):** `proforma.ts` passou a expor `numUnidades{Residencial,NaoResidencial}` e
  `precoMedioUnidade{Residencial,NaoResidencial}` (preço médio = VGV do tipo, já líquido de permuta
  física, ÷ nº de unidades do tipo). Loteamento não separa R/NR → ficam 0.
- **Proforma:** `_renderUnidadesTipo` refatorado para ler as métricas do motor (antes calculava
  `vgvResidencial/qR` inline). Comportamento idêntico, fonte única.
- **Premissas:** novo bloco `_unidadesTipo(p)` no resumo (só Incorporação, quando há unidades R/NR)
  espelhando a Proforma — "Residencial: N un · R$ x/un" / "Não residencial: …". Totais seguem no
  grid de KPIs.
- **Testes ampliados:** +2 casos (#7) — detalhe R/NR de nº e preço médio (VGV soma R+NR) e
  loteamento com métricas por tipo zeradas.
- **Validado (verde):** typecheck ✓ · build ✓ (frontend 105.3→106.7kb · backend 841.2kb) ·
  **test 30/30 ✓** (+2) · empacotar ✓ (PowerShell). Sem schema/migração; `versao` intacta.

### Etapa 5 — ✅ CONCLUÍDA (itens 8, 9, 10, 13 — tabela da Proforma)
- **Item 8 (coluna de descrição):** a tabela da Proforma passou de 4 para **5 colunas** —
  Linha · **Descrição** · R$ · R$/m² · % VGV. A descrição (antes um `(memo)` inline no título) virou
  **2ª coluna** própria (`td.desc`: texto menor `0.72rem` + itálico + cinza; respiro pelo padding da
  célula, não colado no título).
- **Item 9 (consolidação invertida + "Deduções sobre VGV"):** as linhas-total agora são o **header**
  do grupo colapsável (antes eram o rodapé): `= Custo direto total` logo abaixo de Receita líquida,
  `= Custo indireto total` logo abaixo do último custo direto. Nova linha **`= Deduções sobre VGV`**
  logo abaixo da Receita bruta, consolidando imposto + corretagem + marketing + permuta financeira
  (R+NR), também colapsável. Estado `colapso` ganhou a chave `deducoes`.
- **Item 10 (permuta física detalhada R/NR):** quando há permuta física, entre "VGV sem permuta" e
  "Receita bruta (VGV)" entram linhas **(-) Permuta física residencial** e **(-) …não residencial**
  (loteamento: uma só "(-) Permuta física"), com descrição **"X m² · Y% da área privativa total"**.
  Aqui entrou o **split R/NR adiado da Etapa 3**: schema aditivo `permuta_fisica_nr_{modo,area_m2,pct}`
  (o par legado `permuta_fisica_*` passou a ser o **Residencial** / e o único do loteamento — sem perda
  de dados). Premissas mostra 2 campos-badge (R e NR) na incorporação; motor reduz `vgvResidencial`
  por `permuta_fisica_*` e `vgvNaoResidencial` por `permuta_fisica_nr_*` (novas saídas
  `areaPermuta{R,NR}`, `vgvPermuta{R,NR}`). Loteamento inalterado (usa o campo legado, NR = 0).
- **Item 13 (remover memo + rename):** removida a linha "(memo) Permuta física entregue"; o Resultado
  ganhou `border-top` + `padding-top` para manter o espaçamento. "Gestão e outros indiretos" →
  **"Gestão e outros custos indiretos"** na Proforma **e** na Premissas (label do campo
  `gestao_indiretos_pct`).
- **exportar.ts:** `linhasProforma` espelha a nova estrutura (Deduções sobre VGV, permuta física R/NR,
  rename, sem o memo) — PDF e Excel seguem consistentes com a tela.
- **Testes ampliados:** +2 casos (#10) — permuta física R/NR separada reduz cada VGV; loteamento usa
  o campo legado com NR zerado.
- **Schema:** +3 colunas aditivas (`permuta_fisica_nr_{modo,area_m2,pct}`). Backend PATCH por blocklist
  → passam e validam no genesis; sem mudança de backend. **`versao` mantida em 0.1.0.**
- **Validado (verde):** typecheck ✓ · build ✓ (frontend 106.7→109.0kb · backend 841.2kb) ·
  **test 32/32 ✓** (+2) · empacotar ✓ (PowerShell).

### Etapa 6 — ✅ CONCLUÍDA (item 11 — cenários Bear/Base/Bull em urbi-badge)
- Os títulos das colunas da análise de sensibilidade (📉 Bear, 📊 Base, 🚀 Bull) deixaram de ser
  `<span>` coloridos e viraram **`urbi-badge` estáticos** (sem `interativo` — badge estática aplica a
  `cor` direto, ver contrato §urbi-badge), cada um com a cor convencionada: **Bear=`perigo`** (vermelho),
  **Base=`sucesso`** (verde), **Bull=`info`** (azul). O emoji segue na frente, dentro do badge.
- **Ajuste de convenção:** a cor de `Base`/`Bull` estava divergente (Base=neutro, Bull=verde na versão
  anterior). O documento vence e fixa Base=verde/sucesso, Bull=azul/info — alinhado.
- **Valores neutros:** a tinta por cenário saiu das células de valor (antes coloridas). A identidade
  da coluna vem do badge no cabeçalho; evita interpretar número verde como "bom" (a cor agora é
  categoria, não semântica de bom/ruim).
- **Validado (verde):** typecheck ✓ · build ✓ (frontend 109.0→108.9kb · backend 841.2kb) ·
  test 32/32 ✓ · empacotar ✓ (PowerShell). Frontend puro; sem schema/cálculo; `versao` intacta.

### Etapa 7 — ✅ CONCLUÍDA (itens 14 e 15 — gráficos nativos)
- **Item 14 (pizza de alocação de áreas):** novo bloco em `tela-graficos` com `urbi-grafico-pizza`
  (formato `numero`, m²). **Loteamento:** uma pizza da composição da gleba (APP, faixas não
  edificáveis, sistema viário, ELUP, EPC, EPU, priv. não vendáveis + área vendável dos lotes — soma =
  gleba). **Incorporação:** **dois** subgrupos — "geral" (5 áreas detalhadas: priv. R/NR fechada/aberta
  + comuns) e "macro" (privativa residencial + privativa não residencial + áreas comuns = 100%).
  Fatias zeradas são filtradas; sem áreas → `urbi-estado-vazio`.
- **Item 15 (medidores de indicadores):** novo card "Indicadores vs. benchmark" com
  `urbi-grafico-medidor` por benchmark do estudo. Mapa benchmark→valor atual do motor
  (`resultado_final`/`margem_liquida`→margem líquida, `margem_bruta`, `roi`, `custo_obras_vgv`,
  `eficiencia_aproveitamento`). Faixas de status derivadas da **`regra_comparacao`**:
  `atingir_ou_superar` → vermelho abaixo da meta / verde acima; **`nao_exceder` (Custo obra/VGV) →
  verde ABAIXO da meta / vermelho acima** (a inversão pedida). `min=0`, `max=máx(meta×2, valor×1,2,
  meta+10)` (garante faixas válidas: ascendentes, última `ate`===`max`, e a agulha não estoura),
  `formato="porcentagem"`, cores por token `var(--cor-sucesso|erro)`. `tela-graficos` passou a buscar
  benchmarks + config (alíquota RET) por estudo, como a Proforma.
- **Contratos confirmados no doc** (`ui-componentes-conteudo.md`): pizza usa `categorias`/`series`
  (1ª série, cor por categoria); medidor tem API própria (`min`/`max`/`valor`/`faixas`/`formato`/
  `rotulo`), faixas ascendentes cobrindo `[min,max]`.
- **Validado (verde):** typecheck ✓ · build ✓ (frontend 108.9→112.4kb · backend 841.2kb) ·
  test 32/32 ✓ · empacotar ✓ (PowerShell). Sem schema/cálculo novo (só leitura); `versao` intacta.
  ⏳ Render real dos primitivos `urbi-grafico-*` só valida no deploy dev.

### Etapa 8 — ✅ CONCLUÍDA (fechamento e empacotamento)
**Suíte completa verde:** typecheck ✓ · build ✓ (frontend **112.4kb**, backend **841.2kb**) ·
**test 32/32 ✓** · empacotar ✓ → `dist/viabilidade-0.1.0.urbiapp.tgz` (342 KB) + `.sha256`.

**Itens fechados (14/14):** 1, 2 (Etapa 1) · 3, 4, 6 (Etapa 2) · 5 (Etapa 3) · 7 (Etapa 4) ·
8, 9, 10, 13 (Etapa 5) · 11 (Etapa 6) · 14, 15 (Etapa 7).
**Fora do escopo por decisão do autor — não tocados:** **itens 12 e 16**.

**Versão:** mantida em **0.1.0**. Nenhuma migração criada (`migracoes/` só tem `.gitkeep`) — todas as
mudanças de schema foram **colunas/opções aditivas no genesis** (auto-criadas pelo sincronizador, sem
transformar dado de instância): `infra_valor_fixo`, `permuta_financeira_{res,nao_res}_{modo,valor}`,
`permuta_fisica_nr_{modo,area_m2,pct}`, e a opção `valor_fixo` em `infra_modo`. Backend inalterado
(PATCH por blocklist valida contra o genesis).

**Decisões de rota registradas (os itens desta rodada vencem a spec/rodadas anteriores):**
1. Benchmark voltou a ser **aba de topo** — reverte o #12 da rodada "lista bugs.xlsx" (Etapa 1).
2. Sensibilidade continua lendo `estudos.sensibilidade_variacao_*_pct` (as `variacao_*_pct` do
   benchmark são referência/padrão por tipo; **não** reconectei o cálculo dos cenários) (Etapa 1).
3. Botão de Membros: `fantasma`→`secundario`. Outros botões `fantasma` no app **não** foram tocados
   (fora do escopo do item 3) — varredura própria pendente se `fantasma` for inválido em runtime (Etapa 2).
4. Permuta física R/NR: par legado `permuta_fisica_*` virou o **Residencial** (e o único do
   loteamento); só a NR ganhou colunas novas — sem perda de dados (Etapas 3/5).
5. Permuta financeira NR **oculta no loteamento** (não há produto NR) (Etapa 3).
6. Cenários Bear/Base/Bull: cor de convenção corrigida para Base=verde/sucesso, Bull=azul/info; valores
   das células ficaram **neutros** (cor = categoria, não semântica de bom/ruim) (Etapa 6).

**Pendente para o deploy dev (validação visual real — nunca rodou contra shell real):**
- Render/ajuste fino dos primitivos migrados nesta rodada: `urbi-badge` interativo (troca de unidade),
  `urbi-badge` estático (cenários), `urbi-grafico-pizza` (alocação de áreas) e `urbi-grafico-medidor`
  (indicadores + faixas).
- Alinhamento de labels de 2 linhas e as 3 larguras de campo em Premissas (CSS conferido offline).
- `urbi-empacotar` neste ambiente **só roda via PowerShell** (o `tar` do Git Bash falha em paths `C:`).

**Fluxo:** code → commit → push. Release/deploy é responsabilidade do autor (não criei release nem
acionei workflows).

## Rodada pós-fechamento — campos obrigatórios + conversão de unidades

### Parte 1 — Campos obrigatórios em Premissas ✅
- **Contrato de UI:** obrigatório = `obrigatorio` (asterisco `*` no label) + `erro` (mensagem vermelha
  abaixo). Adicionado suporte a `viab-num` (não tinha), espelhando `urbi-input-numero`.
- **Regra (por tipo, decisão do autor — sem campo de classificação de uso):**
  - **Ambos:** Área do terreno (manual; via Núcleo já vem preenchida — valida a área somada) +
    **obras** (Infraestrutura no Loteamento / Custo de construção na Incorporação — sempre o campo da
    **unidade ativa**, ex.: `infra_pct` no modo %VGV, `custo_infra_m2` no R$/m²).
  - **Incorporação, por lado:** cada lado (R/NR) com **Nº de unidades > 0** exige a sua **Área PVT
    fechada** e o seu **Preço**. Exige **ao menos um lado**. Um estudo só residencial não exige dados
    de NR (e vice-versa).
  - "Preenchido" = ≠ vazio **e** ≠ 0.
- **Comportamento:** ao **Salvar**, se faltar obrigatório, bloqueia o PATCH, marca os campos (borda +
  "Obrigatório") e mostra `urbi-banner` de erro listando o que falta. Editar um campo limpa o erro
  dele. Asteriscos aparecem dinamicamente (ex.: preencher Nº un. R faz Área/Preço R ganharem `*`).
- **Regra pura e testável:** `frontend/premissas-validacao.ts` (`camposObrigatorios` / `validarObrigatorios`
  / `campoObrasAtivo`), coberta por **10 testes** nos dois tipos (loteamento, incorporação só-R, só-NR,
  misto, Núcleo, zero-não-conta). Frontend puro; sem schema/engine; `versao` intacta.
- **Validado:** typecheck ✓ · build ✓ (112.4→115.6kb) · **test 42/42 ✓** · empacotar ✓.

### Parte 2 — Conversão automática de unidades ✅
- **Comportamento:** ao trocar a unidade de um campo (badge), o valor é convertido para a unidade
  nova (equivalente) e o modo muda. Ex. (permuta física): 2.000 m² com área de venda 40.000 → clica
  "% área venda" → **5%**; muda para 10% e volta pra m² → **4.000 m²**.
- **Regra geral:** cada unidade representa a MESMA quantidade base — R$ (custos/permuta financeira) ou
  m² (permuta física) — e converte `unidade atual → base → unidade nova` via uma **grandeza de ligação**
  do motor (VGV, área de venda, área privativa), que **não depende do próprio campo** (sem
  circularidade). Descritor `conv` por opção: `identidade` / `pct` (link) / `por_area` (link).
- **Cobertura por campo** (confere com o motor nos dois tipos): permuta física m²↔% (link área de
  venda R/NR; loteamento usa a vendável total); infra %VGV↔R$↔R$/m² (VGV / área vendável); construção
  R$/m²↔R$ total (área privativa); projetos %VGV↔R$ (VGV); permuta financeira R/NR %VGV↔R$ (VGV do tipo).
- **Sem base definida** (grandeza de ligação = 0, ex.: áreas/preços ainda não preenchidos) → **não
  converte** (mantém o valor do destino); campo de origem vazio → só troca o modo. Arredonda a 2 casas.
- **Módulo puro e testado:** `frontend/premissas-conversao.ts` (`converterUnidade`/`paraBase`/`daBase`),
  **7 testes** (exemplo do autor, infra 3-modos, construção, permuta financeira R/NR, base zero, NaN,
  arredondamento). `_ctxConversao()` monta as grandezas do motor; `_trocarUnidade()` faz a troca.
- **Frontend puro; sem schema/engine.** Validado: typecheck ✓ · build ✓ (115.6→117.1kb) ·
  **test 49/49 ✓** · empacotar ✓. `versao` intacta.

## Rodada Proforma (ajustes visuais)

### Etapa 1 — Tabela da Proforma ✅
- **Notação contábil na coluna R$:** `_fmtContabil(linha)` — sem "R$"; custos/deduções (itens e
  consolidados) entre parênteses (ex.: `(1.546.210)`); receita plana; resultado pelo sinal real
  (negativo entre parênteses). Reusa `fmtNum` (pt-BR, 0 casas). Colunas R$/m² e % VGV inalteradas.
- **Cabeçalhos:** maiores (0.7→0.85rem) e **centralizados** nas colunas de valor; **Descrição à
  esquerda**; **1ª coluna sem o título "Linha"** (cabeçalho vazio). Valores seguem à direita.
- Validado: typecheck ✓ · build ✓ (117.1→117.4kb) · test 49/49 ✓ · empacotar ✓.

### Etapa 2 — Análise de sensibilidade ✅
- Convertida de `urbi-tabela` para **tabela HTML própria** (`table.pf.sens`, reusa os estilos da
  Proforma) para controlar cabeçalho, cores e divisória.
- **Cabeçalho da 1ª coluna vazio** (sem "Linha"); títulos Bear/Base/Bull seguem em `urbi-badge`.
- **Números na cor do cenário:** Bear=`--cor-erro` (vermelho), Base=`--cor-sucesso` (verde),
  Bull=`--cor-info` (azul) — antes eram neutros.
- **Novo indicador "Custo obra / VGV"** (`custoObrasVgvPct`).
- **Dois grupos:** 4 monetárias (VGV, Receita líquida, Custo direto total, Resultado) em cima; os 2
  indicadores em % (Custo obra/VGV, Margem líquida) embaixo, com **`border-top` de divisória** (linha
  `.div-top`).
- Validado: typecheck ✓ · build ✓ (117.4→118.0kb) · test 49/49 ✓ · empacotar ✓.

## Rodada Benchmark/Sensibilidade + Medidores

### Etapa A — Indicadores de Sensibilidade = as 4 variáveis da Proforma ✅
- **Problema:** a seção "Indicador de Sensibilidade" mostrava os mesmos campos das metas e não
  alimentava os cenários (a Proforma usava um par único `estudos.sensibilidade_variacao_*_pct`).
- **Backend seed:** +4 indicadores de sensibilidade (`preco`, `permuta_fisica`, `permuta_financeira`,
  `custo_obras`) com var+/var− (10/10); `valor`=0 (metas não se aplicam). Export `CAMPOS_SENSIBILIDADE`.
- **Config de benchmark:** a seção "Benchmark" lista só as **metas** (`_itensMeta`); a seção
  "Sensibilidade" lista só os **4 de sensibilidade** (`_itensSensibilidade`) com rótulos amigáveis
  (Preço R$/m², Permuta física, Permuta financeira, Custo de obras).
- **Proforma:** a Análise de Sensibilidade passou a ler a variação **por variável** do benchmark
  (`_campoSensibilidade(VarSens)`→`campo`; `custo_infra`/`custo_obras`→`custo_obras`), fallback 10%.
  Inversão Bull/Bear mantida na versão econômica (só Preço "subir = melhor"; Custo, Permuta física e
  Permuta financeira "subir = pior") — confirmada pelo autor.
- **Schema intacto** (a tabela `benchmarks` já tinha `variacao_*_pct`). `estudos.sensibilidade_*` ficou
  sem uso no cálculo (mantido no schema). Testes do seed atualizados. **test 50/50 ✓**.

### Etapa B — Medidores configuráveis por indicador (aba Benchmark) ✅
- **Confirmação de viabilidade:** `urbi-grafico-medidor` aceita `min`/`max`/`faixas` como **props** e
  `faixas` é um **array** (N bandas) — tudo API pública do primitivo. Customização é **100% no app**,
  sem tocar no urbiverso.
- **Schema (aditivo):** `benchmarks` += `medidor_min`, `medidor_max`, `medidor_faixa1_ate`,
  `medidor_faixa2_ate`. Backend PATCH liberou os 4 campos. Sem migração; `versao` intacta.
- **Config (aba Benchmark):** nova seção **"Faixas do medidor"** sobre os indicadores de meta —
  campos editáveis Mín · Faixa 1 até · Faixa 2 até · Máx. (A edição fica **só** aqui, nunca na aba
  Gráficos.)
- **Gráficos:** `montarMedidor(b, val)` (módulo puro `medidor-faixas.ts`) monta min/máx + faixas:
  **configurado** → **3 faixas** cor fixa **vermelho/amarelo/verde** (invertidas p/ `nao_exceder`);
  **em branco/ inválido** → fallback automático de 2 faixas em torno da meta (comportamento anterior).
  A tela de Gráficos só consome; não edita.
- **+5 testes** (`medidor-faixas.test.ts`): 3 faixas, inversão, fallback, config inválida, sem meta.
- Validado: typecheck ✓ · build ✓ (118.6→120.3kb · backend 841.5kb) · **test 55/55 ✓** · empacotar ✓.

### Pós-fechamento — nota
- **KPI R/NR na Proforma (revertido a pedido do autor).** Chegou a existir um commit dividindo o KPI
  do topo em "Nº un. residencial/não residencial/total" + preço médio R/NR (`4bef233`), mas o autor
  pediu para ignorar por ora — **revertido**. A separação R/NR do item 7 segue como estava (card
  "Unidades e preço médio por tipo" na Proforma + bloco no resumo da Premissas). Pode voltar depois.

---

## Rodada de correções — "lista bugs.xlsx" (2026-07-15)

Round de refinamento sobre o MVP (22 itens da planilha do autor). Branch `fix/lista-bugs`.
Validação: typecheck ✓ · build ✓ · 25 testes ✓ · empacotar ✓ (offline, sem runtime real).

- **Formatação (#5):** `fmtPct` calculado "xx,x%" (vírgula, 1 casa); `fmtPctEntrada` "xx,xx%".
  Números já agrupam milhar via Intl pt-BR. Novo `parseNumeroBR` (testado).
- **Input mascarado (#1):** `viab-num` (app-local) exibe separador de milhar nos campos
  preenchíveis — o `urbi-input-numero` é `<input type=number>` e não agrupa. Usado em
  Premissas e na config de Benchmarks. Flag `atenuado` = marcador cinza de dado não usado (#15).
- **Proforma:** removida a ação "Salvar cenário"/comparação transiente (#8); sensibilidade
  sempre visível (#10); cores Bear=vermelho/Base=verde/Bull=azul (#11); botões de exportar à
  direita (#9).
- **Sensibilidade — sinal do custo (#13):** Bull é otimista de verdade. Preço: otimista = maior;
  custo/permuta: otimista = menor (conta invertida em `_renderSensibilidade`).
- **Live Premissas→Proforma (#6):** `_set` emite `viab:premissas-change`; a tela do estudo funde
  no objeto e as abas recalculam na hora. Fetch de benchmarks guardado por id (não reroda por tecla).
- **Unidades de custo (#3/#4):** seletor de unidade + 1 campo por custo. Projetos %VGV/R$ fixo;
  Infra %VGV/R$/m²; Construção R$/m²/R$ total (novos `construcao_modo`/`construcao_valor_total`).
- **Campo único com unidade embutida (UI):** o par "seletor de unidade — campo de valor" (que antes
  eram duas células separadas no grid) virou **um só campo** — rótulo em cima e `[tag de unidade][valor]`
  lado a lado (`_custoUnidade` em `tela-premissas.ts`), replicando o padrão do orçamento de obra: troca a
  tag → muda a unidade inserida no mesmo campo. A **permuta física** foi trazida para esse mesmo padrão
  (`PERMUTA_UNIDADE`: m² / % área de venda), aposentando o `_modo` + dois inputs atenuados. Cada unidade
  guarda seu próprio valor nas colunas já existentes — **mudança 100% de UI, sem schema/proforma/migração**.
- **Permutas (#14 — decisão do autor):** permuta física reduz a área vendável e o VGV nos DOIS
  tipos (antes só no Loteamento); permuta financeira segue deduzida da receita. Ambas reduzem o
  **Resultado final** — removidas as linhas "Resultado + permutas" que somavam de volta;
  `valorPermutaFisica` vira memo.
- **Unidades R/NR (#2 — decisão do autor: só contagem):** dois campos de nº de unidades
  (Residencial/Não Residencial) na Incorporação; `numUnidades = R + NR` (fallback ao legado
  `num_unidades`). VGV segue por área × preço.
- **Benchmarks dentro do estudo (#12 — decisão do autor):** nova aba "Benchmarks" no estudo reusa
  `viabilidade-config-benchmarks` com `tipoFixo` (trava o tipo) e `somenteLeitura` (não-admin só lê;
  backend segue admin-only na escrita).
- **URL por guia (#7):** rota `/detalhe/:id/:aba` (premissas|proforma|graficos|apelo|benchmarks).
- **Telas/tabelas:** largura total `urbi-shell-page[dashboard]` (#16); gráfico de custos empilhado e
  colorido por custo com legenda (#17); nome real + formato do arquivo no Apelo, nova coluna
  `nome_arquivo` (#18); filtros de Estudos em barra acima da tabela (#19); filtro Glebas/Lotes em
  Terrenos (#20); grids de KPI mais largos p/ reduzir overflow (#21 — fix completo exige ajustar o
  primitivo `urbi-kpi` na plataforma).
- **Loteamento (#22):** coberto — física reduz VGV no Lot (já era) e agora no Inc; toggle de infra é
  do Lot; unidades R/NR são exclusivas do Inc por natureza.

**Colunas novas no schema** (auto-criadas pelo sincronizador, sem migração destrutiva):
`apelo_comercial_documentos.nome_arquivo`, `estudos.construcao_modo`,
`estudos.construcao_valor_total`, `estudos.num_unidades_residencial`,
`estudos.num_unidades_nao_residencial`. Versão mantida em 0.1.0 (só adição de coluna).

---

## Manutenção pós-MVP — alinhamento ao contrato do framework

- **Soft-delete: campos reservados no PATCH/duplicação.** Com `estudos` marcado `soft_delete: true`, o framework passou a gerir `removido_em`/`removido_por_id` (colunas auto-criadas, ver `docs/shell/banco-de-dados.md` §Soft-delete). Como o GET de estudo agora devolve esses dois campos, o frontend os ecoava de volta ao salvar premissas → `422 DADOS_CAMPO_RESERVADO` ("use PATCH /:tabela/:id/remover ou /restaurar"), quebrando o registro dos dados de um estudo recém-criado. Corrigido em 3 pontos: `tela-premissas.ts` (`_salvar` não reenvia os campos), `estudos.ts` PATCH (`bloqueados` inclui os dois) e `estudos.ts` `CAMPOS_NAO_COPIAVEIS` (nomes obsoletos `removido_por`/`removido` → `removido_por_id`, senão a duplicação recopiaria e falharia).
- **`urbi-shell-page preencher` removido.** Atributo extinto na fase 2 do contrato de slots (aceito mas inerte; breaking após 2026-08-15 — issue up-urbita/urbiverso#1687). Removido de `tela-dashboard.ts` e `tela-estudo.ts`; o filho `<urbi-abas expandir>` (primitivo de layout) já preenche a altura sozinho, então nenhum `[expandir]` novo foi necessário.
- **Integração com o Núcleo reativada (terreno via glebas/lotes).** O §6.6 tinha ficado como modo manual (`dependencias_nucleo: []`) porque a instância não expunha glebas/lotes. Reintroduzido no contrato padrão do Núcleo:
  - **Manifesto:** `dependencias_nucleo: ["imoveis"]` + `permissoes_nucleo: { "imoveis": ["ler"] }` (só leitura; o admin liga o toggle em Admin → Apps → viabilidade → Núcleo).
  - **Backend:** removido o stub `backend/rotas/nucleo.ts` (respondia "indisponível" e **sombreava** o proxy do shell — o router do app é montado antes de `/api/{appId}/nucleo`, ver `shell/backend/src/carregador-rotas.ts`). Sem o stub, o shell provê `/api/viabilidade/nucleo/*` sozinho. O vínculo `estudo_imoveis` (rotas `imoveis-estudo.ts`) já valida subtipo × tipo (gleba↔loteamento, lote↔incorporação) e mantém gleba única no loteamento.
  - **Frontend:** `urbiVerso.nucleo(...)` (lança em não-2xx → try/catch com banner de degradação). Novo componente `tela-terreno-nucleo.ts` (seleção gleba single / lote multi, só em Rascunho) usado na aba Premissas; aba **Terrenos** do dashboard passou a listar glebas+lotes do Núcleo. Novo campo `estudos.area_terreno_nucleo` guarda a área somada, e a Proforma (`proforma.ts`) usa essa área quando `origem_terreno === 'nucleo'` — assim todas as telas (premissas/proforma/gráficos/tabela do dashboard) calculam certo sobre o objeto estudo.
  - **Pendência mantida:** filtro de exclusão (Fazenda Paranoazinho / lotes em parcelamento) segue não implementado — degrada mostrando todos os imóveis do subtipo (comportamento previsto no §6.6).

---

## Estado atual: Etapa 7 (FINAL) — ✅ CONCLUÍDA — MVP completo

### Feito (Etapa 7 — IA Apelo Comercial + exportação + arquivamento + docs)
- **IA de Apelo Comercial (§6.7):**
  - `backend/apelo-comercial.ts` — 6 fatores × 4 perguntas-guia, `SCHEMA_RESPOSTA` (JSON), `instrucoesSistema()` (prompt contextualizado por tipo), `calcularScores()` (score por fator + geral).
  - `backend/rotas/apelo-comercial.ts` — GET resultado+documentos; POST/DELETE documentos (associa `upload_id` → coluna `documento`); **POST dispara a IA** (`req.ia.extrairConteudo` nos arquivos + `req.ia.consultar` com schema), salva `resultado`+scores e publica `apelo_comercial_concluido`. Guarda `IA_INDISPONIVEL` se `req.ia` ausente.
  - `frontend/tela-apelo.ts` — 4ª aba: upload de PDF/Word/Excel + texto, disparo da análise, exibição de scores, fatores (notas/justificativas) e relatório (vantagens/desvantagens/ganhos/riscos).
- **Exportação (§6.3):** `frontend/exportar.ts` — **PDF** via janela formatada com os estilos do app + `print()`; **Excel** via CSV (UTF-8/BOM, `;`, vírgula decimal). Reusa a engine e os valores da tela. Botões ligados na aba Proforma.
- **Arquivamento automático (§3):** `backend/rotas/manutencao.ts` — `POST /manutencao/arquivar-inativos` (admin, idempotente): arquiva estudos parados > `prazo_arquivamento_dias` (exceto Aprovado) e publica evento. ⚠️ **Disparo automático** ainda depende do agendador/rotina da instância (sem hook de boot na app) — documentado.
- **Docs do app (§6.10):** `docs/viabilidade/` — `visao-geral`, `modelo-de-dados`, `formulas`, `benchmarks`, `apelo-comercial`, `permissoes`, `exportacao` (frontmatter `tipo: app`, seguindo `documentacao.md`).
- **Demo:** mock da IA (resultado canned) + rotas de apelo/manutenção; bundle atualizado.
- **Validado (verde):** typecheck ✓ · build ✓ (frontend 75→86KB, backend 832→841KB) · test 15/15 ✓ · build:demo ✓ (99→114KB) · empacotar ✓ (inclui `docs/`).

### Pendências remanescentes (pós-MVP / bloqueios de ambiente)
- **Disparo automático do arquivamento** — a regra existe como endpoint; falta o agendador da instância chamá-la (contrato de rotina do shell não documentado para apps).
- **Filtro Núcleo** (Fazenda Paranoazinho / lotes em parcelamento) — bloqueado: esta instância do Núcleo não expõe glebas/lotes. Ver [[nucleo-imoveis-nao-existe-usar-manual]].
- **v2** (fora do MVP): Projeto Avançado (fluxo de caixa, TIR/VPL), curvas/índices, unidades ligadas ao Núcleo, busca web no Apelo, layout gráfico avançado dos relatórios.

---

## Estado anterior: Etapa 6 — ✅ CONCLUÍDA

### Feito (Etapa 6 — aba Proforma + cenários + sensibilidade + Gráficos)
- **`frontend/tela-proforma.ts`** — `<viab-tela-proforma>`: KPI grid do topo (§5.2, área permutada condicional, custo obras/VGV e margem com cor por benchmark); **tabela Proforma linha a linha** (§6.2, colunas R$ e % VGV, subtotais e resultado destacados, linhas exclusivas por tipo e ocultação de zeros); **comparação de cenários** transiente (máx. 2 snapshots + coluna Δ%); **análise de sensibilidade** Bear/Base/Bull por variável estressada (preço, permuta física/financeira, custo infra/obras) com faixas do estudo/benchmark; botões de exportação (placeholder → Etapa 7). Tudo reusa `proforma.ts`.
- **`frontend/tela-graficos.ts`** — `<viab-tela-graficos>`: pizza de composição de custos em **SVG autocontido** (com flag para excluir terreno) + barras Receita×Custos. Sem dependência de `urbi-grafico-*`.
- **`frontend/viab-format.ts`** — formatadores compartilhados (R$, número, %).
- **`tela-estudo`**: abas agora **preservam o DOM** (toggle por `?hidden`, não recriação) — atende §6.4 (estado transiente dos cenários sobrevive à troca de aba). Proforma/Gráficos recebem `.estudo`.
- **Demo**: seed enriquecido com defaults de premissas para a Proforma exibir números realistas.
- **Validado (verde):** typecheck ✓ · build ✓ (frontend 60→75KB) · test 15/15 ✓ · build:demo ✓ (81→99KB) · empacotar ✓.

---

## Estado anterior: Etapa 5 — ✅ CONCLUÍDA

### Feito (Etapa 5 — engine de Proforma + Premissas + KPIs + Preço Sugerido)
- **`frontend/proforma.ts`** — engine pura `calcularProforma(estudo)` para Loteamento e Incorporação (§6.2): áreas, VGV (áreas fechadas na Inc; área vendável líquida no Lot), deduções (imposto/RET, corretagem, marketing, permutas financeiras), custos diretos (terreno, infra/construção/decoração/gestão, projetos, outorga, registro, manutenção, contingências) e indiretos, resultado + margem, KPIs (eficiência, custo obras/VGV, ROI, margem bruta, nº unidades, preço médio). `precoSugeridoM2()` por bisseção sobre o piso de resultado final (§1).
- **`frontend/proforma.test.ts`** — 7 testes com números conferidos à mão (Lot completo, RET, terreno desconsiderado, Inc VGV, preço sugerido). **Total 15/15 verdes** (script `test` agora varre `frontend/` também).
- **`frontend/tela-premissas.ts`** — `<viab-tela-premissas>`: formulário completo por tipo (terreno, produto/áreas, custos com toggles infra/projetos, impostos+RET, permuta física com toggle), **KPI grid ao vivo** (§5.2, com cor verde/vermelho por benchmark) e **Preço Sugerido/m²** recalculados a cada digitação; Salvar via PATCH (conversão numérica). Integrado na `tela-estudo` (substitui o mini-form da Etapa 4).
- **Interpretações documentadas** no topo de `proforma.ts** (onde §4.4/§6.2 se contradizem): custo do terreno × área do terreno; obras = infra (Lot) / construção+decoração+gestão (Inc); projetos/licenciamento % sobre VGV.
- **Validado (verde):** typecheck ✓ · build ✓ (frontend 47→60KB) · test 15/15 ✓ · build:demo ✓ (66→81KB) · empacotar ✓.

---

## Estado anterior: Etapa 4 — ✅ CONCLUÍDA

### Feito (Etapa 4 — frontend: dashboard + detalhe + config)
- **`frontend/viabilidade-api.ts`** — wrapper sobre `window.urbiVerso.api` (APP `/viabilidade`) com todas as chamadas: estudos (CRUD/duplicar/status), membros, imóveis, benchmarks, config, glebas/lotes, `listarUsuarios` (via `/shell/apps/viabilidade/roles/usuarios`).
- **`frontend/viab-shared.ts`** — estilos base (tema escuro por tokens `var(--cor-*)`), labels de status/tipo, badges, botões, tabela, modal, `formatarData`.
- **`frontend/index.ts`** — `<app-viabilidade>` com roteamento por sub-rota (`/`, `/terrenos`, `/detalhe/{id}`) via `urbiVerso.subRota()`/`escutarRota`.
- **`frontend/tela-dashboard.ts`** — abas Estudos/Terrenos, tabela filtrável (tipo/status), criar (modal), duplicar, remover. Aba Terrenos avisa que o Núcleo está indisponível → usar modo manual.
- **`frontend/tela-estudo.ts`** — detalhe com abas Premissas/Proforma/Gráficos; botões de transição de status conforme `_permissao` (submeter/aprovar/reprovar/devolver/reabrir); painel de membros (add/mudar função/remover); formulário de Premissas inicial (subconjunto editável com Salvar via PATCH). Proforma/Gráficos são placeholders (Etapas 5/6).
- **`frontend/viabilidade-config-benchmarks.ts`** — `<viabilidade-config-benchmarks>` (manifesto `telas_config`): tabela editável por tipo, criar/remover/semear indicadores padrão.
- **Decisão de robustez:** componentes **autocontidos** (HTML puro + CSS por tokens), sem depender das APIs dos componentes `urbi-*` (não verificáveis offline). Adotar `urbi-tabela`/`urbi-kpi`/`urbi-abas` etc. quando houver instância rodando.
- **Validado (verde):** typecheck ✓ · build ✓ (frontend 17→47KB) · test 8/8 ✓ · empacotar ✓.
- ⏳ **Verificação em runtime pendente** — a UI não foi exercitada contra uma instância UrbiVerso real (o "teste na interface"). Offline validei por typecheck+build+empacotamento.

---

## Estado anterior: Etapa 3 — ✅ CONCLUÍDA

### Feito (Etapa 3 — benchmarks + config + Núcleo stub)
- **`backend/rotas/benchmarks.ts`** — CRUD admin-only (`nivelApp === 'admin'` = role aprovador): `GET /benchmarks` (leitura liberada a qualquer usuário da app), `POST`/`PATCH /:id`/`DELETE /:id` (admin), `POST /benchmarks/semear` (idempotente, cria os indicadores padrão §4.6 que faltam). Unicidade `[tipo_empreendimento, campo]` tratada (409). Indicadores padrão: `resultado_final`(piso), `margem_bruta`, `margem_liquida`, `roi`, `custo_obras_vgv`(teto); `eficiencia_aproveitamento` só Loteamento.
- **`backend/rotas/config.ts`** — `GET /config` expõe os 6 parâmetros da app (§6.5) via `req.parametros.obter` para o frontend pré-preencher defaults.
- **`backend/rotas/nucleo.ts`** — proxy `GET /nucleo/glebas|lotes|imoveis/:id` com **degradação graciosa** (`disponivel: false`). Motivo: este Núcleo **não tem** glebas/lotes (nem rota REST nem `req.nucleo.listar` — confirmado por grep em `nucleo/`; SDK v0.50.3 declara essas entidades como futuras). Frontend cai no modo manual. `permissoes_nucleo` segue vazio (install seguro).
- **Testes:** `benchmarks.test.ts` (3) + `estudos.test.ts` (5) = **8/8 verdes**.
- **Validado (verde):** typecheck ✓ · build ✓ (827→832KB) · test 8/8 ✓ · empacotar ✓.
- ⚠️ **Discrepância da spec:** §2 diz "editor edita benchmarks", mas §6.8 + schema `acesso_externo: restrito` dizem admin-only. Segui **admin-only** (aprovador). Revisar com o autor se necessário.

---

## Estado anterior: Etapa 2 — ✅ CONCLUÍDA

### Feito (Etapa 2 — permissão por estudo + rotas customizadas)
- **`backend/permissoes-estudo.ts`** — 4ª camada (membership) espelhando `permissoes-ciclo.ts` do OKR. `resolverPermissaoEstudo` lê `estudo_membros`; gates `exigirMembro`/`exigirEditor`/`exigirAprovador` (aprovador ⊇ editor ⊇ leitor; admin de app age como aprovador; estudo sem membros → escrita+ assume editor); `garantirMembro` idempotente.
- **`backend/eventos-viabilidade.ts`** — `publicarEvento` (best-effort, chave nua; shell prefixa `app.viabilidade.`), `inscreverMembroEstudo`/`desinscreverMembroEstudo` (inscrição **forte** filtrada por `estudo_id`; editores/aprovadores também seguem `apelo_comercial_concluido`), payload builders batendo exatamente com os `campos` do manifesto §6.9.
- **`backend/identificacao.ts`** — `id_legivel`/`nome_exibicao`/`sequencia` (§6.1). Template `{SIGLA} - {nome} - {UF} - {seq}`; sequência incrementa por `tipo_empreendimento` (conta removidos p/ não reusar); slug sem acentos/espaços.
- **`backend/rotas/estudos.ts`** — `POST /estudos` (cria + criador vira editor + evento `estudo_criado`), `GET /estudos` (filtrado por membership; admin vê tudo; leitor não vê rascunho/arquivado), `GET /estudos/:id` (detalhe + membros + imóveis + flags `_permissao`), `PATCH /estudos/:id` (editor+; travado em aprovado/reprovado/arquivado → só aprovador; `tipo_empreendimento` só em rascunho), `DELETE` (soft delete via `remover`), `POST /:id/duplicar` (copia campos+imóveis, novo id_legivel, evento), `POST /:id/status` (matriz de transição `gateTransicao` + evento `estudo_status_alterado`).
- **`backend/rotas/membros-estudo.ts`** — GET/POST/PATCH função/PATCH remover (editor+; reconcilia inscrições).
- **`backend/rotas/imoveis-estudo.ts`** — GET/POST/DELETE vínculo imóvel↔estudo; **editável só em Rascunho**; consistência tipo (loteamento→1 gleba, incorporação→N lotes).
- **`backend/rotas/estudos.test.ts`** — 5 testes da matriz de transição de status (todos passam).
- **Validado (verde):** `pnpm typecheck` ✓ · `pnpm build` ✓ (backend 812→827KB) · `pnpm test` ✓ (5/5) · `pnpm run empacotar` ✓.
- ⏳ **Verificação em runtime contra o shell fica pendente** — exige o app instalado numa instância UrbiVerso (o teste na interface que o usuário mencionará). Offline validei por typecheck+build+testes+empacotamento.

---

## Estado anterior: Etapa 1 — ✅ CONCLUÍDA

### Feito (Etapa 1 — schema.json + manifesto.json reais)
- **`schema.json` completo** com as 6 tabelas da spec §6.1, todas `acesso_externo: "restrito"`:
  - `estudos` (`soft_delete: true`) — meta/identidade (`id_legivel` único, `nome_exibicao`, `nome`, `tipo_empreendimento`, `uf`, `sequencia`, `nivel_analise`, `status`, `autor_id`), terreno (`origem_terreno` nucleo/manual + `terreno_manual_nome`/`terreno_manual_area`), produto (preços/m², coeficientes, áreas PVT R/NR aberta/fechada, %s da gleba), custos diretos/indiretos com toggles de modo (`infra_modo`, `projetos_modo`, `licenciamento_modo`, `permuta_fisica_modo`), impostos/RET, permutas e overrides de sensibilidade.
  - `estudo_imoveis` (junção N:M, `imovel_nucleo_id` inteiro = ref. lógica; `tipo_imovel` gleba/lote; único `[estudo_id, imovel_nucleo_id]`), `estudo_membros` (funcao leitor/editor/aprovador; único `[estudo_id, usuario_id]`), `benchmarks` (único `[tipo_empreendimento, campo]`), `apelo_comercial` (6 scores + `score_geral` + `resultado` json), `apelo_comercial_documentos` (`arquivo` com mimes PDF/DOCX/XLSX).
- **`manifesto.json` completo**: roles (leitor/editor/aprovador com stickers), `nav` (Estudos, Terrenos), `ia: true`, `telas_config.benchmarks`, `parametros` (§6.5 — impostos/RET/corretagem/marketing/indiretos/prazo arquivamento), `eventos` (§6.9 — `estudo_criado`, `estudo_status_alterado`, `apelo_comercial_concluido`).
- **Validado (verde):** JSON parse ✓ · `pnpm typecheck` ✓ · `pnpm build` ✓ · `pnpm run empacotar` ✓ → `dist/viabilidade-0.1.0.urbiapp.tgz` (schema+manifesto aceitos pelo empacotador).

### Decisões da Etapa 1 (reconciliação com a realidade)
- **Núcleo declarado vazio no MVP:** `dependencias_nucleo: []`, `permissoes_nucleo: {}`. Motivo: o módulo `imoveis`/`gleba`/`lote` da spec §6.6 **não existe** na instância real (só há `empreendimentos` e `unidades`); declarar dependência de módulo inexistente arriscaria travar o registro/instalação do app na interface. **Decisão do usuário:** o app aceita terreno do Núcleo **e** manual; no MVP tudo funciona pelo modo `manual` (nome+área digitados) e o schema já está preparado (`origem_terreno`, `estudo_imoveis.imovel_nucleo_id`) para quando houver conexão real — bastará adicionar dependência + rotas-proxy, **sem migração de schema**. Ver `[[nucleo-imoveis-nao-existe-usar-manual]]`.
- **`permissoes_nucleo` usa string** (`"leitura"`), não array `["ler"]` como na spec — corrigido conforme apps reais (`visualizador`, `fabrica`).
- **Percentuais de input unificados em `decimal(5,2)`** (não `inteiro` como diz §6.1). Motivo: vários defaults da spec são fracionários (imposto 6,73% arredondado p/ 7, projetos 1,6%, incorporação/registro 0,25%, gestão indiretos 1,25%); `inteiro` zeraria/corromperia esses valores. Monetários e áreas em `decimal(12,2)`, scores do apelo em `decimal(3,1)`, conforme spec.
- **`nivel_analise` usa `"avancado"` sem acento** (slug seguro para filtros de API), em vez de `"avançado"`.

---

## Estado anterior: Etapa 0 — ✅ CONCLUÍDA

### Feito
- **Reconhecimento** das docs do shell: `overview`, `banco-de-dados`, `permissoes`, `ui`, `barramento` (eventos), `agentes` (IA/usuários), `documentacao`. Apps modelo lidas: `okr` (membership `ciclo_membros`, status, rotas modulares, web component Lit) e `recrutamento` (bloco `ia` no manifesto).
- **Scaffold** criado na estrutura-alvo do README:
  - `manifesto.json` (placeholder mínimo válido — roles leitor/editor/aprovador), `schema.json` (`{ "tabelas": {} }`)
  - `backend/rotas.ts` (Router vazio + `import '@urbiverso/sdk/express'`), `frontend/index.ts` (`<app-viabilidade>` esqueleto Lit)
  - `package.json` (build canônico esbuild + `@urbiverso/sdk@0.50.3` + `@types/express`/`@types/node`), `tsconfig.json` (Lit decorators), `.npmrc`, `.gitignore`, `pnpm-workspace.yaml`
  - `migracoes/` (vazio — schema.json é o genesis), `docs/spec/estudo-de-viabilidade-spec.md` (spec movida), `docs/viabilidade/` (docs do app na Etapa 7)
  - `.github/workflows/release.yml` (adaptado para repo de app única, tag `viabilidade-v<x.y.z>_<sha8>`)
- **Ambiente resolvido e toolchain validado (tudo verde):**
  - `pnpm` 11.11 instalado (`npm i -g pnpm`); PAT `read:packages` em `~/.npmrc` → `@urbiverso/sdk@0.50.3` resolve.
  - `pnpm install` ✓ · `pnpm run typecheck` (`tsc --noEmit`) ✓ · `pnpm build` (esbuild) ✓ → `frontend/index.js` (17KB) + `backend/rotas.js` (812KB, self-contained).
  - `pnpm exec urbi-empacotar` ✓ → `dist/viabilidade-0.1.0.urbiapp.tgz` + `.sha256` (scaffold aceito pelo empacotador).

### ⚙️ Notas de ambiente (importante para próximas sessões)
- **`onlyBuiltDependencies` do pnpm 11 mora no `pnpm-workspace.yaml`** (o campo `pnpm` do `package.json` foi ignorado). Usei `allowBuilds: { esbuild: true }` (pnpm 11) + `onlyBuiltDependencies: [esbuild]` (pnpm 10/CI) para o esbuild baixar o binário nativo.
- **`urbi-empacotar` no Windows: rodar pelo PowerShell, não pelo Git Bash.** O GNU tar 1.35 do Git Bash trata `C:\...` como host remoto e quebra (`Cannot connect to C:`); o PowerShell resolve `tar` para o **bsdtar** do System32, que funciona. Na CI (Linux) não há problema.
- PAT do GitHub foi exposto no chat — **usuário deve rotacioná-lo** após concluir.

---

## Descobertas importantes (reconciliar nas próximas etapas)

- **Núcleo diverge da spec/plano.** O plano assume supertipo `imoveis` (subtipos `gleba`/`lote`/`unidade`), campo `area`, relação `lote→parcelamento`, leitura via permissão `imoveis:["ler"]`. Mas em `urbiverso/nucleo/backend/src/rotas/` **não existe** rota `imoveis`/`gleba`/`lote` — há `empreendimentos`, `unidades`, `pessoas`, `entidades`, `perfis-sociais`, `tarefas`, `tipos-tarefa`. E `nucleo/docs` está **vazio** (não há `nucleo.md`). → **Antes das Etapas 2/3, ler `nucleo/backend/src/rotas/*.ts` e validar o contrato real contra a instância dev.** Risco #2 do plano confirmado.
- **Já existe um protótipo `apps/analise_viabilidade` no monorepo** (v0.1.0): usa tabela própria `terrenos` (não consome o Núcleo, `dependencias_nucleo: []`), com `estudos`, `cenarios`, `benchmarks`, workflow rascunho→pendente→aprovado/rejeitado e ~30 campos `res_*` de proforma no schema. É uma **referência de fórmulas/campos de proforma** muito útil para as Etapas 5/6, embora o desenho-alvo (membership por estudo, consumo do Núcleo, IA de apelo comercial) seja diferente/mais amplo.
- **Permissão por estudo** (Leitor/Editor/Aprovador por estudo) deve espelhar `ciclo_membros`/`permissoes-ciclo.ts` do `okr` (Etapa 2).

---

## Demonstração estática (GitHub Pages)
- **`index.html`** (raiz) + **`demo/demo.ts`→`demo/demo.js`** (bundle versionado) + **`demo/mock.ts`** (mock de `window.urbiVerso` com backend fake em memória: estudos/membros/imóveis/benchmarks seed, roteamento por hash, toasts). Reusa os componentes reais do frontend.
- **`.nojekyll`** na raiz; script `pnpm run build:demo` (esbuild bundla lit inline, self-contained).
- Permite navegar todo o frontend sem shell/backend. Habilitar Pages: Settings → Pages → Deploy from branch → `main` / root.
- ⚠️ Não substitui teste real: dados fictícios, sem cálculo de Proforma (Etapas 5/6), sem `urbi-*` reais.

## Próximos passos
- **Spec anotada como documento vivo:** `docs/spec/estudo-de-viabilidade-spec.md` ganhou a seção **“0. Status de Implementação (MVP v0.1.0)”** (cobertura por seção, decisões/ajustes de rota, pendências de ambiente) e o **backlog técnico** foi consolidado no §8. Base para encadear as próximas versões.
- **MVP completo (Etapas 0–7).** O app empacota e roda (backend + frontend + docs). Falta apenas **teste em runtime numa instância UrbiVerso real** — nada foi exercitado contra o shell; validação offline foi typecheck + build + 15 testes de unidade + empacotamento + demo estático no Pages.
- Ao instalar numa instância: validar fluxo ponta a ponta (criar/membros/status/proforma/benchmarks/IA), habilitar o framework de IA para a app (slot), e ligar o arquivamento a uma rotina/agendador.
- Considerar bump de versão (`0.1.0` → release) e rotação do PAT exposto na Etapa 0.

## Pendências de etapas anteriores (rastreadas)
- **Arquivamento automático 30 dias (§3)** — regra de backend não implementada; exige contrato de agendamento do shell (`req.eventos.agendar`/rotina). Fazer na Etapa 7.
- **Filtro Núcleo** (excluir Fazenda Paranoazinho / lotes em parcelamento) — bloqueado (Núcleo desta instância sem glebas/lotes). Ver [[nucleo-imoveis-nao-existe-usar-manual]].

### Descoberta (Etapa 2) — glebas/lotes existem no Núcleo via `req.nucleo`
Os tipos do SDK (`node_modules/@urbiverso/sdk/dist/express.d.ts`, `type EntidadeBatch`) listam `glebas`, `lotes`, `parcelamentos`, `unidades` como entidades do Núcleo acessíveis por `req.nucleo` (`batch`, `chamarSubrecurso`, `buscarPorChave`). Ou seja: **glebas/lotes existem** como entidades — só não há supertipo `imoveis` nem rota REST dedicada em `nucleo/backend/src/rotas/`. Isso **refina** (não invalida) a decisão da Etapa 1: MVP segue manual; a integração "Buscar terreno" usará `req.nucleo` e `permissoes_nucleo: { glebas: "leitura", lotes: "leitura" }`. Ver `[[nucleo-imoveis-nao-existe-usar-manual]]`.

## Pendências v2 (fora do MVP)
- Nível "Avançado" do estudo (dimensão temporal). MVP é só "Preliminar".
- Layout definitivo dos relatórios PDF/Excel (referência visual do autor ainda não fornecida).
