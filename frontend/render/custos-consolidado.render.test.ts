// Render do consolidado do grupo na tela Custos do Avançado.
// Ver o topo de `casos/custos-consolidado.ts` para o porquê de medir aqui.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { verificarRender } from '../../scripts/render-check.mjs';
import { declaracoesOciosas, motivoParaPular, naoDeclaradas, relato } from './apoio.js';
import type { MedidaConsolidado } from './casos/custos-consolidado.js';

const pular = await motivoParaPular();

test('Custos do Avançado: as cinco sub-abas desenham o consolidado do grupo, e as frações somam 100%', { skip: pular ?? false }, async () => {
  const a = await verificarRender({ caso: 'custos-consolidado', larguras: [1280] });

  assert.deepEqual(a.erroConsole, [], 'a página lançou erro durante a montagem' + relato(a));
  assert.equal(a.montagem?.assentou, true, 'o Lit não assentou antes da medição' + relato(a));
  assert.deepEqual(naoDeclaradas(a), [], 'prop que o stub não reproduz, em uso e não declarada' + relato(a));
  assert.deepEqual(declaracoesOciosas(a), [], 'declaração ociosa em aceitaNaoReproduzido' + relato(a));

  const m = a.extra?.['1280'] as MedidaConsolidado | undefined;
  assert.ok(m, 'o caso não devolveu a medida extra — `medir()` não rodou' + relato(a));

  const obra = m!.porGrupo['obra'];
  assert.ok(obra, 'sub-aba Obras sem o cartão de consolidado' + relato(a));
  assert.equal(obra!.titulo, 'Consolidado — Obras', relato(a));
  // 3.000 R$/m² × 1.000 m² + 500.000 = 3.500.000 de um total de 5.100.000.
  assert.match(obra!.linhas['Total do grupo'], /3\.500\.000,00/, relato(a));
  assert.equal(obra!.linhas['% do custo total'], '68,6%', relato(a));
  assert.equal(obra!.linhas['Custo do grupo / VGV'], '35,0%', relato(a));
  assert.match(obra!.linhas['R$/m² privativo'], /3\.500,00/, relato(a));

  for (const g of ['terreno', 'diretos', 'indireto', 'financeiro']) {
    assert.ok(m!.porGrupo[g], `sub-aba ${g} sem o cartão de consolidado` + relato(a));
  }
  assert.match(m!.porGrupo['diretos']!.linhas['Total do grupo'], /200\.000,00/, relato(a));
  assert.ok(Math.abs(m!.somaPct - 100) < 0.2, `a soma dos % do custo total é ${m!.somaPct}` + relato(a));

  assert.equal(m!.avancoAoLado, true, 'o Avanço da obra não está ao lado do consolidado' + relato(a));
  assert.equal(m!.avancoForaDeObras, false, relato(a));
});
