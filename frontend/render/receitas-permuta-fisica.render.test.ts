// Render da aba Viabilidade → Receitas com permuta física (#1060): o rodapé do
// Grupo e a nota "N em permuta" chegam à tela, sem conteúdo cortado no
// celular; e, quando os Custos não podem ser lidos, um aviso no lugar do
// silêncio. Ver o topo de `casos/receitas-permuta-fisica.ts`.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { verificarRender } from '../../scripts/render-check.mjs';
import { contar, declaracoesOciosas, larguraComOverflowDeDocumento, motivoParaPular, naoDeclaradas, relato } from './apoio.js';

const pular = await motivoParaPular();
const LARGURAS = [1280, 390, 360];

/** "60 lotes · R$ 1,00" → 60. */
const lotes = (s: string | undefined): number => Number((s ?? '').match(/^(\d+)\s+lotes/)?.[1] ?? NaN);

test('Receitas com permuta física: o rodapé do Grupo e a nota de permuta, sem nada cortado no celular', { skip: pular ?? false }, async () => {
  const a = await verificarRender({ caso: 'receitas-permuta-fisica', larguras: LARGURAS });
  assert.deepEqual(a.erroConsole, [], 'a página lançou erro durante a montagem' + relato(a));
  assert.deepEqual(naoDeclaradas(a), [], 'prop que o stub não reproduz, em uso e não declarada' + relato(a));
  assert.deepEqual(declaracoesOciosas(a), [], 'declaração ociosa em aceitaNaoReproduzido' + relato(a));
  assert.equal(a.montagem?.assentou, true, 'o Lit não assentou antes da medição' + relato(a));
  assert.equal(contar(a, 'corte'), 0, 'conteúdo CORTADO por overflow oculto' + relato(a));
  assert.equal(contar(a, 'transbordoDeCaixa'), 0, 'alguma caixa saiu do pai sem scroller' + relato(a));
  assert.deepEqual(larguraComOverflowDeDocumento(a), [], 'o documento rolou na horizontal' + relato(a));

  for (const l of LARGURAS) {
    const x = a.extra?.[String(l)] as any;
    assert.ok(x, `o caso não devolveu a medida extra em ${l}px` + relato(a));
    assert.equal(x.avisoPermuta, 0, 'o aviso de falha dos Custos apareceu com os Custos lidos');
    assert.equal(x.grupos.length, 2, `em ${l}px não há dois rodapés de Grupo`);
    for (const g of x.grupos) {
      assert.deepEqual(Object.keys(g), ['Alocado', 'Em permuta física', 'À venda', 'VGV à venda'],
        `em ${l}px o rodapé do Grupo não é o da permuta: ${JSON.stringify(g)}`);
      // À venda = alocado − permutado.
      assert.equal(lotes(g['À venda']), lotes(g['Alocado']) - lotes(g['Em permuta física']),
        `em ${l}px "À venda" não é alocado − permutado: ${JSON.stringify(g)}`);
    }
    // A reserva de 70 lotes: os 60 do Grupo 1, e 10 dos 40 do Grupo 2.
    assert.deepEqual(x.grupos.map((g: any) => [lotes(g['Alocado']), lotes(g['Em permuta física']), lotes(g['À venda'])]),
      [[80, 60, 20], [40, 10, 30]], `em ${l}px a reserva não é a do motor`);
    assert.deepEqual(x.grupos.map((g: any) => g['VGV à venda']), ['R$ 15.120.000,00', 'R$ 14.250.000,00'],
      `em ${l}px o VGV à venda não desconta a permuta`);
    assert.deepEqual(x.emPermuta, ['60 em permuta', '10 em permuta'], `em ${l}px a nota de permuta da célula de unidades`);
  }
});

test('Receitas com os Custos ilegíveis: aviso de que a permuta física não foi lida', { skip: pular ?? false }, async () => {
  const a = await verificarRender({ caso: 'receitas-permuta-falha', larguras: [1280, 390] });
  assert.deepEqual(a.erroConsole, [], 'a página lançou erro durante a montagem' + relato(a));
  assert.deepEqual(naoDeclaradas(a), [], 'prop que o stub não reproduz, em uso e não declarada' + relato(a));
  assert.deepEqual(declaracoesOciosas(a), [], 'declaração ociosa em aceitaNaoReproduzido' + relato(a));
  assert.equal(a.montagem?.assentou, true, 'o Lit não assentou antes da medição' + relato(a));
  assert.equal(contar(a, 'transbordoDeCaixa'), 0, 'alguma caixa saiu do pai sem scroller' + relato(a));
  for (const l of [1280, 390]) {
    const x = a.extra?.[String(l)] as any;
    assert.equal(x.avisoPermuta, 1, `em ${l}px o aviso de falha dos Custos não apareceu`);
    // Sem os Custos, o rodapé volta ao VGV do Grupo — e é por isso que o aviso existe.
    assert.deepEqual(x.grupos.map((g: any) => Object.keys(g)), [['VGV do grupo'], ['VGV do grupo']]);
    assert.deepEqual(x.emPermuta, []);
  }
});
