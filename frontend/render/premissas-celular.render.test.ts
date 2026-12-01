// Render da #1034: Áreas e Produtos editáveis no celular sem rolagem lateral;
// no desktop, a tabela com cabeçalho continua. Ver `casos/premissas-celular.ts`.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { verificarRender } from '../../scripts/render-check.mjs';
import { larguraComOverflowDeDocumento, motivoParaPular, relato } from './apoio.js';

const pular = await motivoParaPular();

for (const caso of ['premissas-celular-areas', 'premissas-celular-produtos']) {
  test(`${caso}: no celular todo campo à vista sem rolar; no desktop, a tabela com cabeçalho`, { skip: pular ?? false }, async () => {
    const a = await verificarRender({ caso, larguras: [1280, 390, 360] });
    assert.deepEqual(a.erroConsole, [], 'a página lançou erro durante a montagem' + relato(a));
    assert.deepEqual(larguraComOverflowDeDocumento(a), [], 'o documento rolou na horizontal' + relato(a));
    assert.equal((a.extra?.['1280'] as any).cabecalhoVisivel, true, 'o desktop perdeu o cabeçalho da tabela');
    for (const l of [390, 360]) {
      const x = a.extra?.[String(l)] as any;
      assert.ok(x.campos > 0, `em ${l}px a tabela não tem campo nenhum — o caso não mede nada`);
      assert.equal(x.cabecalhoVisivel, false, `em ${l}px o cabeçalho da tabela continua à vista (modo bloco não aplicado)`);
      assert.equal(x.cabecalhoNaArvore, true, `em ${l}px o cabeçalho saiu da árvore de acessibilidade (display: none) — as células perdem a coluna`);
      assert.equal(x.celulasForaDaArvore, 0, `em ${l}px ${x.celulasForaDaArvore} célula(s) com display:none — as seguintes mudariam de coluna para o leitor de tela`);
      assert.equal(x.celulasSemPapel, 0, `em ${l}px ${x.celulasSemPapel} célula(s)/tabela sem papel ARIA explícito`);
      assert.equal(x.camposFora, 0, `em ${l}px ${x.camposFora} de ${x.campos} campos ficam fora da área visível`);
      assert.equal(x.cabe, true, `em ${l}px a tabela ainda precisa rolar na horizontal`);
      assert.equal(x.numericosSemNome, 0, `em ${l}px ${x.numericosSemNome} campo(s) numérico(s) sem nome acessível — sem o cabeçalho, o leitor de tela não os distingue`);
      assert.equal(x.controlesSemNome, 0, `em ${l}px ${x.controlesSemNome} urbi-input/urbi-select sem grupo rotulado na célula`);
    }
  });
}
