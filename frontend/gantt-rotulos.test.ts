// Margem e nomes do Gantt do Cronograma. Que a tela os usa, e que nenhum nome
// passa da borda na fonte real, é medido em `render/gantt-nomes.render.test.ts`.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MARGEM_MAXIMA, MARGEM_MINIMA, rotulosGantt } from './gantt-rotulos.js';

const LONGO = 'Comercialização da segunda torre';
const MUITO_LONGO = 'Comercialização da segunda torre e das lojas do térreo voltadas para a avenida';

test('nomes curtos mantêm a margem de sempre e saem inteiros', () => {
  const r = rotulosGantt(['Pré-lançamento', 'Obra']);
  assert.equal(r.margem, MARGEM_MINIMA);
  assert.deepEqual(r.rotulos, [{ texto: 'Pré-lançamento', completo: null }, { texto: 'Obra', completo: null }]);
});

test('nome longo alarga a margem e sai inteiro', () => {
  const r = rotulosGantt(['Obra', LONGO]);
  assert.ok(r.margem > MARGEM_MINIMA && r.margem < MARGEM_MAXIMA, String(r.margem));
  assert.deepEqual(r.rotulos[1], { texto: LONGO, completo: null });
});

test('nome muito longo para no teto, com reticências e o nome inteiro à parte', () => {
  const r = rotulosGantt([MUITO_LONGO, 'Obra']);
  assert.ok(r.margem <= MARGEM_MAXIMA && r.margem > MARGEM_MAXIMA - 20, String(r.margem));
  assert.equal(r.rotulos[0].completo, MUITO_LONGO);
  assert.match(r.rotulos[0].texto, /^Comercialização da segunda.*[^ ]…$/);
  assert.ok(MUITO_LONGO.startsWith(r.rotulos[0].texto.slice(0, -1)));
  assert.equal(r.rotulos[1].completo, null, 'só o nome cortado leva o texto inteiro');
});

test('nome sem espaço, em maiúsculas largas ou com emoji também respeita o teto', () => {
  for (const nome of ['M'.repeat(80), 'W'.repeat(27), '🏗️'.repeat(40)]) {
    const r = rotulosGantt([nome]);
    assert.ok(r.margem <= MARGEM_MAXIMA, nome);
    assert.equal(r.rotulos[0].completo, nome);
    assert.ok(!/[\uD800-\uDBFF]…$/.test(r.rotulos[0].texto), 'não corta um caractere no meio');
  }
});

test('sem fases, a margem mínima', () => {
  assert.deepEqual(rotulosGantt([]), { margem: MARGEM_MINIMA, rotulos: [] });
});
