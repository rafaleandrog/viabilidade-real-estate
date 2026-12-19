// Render: a faixa de Custos das Premissas cabe na seção em toda largura de
// desktop e continua com no máximo 3 campos por linha. Ver
// `casos/premissas-custos-tres-colunas.ts`.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { verificarRender } from '../../scripts/render-check.mjs';
import { motivoParaPular, relato } from './apoio.js';

const pular = await motivoParaPular();

test('premissas-custos-tres-colunas: a terceira coluna de Custos não passa da borda entre 700 e 1280px', { skip: pular ?? false }, async () => {
  const larguras = [1280, 900, 760];
  const a = await verificarRender({ caso: 'premissas-custos-tres-colunas', larguras });
  assert.deepEqual(a.erroConsole, [], 'a página lançou erro durante a montagem' + relato(a));
  for (const l of larguras) {
    const x = a.extra?.[String(l)] as any;
    assert.ok(x.campos >= 7, `em ${l}px a faixa tem ${x.campos} campos — o caso não mede nada`);
    assert.ok(x.excesso <= 1, `em ${l}px a faixa passa ${x.excesso}px da borda da seção` + relato(a));
    assert.ok(x.maisPorLinha <= 3, `em ${l}px há ${x.maisPorLinha} campos numa linha (o máximo é 3)`);
  }
});
