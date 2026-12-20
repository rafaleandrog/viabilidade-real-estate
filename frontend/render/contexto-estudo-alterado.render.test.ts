// O canal de edição do Avançado de ponta a ponta (Rodada 18, fase 3): a tela
// Financeiro de verdade grava dentro de `viab-tela-avancado`, o evento chega ao
// contexto, e o contexto relê o estudo. Ver o topo de
// `casos/contexto-estudo-alterado.ts`.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { verificarRender } from '../../scripts/render-check.mjs';
import { declaracoesOciosas, motivoParaPular, naoDeclaradas, relato } from './apoio.js';

const pular = await motivoParaPular();
const L = [1280];

async function medir(caso: string) {
  const a = await verificarRender({ caso, larguras: L });
  assert.deepEqual(a.erroConsole, [], 'a página lançou erro durante a montagem' + relato(a));
  assert.deepEqual(naoDeclaradas(a), [], 'prop que o stub não reproduz, em uso e não declarada' + relato(a));
  assert.deepEqual(declaracoesOciosas(a), [], 'declaração ociosa em aceitaNaoReproduzido' + relato(a));
  assert.equal(a.montagem?.assentou, true, 'o Lit não assentou antes da medição' + relato(a));
  const x = a.extra?.['1280'] as any;
  assert.ok(x, '`medir()` não rodou' + relato(a));
  return x;
}

test('Financeiro grava → viab:estudo-alterado chega ao contexto do Avançado → o estudo é relido e o cálculo refeito', { skip: pular ?? false }, async () => {
  const x = await medir('contexto-estudo-alterado');
  assert.deepEqual(x.gravou, ['PATCH /estudos/4242']);
  assert.deepEqual(x.eventosNoDocumento, [['estudo']], 'o evento atravessou as shadow roots até o documento');
  assert.equal(x.releuEstudo, true, 'o contexto não releu a linha do estudo');
  assert.deepEqual(x.versoes, [1, 2], 'uma carga inicial e uma recarga');
  assert.equal(x.nomeNoContexto, 'gravado', 'o contexto ficou com a linha antiga do estudo');
});

test('Financeiro com a gravação recusada → nenhum evento, nenhuma recarga', { skip: pular ?? false }, async () => {
  const x = await medir('contexto-estudo-alterado-recusa');
  assert.deepEqual(x.gravou, ['PATCH /estudos/4242']);
  assert.deepEqual(x.eventosNoDocumento, []);
  assert.equal(x.releuEstudo, false);
  assert.deepEqual(x.versoes, [1]);
  assert.equal(x.nomeNoContexto, 'Estudo de paridade');
});
