// Render da #1035 (decisão do dono, opção 2): no celular a navegação de
// páginas do estudo é a barra do `urbi-abas`; no desktop, a lista lateral.
// Ver o topo de `casos/paginas-celular.ts`.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { verificarRender } from '../../scripts/render-check.mjs';
import { larguraComOverflowDeDocumento, motivoParaPular, relato } from './apoio.js';

const pular = await motivoParaPular();

const CASOS = [
  // `ativa`: a página com que cada caso monta (Empreendimento no Avançado, pelo
  // caso data-room; Premissas no Preliminar, a página inicial).
  { caso: 'paginas-celular-avancado', paginas: 9, ativa: 'empreendimento', emitido: 'custos' },
  { caso: 'paginas-celular-preliminar', paginas: 4, ativa: 'premissas', emitido: 'graficos' },
];

for (const c of CASOS) {
  test(`${c.caso}: barra de abas no celular, lista lateral no desktop, mesma navegação`, { skip: pular ?? false }, async () => {
    const a = await verificarRender({ caso: c.caso, larguras: [1280, 390] });
    assert.deepEqual(a.erroConsole, [], 'a página lançou erro durante a montagem' + relato(a));
    assert.deepEqual(larguraComOverflowDeDocumento(a), [], 'o documento rolou na horizontal' + relato(a));
    const d = a.extra?.['1280'] as any;
    assert.equal(d.listaVisivel, true, 'no desktop a lista lateral de páginas sumiu');
    assert.equal(d.barraVisivel, false, 'no desktop a barra de abas de páginas apareceu');
    const m = a.extra?.['390'] as any;
    assert.equal(m.listaVisivel, false, 'no celular a lista lateral de páginas continua');
    assert.equal(m.barraVisivel, true, 'no celular a barra de abas de páginas não apareceu');
    assert.equal(m.paginas.length, c.paginas, `a barra não tem as ${c.paginas} páginas: ${m.paginas}`);
    assert.equal(m.barraOcupaLargura, true, 'no celular a barra de páginas não ocupa a largura da página');
    assert.equal(m.ativa, c.ativa, `a barra destaca ${m.ativa}, e não a página aberta (${c.ativa})`);
    assert.equal(m.emitido, c.emitido, `selecionar na barra emitiu ${m.emitido}, e não ${c.emitido}`);
  });
}
