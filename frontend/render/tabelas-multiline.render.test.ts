// Render da #1032: as `urbi-tabela` do Painel, dos Terrenos, do orçamento de
// Custos e da sequência do Funding entram no modo responsivo do primitivo.
// Ver o topo de `casos/tabelas-multiline.ts`. Benchmark e Curvas (telas de
// configuração) recebem o mesmo atributo e não têm caso de render próprio:
// a conferência visual delas fica declarada no corpo do PR.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { verificarRender } from '../../scripts/render-check.mjs';
import { motivoParaPular, relato } from './apoio.js';

const pular = await motivoParaPular();

for (const caso of ['tabelas-multiline-painel', 'tabelas-multiline-terrenos', 'tabelas-multiline-custos', 'tabelas-multiline-funding']) {
  test(`${caso}: toda urbi-tabela da tela está em responsivo="multiline"`, { skip: pular ?? false }, async () => {
    const a = await verificarRender({ caso, larguras: [390] });
    assert.deepEqual(a.erroConsole, [], 'a página lançou erro durante a montagem' + relato(a));
    const x = a.extra?.['390'] as any;
    assert.ok(x?.responsivo?.length > 0, 'a tela não montou nenhuma urbi-tabela' + relato(a));
    assert.ok(x.responsivo.every((r: string | null) => r === 'multiline'),
      `urbi-tabela fora do modo responsivo: ${JSON.stringify(x.responsivo)}`);
  });
}
