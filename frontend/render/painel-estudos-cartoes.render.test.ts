// Render dos cartões da tela de Estudos: alinhamento das colunas, nome longo, menu,
// clique e total do filtro. Ver `casos/painel-estudos-cartoes.ts`.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { verificarRender } from '../../scripts/render-check.mjs';
import { declaracoesOciosas, motivoParaPular, naoDeclaradas, relato } from './apoio.js';

const pular = await motivoParaPular();
const LARGURAS = [1360, 900, 390];

test('tela de Estudos: cartões alinhados, menu, clique e total', { skip: pular ?? false }, async (t) => {
  const a = await verificarRender({ caso: 'painel-estudos-cartoes', larguras: LARGURAS });
  assert.deepEqual(a.erroConsole, [], 'a página lançou erro' + relato(a));
  assert.equal(a.montagem?.assentou, true, 'o Lit não assentou' + relato(a));
  assert.deepEqual(naoDeclaradas(a), [], 'prop não reproduzida e não declarada' + relato(a));
  assert.deepEqual(declaracoesOciosas(a), [], 'declaração ociosa' + relato(a));

  for (const largura of LARGURAS) {
    const m = a.extra?.[String(largura)] as any;
    const empilhado = largura <= 900;
    await t.test(`${largura}px: VGV, Margem, ROI e status na mesma posição em todos os cartões`, () => {
      assert.equal(m.colunas.length, 5);
      if (!empilhado) {
        for (const c of m.colunas) assert.deepEqual(c, m.colunas[0]);
        const { vgv, margem, roi, status } = m.colunas[0];
        assert.ok(vgv < margem && margem < roi && roi < status, 'quatro colunas em ordem');
        return;
      }
      // Abaixo do nome: à esquerda, a partir da linha vertical da foto, os três numa fileira.
      const xs = (f: any) => [...f.numeros.map((n: any) => n.x), f.status.x];
      for (const f of m.fileiras) {
        assert.equal(f.numeros[0].x, f.foto, 'o VGV começa na linha vertical da foto');
        assert.deepEqual(f.rotulos, f.numeros.map((n: any) => n.x), 'rótulo sob o valor');
        assert.deepEqual(xs(f), xs(m.fileiras[0]));
        for (const n of f.numeros) assert.deepEqual([n.y, n.linhas], [f.numeros[0].y, 1], 'mesma fileira, sem quebrar o valor');
        f.numeros.slice(1).forEach((n: any, i: number) => assert.ok(f.numeros[i].dir < n.x, 'valor não invade a coluna seguinte'));
        if (largura === 390) assert.ok(f.status.y > f.numeros[0].y + 20 && f.status.x === f.foto, 'status abaixo, à esquerda');
      }
    });
    await t.test(`${largura}px: números ${empilhado ? 'abaixo' : 'ao lado'} do nome, sem ação cortada`, () => {
      for (const p of m.topos) assert.equal(p.vgv > p.nome + 20, empilhado, JSON.stringify(p));
      assert.deepEqual(m.cortadas, []);
      assert.equal(m.longo.linhas, 1, 'nome de 60 caracteres em uma linha');
      assert.match(m.longo.title, /Torre Sul 2$/, 'o nome inteiro no title');
    });
  }

  const m = a.extra?.['1360'] as any;
  await t.test('valores e motivos: "—" nunca é zero', () => {
    assert.deepEqual(m.valores, [
      ['R$ 12.345,7 mi', '-132,6%', '-1.129,2%'], ['R$ 0,0 mi', '0,2%', '—'], ['—', '—', '—'], ['—', '—', '—'], ['…', '…', '…'],
    ]);
    assert.match(m.dicas[0][0], /^R\$ 12\.345\.678\.900,00\. /);
    assert.match(m.dicas[1][2], /não tem custo/);
    assert.match(m.dicas[2][0], /não tem receita/);
    assert.match(m.dicas[3][0], /Não foi possível calcular/);
  });
  await t.test('clique no cartão e na seta abrem o estudo, uma vez cada', () => {
    assert.deepEqual(m.peloCartao, ['/detalhe/1']);
    assert.deepEqual(m.pelaSeta, ['/detalhe/2']);
    assert.equal(m.setaChegouAoCartao, 0);
    assert.equal(m.aninhado, 0, 'botão dentro de botão');
  });
  await t.test('o "⋯" abre o menu sem abrir o estudo, e cada item age', () => {
    assert.deepEqual(m.peloMenu.navegou, []);
    assert.match(m.peloMenu.rotulo, /^Ações de Residencial Parque/);
    assert.ok(['abrir', 'status:aprovado', 'duplicar', 'remover'].every((i) => m.peloMenu.ids.includes(i)), String(m.peloMenu.ids));
    assert.deepEqual(m.doLeitor, ['abrir']);
    assert.deepEqual(m.leitorNaoDuplica, [], 'ação que o menu não ofereceu não roda');
    assert.deepEqual(m.abrirPeloMenu, ['/detalhe/1']);
    assert.equal(m.confirmar, true, 'Remover pede confirmação');
    assert.equal(m.mudouStatus.length, 1);
    assert.match(m.mudouStatus[0], /\/estudos\/1/);
  });
  await t.test('estudo que não pôde ser calculado é dito na lista, e não só na dica do cartão', () => {
    assert.deepEqual(m.falhas, [
      'Os números de 2 estudos não puderam ser lidos agora e aparecem como “—”. Recarregue a página para tentar de novo.', null,
      'Os números de 1 estudo não puderam ser calculados com os dados informados e aparecem como “—”. Confira os dados desse estudo.',
    ]);
  });
  await t.test('o total acompanha o filtro e diz quem ficou fora da soma', () => {
    assert.equal(m.totalCalculando, '5 estudos · calculando o VGV…');
    assert.equal(m.totalTodos, '5 estudos · R$ 12.345,7 mi de VGV (3 fora da soma, sem VGV)');
    assert.deepEqual(m.filtrado, { total: '3 estudos · R$ 12.345,7 mi de VGV (2 fora da soma, sem VGV)', cartoes: 3, rotulo: 'Status: Aprovado' });
  });
});
