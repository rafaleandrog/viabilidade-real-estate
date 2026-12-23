// Zero sem parênteses na tela da Proforma do Avançado, inclusive em linha de custo.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { verificarRender } from '../../scripts/render-check.mjs';
import { motivoParaPular, relato } from './apoio.js';

const pular = await motivoParaPular();

test('Proforma do Avançado sem custo indireto: "= Custo indireto total" publica 0, não (0)', { skip: pular ?? false }, async () => {
  const a = await verificarRender({ caso: 'proforma-avancada-custo-zero', larguras: [1280] });
  assert.deepEqual(a.erroConsole, [], 'a página lançou erro durante a montagem' + relato(a));
  const m = a.extra?.['1280'] as { indireto: string[]; direto: string[] } | undefined;
  assert.ok(m, 'o caso não devolveu a medida extra' + relato(a));
  assert.deepEqual(m!.indireto, ['0', '0', '0,0%']);
  // O contraste: custo de verdade continua entre parênteses nas duas colunas de valor.
  assert.match(m!.direto[0], /^\([\d.]+\)$/);
  assert.match(m!.direto[1], /^\([\d.]+\)$/);
});
