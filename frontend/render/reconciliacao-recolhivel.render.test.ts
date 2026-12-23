// Render da Reconciliação recolhível do Fluxo de Caixa. A fiação (estado inicial) é o
// `exigir` do caso; as lentes abaixo cobrem geometria em desktop e celular.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { verificarRender } from '../../scripts/render-check.mjs';
import {
  contar, declaracoesOciosas, larguraComOverflowDeDocumento, naoDeclaradas, motivoParaPular, relato, textosInvisiveis,
  tokensSemValor,
} from './apoio.js';

const pular = await motivoParaPular();

test('Fluxo de Caixa: a Reconciliação abre só com erro, sem corte nem sobreposição', { skip: pular ?? false }, async () => {
  const a = await verificarRender({ caso: 'reconciliacao-recolhivel', larguras: [1360, 390] });

  // O `.graf` do gráfico mede a largura do SVG (mínimo de 1000px no celular) e é
  // filho de um `.graf-wrap` com `overflow-x: auto`: o gráfico ROLA por dentro do
  // cartão, como na Análise Financeira. A sonda acusa o `.graf` (overflow visível)
  // dentro do scroller; é a rolagem declarada, não corte. Qualquer outra caixa conta.
  const caixas = Object.values(a.larguras).flatMap((m) => m.transbordoDeCaixa)
    .filter((t: any) => !/div\.graf-wrap > div\.graf$/.test(t.onde));
  assert.deepEqual(caixas, [], 'alguma caixa filha ultrapassou o pai' + relato(a));
  assert.equal(contar(a, 'sobreposicao'), 0, 'caixas pintadas se sobrepuseram' + relato(a));
  assert.deepEqual(a.erroConsole, [], 'a página lançou erro durante a montagem' + relato(a));
  assert.deepEqual(naoDeclaradas(a), [], 'prop que o stub não reproduz, em uso e não declarada' + relato(a));
  assert.deepEqual(declaracoesOciosas(a), [], 'declaração ociosa em aceitaNaoReproduzido' + relato(a));
  assert.equal(a.montagem?.assentou, true, 'o Lit não assentou antes da medição' + relato(a));
  assert.deepEqual(tokensSemValor(a), [], 'token sem valor' + relato(a));
  assert.deepEqual(textosInvisiveis(a), [], 'texto invisível' + relato(a));
  assert.deepEqual(larguraComOverflowDeDocumento(a), [], 'o documento rolou na horizontal' + relato(a));
});
