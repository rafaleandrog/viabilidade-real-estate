// Render do "depois do funding" nos cartões do Fluxo de Caixa (#1060, #1171): o aviso
// no rótulo aparece com funding efetivo e some sem ele. A aba
// Cenários não tem cartões: nela, só a tabela do fluxo muda. Ver o topo de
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

const NUMERO = /^-?R\$ -?[\d.]+$/;
const cartoes = (x: any[]) => x.map((k) => k.rotulo);

test('Fluxo de Caixa com funding efetivo: seis cartões, e os quatro lidos depois do funding dizem isso', { skip: pular ?? false }, async () => {
  const x = await medir('kpis-fluxo-apos-funding');
  assert.deepEqual(cartoes(x), [
    'Resultado depois do funding', 'Exposição depois do funding', 'VPL depois do funding', 'Payback depois do funding',
    'Juros de clientes', 'Carteira máxima',
  ]);
  for (const k of x) if (!k.rotulo.startsWith('Payback')) assert.match(k.valor, NUMERO, `${k.rotulo}: ${k.valor}`);
});

test('Fluxo de Caixa sem operação: os mesmos seis cartões, sem prometer funding', { skip: pular ?? false }, async () => {
  assert.deepEqual(cartoes(await medir('kpis-fluxo-livre')),
    ['Resultado', 'Exposição', 'VPL', 'Payback', 'Juros de clientes', 'Carteira máxima']);
});

test('Cenários com funding efetivo: a tabela do cenário traz as seções de funding, sem cartões', { skip: pular ?? false }, async () => {
  assert.deepEqual(await medir('cenarios-nota-funding'), { cartoes: 0, linhasFunding: 2, tabelas: 1 });
});

test('Cenários só com o Financiamento à produção desligado: sem seções de funding', { skip: pular ?? false }, async () => {
  assert.deepEqual(await medir('cenarios-fap-desligado'), { cartoes: 0, linhasFunding: 0, tabelas: 1 });
});
