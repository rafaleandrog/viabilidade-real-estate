// Paridade do painel "Resultado ao vivo" com o Resumo (Rodada 18, fase 3):
// `indicadoresAoVivo` devolve exatamente os números que o Resumo mostra, na
// mesma fixture — VGV, resultado, margem, TIR, VPL e exposição, mais o payback
// e o acumulado. O Resumo é montado de verdade; ver o topo de
// `casos/indicadores-ao-vivo-resumo.ts`.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { verificarRender } from '../../scripts/render-check.mjs';
import { declaracoesOciosas, motivoParaPular, naoDeclaradas, relato } from './apoio.js';

const pular = await motivoParaPular();
const L = [1280];

async function medir(caso: string) {
  const a = await verificarRender({ caso, larguras: L });
  assert.deepEqual(a.erroConsole, [], 'a página lançou erro durante a montagem' + relato(a));
  assert.deepEqual(naoDeclaradas(a), [], 'prop que o stub não reproduz, em uso e não declarada' + relato(a));
  assert.deepEqual(declaracoesOciosas(a), [], 'declaração ociosa em aceitaNaoReproduzido' + relato(a));
  assert.equal(a.montagem?.assentou, true, 'o Lit não assentou antes da medição' + relato(a));
  const x = a.extra?.['1280'] as any;
  assert.ok(x, '`medir()` não rodou' + relato(a));
  return x;
}

function conferir(x: any, aposFunding: boolean) {
  assert.equal(x.resumo.aposFunding, aposFunding, 'a fixture não exercitou o caminho pedido');
  assert.deepEqual(x.motivos, []);
  // Igualdade EXATA dos números, campo a campo (deepEqual compara com Object.is).
  assert.deepEqual(x.aoVivo, x.resumo);
  // Os números comparados são os que o Resumo desenhou nestes cards.
  // Rodada 18, fase 6: o selo do Resultado leva a margem no rótulo
  // ("Resultado · margem de caixa 20,8%").
  for (const r of ['VPL', 'TIR', 'Exposição máxima', 'VGV potencial', 'Resultado', 'Margem de caixa']) {
    assert.ok(x.rotulos.some((y: string) => y === r || y.startsWith(`${r} · `)), `o Resumo não desenhou o KPI "${r}"`);
  }
}

test('painel ao vivo × Resumo, com funding efetivo: os mesmos números', { skip: pular ?? false }, async () => {
  conferir(await medir('indicadores-ao-vivo-resumo'), true);
});

test('painel ao vivo × Resumo, sem funding: os mesmos números (Fluxo de Caixa Livre)', { skip: pular ?? false }, async () => {
  conferir(await medir('indicadores-ao-vivo-resumo-livre'), false);
});
