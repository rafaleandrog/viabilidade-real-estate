// O espaço entre os blocos de Viabilidade › Financeiro. Ver `casos/financeiro-respiro.ts`.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { verificarRender } from '../../scripts/render-check.mjs';
import { contar, declaracoesOciosas, larguraComOverflowDeDocumento, motivoParaPular, naoDeclaradas, relato } from './apoio.js';

const pular = await motivoParaPular();

test('Financeiro: 16px entre o aviso, os cartões e o erro, e nada a mais no topo', { skip: pular ?? false }, async () => {
  const a = await verificarRender({ caso: 'financeiro-respiro', larguras: [1360, 390] });
  assert.deepEqual(a.erroConsole, [], 'a página lançou erro' + relato(a));
  assert.equal(a.montagem?.assentou, true, 'o Lit não assentou' + relato(a));
  assert.deepEqual(naoDeclaradas(a), [], 'prop não reproduzida e não declarada' + relato(a));
  assert.deepEqual(declaracoesOciosas(a), [], 'declaração ociosa' + relato(a));
  assert.equal(contar(a, 'transbordoDeCaixa'), 0, 'caixa filha passou do pai' + relato(a));
  assert.equal(contar(a, 'sobreposicao'), 0, 'caixas sobrepostas' + relato(a));
  assert.deepEqual(larguraComOverflowDeDocumento(a), [], 'o documento rolou na horizontal' + relato(a));

  const esperado = [
    { bloco: 'urbi-banner', vao: 0 },
    { bloco: 'Custos Financeiros', vao: 16 },
    { bloco: 'Juros de tabela', vao: 16 },
    { bloco: 'Taxas e Impostos', vao: 16 },
  ];
  for (const largura of ['1360', '390']) {
    const m = a.extra?.[largura] as any;
    assert.deepEqual(m.inicial, esperado, `${largura}px`);
    assert.deepEqual(m.comErro, [...esperado, { bloco: 'urbi-banner', vao: 16 }], `${largura}px, com o erro`);
  }
});
