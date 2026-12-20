// Render da navegação de páginas do estudo.
//  · Preliminar (#1035, decisão do dono, opção 2): barra de abas no celular,
//    lista lateral no desktop. Ver o topo de `casos/paginas-celular.ts`.
//  · Avançado (Rodada 18, fase 4, D13): UMA barra de etapas em toda largura,
//    em todas as páginas, e a lista lateral nunca.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { verificarRender } from '../../scripts/render-check.mjs';
import { larguraComOverflowDeDocumento, motivoParaPular, relato } from './apoio.js';

const pular = await motivoParaPular();

test('paginas-celular-preliminar: barra de abas no celular, lista lateral no desktop, mesma navegação', { skip: pular ?? false }, async () => {
  const a = await verificarRender({ caso: 'paginas-celular-preliminar', larguras: [1280, 390] });
  assert.deepEqual(a.erroConsole, [], 'a página lançou erro durante a montagem' + relato(a));
  assert.deepEqual(larguraComOverflowDeDocumento(a), [], 'o documento rolou na horizontal' + relato(a));
  const d = a.extra?.['1280'] as any;
  assert.equal(d.listaVisivel, true, 'no desktop a lista lateral de páginas sumiu');
  assert.equal(d.barraVisivel, false, 'no desktop a barra de abas de páginas apareceu');
  const m = a.extra?.['390'] as any;
  assert.equal(m.listaVisivel, false, 'no celular a lista lateral de páginas continua');
  assert.equal(m.barraVisivel, true, 'no celular a barra de abas de páginas não apareceu');
  assert.equal(m.paginas.length, 4, `a barra não tem as 4 páginas: ${m.paginas}`);
  assert.equal(m.barraOcupaLargura, true, 'no celular a barra de páginas não ocupa a largura da página');
  assert.equal(m.ativa, 'premissas', `a barra destaca ${m.ativa}, e não a página aberta (premissas)`);
  assert.equal(m.emitido, 'graficos', `selecionar na barra emitiu ${m.emitido}, e não graficos`);
});

const LARGURAS_AVANCADO = [1360, 900, 390];
let medidaAvancado: Promise<any> | null = null;
const avancado = () => (medidaAvancado ??= verificarRender({ caso: 'paginas-celular-avancado', larguras: LARGURAS_AVANCADO }));

test('Avançado: a barra de etapas aparece em TODAS as páginas, em toda largura, com a etapa aberta marcada', { skip: pular ?? false }, async () => {
  const a = await avancado();
  assert.deepEqual(a.erroConsole, [], 'a página lançou erro durante a montagem' + relato(a));
  assert.deepEqual(larguraComOverflowDeDocumento(a), [], 'o documento rolou na horizontal' + relato(a));
  for (const l of LARGURAS_AVANCADO) {
    const m = a.extra?.[String(l)] as any;
    assert.ok(m, `o caso não devolveu a medida em ${l}px` + relato(a));
    assert.equal(m.porPagina.length, 8, `${l}px: a medida não percorreu as 8 páginas`);
    for (const p of m.porPagina) {
      assert.equal(p.barra, true, `${l}px, ${p.pagina}: a barra de etapas sumiu`);
      assert.equal(p.visivel, true, `${l}px, ${p.pagina}: a barra de etapas está escondida`);
      assert.equal(p.abas, 8, `${l}px, ${p.pagina}: a barra tem ${p.abas} etapas, e não 8`);
      assert.equal(p.ativa, p.pagina, `${l}px, ${p.pagina}: a barra marca ${p.ativa}`);
      assert.equal(p.slot, p.pagina, `${l}px, ${p.pagina}: a página foi para o slot ${p.slot}`);
      assert.equal(p.conteudo, true, `${l}px, ${p.pagina}: o conteúdo da página não foi distribuído a um slot da barra`);
      assert.equal(p.ocupaLargura, true, `${l}px, ${p.pagina}: a barra não ocupa a largura da tela`);
    }
    assert.equal(m.emitido, 'custos', `${l}px: selecionar Custos na barra emitiu ${m.emitido}, e não o slug custos`);
    assert.equal(m.emitidoPorSubAba, null, `${l}px: escolher uma sub-aba trocou de página (${m.emitidoPorSubAba})`);
  }
});

test('Avançado: a lista lateral de páginas não volta, em nenhuma largura', { skip: pular ?? false }, async () => {
  const a = await avancado();
  for (const l of LARGURAS_AVANCADO) {
    const m = a.extra?.[String(l)] as any;
    assert.ok(m, `o caso não devolveu a medida em ${l}px` + relato(a));
    assert.equal(m.listaLateral, 0, `${l}px: a lista lateral (urbi-nav / .nav-col) voltou ao Avançado`);
  }
});
