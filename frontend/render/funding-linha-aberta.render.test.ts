// Render da linha aberta do Funding: abrir e fechar (uma por vez), o detalhe, os
// controles que não recolhem a linha, leitor, Nova operação, excluir e os dois
// estados vazios. Ver o topo de `casos/funding-linha-aberta.ts`.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { verificarRender } from '../../scripts/render-check.mjs';
import { contar, declaracoesOciosas, naoDeclaradas, motivoParaPular, relato } from './apoio.js';

const pular = await motivoParaPular();

test('Funding: a linha abre o detalhe ali mesmo, uma por vez, e os controles dela não a recolhem', { skip: pular ?? false }, async () => {
  const a = await verificarRender({ caso: 'funding-linha-aberta', larguras: [900] });

  assert.equal(a.montagem?.assentou, true, 'o Lit não assentou antes da medição' + relato(a));
  assert.deepEqual(a.erroConsole, [], 'a página lançou erro durante a montagem' + relato(a));
  assert.equal(contar(a, 'transbordoDeCaixa'), 0, 'alguma caixa filha ultrapassou o pai' + relato(a));
  assert.deepEqual(naoDeclaradas(a), [], 'prop que o stub não reproduz, em uso e não declarada' + relato(a));
  assert.deepEqual(declaracoesOciosas(a), [], 'declaração ociosa em aceitaNaoReproduzido' + relato(a));

  const x = a.extra?.['900'] as any;
  assert.ok(x, 'o caso não devolveu a medida extra — `medir()` não rodou' + relato(a));

  // Quem edita: Subir, Descer, Excluir e Editar dentro do detalhe — que é
  // leitura: nenhum campo editável e nenhum Salvar (a edição é pela janela).
  assert.deepEqual(x.editor, { subir: 1, descer: 1, excluir: 1, editar: 1, salvar: 0, campos: 0 });
  // O resumo da operação (os quatro KPIs do cartão de antes) e o gráfico vêm no detalhe.
  assert.deepEqual(x.conteudo, { resumoKpis: 4, grafico: true });
  // `itemAtivo` marca só a linha aberta (é o `aria-current` que a lista anuncia).
  assert.deepEqual(x.ativos, [true, false, false], 'a lista não marcou só a linha aberta');

  assert.deepEqual(x.antes, [], 'uma linha nasceu aberta');
  assert.deepEqual(x.abriu, ['1'], 'o clique na linha não abriu o detalhe');
  assert.deepEqual(x.trocou, ['3'], 'abrir a segunda linha deveria fechar a primeira (uma por vez)');
  assert.deepEqual(x.fechou, [], 'o mesmo clique deveria fechar a linha');
  assert.deepEqual(x.fantasma, [], 'operação aberta inexistente deixou uma linha aberta');

  assert.equal(x.cliquesNoToggle, 0, 'o clique no liga/desliga chegou ao item e abriu a linha');
  assert.equal(x.cliquesNoDetalhe, 0, 'o clique num controle do detalhe chegou ao item e recolheria a linha');
  assert.equal(x.cliquesNoDetalheFap, 0, 'o clique no detalhe do Financiamento à produção chegou ao item e recolheria a linha no meio da edição');
  assert.equal(x.cliquesNoNome, 1, 'o clique no nome da linha não chega ao item');
  assert.deepEqual(x.lista0, { clicavel: true, separador: true }, 'a lista não é clicável (o teclado depende disso)');

  assert.deepEqual(x.mover, { antes: ['1', '5'], depois: ['5', '1'], primeiraLinha: '5', antesDoPrimeiro: true },
    'mover pelos botões não recalculou a sequência "antes → depois" na ordem nova');

  assert.deepEqual(x.leitorLista, { novaOperacao: false, linhas: 3 }, 'leitor: sem Nova operação, com as linhas');
  assert.equal(x.leitorDetalhe.aberta, true, 'leitor não abre o detalhe');
  assert.equal(x.leitorDetalhe.botoes, 0, 'leitor vê Editar, Excluir ou setas');
  assert.ok(x.leitorDetalhe.painel >= 6, 'leitor não vê o painel do investidor');

  assert.equal(x.msgLigado, 'Nenhuma operação além do Financiamento à produção.');
  assert.equal(x.msgDesligado, 'Nenhuma operação de funding. O Fluxo de Caixa é igual ao Livre.');

  assert.deepEqual(x.janela, {
    aberta: true, titulo: 'Nova operação',
    tipos: ['Dívida / Capital de giro', 'Equity', 'Antecipação de recebíveis'],
    escritas: 0,
  }, '"Nova operação" não abriu a janela, ou gravou antes de "Criar operação"');
  // Os padrões de hoje (`_adicionar`) para a dívida.
  assert.equal(x.aposCriar.corpo?.tipo, 'divida');
  assert.equal(x.aposCriar.corpo?.taxa_anual, 12);
  assert.equal(x.aposCriar.corpo?.periodo_amortizacao_meses, 36);
  assert.equal(x.aposCriar.corpo?.periodo_carencia_meses, 12);
  assert.equal(x.aposCriar.janelaFechada, true, 'a janela não fechou');
  assert.deepEqual(x.aposCriar.linhaAberta, ['99'], 'a operação criada não abriu na linha dela');

  assert.match(String(x.aposRemover.removido), /\/funding\/99\/remover$/);
  assert.deepEqual(x.aposRemover.linhaAberta, [], 'excluir a operação aberta deixou uma linha aberta');
  assert.deepEqual(x.aposRemover.ids, ['1', '2']);
});
