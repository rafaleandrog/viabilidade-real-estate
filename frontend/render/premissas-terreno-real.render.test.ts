import { test } from 'node:test';
import assert from 'node:assert/strict';
import { verificarRender } from '../../scripts/render-check.mjs';
import { motivoParaPular, relato } from './apoio.js';

const pular = await motivoParaPular();

test('Premissas: o título diz se o terreno é real ou digitado, e o cartão dos imóveis conhece o que está por salvar', { skip: pular ?? false }, async () => {
  const a = await verificarRender({ caso: 'premissas-terreno-real', larguras: [1280] });
  assert.deepEqual(a.erroConsole, [], 'a página lançou erro' + relato(a));
  assert.deepEqual(a.extra?.['1280'], {
    real: { titulo: 'Terreno real', cartao: true, rascunho: true },
    digitado: { titulo: 'Terreno digitado', cartao: false, rascunho: false },
  });
});
