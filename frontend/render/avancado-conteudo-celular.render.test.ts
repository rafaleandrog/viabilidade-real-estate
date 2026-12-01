// Render da #1027: no celular, o conteúdo do Avançado cabe na tela e a tabela
// larga rola dentro do próprio wrapper. Ver o topo de `casos/avancado-conteudo-celular.ts`.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { verificarRender } from '../../scripts/render-check.mjs';
import { larguraComOverflowDeDocumento, motivoParaPular, naoDeclaradas, declaracoesOciosas, relato } from './apoio.js';

const pular = await motivoParaPular();

// Larguras de celular: o defeito só existe abaixo de 900px, e 600px — a menor
// largura padrão do harness — não o mostrava com uma tabela de 520px.
const LARGURAS = [390, 360];

test('Avançado no celular: a coluna de conteúdo tem a largura da tela, e a tabela larga rola por dentro', { skip: pular ?? false }, async () => {
  const a = await verificarRender({ caso: 'avancado-conteudo-celular', larguras: LARGURAS });
  assert.deepEqual(a.erroConsole, [], 'a página lançou erro durante a montagem' + relato(a));
  assert.deepEqual(naoDeclaradas(a), [], 'prop que o stub não reproduz, em uso e não declarada' + relato(a));
  assert.deepEqual(declaracoesOciosas(a), [], 'declaração ociosa em aceitaNaoReproduzido' + relato(a));
  assert.equal(a.montagem?.assentou, true, 'o Lit não assentou antes da medição' + relato(a));
  assert.deepEqual(larguraComOverflowDeDocumento(a), [], 'o documento rolou na horizontal' + relato(a));
  for (const l of LARGURAS) {
    const x = a.extra?.[String(l)] as any;
    assert.ok(x, `o caso não devolveu a medida extra em ${l}px` + relato(a));
    assert.ok(x.tabela > x.layout, `pré-condição: a tabela (${x.tabela}px) precisa ser mais larga que a página (${x.layout}px) em ${l}px`);
    assert.ok(x.conteudo <= x.layout,
      `em ${l}px o conteúdo mede ${x.conteudo}px numa página de ${x.layout}px — voltou a crescer até a tabela (#1027)`);
    assert.equal(x.wrapRola, true, `em ${l}px a tabela não rola dentro do próprio wrapper`);
  }
});
