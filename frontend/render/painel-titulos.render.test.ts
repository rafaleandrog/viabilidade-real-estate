// O título da página acompanha a aba aberta do Painel. Ver `casos/painel-titulos.ts`.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { verificarRender } from '../../scripts/render-check.mjs';
import type { TituloDaAba } from './casos/painel-titulos.js';
import { declaracoesOciosas, motivoParaPular, naoDeclaradas, relato } from './apoio.js';

const pular = await motivoParaPular();

test('Painel: o título da página é o nome da aba aberta, em cada uma das seis abas', { skip: pular ?? false }, async () => {
  const a = await verificarRender({ caso: 'painel-titulos', larguras: [1280] });
  assert.deepEqual(a.erroConsole, [], 'a página lançou erro durante a montagem' + relato(a));
  assert.equal(a.montagem?.assentou, true, 'o Lit não assentou antes da medição' + relato(a));
  assert.deepEqual(naoDeclaradas(a), [], 'prop que o stub não reproduz, em uso e não declarada' + relato(a));
  assert.deepEqual(declaracoesOciosas(a), [], 'declaração ociosa em aceitaNaoReproduzido' + relato(a));

  const abas = (a.extra?.['1280'] ?? []) as TituloDaAba[];
  assert.deepEqual(abas.map((m) => [m.conteudo, m.titulo]), [
    ['estudos', 'Estudos'],
    ['empresas', 'Empresas'],
    ['terrenos', 'Terrenos'],
    ['benchmark', 'Benchmark'],
    ['curvas', 'Curvas'],
    ['regioes', 'Regiões monitoradas'],
  ]);
  for (const m of abas) {
    assert.equal(m.titulo, m.rotulo, `${m.aba}: título e rótulo da aba saem da mesma lista`);
    assert.ok(!m.internos.includes(m.titulo!), `${m.aba}: o conteúdo repete o título da página`);
  }
  // Os títulos de dentro que dizem outra coisa ficam: sem eles, a leitura acima não provaria nada.
  const internos = Object.fromEntries(abas.map((m) => [m.aba, m.internos]));
  assert.ok(internos.curvas.includes('Curvas de distribuição'), JSON.stringify(internos));
  assert.ok(internos.benchmark.includes('Indicador de Benchmark'), JSON.stringify(internos));
});
