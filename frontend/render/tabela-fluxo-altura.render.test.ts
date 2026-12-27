// A tabela do Fluxo de Caixa cabe na área que rola, com o topo do estudo em uma, duas ou três
// linhas. Ver o topo de `casos/tabela-fluxo-altura.ts`.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { verificarRender } from '../../scripts/render-check.mjs';
import { motivoParaPular, relato } from './apoio.js';

const pular = await motivoParaPular();

/** A barra de etapas, com os primitivos reais. */
const PARADO_ACIMA = 27;

test('Fluxo de Caixa: a tabela acompanha a altura que o topo do estudo deixa', { skip: pular ?? false }, async () => {
  const a = await verificarRender({ caso: 'tabela-fluxo-altura', larguras: [1360, 900], altura: 900 });
  assert.deepEqual(a.erroConsole, [], 'a página lançou erro durante a montagem' + relato(a));
  const desk = a.extra?.['1360'] as any;
  assert.ok(desk, 'o caso não devolveu a medida extra' + relato(a));
  for (const h of [603, 562, 501]) {
    const tabela = desk.alturas[h];
    assert.ok(tabela <= h - PARADO_ACIMA, `com ${h}px para a página, a tabela tem ${tabela}px numa área de ${h - PARADO_ACIMA}px`);
    assert.ok(tabela >= h - PARADO_ACIMA - 20, `com ${h}px para a página, a tabela tem só ${tabela}px: sobrou área vazia`);
  }
  assert.equal(desk.alturas[200], 242, 'o limite mínimo segue 240px, mais as bordas');
  assert.equal(desk.laco, false, 'medir a altura não pode realimentar a medida');
  assert.equal(desk.solta, true, 'fora da tela, a medição é desligada');
  assert.equal(desk.religada, true, 'de volta à tela, a medição volta');
  // Até 900px a página rola inteira: 72% da janela, qualquer que seja o topo.
  assert.deepEqual([...new Set(Object.values((a.extra?.['900'] as any).alturas))], [650]);
});
