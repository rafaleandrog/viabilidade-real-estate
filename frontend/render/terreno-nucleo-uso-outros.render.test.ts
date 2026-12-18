// Render: o seletor de imóvel do estudo avisa quando o imóvel tem outros estudos. Ver
// `casos/terreno-nucleo-uso-outros.ts`.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { verificarRender } from '../../scripts/render-check.mjs';
import { naoDeclaradas, declaracoesOciosas, motivoParaPular, relato } from './apoio.js';

const pular = await motivoParaPular();

test('seletor de imóvel: o vinculado mostra os OUTROS estudos, descontado o estudo aberto e sem misturar tipos', { skip: pular ?? false }, async () => {
  const a = await verificarRender({ caso: 'terreno-nucleo-uso-outros', larguras: [900] });
  assert.deepEqual(a.erroConsole, [], 'a página lançou erro durante a montagem' + relato(a));
  assert.deepEqual(naoDeclaradas(a), [], 'prop que o stub não reproduz, em uso e não declarada' + relato(a));
  assert.deepEqual(declaracoesOciosas(a), [], 'declaração ociosa em aceitaNaoReproduzido' + relato(a));
  const extra = a.extra?.['900'] as { vinculados: number; aviso: string } | undefined;
  assert.ok(extra, 'o caso não devolveu a medida extra — medir() não rodou' + relato(a));
  assert.equal(extra!.vinculados, 1, 'a gleba vinculada aparece' + relato(a));
  assert.equal(extra!.aviso, 'Outros estudos: Aprovado (1) · Em estudo (1)', 'o próprio rascunho sai da conta; o lote de mesmo id não entra' + relato(a));
});
