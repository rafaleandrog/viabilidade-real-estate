// Render dos seis cartões do FLUXO DE CAIXA (`kpisFluxo`, `frontend/fluxo-tabela.ts`),
// com números pequenos e com nove dígitos: nada salta do cartão, nada se sobrepõe e
// a fileira não empurra o documento. O stub do `urbi-grid` não reproduz o `min`; a
// quebra em linhas de três é medida com os primitivos reais em `scripts/celular/rodar.mjs`.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { verificarRender } from '../../scripts/render-check.mjs';
import {
  contar, declaracoesOciosas, larguraComOverflowDeDocumento, naoDeclaradas, motivoParaPular, relato,
} from './apoio.js';

const pular = await motivoParaPular();

test('Fluxo de Caixa: os seis cartões cabem em 1280px e 768px', { skip: pular ?? false }, async () => {
  const a = await verificarRender({ caso: 'tabela-fluxo', larguras: [1280, 768] });

  assert.equal(contar(a, 'transbordoDeCaixa'), 0,
    'algum cartão estourou a fileira.' + relato(a));
  assert.equal(contar(a, 'sobreposicao'), 0, 'dois cartões se sobrepuseram' + relato(a));
  assert.deepEqual(larguraComOverflowDeDocumento(a), [], 'a faixa de KPIs empurrou o DOCUMENTO na horizontal' + relato(a));
  assert.deepEqual(a.erroConsole, [], 'a página lançou erro durante a montagem' + relato(a));
  assert.deepEqual(naoDeclaradas(a), [], 'prop que o stub não reproduz, em uso e não declarada' + relato(a));
  assert.deepEqual(declaracoesOciosas(a), [], 'declaração ociosa em aceitaNaoReproduzido' + relato(a));
  assert.equal(a.montagem?.assentou, true, 'o Lit não assentou antes da medição' + relato(a));

  // Transbordo de TEXTO depende da métrica de glifo (fonte deste ambiente ≠
  // fonte da instância) — mesma ressalva de `tabela-fluxo.render.test.ts`:
  // reportado, não asseverado. (Este caso usa números pequenos — o teste que
  // asserta ZERO com valores de 9 dígitos é o de baixo, #579.)
  const texto = contar(a, 'transbordoDeTexto');
  const cortado = contar(a, 'corte');
  if (texto + cortado > 0) {
    console.log(`  nota: ${texto} transbordo(s) de TEXTO e ${cortado} corte(s) por overflow oculto — dependem da fonte, não asseverados.${relato(a)}`);
  }
});

// #579 ("o VALOR salta para fora do quadro do KPI"): aqui a asserção é dura, zero transbordo de texto.
test('KPIs do Fluxo de Caixa: um valor de 9 dígitos não salta da caixa (#579)', { skip: pular ?? false }, async () => {
  const a = await verificarRender({ caso: 'kpis-fluxo-longos' });

  assert.equal(contar(a, 'transbordoDeCaixa'), 0, 'algum cartão estourou a fileira' + relato(a));
  assert.equal(
    contar(a, 'transbordoDeTexto'), 0,
    'Um valor de KPI (9 dígitos) saltou para fora do quadro — #579.' + relato(a),
  );
  assert.equal(contar(a, 'sobreposicao'), 0, 'dois cartões se sobrepuseram' + relato(a));
  assert.deepEqual(larguraComOverflowDeDocumento(a), [], 'a faixa de KPIs empurrou o DOCUMENTO na horizontal' + relato(a));
  assert.deepEqual(a.erroConsole, [], 'a página lançou erro durante a montagem' + relato(a));
  assert.deepEqual(naoDeclaradas(a), [], 'prop que o stub não reproduz, em uso e não declarada' + relato(a));
  assert.deepEqual(declaracoesOciosas(a), [], 'declaração ociosa em aceitaNaoReproduzido' + relato(a));
  assert.equal(a.montagem?.assentou, true, 'o Lit não assentou antes da medição' + relato(a));
});
