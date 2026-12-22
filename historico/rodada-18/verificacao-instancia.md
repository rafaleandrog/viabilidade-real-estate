# Rodada 18 — o que conferir na instância de teste

Só o que não se mede fora da instância: o chrome dela, os temas, o teclado do celular, o banco real,
a IA e as notificações. Faça logado, no computador e num celular. Anote a tela, a largura e o tema de
qualquer item que falhar.

## 0. Antes

1. Publique a release (Actions → release → Run workflow) e atualize o app na instância de teste.
2. Em **Admin → Apps → viabilidade**, confira a versão de schema **0.1.43** ou maior.
   - Esperado: atualização concluída sem erro. A versão 0.1.43 traz a migração 044, que acrescenta a
     coluna `preco_m2` às coletas de mercado e não transforma dado.

## 1. Chrome da instância e temas

1. Abra o app pelo menu da instância.
   - Esperado: Painel com as abas **Estudos**, **Terrenos**, **Benchmark**, **Curvas** e **Regiões
     monitoradas**, sem barra de rolagem dupla e sem conteúdo sob o menu da instância.
2. Abra um estudo Avançado e percorra a barra de etapas.
   - Esperado: nome, status e botões do cabeçalho inteiros; a etapa ativa marcada.
3. Troque o tema da instância (todos os que ela oferecer) e repita no Resumo, em Custos, em Funding e
   em Análise de mercado.
   - Esperado: texto legível em cartões, selos, gráficos e medidores; nenhum bloco preso numa cor do
     tema anterior.
4. Exporte um PDF (botão **Exportar** do cabeçalho) num tema escuro.
   - Esperado: documento em tema claro.

## 2. Painel "Resultado ao vivo"

1. Num estudo Avançado, abra **Custos** no computador.
   - Esperado: coluna **Resultado ao vivo** à direita, com controle para recolher.
2. Recolha, mude para **Viabilidade** e volte; depois expanda.
   - Esperado: a coluna recolhe e expande, o centro ocupa o espaço, e os números mudam depois de
     salvar um custo.
3. No celular, abra a mesma página.
   - Esperado: abas "Menu · Custos · Resultado ao vivo". "Menu" abrir vazia é conhecido (pedido P3).

## 3. Cartões, listas e controles com o shell de verdade

1. **Viabilidade → Receitas.** Esperado: o primeiro grupo nasce aberto; clicar dentro dele não o
   fecha; um seletor aberto fecha ao clicar fora.
2. **Resultados → Proforma.** Feche o gráfico "Fluxo de caixa mensal", saia e volte.
   - Esperado: os gráficos nascem abertos na primeira vez, e o fechado continua fechado.
3. **Funding.** Abra uma linha por clique e por teclado (Enter e Espaço); use o liga/desliga do
   Financiamento à produção.
   - Esperado: o detalhe abre na própria linha; o liga/desliga não abre nem fecha a linha.
4. **Cenários.** Arraste os três controles.
   - Esperado: os indicadores acompanham; **Zerar** volta a zero.

## 4. Teclado virtual (celular)

1. Em **Premissas → Custos** (Preliminar), toque num campo do fim da tela.
2. Na janela **Criar estudo** e na janela de uma operação de Funding, preencha o último campo.
   - Esperado nos dois: o campo fica visível acima do teclado, os botões da janela são alcançáveis e a
     tela não fica deslocada depois de fechar o teclado.

## 5. "Criar estudo" a partir de um terreno

1. **Painel → Terrenos**, clique num lote.
   - Esperado: detalhe à direita (no celular, abaixo, com a tela rolando até ele).
2. No detalhe, clique em **Criar estudo**.
   - Esperado: janela com o terreno e a origem já definidos e o tipo travado (lote → Incorporação;
     gleba → Loteamento).
3. Crie o estudo e volte ao terreno.
   - Esperado: o estudo abre com o terreno vinculado e a área dele, e aparece em **Estudos neste
     terreno**.

## 6. Apelo comercial e notificação

Precisa da IA habilitada para o app.

1. Num estudo com um membro `editor` que receba notificações: **Análise de mercado → Fontes do apelo →
   Adicionar fonte**, escreva um texto e clique em **Anexar texto**.
2. Em **Apelo comercial**, clique em **Recalcular**.
   - Esperado: **Nota geral** de 0 a 100 no medidor e uma nota por fator.
3. Abra as notificações do membro.
   - Esperado: "Análise de mercado do imóvel concluída para <estudo> — Score (0 a 100): <nota>", com a
     mesma nota da tela, e o clique abre o estudo.

## 7. Coleta de mercado e preço por m²

**Hoje a coleta não grava preço, e isso não é defeito da instalação:** os parâmetros da fonte de busca
(`mercado_busca_url` e `mercado_busca_chave`) não estão no manifesto, então a rotina diária termina em
"sem fonte externa" sem gravar item. O botão **Coletar agora** usa a mesma fonte.

1. Em **Painel → Regiões monitoradas**, depois de a rotina diária rodar, veja o cartão de uma região
   ativa.
   - Esperado: selo **sem fonte externa** e a mensagem "Sem fonte de busca configurada". Sem coletas
     recentes, **Itens coletados em 30 dias** mostra `0` (ou `—` se a contagem falhar) e não há curva.
2. Num estudo, em **Análise de mercado**, escolha essa região em **Região monitorada**.
   - Esperado: "Faixa de preço da região: amostra insuficiente." e nenhum erro de leitura.
3. No cartão **Coletado sobre a região**, clique em **Coletar agora**.
   - Esperado hoje: aviso de erro "Sem fonte de busca configurada…" e, no alto do cartão, a data e a
     hora da última coleta com essa mesma mensagem.
4. Em **Regiões monitoradas**, desmarque **Ativa (entra na coleta diária)** na região e reabra o
   estudo em **Análise de mercado**.
   - Esperado: o botão **Coletar agora** some e aparece "A coleta desta região está desligada pelo
     administrador.". Marque a caixa de novo ao terminar.

**Só dá para conferir depois que houver fonte de busca:** em **Regiões monitoradas**, o KPI
**Itens coletados em 30 dias** (esperado: a soma dos itens que **Ver coletas** lista nos últimos 30 dias, o
de hoje incluído — a lista para em 50 por região, então a comparação só vale abaixo disso) e, no cartão de uma região com itens em dois ou mais dias, a curva **Itens por dia,
30 dias** (dia sem item não aparece como zero); a coluna `preco_m2` sendo gravada no banco
real, a faixa (menor e maior preço) e o medidor com três ou mais itens. Confira também uma coleta
real pelo **Coletar agora**: os itens entram na lista e o tempo da chamada cabe no limite do proxy da
instância (pode levar minutos; se a tela der erro de tempo esgotado, recarregue e veja se os itens
entraram). O passo 2 acima mostra que a rota responde; não prova que a coluna foi criada. Declarar a fonte de busca é trabalho à parte.
