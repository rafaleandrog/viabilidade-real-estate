// Viabilidade › Receitas dentro do Avançado: "Aplicar" na janela de Absorção
// atualiza a leitura do grupo, a barra de etapas e a faixa de indicadores. Ver o topo
// de `casos/receitas-aplicar-alterado.ts`.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { verificarRender } from '../../scripts/render-check.mjs';
import { declaracoesOciosas, motivoParaPular, naoDeclaradas, relato } from './apoio.js';

const pular = await motivoParaPular();

test('Receitas: aplicar a absorção atualiza a leitura do grupo, a barra de etapas e a faixa de indicadores', { skip: pular ?? false }, async () => {
  const a = await verificarRender({ caso: 'receitas-aplicar-alterado', larguras: [1280] });
  assert.deepEqual(a.erroConsole, [], 'a página lançou erro durante a montagem' + relato(a));
  assert.deepEqual(naoDeclaradas(a), [], 'prop que o stub não reproduz, em uso e não declarada' + relato(a));
  assert.deepEqual(declaracoesOciosas(a), [], 'declaração ociosa em aceitaNaoReproduzido' + relato(a));
  assert.equal(a.montagem?.assentou, true, 'o Lit não assentou antes da medição' + relato(a));
  const x = a.extra?.['1280'] as any;
  assert.ok(x, '`medir()` não rodou' + relato(a));
  assert.deepEqual(x.gravou, ['PATCH /estudos/4242/avancado/fases/1']);
  assert.equal(x.janelaFechou, true, 'a janela não fechou depois de aplicar');
  assert.equal(x.antes.barra, 1, 'carga inicial da barra');
  assert.match(x.depois.faixa.tir, /\d/, `a faixa ficou sem número: ${JSON.stringify(x.depois.faixa)}`);
  assert.notDeepEqual(x.depois.faixa, x.antes.faixa, 'a faixa de indicadores não mudou depois de aplicar');
  assert.equal(x.depois.barra, 2, 'a barra de etapas não recebeu o estudo relido');
  assert.notEqual(x.depois.leitura, x.antes.leitura, 'a leitura do grupo não mudou depois de aplicar');
  assert.deepEqual(x.antes.faixas, [], 'antes de aplicar a curva era linear, sem faixas');
  assert.deepEqual(x.depois.faixas,
    ['Pré-lançamento=0,0%', 'Lançamento=40,0%', 'Durante a obra=35,0%', 'Pós-chaves=25,0%'], 'a leitura não mostra as faixas aplicadas');
});
