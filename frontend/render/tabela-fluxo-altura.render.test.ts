// A tabela do Fluxo de Caixa cabe na área que rola, com o topo do estudo em uma, duas ou três
// linhas. Ver o topo de `casos/tabela-fluxo-altura.ts`.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { verificarRender } from '../../scripts/render-check.mjs';
import { motivoParaPular, relato } from './apoio.js';

const pular = await motivoParaPular();

/** Com os primitivos reais: a faixa de indicadores (104px) e a barra de etapas (27px). */
const PARADO_ACIMA = 131;

test('Fluxo de Caixa: a tabela acompanha a altura que o topo do estudo deixa', { skip: pular ?? false }, async () => {
  const a = await verificarRender({ caso: 'tabela-fluxo-altura', larguras: [1360, 900], altura: 900 });
  assert.deepEqual(a.erroConsole, [], 'a página lançou erro durante a montagem' + relato(a));
  const desk = a.extra?.['1360'] as any;
  assert.ok(desk, 'o caso não devolveu a medida extra' + relato(a));
  for (const h of [707, 666, 605]) {
    const tabela = desk.alturas[h];
    assert.ok(tabela <= h - PARADO_ACIMA, `com ${h}px abaixo do topo, a tabela tem ${tabela}px numa área de ${h - PARADO_ACIMA}px`);
    assert.ok(tabela >= h - PARADO_ACIMA - 20, `com ${h}px abaixo do topo, a tabela tem só ${tabela}px: sobrou área vazia`);
  }
  assert.equal(desk.alturas[300], 242, 'o limite mínimo segue 240px, mais as bordas');
  assert.equal(desk.laco, false, 'medir a altura não pode realimentar a medida');
  assert.equal(desk.solta, 0, 'fora da tela, a medição é desligada');
  // Até 900px a página rola inteira: 72% da janela, qualquer que seja o topo.
  assert.deepEqual([...new Set(Object.values((a.extra?.['900'] as any).alturas))], [650]);
});
