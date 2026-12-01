// Render da #1033: Proforma e análise de sensibilidade legíveis no celular,
// sem mudar o desktop. Ver o topo de `casos/proforma-celular.ts` e
// `casos/sensibilidade-celular.ts`.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { verificarRender } from '../../scripts/render-check.mjs';
import { larguraComOverflowDeDocumento, motivoParaPular, relato } from './apoio.js';

const pular = await motivoParaPular();

test('Proforma no celular: Descrição, R$ e % VGV cabem sem rolar; no desktop, as cinco colunas', { skip: pular ?? false }, async () => {
  const a = await verificarRender({ caso: 'proforma-celular', larguras: [1280, 390, 360] });
  assert.deepEqual(a.erroConsole, [], 'a página lançou erro durante a montagem' + relato(a));
  assert.deepEqual(larguraComOverflowDeDocumento(a), [], 'o documento rolou na horizontal' + relato(a));
  const d = a.extra?.['1280'] as any;
  assert.deepEqual(d.cabecalhos, ['', 'Descrição', 'R$', 'R$/m²', '% VGV'], 'o desktop perdeu coluna');
  assert.equal(d.memoInline, 0, 'no desktop a fórmula saiu duplicada embaixo do nome');
  for (const l of [390, 360]) {
    const x = a.extra?.[String(l)] as any;
    assert.deepEqual(x.cabecalhos, ['', 'R$', '% VGV'], `colunas à vista em ${l}px`);
    assert.equal(x.cabe, true, `em ${l}px a Proforma ainda precisa rolar na horizontal`);
    assert.ok(x.memoInline > 0, `em ${l}px a fórmula não aparece embaixo do nome`);
  }
});

test('Sensibilidade no celular: Bear e Base à vista; no desktop, as sete colunas', { skip: pular ?? false }, async () => {
  const a = await verificarRender({ caso: 'sensibilidade-celular', larguras: [1280, 390, 360] });
  assert.deepEqual(a.erroConsole, [], 'a página lançou erro durante a montagem' + relato(a));
  assert.deepEqual(larguraComOverflowDeDocumento(a), [], 'o documento rolou na horizontal' + relato(a));
  assert.equal((a.extra?.['1280'] as any).colunas, 7, 'o desktop perdeu coluna da sensibilidade');
  for (const l of [390, 360]) {
    const x = a.extra?.[String(l)] as any;
    assert.equal(x.colunas, 4, `em ${l}px Δ% e Amplitude deveriam sair`);
    assert.equal(x.bearEBaseVisiveis, true, `em ${l}px Bear e Base não estão os dois à vista (colunas ${x.larguras} numa área de ${x.area}px)`);
  }
});
