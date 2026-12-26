---
titulo: Apelo Comercial (IA)
descricao: A avaliação qualitativa do imóvel por IA no estudo Preliminar — seis fatores com nota de 0 a 100 a partir dos documentos e do texto anexados ao estudo, um score geral e um relatório.
---
<!-- Siga o framework de documentação (docs/shell/documentacao.md) ao editar este arquivo -->

# Apelo Comercial (IA)

> O que as fórmulas não capturam: localização, infraestrutura, vetor de crescimento, concorrência, demanda e segurança jurídica, avaliados pela IA sobre as fontes que você anexa.

## O que é

O Apelo Comercial usa o framework de IA do UrbiVerso para pontuar o ativo em seis fatores
qualitativos, a partir de documentos e texto anexados ao estudo. Nenhum dos dois níveis
tem página própria dele: nos estudos **Preliminar** (aba **Análise de Mercado**) e **Avançado**, o
essencial dele mora dentro da página **Análise de mercado** (ver [Análise de Mercado](analise-mercado)), nos cards **Apelo
comercial** (a nota geral e a de cada fator, com **Recalcular**) e **Fontes do apelo** (as fontes
anexadas, com **Adicionar fonte**). As duas telas usam as mesmas rotas e as mesmas tabelas, e o que
uma grava a outra lê. As fontes anexadas também aparecem no Data room, só para leitura.

## Para usuários

1. No card **Fontes do apelo**, clique em **Adicionar fonte** e escolha o **Tipo de fonte**
   (Anúncios, População, Mercado ou Outro). Um **Arquivo** (PDF, Word, Excel) é anexado assim que
   escolhido; um **Texto adicional** (a população do município ou do bairro, por exemplo) entra por
   **Anexar texto**. Na lista, PDF tem **Abrir**, em outra aba, e Word e Excel têm **Baixar**; cada fonte pode ser removida ali.
   Se a leitura do apelo falhar ao abrir a página, os dois cards dizem que não foi possível ler e oferecem
   **Tentar de novo**; se falhar depois, o que já estava na tela fica, com o aviso e o mesmo botão.
2. No card **Apelo comercial**, clique em **Recalcular** (desabilitado enquanto não há fonte). O
   servidor extrai o conteúdo dos arquivos, monta o prompt e consulta o modelo com um esquema de
   resposta estruturado. Se algum arquivo não puder ser lido, a análise termina e o aviso diz qual.
3. O mesmo card mostra a **Nota geral** no medidor e a nota de cada fator. O relatório e as
   justificativas não aparecem na tela: no Preliminar, saem no [Dossiê do projeto](exportacao). O
   evento `apelo_comercial_concluido` é publicado, e os editores e aprovadores do estudo o recebem
   (os leitores são inscritos só nas mudanças de status). A notificação traz o score de 0 a 100, a
   mesma escala da tela.
4. Se a IA não devolver **nenhuma** nota utilizável, a análise não é dada como concluída: aparece a
   mensagem "A IA não devolveu notas utilizáveis; tente de novo", o resultado anterior continua na
   tela e nenhum evento é publicado. Basta recalcular.

**Contexto do empreendimento.** Antes das fontes, o prompt inclui um bloco com a localidade, o
tipo de empreendimento, o número de unidades, a área média por unidade e o preço de venda
praticado, para o modelo dimensionar o que avalia. A localidade é a região monitorada vinculada ao
estudo; sem vínculo, a localização do terreno e, na falta dela, a UF. Unidades, área média e preço vêm do catálogo efetivo de
Produtos (com a área média derivada da base do %: a ALV no Loteamento, as áreas privativas fechadas na Incorporação), pela mesma agregação que a Proforma usa para o VGV (área média ponderada por unidades,
preço por m² ponderado pela área); estudo sem catálogo efetivo omite as três linhas do prompt em
vez de mandar zero.

