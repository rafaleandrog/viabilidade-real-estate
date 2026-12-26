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
    // Rodada 18, fase 4: entra "Duplicar" (D16), a mesma ação do Painel; fase 15:
    // entra "Exportar" (D16), o mesmo botão do Avançado. Os botões de ciclo de
    // vida não mudaram de rótulo nem de condição.
    assert.deepEqual(x.rotulos, ['Salvar alterações', 'Aprovar', 'Reprovar', 'Devolver ao rascunho', 'Criar estudo Avançado a partir deste', 'Exportar', 'Duplicar', 'Empresa', 'Membros'], `botões do aprovador em ${l}px`);
    // O status ao lado do título, e o lápis de renomear com ele.
    assert.deepEqual(x.status.map((s: any) => s.tag), ['urbi-badge', 'urbi-botao'], `header-extra em ${l}px`);
    assert.equal(x.status[0].texto, 'Em análise');
    assert.ok(x.status.every((s: any) => s.diretoNaPagina), `em ${l}px o status não é filho direto do urbi-shell-page`);
    assert.equal(x.titulo, 'Pátio Urbitá 1');
    assert.equal(x.subtitulo, 'Preliminar · Incorporação · DF · sua função: aprovador · sem Empresa');
  }
});

test('Cabeçalho do estudo Avançado: Exportar e Duplicar no slot actions, status ao lado do título', { skip: pular ?? false }, async () => {
  const a = await verificarRender({ caso: 'estudo-acoes-avancado', larguras: [1360, 390] });
  assert.deepEqual(a.erroConsole, [], 'a página lançou erro durante a montagem' + relato(a));
  assert.deepEqual(naoDeclaradas(a), [], 'prop que o stub não reproduz, em uso e não declarada' + relato(a));
  assert.deepEqual(declaracoesOciosas(a), [], 'declaração ociosa em aceitaNaoReproduzido' + relato(a));
  assert.deepEqual(larguraComOverflowDeDocumento(a), [], 'o documento rolou na horizontal' + relato(a));
  for (const l of [1360, 390]) {
    const x = a.extra?.[String(l)] as any;
    assert.ok(x, `o caso não devolveu a medida extra em ${l}px` + relato(a));
    assert.deepEqual(x.foraDaPagina, [], `em ${l}px há filho do slot actions fora do urbi-shell-page`);
    assert.deepEqual(x.rotulos, ['Salvar alterações', 'Submeter para análise', 'Exportar', 'Duplicar', 'Empresa', 'Membros'], `botões do editor em ${l}px`);
    assert.equal(x.status[0]?.texto, 'Rascunho');
    assert.equal(x.subtitulo, 'Avançado · Incorporação · DF · sua função: editor · sem Empresa');
  }
});
