// Gantt do Cronograma: nenhum nome de fase cortado à esquerda. Ver `casos/gantt-nomes.ts`.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { verificarRender } from '../../scripts/render-check.mjs';
import { declaracoesOciosas, motivoParaPular, naoDeclaradas, relato } from './apoio.js';

const pular = await motivoParaPular();

test('Gantt: nome curto, longo e muito longo cabem na margem, com reticências só acima do teto', { skip: pular ?? false }, async () => {
  const a = await verificarRender({ caso: 'gantt-nomes', larguras: [1280, 390] });
  assert.deepEqual(a.erroConsole, [], relato(a));
  assert.equal(a.montagem?.assentou, true, relato(a));
  assert.deepEqual(naoDeclaradas(a), [], relato(a));
  assert.deepEqual(declaracoesOciosas(a), [], relato(a));

  for (const largura of ['1280', '390']) {
    const { curtos, todos } = a.extra?.[largura] as any;
    for (const g of [curtos, todos]) {
      for (const n of g.nomes) {
        assert.ok(n.esquerda >= 0, `${largura}px: "${n.visivel}" começa em ${n.esquerda}, fora do desenho`);
        assert.ok(n.direita < g.barraMaisAEsquerda, `${largura}px: "${n.visivel}" encosta na barra`);
      }
    }
    const nome = (g: any, comeco: string) => g.nomes.find((n: any) => n.visivel.startsWith(comeco));
    assert.equal(nome(curtos, 'Repasse').visivel, 'Repasse');
    assert.ok(curtos.barraMaisAEsquerda === 130, `nome curto mantém a margem: ${curtos.barraMaisAEsquerda}`);
    assert.deepEqual(todos.nomes.filter((n: any) => n.visivel === 'Comercialização da segunda torre').map((n: any) => n.titulo), [null]);
    const cortado = todos.nomes.find((n: any) => n.titulo?.includes('avenida'));
    assert.match(cortado.visivel, /^Comercialização da segunda torre.*…$/);
    assert.equal(cortado.titulo, 'Comercialização da segunda torre e das lojas do térreo voltadas para a avenida');
  }
});
