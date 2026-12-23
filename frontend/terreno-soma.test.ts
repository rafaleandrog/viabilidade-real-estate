import { test } from 'node:test';
import assert from 'node:assert/strict';
import { somarAreas, somaPendente } from './terreno-soma.js';

test('falha de um entre vários: a soma é parcial e não fica pendente de gravação', () => {
  const soma = somarAreas([300, null, 200.5]);
  assert.deepEqual(soma, { total: 500.5, falhas: 1 });
  assert.equal(somaPendente(soma, '300.00'), false, 'soma parcial nunca é candidata a gravar');
});

test('imóvel lido sem área cadastrada vale zero e não é falha', () => {
  assert.deepEqual(somarAreas([300, 0]), { total: 300, falhas: 0 });
});

test('pendência é a diferença, em centésimos, entre a soma completa e a área gravada', () => {
  assert.equal(somaPendente(somarAreas([0.1, 0.2]), '0.30'), false);
  assert.equal(somaPendente(somarAreas([300, 200]), '300.00'), true);
  assert.equal(somaPendente(somarAreas([]), null), false);
  assert.equal(somaPendente(somarAreas([]), '300.00'), true, 'desvincular o último sem gravar');
});
