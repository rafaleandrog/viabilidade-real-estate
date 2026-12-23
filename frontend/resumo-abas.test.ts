import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ABAS_RESUMO, abaResumoValida, abasDoResumo } from './resumo-abas.js';

test('as três abas do Resumo, com a Proforma primeiro', () => {
  assert.deepEqual(ABAS_RESUMO.map((a) => a.label), ['Proforma', 'Indicadores', 'Pendências']);
});

test('aba desconhecida, vazia ou ausente abre a Proforma', () => {
  for (const v of [undefined, null, '', 'financeiro']) assert.equal(abaResumoValida(v), 'proforma');
  assert.equal(abaResumoValida('pendencias'), 'pendencias');
});

test('Pendências mostra a quantidade; zero e "ainda não lido" saem sem número', () => {
  const rotulo = (n: number | null) => abasDoResumo(n).find((a) => a.id === 'pendencias')!.label;
  assert.equal(rotulo(1), 'Pendências · 1');
  assert.equal(rotulo(12), 'Pendências · 12');
  assert.equal(rotulo(0), 'Pendências');
  assert.equal(rotulo(null), 'Pendências');
  assert.deepEqual(abasDoResumo(3).slice(0, 2), ABAS_RESUMO.slice(0, 2));
});
