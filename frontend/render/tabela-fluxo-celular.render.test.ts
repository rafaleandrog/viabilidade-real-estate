// Render da #1029: no celular, só o nome da linha fica preso e os meses
// aparecem ao rolar; no desktop, as quatro colunas continuam presas.
// Ver o topo de `casos/tabela-fluxo-celular.ts`.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { verificarRender } from '../../scripts/render-check.mjs';
import { declaracoesOciosas, larguraComOverflowDeDocumento, motivoParaPular, naoDeclaradas, relato } from './apoio.js';

const pular = await motivoParaPular();

test('Fluxo de Caixa no celular: as colunas presas não cobrem a tabela, e o último mês aparece rolando', { skip: pular ?? false }, async () => {
  const a = await verificarRender({ caso: 'tabela-fluxo-celular', larguras: [1280, 390, 360] });
  assert.deepEqual(a.erroConsole, [], 'a página lançou erro durante a montagem' + relato(a));
  assert.deepEqual(naoDeclaradas(a), [], 'prop que o stub não reproduz, em uso e não declarada' + relato(a));
  assert.deepEqual(declaracoesOciosas(a), [], 'declaração ociosa em aceitaNaoReproduzido' + relato(a));
  assert.equal(a.montagem?.assentou, true, 'o Lit não assentou antes da medição' + relato(a));
  assert.deepEqual(larguraComOverflowDeDocumento(a), [], 'o documento rolou na horizontal' + relato(a));

  const desk = a.extra?.['1280'] as any;
  assert.deepEqual(desk?.presas, ['c1', 'c4', 'c5', 'c6'], 'no desktop as quatro colunas deixaram de ser presas' + relato(a));
  // Cabeçalho do estudo, faixa de indicadores e barra ficam parados no computador:
  // 324px com os primitivos reais. A medida da tela inteira é a de `scripts/celular/rodar.mjs`.
  assert.ok(desk.sobraDaJanela >= 324, `a tabela deixa ${desk.sobraDaJanela}px para o que fica parado acima dela`);
  for (const l of [390, 360]) {
    const x = a.extra?.[String(l)] as any;
    assert.ok(x, `o caso não devolveu a medida extra em ${l}px` + relato(a));
    assert.deepEqual(x.presas, ['c1'], `em ${l}px há coluna presa além do nome da linha: ${x.presas}`);
    assert.ok(x.fimDasPresas < x.areaVisivel / 2,
      `em ${l}px as colunas presas ocupam ${x.fimDasPresas}px de ${x.areaVisivel}px visíveis`);
    assert.equal(x.ultimoMesVisivel, true, `em ${l}px o último mês não aparece com a tabela rolada até o fim`);
    assert.equal(x.cabecalhoAlinhado, true, `em ${l}px o cabeçalho de Total desalinhou da coluna ao rolar`);
  }
});