**Os seis fatores**, cada um com quatro perguntas-guia: **Localização**, **Infraestrutura no
Entorno**, **Vetor de Crescimento**, **Concorrência**, **Demanda Estrutural** e **Segurança
Jurídica e Regulatória**. A IA dá nota de 1 a 5 por pergunta (5 é o mais favorável), com
justificativa; sem dado suficiente a nota fica nula. A avaliação é comparativa e contextual, sem
critério numérico rígido.

**Scores.** O score de cada fator é a média das quatro notas; o **Score geral** é a média de todas
as notas válidas. A tela e o [Dossiê do projeto](exportacao) mostram essas notas **de 0 a 100**, em
número inteiro: `(nota − 1) × 25`, ou seja, 1 aparece como 0, 3 como 50 e 5 como 100. Nota ausente ou
fora de 1 a 5 aparece como `—`. No medidor, a
nota até 38 fica na faixa vermelha, até 63 na de alerta e acima disso na verde; o fator com nota
abaixo de 63 aparece em alerta. Um texto escrito pela IA (justificativa ou relatório) pode citar a
nota na escala dela, de 1 a 5. O relatório traz vantagens, desvantagens, ganhos e riscos de prosseguir.

**Limites.** Só o que for anexado entra: a IA não navega na web nem abre URLs. O framework de IA
precisa estar habilitado para o app na instância; caso contrário a análise responde
`IA_INDISPONIVEL`.

## Instruções para não humanos

| Rota | O que faz |
|---|---|
| `GET /estudos/:id/apelo-comercial` | o resultado, os documentos anexados (cada um com `url`, o endereço temporário do arquivo, e `url_falhou`, verdadeiro quando ele existe mas o endereço não saiu nesta leitura) e a lista de fatores |
| `POST /estudos/:id/apelo-comercial/documentos` · `PATCH …/documentos/:docId/remover` | anexa e remove fontes |
| `POST /estudos/:id/apelo-comercial` | dispara a IA; `422 IA_INDISPONIVEL` sem o framework; `503 IA_INDISPONIVEL` sem modelo configurado, `413 IA_MATERIAL_GRANDE` e `502 IA_FALHOU` quando a chamada à IA falha; `422 IA_SEM_NOTAS` quando a resposta não traz nenhuma nota válida (nada é gravado, nenhum evento) |

Escrever exige a função de `editor` no estudo; em estudo Aprovado, Reprovado ou Arquivado, anexar e remover fontes exige a de `aprovador`. O resultado fica em `apelo_comercial` (`resultado`
JSON, `score_localizacao`, `score_infraestrutura`, `score_vetor_crescimento`, `score_concorrencia`,
`score_demanda`, `score_seguranca_juridica`, `score_geral`); as fontes, em
`apelo_comercial_documentos`. Dentro de `resultado`, `fatores` e `relatorio` são a resposta já
normalizada, e `bruto` é a resposta da IA como veio, para comparar as duas. Todas as notas gravadas e
as devolvidas pela API estão **de 1 a 5**; a conversão para 0 a 100 é só de exibição.

Cada fator tem uma chave fixa (`localizacao`, `infraestrutura`, `vetor_crescimento`,
`concorrencia`, `demanda`, `seguranca_juridica`), informada à IA no prompt e no esquema de
resposta. A resposta é casada com os seis fatores pela chave exata; se ela não bater, pela chave ou
pelo nome sem acento, maiúsculas e pontuação ("Infraestrutura no Entorno" casa com
`infraestrutura`); e, só quando vierem exatamente seis fatores sem nenhum casado, pela posição. Nota
fora de 1 a 5, ou que não seja número, conta como ausente. O evento
`apelo_comercial_concluido` leva o `score_geral` calculado, na escala gravada (1 a 5), e o
`nota_geral`, o mesmo score de 0 a 100, que é o que o texto da notificação usa (nota fora de 1 a 5
vai como "—"). Nunca um zero no lugar de score ausente.

## Veja também

- [Análise de Mercado](analise-mercado) · [Estudo Preliminar](preliminar) · [Estudo Avançado](avancado)
- [Modelo de Dados](modelo-de-dados) · [Permissões e ciclo de vida](permissoes)
