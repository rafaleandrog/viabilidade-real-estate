// Custos grava dentro de `viab-tela-avancado` → o consolidado do grupo e a
// faixa de indicadores mudam (Rodada 18, fase 8). Ver o topo de
// `casos/contexto-custos-alterado.ts`.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { verificarRender } from '../../scripts/render-check.mjs';
import { declaracoesOciosas, motivoParaPular, naoDeclaradas, relato } from './apoio.js';

const pular = await motivoParaPular();

test('Custos grava → viab:estudo-alterado com custos → o consolidado muda e o contexto relê → a faixa muda', { skip: pular ?? false }, async () => {
  const a = await verificarRender({ caso: 'contexto-custos-alterado', larguras: [1280] });
  assert.deepEqual(a.erroConsole, [], 'a página lançou erro durante a montagem' + relato(a));
  assert.deepEqual(naoDeclaradas(a), [], 'prop que o stub não reproduz, em uso e não declarada' + relato(a));
  assert.deepEqual(declaracoesOciosas(a), [], 'declaração ociosa em aceitaNaoReproduzido' + relato(a));
  assert.equal(a.montagem?.assentou, true, 'o Lit não assentou antes da medição' + relato(a));
  const x = a.extra?.['1280'] as any;
  assert.ok(x, '`medir()` não rodou' + relato(a));

  assert.equal(x.antesDeSalvar, 0, 'editar a linha já chamou a API' + relato(a));
  assert.deepEqual(x.gravou, ['PATCH /estudos/4242/avancado/custos/1'], relato(a));
  assert.deepEqual(x.eventosNoDocumento, [['custos']], 'o evento não atravessou as shadow roots até o documento' + relato(a));
  assert.equal(x.releuCustos, true, 'o contexto não releu os custos' + relato(a));
  assert.equal(x.recargas, 1, 'a gravação não produziu exatamente uma recarga do contexto' + relato(a));
  assert.ok(x.antes.total && x.depois.total, `consolidado ausente: ${JSON.stringify(x)}`);
  assert.notEqual(x.depois.total, x.antes.total, 'o consolidado não mudou com a linha editada');
  assert.match(x.depois.total, /12\.000\.000,00/, `total do grupo depois: ${x.depois.total}`);
  assert.ok(/\d/.test(x.antes.resultado) && /\d/.test(x.depois.resultado), `faixa sem resultado: ${JSON.stringify(x)}`);
  const reais = (v: string) => Number(String(v).replace(/[^\d-]/g, ''));
  assert.ok(reais(x.depois.resultado) < reais(x.antes.resultado), `a faixa não mudou: ${x.antes.resultado} → ${x.depois.resultado}`);
});
