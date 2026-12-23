// Render do "depois do funding" nos cards do Fluxo de Caixa e da aba Cenários
// (#1060): a nota acima deles e o
// aviso em CADA rótulo aparecem com funding efetivo e somem sem ele. Ver o topo de
// `casos/kpis-fluxo-apos-funding.ts` e `casos/cenarios-nota-funding.ts`.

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

const COM = {
  notas: 1, notaAntesDosCards: true,
  depois: ['Resultado', 'TIR', 'VPL', 'Payback', 'Exposição máxima'].map((r) => `${r} (depois do funding)`),
  exposicao: ['Exposição máxima (depois do funding)'],
};
const SEM = { notas: 0, notaAntesDosCards: false, depois: [], exposicao: ['Exposição máxima (fluxo livre)'] };

test('Fluxo de Caixa com funding efetivo: nota acima dos cards e cada rótulo "depois do funding"', { skip: pular ?? false }, async () => {
  assert.deepEqual(await medir('kpis-fluxo-apos-funding'), COM);
});

test('Fluxo de Caixa sem operação: sem nota, exposição do fluxo livre', { skip: pular ?? false }, async () => {
  assert.deepEqual(await medir('kpis-fluxo-livre'), SEM);
});

test('Cenários com funding efetivo: nota acima dos cards e cada rótulo "depois do funding"', { skip: pular ?? false }, async () => {
  assert.deepEqual(await medir('cenarios-nota-funding'), COM);
});

test('Cenários só com o Financiamento à produção desligado: sem nota', { skip: pular ?? false }, async () => {
  const x = await medir('cenarios-fap-desligado');
  assert.deepEqual({ notas: x.notas, notaAntesDosCards: x.notaAntesDosCards, depois: x.depois, exposicao: x.exposicao }, SEM);
  assert.equal(x.linhasFunding, 0, 'o funding desligado entrou na tabela');
});
