# Rodada 18 — interface em padrão único

> Registro datado, escrito no PR de fechamento em 2026-12-22. Fontes: a guarda-chuva #1080 com os
> comentários, as sub-issues, os PRs 1101 a 1140 e a `main`. O estado corrente está no
> `PROGRESSO.md` e na linha da Rodada 18 do `CLAUDE.md`.

## Pedido do dono

Dar a todas as telas o mesmo desenho, a "Proposta — padrão único (definitivo)" que ele aprovou num
mock-up de 13 telas (`proposta/`), só com os primitivos da plataforma e sem mudar número. As
decisões D1 a D16 estão no corpo da #1080 e as posteriores, nos comentários dela.

## Fases e PRs

| Fase | Issue | PR | Entrega |
|---|---|---|---|
| 0 | #1081 | 1101 | protótipo das telas com os primitivos reais e a tabela de fidelidade |
| 1 | #1082 | 1102, 1103, 1106, 1107 | espelho dos primitivos novos, smoke em desktop e nos dois temas, números de referência, guard de props |
| 2 | #1083 | 1104 | módulo puro do que falta em cada etapa |
| 3 | #1084 | 1105 | estado compartilhado do estudo e indicadores do painel ao vivo |
| 4 | #1085 | 1108 | barra de etapas em todas as páginas e cabeçalho novo |
| 5 | #1086 | 1109 | painel "Resultado ao vivo" recolhível |
| 6 | #1087 | 1110 | Resumo |
| 7 | #1088 | 1113 | Empreendimento |
| 8 | #1089 | 1112 | Custos: consolidado do grupo |
| 9 | #1090 | 1111 | Viabilidade: leitura da absorção e do pagamento |
| 9b | #1098 | 1116 | Funding em página única |
| 10 | #1091 | 1114 | Resultados: gráficos recolhíveis |
| 11 | #1092 | 1115 | Cenários |
| 12 | #1093 | 1117 | Análise de mercado com o Apelo dentro |
| 13 | #1094 | 1118 | Painel: Estudos com busca |
| 14 | #1095 | 1127, 1128, 1130, 1132 | Painel: Terrenos, Benchmark, Curvas e Regiões monitoradas |
| 15 | #1096 | 1122 | Preliminar com a mesma casca |
| 16 | #1097 | 1138, 1139 e o de fechamento | guias e pedidos à plataforma, CSS sem uso, conferência final e registro |

Issues que nasceram no meio e entraram na rodada:

| Issue | PR | Assunto |
|---|---|---|
| #1119 | 1126, 1129 | nota do Apelo de 0 a 100; nota fora de 1 a 5 vira traço |
| #1120 | 1135 | botão "Coletar agora" |
| #1121 | 1133 | preço por m² na coleta e faixa no medidor |
| #1123 | 1125 | rótulo único "Criar estudo" |
| #1124 | — | VGV de Custos: o dono manteve o potencial, sem mudança de código |
| #1131 | 1134 | notificação com a nota de 0 a 100 |
| #1136 | 1137, 1140 | coletas em 30 dias e curva por região |

## Conferência final

- **Telas**: `final/LEIA.md`. Nenhuma diferença por defeito criada pela rodada ficou aberta. A
  conferência achou defeitos pequenos, consertados no PR de fechamento, e um anterior à rodada, que
  virou a issue #1141 (eixo em reais cheios cortado).
- **Smoke**: 43 rotas em 1360, 900, 390 e 360 px, escuro e claro, 344 medições, nenhum conteúdo
  cortado. A 43ª rota, a janela de operação do Funding, entrou neste PR.
- **Números**: `scripts/conferir-estudo.ts` **não foi executado**. Ele precisa de um token da
  instância que não existe no ambiente; fica para o dono. O que se mediu aqui: o script e tudo o
  que ele importa, 16 arquivos com o motor inteiro, são idênticos byte a byte aos do commit
  `4fe6fdf6`, que gerou a referência (`base/conferencia.txt`), salvo comentários no próprio script.
  Isso prova que o motor não mudou. Não prova que o estudo 82 continua com os mesmos dados.
- **CSS sem uso**: PR 1139. Os dois arquivos que ele deixou de fora, `tela-analise-mercado.ts` e
  `mercado-leitura.ts`, não têm nenhuma regra própria (contagem de blocos `css` igual a zero nos
  dois).

## O que as revisões acharam

Contado pela API nos 33 PRs mergeados entre 1101 e 1140:

- **App do Codex**: um P1 e doze P2 em linha, nos PRs 1105, 1115, 1117, 1122, 1128, 1133 e 1135.
  Quase todos são de estado e ordem: o contexto não relia custos quando o cronograma mudava, as
  seções do Preliminar dividiam a mesma chave de recolhimento, duas gravações seguidas se
  atropelavam no Benchmark. Não há resposta dele nos PRs 1108 a 1113; no 1111 está escrito que o
  dono o dispensou.
- **Kimi**: 58 rodadas atestadas. **Nativo**: 20, declaradas, nas sessões em que a instalação do
  Kimi foi negada ou ele não estava presente. **Codex** como motor da rodada: 3.
- Bloqueantes registrados em rodada: PRs 1101, 1102, 1103, 1104, 1105, 1106, 1111, 1128, 1133 e
  1135, todos zerados antes do merge.

## Desvios do plano

- A fase 14 saiu em quatro PRs, uma aba por PR, em vez de um.
- A fila era serial. A partir de 2026-12-22 o dono autorizou quatro sessões em paralelo.
- A rodada parou duas vezes por ordem do dono, depois da fase 6 e depois da fase 15, e foi retomada
  por outra coordenadora com o roteiro escrito na #1080.
- Dois merges foram feitos antes de um ajuste de rótulo e consertados por PR de seguimento: 1129 e 1140.
- O item de interface no Estado da Arte não foi proposto: não há aprovação do dono registrada na #1080.

## Fica para o dono

1. Rodar `scripts/conferir-estudo.ts 82` na instância de homologação e comparar com
   `base/conferencia.txt`.
2. Publicar a release, instalar na instância de teste e seguir `verificacao-instancia.md`.
3. Levar `pedidos-plataforma.md` à plataforma.
4. Responder a #1141: os quatro gráficos passam a R$ milhões, como Cenários?
5. Dizer se o Avançado deve ter CSV e PDF só da Proforma, como no mock-up. Hoje não tem.
