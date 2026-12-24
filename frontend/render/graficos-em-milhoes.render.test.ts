// Os três gráficos de reais cheios em R$ milhões. Ver `casos/graficos-em-milhoes.ts`.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { verificarRender } from '../../scripts/render-check.mjs';
import { declaracoesOciosas, motivoParaPular, naoDeclaradas, relato } from './apoio.js';

const pular = await motivoParaPular();
const soma = (v: number[]) => v.reduce((a, b) => a + b, 0);

test('Custos e Funding: gráficos em R$ milhões, com a unidade no título e sem formato moeda', { skip: pular ?? false }, async () => {
  const a = await verificarRender({ caso: 'graficos-em-milhoes', larguras: [1280] });
  assert.deepEqual(a.erroConsole, [], relato(a));
  assert.equal(a.montagem?.assentou, true, relato(a));
  assert.deepEqual(naoDeclaradas(a), [], relato(a));
  assert.deepEqual(declaracoesOciosas(a), [], relato(a));
  const m = a.extra?.['1280'] as any;

  for (const g of [m.mensal, m.acumulado, m.negativo, m.funding]) {
    assert.equal(g.formato, 'numero', JSON.stringify(g.titulo));
    assert.match(g.titulo, /\(R\$ milhões\)/);
  }
  // A série de construção soma 987,654321 milhões, a de gestão, 123,456789; o estorno sai negativo.
  assert.ok(Math.abs(soma(m.mensal.series[0]) - 987.654321) < 1e-6, String(soma(m.mensal.series[0])));
  assert.ok(Math.abs(soma(m.mensal.series[1]) - 123.456789) < 1e-6, String(soma(m.mensal.series[1])));
  assert.ok(Math.abs(soma(m.negativo.series[0]) + 123.456789) < 1e-6, String(soma(m.negativo.series[0])));
  assert.equal(m.negativo.empilhado, false);
  assert.deepEqual(m.empilhados, [[2, true], [2, false]], 'estorno na Gestão: as duas séries lado a lado, que o empilhado recusa');
  assert.ok(Math.abs(m.acumulado.series[0].at(-1) - 1111.11111) < 1e-6, String(m.acumulado.series[0].at(-1)));
  assert.equal(m.funding.series.length, 4);
  m.funding.series.forEach((s: number[], i: number) => assert.deepEqual(s, m.motor[i].map((v: number) => v / 1_000_000), `série ${i} do Funding`));
  assert.ok(Math.max(...m.motor[0]) > 1_000_000, 'precondição: há valor em reais a escalar');
  assert.deepEqual(m.vazios, [false, false], 'sem construção ou sem operação não há gráfico');
});
