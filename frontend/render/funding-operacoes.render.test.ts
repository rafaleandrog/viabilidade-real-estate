// Render da operação escolhida na tabela do Funding: escolher por clique e pelo
// botão do nome, o cartão, Subir e Descer, excluir, leitor e Nova operação. Ver
// o topo de `casos/funding-operacoes.ts`.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { verificarRender } from '../../scripts/render-check.mjs';
import { contar, declaracoesOciosas, naoDeclaradas, motivoParaPular, relato } from './apoio.js';

const pular = await motivoParaPular();

test('Funding: clicar numa linha a destaca e mostra o cartão dela embaixo', { skip: pular ?? false }, async () => {
  const a = await verificarRender({ caso: 'funding-operacoes', larguras: [900] });

  assert.equal(a.montagem?.assentou, true, 'o Lit não assentou antes da medição' + relato(a));
  assert.deepEqual(a.erroConsole, [], 'a página lançou erro durante a montagem' + relato(a));
  assert.equal(contar(a, 'transbordoDeCaixa'), 0, 'alguma caixa filha ultrapassou o pai' + relato(a));
  assert.deepEqual(naoDeclaradas(a), [], 'prop que o stub não reproduz, em uso e não declarada' + relato(a));
  assert.deepEqual(declaracoesOciosas(a), [], 'declaração ociosa em aceitaNaoReproduzido' + relato(a));

  const x = a.extra?.['900'] as any;
  assert.ok(x, 'o caso não devolveu a medida extra — `medir()` não rodou' + relato(a));

  // O cartão é leitura (a edição é pela janela), com os quatro botões de quem edita.
  assert.deepEqual(x.editor, {
    botoes: ['Subir', 'Descer', 'Excluir', 'Editar'], campos: 0, resumoKpis: 4, grafico: true, abaixo: true, marcadas: ['1'],
  });

  assert.deepEqual(x.inicio, { escolhida: [], dica: true }, 'uma operação nasceu escolhida');
  const nomes: Record<string, string> = { 1: 'Capital de giro', 2: 'Financiamento à produção', 3: 'Investidor', 4: 'Cessão' };
  assert.deepEqual(x.passos, ['1', '4', '3', '2'].map((id) => {
    const uma = [[id], [id], nomes[id]];
    return { porNome: uma, porLinha: uma };
  }), 'cada linha tinha de trocar o cartão, pelo botão do nome e pelo clique na linha, uma por vez');
  assert.deepEqual(x.resumos, {
    1: { termos: [], pares: 2 }, 2: { termos: [], pares: 0 }, 3: { termos: ['Quando recebe', 'Retorno total'], pares: 2 }, 4: { termos: ['Valor antecipado'], pares: 2 },
  }, 'o resumo do cartão perdeu um termo, repetiu um do contrato ou deixou de mostrar o antes → depois');
  assert.deepEqual(x.cartaoFap, {
    botoes: ['Abrir Financiamento à produção'], kpis: ['Principal máximo previsto', 'Taxa', '1ª liberação'],
  });
  assert.deepEqual(x.repetido, ['2'], 'clicar na escolhida fechou o cartão');
  assert.deepEqual(x.fantasma, { escolhida: [], dica: true }, 'operação que não existe deixou um cartão');

  assert.deepEqual(x.mover, {
    antes: { ids: ['1', '5'], passos: ['1', '5'], escolhida: ['5'], marcadas: ['5'], desabilitados: ['Descer'] },
    subir: { ids: ['5', '1'], passos: ['5', '1'], escolhida: ['5'], marcadas: ['5'], desabilitados: ['Subir'], focados: ['descer'], antesDoPrimeiro: true },
    descer: { ids: ['1', '5'], passos: ['1', '5'], escolhida: ['5'], marcadas: ['5'], desabilitados: ['Descer'], focados: ['subir'], antesDoPrimeiro: true },
  }, 'mover tinha de trocar a ordem, recalcular a sequência e manter a escolha');

  assert.deepEqual(x.leitorTabela, { novaOperacao: false, linhas: 3 }, 'leitor: sem Nova operação, com as linhas');
  assert.deepEqual(x.leitorCartao, { escolhida: ['1'], botoes: 0, painel: 8 }, 'leitor: o cartão, sem Editar, Excluir nem setas');

  assert.equal(x.msgLigado, null, 'com o Financiamento à produção ligado há linha, e a tela não diz que está vazia');
  assert.deepEqual(x.linhasLigado, ['2']);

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
  assert.deepEqual(x.aposCriar.escolhida, ['99'], 'a operação criada não ficou escolhida');

  assert.match(String(x.aposRemover.removido), /\/funding\/99\/remover$/);
  assert.deepEqual(x.aposRemover.escolhida, [], 'excluir a escolhida deixou o cartão dela');
  assert.deepEqual(x.aposRemover.ids, ['1']);
});
