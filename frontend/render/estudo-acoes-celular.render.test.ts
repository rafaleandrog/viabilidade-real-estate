// Render da #1028: os botões de ação do estudo vão direto no slot `actions`.
// Ver o topo de `casos/estudo-acoes-celular.ts`.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { verificarRender } from '../../scripts/render-check.mjs';
import { declaracoesOciosas, larguraComOverflowDeDocumento, motivoParaPular, naoDeclaradas, relato } from './apoio.js';

const pular = await motivoParaPular();

const LARGURAS = [390, 360];

test('Cabeçalho do estudo: cada botão de ação é filho direto do urbi-shell-page no slot actions', { skip: pular ?? false }, async () => {
  const a = await verificarRender({ caso: 'estudo-acoes-celular', larguras: LARGURAS });
  assert.deepEqual(a.erroConsole, [], 'a página lançou erro durante a montagem' + relato(a));
  assert.deepEqual(naoDeclaradas(a), [], 'prop que o stub não reproduz, em uso e não declarada' + relato(a));
  assert.deepEqual(declaracoesOciosas(a), [], 'declaração ociosa em aceitaNaoReproduzido' + relato(a));
  assert.equal(a.montagem?.assentou, true, 'o Lit não assentou antes da medição' + relato(a));
  assert.deepEqual(larguraComOverflowDeDocumento(a), [], 'o documento rolou na horizontal' + relato(a));
  for (const l of LARGURAS) {
    const x = a.extra?.[String(l)] as any;
    assert.ok(x, `o caso não devolveu a medida extra em ${l}px` + relato(a));
    assert.deepEqual(x.foraDaPagina, [], `em ${l}px há filho do slot actions que não é filho direto do urbi-shell-page`);
    assert.ok(x.noSlot.every((t: string) => t === 'urbi-botao'), `em ${l}px o slot actions recebe algo além de urbi-botao: ${x.noSlot}`);
    assert.deepEqual(x.rotulos, ['Aprovar', 'Reprovar', 'Devolver ao rascunho', 'Criar estudo Avançado a partir deste', 'Membros'], `botões do aprovador em ${l}px`);
  }
});
