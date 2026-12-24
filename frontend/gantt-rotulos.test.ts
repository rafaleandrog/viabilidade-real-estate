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

test('a estimativa cobre a largura medida nas fontes dos temas da plataforma', () => {
  // Largura do nome a 11px, a maior entre Sora, Montserrat, Chakra Petch e uma fonte monoespaçada.
  const medidas: Array<[string, number]> = [
    ['Pré-lançamento', 89.8], ['Condomínio fechado norte', 151.5], [LONGO, 190.1],
  ];
  for (const [nome, medida] of medidas) {
    const { margem, rotulos } = rotulosGantt([nome]);
    assert.equal(rotulos[0].completo, null, nome);
    assert.ok(margem - 8 >= medida, `${nome}: ${margem - 8} < ${medida}`);
  }
  // Por caractere: "n" 0,68 em e "O" 0,86 em; "i" 0,54 em na monoespaçada.
  for (const [c, em] of [['n', 0.68], ['O', 0.86], ['i', 0.54], ['W', 1.11]] as const) {
    const { margem, rotulos } = rotulosGantt([c.repeat(80)]);
    const letras = rotulos[0].texto.length - 1;
    assert.ok(margem - 8 >= (letras * em + 0.54) * 11, `${letras} × "${c}"`);
  }
});
