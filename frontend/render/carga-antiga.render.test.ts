import { test } from 'node:test';
import assert from 'node:assert/strict';
import { verificarRender } from '../../scripts/render-check.mjs';
import { motivoParaPular, relato } from './apoio.js';

const pular = await motivoParaPular();

test('a primeira leitura da página, se chega depois da releitura, não devolve o valor antigo', { skip: pular ?? false }, async () => {
  const a = await verificarRender({ caso: 'carga-antiga', larguras: [900] });
  assert.deepEqual(a.erroConsole, [], 'a página lançou erro' + relato(a));
  const m = a.extra?.['900'] as Record<string, any>;
  assert.ok(Object.keys(m).length > 0);
  for (const [pagina, x] of Object.entries(m)) assert.deepEqual(x, { mudou: true, ficou: true, carregando: false }, pagina);
});
