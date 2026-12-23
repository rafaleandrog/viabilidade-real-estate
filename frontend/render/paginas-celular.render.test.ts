// Render da navegação de páginas do estudo.
//  · Preliminar (Rodada 18, fase 15, D13/D14): a mesma barra de etapas do
//    Avançado em toda largura. Ver o topo de `casos/paginas-celular.ts`.
//  · Avançado (Rodada 18, fase 4, D13): UMA barra de etapas em toda largura,
//    em todas as páginas, e a lista lateral nunca.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { verificarRender } from '../../scripts/render-check.mjs';
import { larguraComOverflowDeDocumento, motivoParaPular, relato } from './apoio.js';

const pular = await motivoParaPular();

const LARGURAS_PRELIMINAR = [1360, 900, 390];
let medidaPreliminar: Promise<any> | null = null;
const preliminar = () => (medidaPreliminar ??= verificarRender({ caso: 'paginas-celular-preliminar', larguras: LARGURAS_PRELIMINAR }));

test('Preliminar: a barra de etapas aparece nas 4 páginas, em toda largura, sem lista lateral', { skip: pular ?? false }, async () => {
  const a = await preliminar();
  assert.deepEqual(a.erroConsole, [], 'a página lançou erro durante a montagem' + relato(a));
  assert.deepEqual(larguraComOverflowDeDocumento(a), [], 'o documento rolou na horizontal' + relato(a));
  for (const l of LARGURAS_PRELIMINAR) {
    const m = a.extra?.[String(l)] as any;
    assert.ok(m, `o caso não devolveu a medida em ${l}px` + relato(a));
    assert.equal(m.porPagina.length, 4, `${l}px: a medida não percorreu as 4 páginas`);
    for (const p of m.porPagina) {
      assert.equal(p.visivel, true, `${l}px, ${p.pagina}: a barra de etapas sumiu ou está escondida`);
      assert.equal(p.abas, 4, `${l}px, ${p.pagina}: a barra tem ${p.abas} etapas, e não 4`);
      assert.equal(p.ativa, p.pagina, `${l}px, ${p.pagina}: a barra marca ${p.ativa}`);
      assert.equal(p.slot, p.pagina, `${l}px, ${p.pagina}: a página foi para o slot ${p.slot}`);
      assert.equal(p.conteudo, true, `${l}px, ${p.pagina}: o conteúdo da página não foi distribuído a um slot da barra`);
      assert.equal(p.ocupaLargura, true, `${l}px, ${p.pagina}: a barra não ocupa a largura da tela`);
    }
    assert.equal(m.listaLateral, 0, `${l}px: a lista lateral (urbi-nav / .nav-col) voltou ao Preliminar`);
    assert.equal(m.emitido, 'graficos', `${l}px: selecionar Gráficos na barra emitiu ${m.emitido}`);
    assert.equal(m.emitidoPorSubAba, null, `${l}px: escolher uma sub-aba trocou de página (${m.emitidoPorSubAba})`);
  }
});

test('Preliminar: a faixa do topo mostra o Resultado de Gráficos, e Premissas tem os blocos recolhíveis', { skip: pular ?? false }, async () => {
  const a = await preliminar();
  for (const l of LARGURAS_PRELIMINAR) {
    const m = a.extra?.[String(l)] as any;
    assert.ok(m, `o caso não devolveu a medida em ${l}px` + relato(a));
    assert.match(m.resultadoFaixa ?? '', /\d/, `${l}px: a faixa não mostra o Resultado (${m.resultadoFaixa})`);
    assert.equal(m.resultadoFaixa, m.resultadoGraficos,
      `${l}px: o Resultado da faixa (${m.resultadoFaixa}) difere do de Gráficos (${m.resultadoGraficos})`);
    // Blocos recolhíveis: o grupo da sub-aba (Terreno & Áreas) abre expandido; Imagem principal nasce recolhida.
    const terreno = m.cartoes.find((c: any) => c.titulo === 'Terreno & Áreas');
    assert.ok(terreno, `${l}px: o grupo Terreno & Áreas não é um cartão recolhível (${JSON.stringify(m.cartoes)})`);
    assert.equal(terreno.fechado, false, `${l}px: Terreno & Áreas nasce recolhido`);
    assert.equal(m.cartoes.find((c: any) => c.titulo === 'Imagem principal')?.fechado, true, `${l}px: Imagem principal deveria nascer recolhida`);
    // Cada cartão tem a sua chave: estado lembrado de um não vaza para os outros.
    assert.equal(new Set(m.cartoes.map((c: any) => c.id)).size, m.cartoes.length, `${l}px: cartões com o mesmo id: ${JSON.stringify(m.cartoes)}`);
    assert.ok(m.cartoes.every((c: any) => /^premissas-[a-z]+$/.test(c.id)), `${l}px: id de cartão inválido: ${JSON.stringify(m.cartoes)}`);
  }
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
