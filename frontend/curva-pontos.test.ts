import { test } from 'node:test';
import assert from 'node:assert/strict';
import { curvaEmPontos } from './curva-pontos.js';

test('os pontos são os gravados, em ordem de mês, com o acumulado somado', () => {
  const r = curvaEmPontos([{ mes: 3, pct: 50 }, { mes: 1, pct: 20 }, { mes: 2, pct: 30 }]);
  assert.deepEqual(r.pontos, [
    { mes: 1, pct: 20, acumulado: 20 }, { mes: 2, pct: 30, acumulado: 50 }, { mes: 3, pct: 50, acumulado: 100 },
  ]);
  assert.equal(r.soma, 100);
  assert.equal(r.somaFecha, true);
});

test('soma que não fecha 100% é acusada; a tolerância é a do salvar e do servidor', () => {
  assert.equal(curvaEmPontos([{ mes: 1, pct: 99.995 }]).somaFecha, true);
  assert.equal(curvaEmPontos([{ mes: 1, pct: 99.98 }]).somaFecha, false);
  assert.equal(curvaEmPontos([{ mes: 1, pct: 60 }, { mes: 2, pct: 60 }]).somaFecha, false);
  assert.equal(curvaEmPontos(Array.from({ length: 10 }, (_, i) => ({ mes: i + 1, pct: 10 }))).soma, 100);
});

test('curva sem pontos não quebra: soma zero, não fecha', () => {
  for (const v of [[], null, undefined, 'x']) {
    assert.deepEqual(curvaEmPontos(v), { pontos: [], soma: 0, somaFecha: false });
  }
});
