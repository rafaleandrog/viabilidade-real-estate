// Render das #1030 e #1031: no celular, as tabelas e listas que saíam cortadas
// sem rolagem ficam contidas — na largura da tela ou num scroller declarado.
//
// Quatro superfícies, cada uma com o seu caso:
//   · Tipologias (tabela editável de ~900px)          — `tipologias-celular`
//   · Receitas, tabela de alocação do Grupo (~970px)  — `grupo-badge-legado`
//   · Reconciliação com códigos longos                — `reconciliacao-celular`
//   · Faixas de cenários do Preliminar                — `cenarios-faixas`
// A medida é a lente de transbordo de CAIXA do harness: filho maior que o pai
// fora de um scroller declarado. O seletor de regime do imposto (`urbi-select`)
// não entra: o stub não reproduz a largura da opção mais longa, que é o que o
// alargava — fica declarado no corpo do PR como conferência na instância.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { verificarRender } from '../../scripts/render-check.mjs';
import { contar, declaracoesOciosas, larguraComOverflowDeDocumento, motivoParaPular, naoDeclaradas, relato } from './apoio.js';

const pular = await motivoParaPular();
const LARGURAS = [390, 360];

for (const caso of ['tipologias-celular', 'grupo-badge-legado', 'reconciliacao-celular', 'cenarios-faixas']) {
  test(`celular (${caso}): nada sai da caixa fora de um scroller declarado`, { skip: pular ?? false }, async () => {
    const a = await verificarRender({ caso, larguras: LARGURAS });
    assert.deepEqual(a.erroConsole, [], 'a página lançou erro durante a montagem' + relato(a));
    assert.deepEqual(naoDeclaradas(a), [], 'prop que o stub não reproduz, em uso e não declarada' + relato(a));
    assert.deepEqual(declaracoesOciosas(a), [], 'declaração ociosa em aceitaNaoReproduzido' + relato(a));
    assert.equal(a.montagem?.assentou, true, 'o Lit não assentou antes da medição' + relato(a));
    assert.equal(contar(a, 'transbordoDeCaixa'), 0, 'alguma caixa saiu do pai sem scroller' + relato(a));
    assert.deepEqual(larguraComOverflowDeDocumento(a), [], 'o documento rolou na horizontal' + relato(a));
    if (caso === 'reconciliacao-celular') {
      for (const l of LARGURAS) {
        const f = (a.extra?.[String(l)] as any)?.fontes as string[];
        assert.equal(new Set(f).size, 1, `em ${l}px erro e alerta saem em corpos de texto diferentes: ${f}`);
      }
    }
  });
}

// Regiões monitoradas: a tabela passava da tela e a coluna de ações saía
// cortada. Achado pelo smoke de celular quando ele passou a semear regiões.
test('celular (regioes-celular): a tabela de regiões rola no próprio wrapper', { skip: pular ?? false }, async () => {
  const a = await verificarRender({ caso: 'regioes-celular', larguras: LARGURAS });
  assert.deepEqual(a.erroConsole, [], 'a página lançou erro durante a montagem' + relato(a));
  assert.deepEqual(naoDeclaradas(a), [], 'prop que o stub não reproduz, em uso e não declarada' + relato(a));
  assert.deepEqual(declaracoesOciosas(a), [], 'declaração ociosa em aceitaNaoReproduzido' + relato(a));
  assert.equal(a.montagem?.assentou, true, 'o Lit não assentou antes da medição' + relato(a));
  assert.equal(contar(a, 'transbordoDeCaixa'), 0, 'alguma caixa saiu do pai sem scroller' + relato(a));
  assert.deepEqual(larguraComOverflowDeDocumento(a), [], 'o documento rolou na horizontal' + relato(a));
  for (const l of LARGURAS) {
    const m = a.extra?.[String(l)] as any;
    assert.equal(m?.linhas, 2, `em ${l}px a tabela não desenhou as duas regiões`);
    assert.equal(m?.rola, true, `em ${l}px a tabela de regiões não está num scroller declarado`);
  }
});
