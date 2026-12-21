// Render da aba Cenários no desenho E (Rodada 18, fase 11). Ver o topo de
// `casos/cenarios-efeito.ts`.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { verificarRender } from '../../scripts/render-check.mjs';
import {
  declaracoesOciosas, motivoParaPular, naoDeclaradas, relato, contar, larguraComOverflowDeDocumento,
} from './apoio.js';
import type { MedidaEfeito } from './casos/cenarios-efeito.js';

const pular = await motivoParaPular();

test('Cenários: controles em urbi-slider, sete KPIs com variação e o fluxo do cenário fechado de início', { skip: pular ?? false }, async () => {
  const a = await verificarRender({ caso: 'cenarios-efeito', larguras: [1280, 390] });

  assert.deepEqual(a.erroConsole, [], 'a página lançou erro durante a montagem' + relato(a));
  assert.equal(a.montagem?.assentou, true, 'o Lit não assentou antes da medição' + relato(a));
  assert.deepEqual(naoDeclaradas(a), [], 'prop que o stub não reproduz, em uso e não declarada' + relato(a));
  assert.deepEqual(declaracoesOciosas(a), [], 'declaração ociosa em aceitaNaoReproduzido' + relato(a));
  assert.deepEqual(larguraComOverflowDeDocumento(a), [], 'o documento rolou na horizontal' + relato(a));

  for (const w of ['1280', '390']) {
    const m = a.extra?.[w] as MedidaEfeito | undefined;
    assert.ok(m, `sem medida extra a ${w}px — medir() não rodou` + relato(a));
    // Mesmos limites das faixas do caso (preço −20..10, obra −5..8, vendas −30..25), passo 1, valor da tela.
    assert.deepEqual(m!.sliders, [
      { label: 'Preço de venda (R$/m²)', min: -20, max: 10, valor: 5, step: 1, sufixo: '%' },
      { label: 'Custo de obra (R$/m²)', min: -5, max: 8, valor: -3, step: 1, sufixo: '%' },
      { label: 'Velocidade de vendas', min: -30, max: 25, valor: 10, step: 1, sufixo: '%' },
    ], relato(a));
    assert.deepEqual(m!.kpis.map((k) => k.chave), ['vgv', 'resultado', 'margem', 'tir', 'vpl', 'exposicao', 'payback'], relato(a));
    for (const k of m!.kpis.filter((x) => ['vgv', 'resultado', 'margem', 'tir', 'vpl'].includes(x.chave))) {
      assert.match(k.rotulo, /vs\. base$/, `${k.chave}: sem a variação no rótulo` + relato(a));
    }
    assert.equal(m!.graficoLinhas, 1, relato(a));
    assert.equal(m!.tabelasAntes, 0, 'o fluxo do cenário devia nascer fechado' + relato(a));
    assert.equal(m!.tabelasDepois, 1, 'o clique não abriu o fluxo do cenário' + relato(a));
    assert.equal(m!.alternarDepois, 'Recolher o fluxo', relato(a));
    assert.deepEqual(m!.slidersAposZerar, [0, 0, 0], '"Zerar" não levou os controles a 0' + relato(a));
    for (const r of m!.kpisAposZerar) assert.ok(!/vs\. base/.test(r), `KPI ainda com variação depois do Zerar: ${r}` + relato(a));
  }
  assert.equal(contar(a, 'transbordoDeCaixa'), 0, 'caixa transbordou' + relato(a));
});
