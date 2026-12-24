// Data room — agrupamento puro. Não prova fiação em tela.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  agruparDataRoom,
  categoriaVisivel,
  CATEGORIAS_DATA_ROOM,
  checklistDataRoom,
  checklistDoPainel,
  CHECKLIST_DATA_ROOM,
  type CategoriaDataRoom,
  deveRecarregarDataRoom,
  respostaDaCargaVale,
  categoriaIncompleta,
} from './data-room.js';

const total = (g: Record<CategoriaDataRoom, unknown[]>) =>
  Object.values(g).reduce((s, l) => s + l.length, 0);

const emp = (id: number, categoria: string, nome = `a${id}.png`) => ({
  id, categoria, nome_arquivo: nome, documento: id, url: `/u/${id}`, ordem: id, principal: categoria === 'imagem_principal',
});
const novo = (id: number, extra: Record<string, unknown>) => ({
  id, categoria: null, documento: null, nome_arquivo: null, url: null, ordem: id, principal: false, ...extra,
});
const apelo = (id: number, tipo_dado: string | null, extra: Record<string, unknown> = {}) => ({
  id, tipo_dado, nome_arquivo: `p${id}.pdf`, documento: `d${id}`, url: `/ap/${id}?t=1`, texto_adicional: null, ...extra,
});

test('ordem e rótulos das categorias', () => {
  assert.deepEqual(CATEGORIAS_DATA_ROOM.map((c) => c.id),
    ['terreno', 'juridico', 'projeto', 'comercial', 'financeiro', 'outros']);
  assert.deepEqual(CATEGORIAS_DATA_ROOM.map((c) => c.rotulo),
    ['Terreno', 'Jurídico', 'Projeto', 'Comercial', 'Financeiro', 'Outros']);
});

test('mapa de cada tipo e conservação da contagem', () => {
  const e = [emp(1, 'imagem_principal'), emp(2, 'render'), emp(3, 'planta')];
  const a = [apelo(1, 'anuncios'), apelo(2, 'populacao'), apelo(3, 'mercado'), apelo(4, 'outro')];
  const g = agruparDataRoom(e, a);
  assert.equal(g.projeto.length, 3);
  assert.equal(g.comercial.length, 3);
  assert.equal(g.outros.length, 1);
  assert.equal(total(g), e.length + a.length);
  assert.deepEqual(g.projeto.map((i) => i.rotuloTipo), ['Imagem', 'Imagem', 'Imagem']);
  assert.deepEqual(g.comercial.map((i) => i.rotuloTipo),
    ['Apelo Comercial · Anúncios', 'Apelo Comercial · População', 'Apelo Comercial · Mercado']);
  assert.equal(g.projeto[0].origem, 'empreendimento');
  assert.equal(g.projeto[0].url, '/u/1');
});

test('todas as 6 chaves presentes mesmo vazio', () => {
  const g = agruparDataRoom([], []);
  assert.deepEqual(Object.keys(g).sort(),
    ['comercial', 'financeiro', 'juridico', 'outros', 'projeto', 'terreno']);
  assert.equal(total(g), 0);
});

test('fonte do Apelo com tipo desconhecido, nulo ou herdado de Object vai para outros e nunca some', () => {
  const g = agruparDataRoom([], [apelo(1, null), apelo(2, 'coisa'), apelo(3, 'toString')]);
  assert.equal(g.outros.length, 3);
  assert.equal(total(g), 3);
});

test('documento antigo, sem seção nem nome: Projeto, com o nome do arquivo', () => {
  const g = agruparDataRoom([
    emp(1, 'render'), novo(2, { nome_arquivo: 'sem-categoria.pdf', documento: 2 }),
    novo(3, { secao: 'constructor', nome: 'seção estranha', documento: 3 }),
  ], []);
  assert.deepEqual(g.projeto.map((i) => i.nome), ['a1.png', 'sem-categoria.pdf', 'seção estranha']);
  assert.equal(total(g), 3);
});

test('item novo: seção, nome e tipo; link nunca tem endereço de arquivo', () => {
  const g = agruparDataRoom([
    novo(1, { secao: 'juridico', nome: 'Contrato', nome_arquivo: 'c.docx', documento: 9, url: '/u/9', criado_em: '2026-12-01' }),
    novo(2, { secao: 'juridico', nome: 'Processo', link: 'https://a.com/x.png', url: '/u/errado' }),
    novo(3, { secao: 'terreno', nome: 'Vencido', nome_arquivo: 'v.png' }),
    novo(4, { secao: 'terreno', nome: 'Sem endereço', nome_arquivo: 'v.png', documento: 4 }),
  ], []);
  assert.deepEqual(g.juridico.map((i) => [i.nome, i.familia, i.url, i.link, i.disponivel]), [
    ['Contrato', 'word', '/u/9', null, true],
    ['Processo', 'link', null, 'https://a.com/x.png', true],
  ]);
  assert.deepEqual(g.terreno.map((i) => i.disponivel), [false, false]);
});

test('sem endereço: o que sumiu é indisponível; o que falhou agora continua guardado', () => {
  const g = agruparDataRoom([
    novo(1, { secao: 'terreno', documento: 1, url: null, url_falhou: false }),
    novo(2, { secao: 'terreno', documento: 2, url: null, url_falhou: true }),
    novo(3, { secao: 'terreno', documento: 3, url: '/u/3', url_falhou: false }),
    novo(4, { secao: 'terreno', link: 'https://a.com/' }),
  ], [
    apelo(5, 'mercado'), apelo(6, 'mercado', { url: null }), apelo(7, 'mercado', { url: null, url_falhou: true }),
    apelo(8, 'mercado', { documento: null, url: null }), apelo(9, 'mercado', { nome_arquivo: null, documento: null, url: null, texto_adicional: 't' }),
  ]);
  const estado = (i: any) => [i.id, i.disponivel, i.falhouAgora];
  assert.deepEqual(g.terreno.map(estado), [[1, false, false], [2, true, true], [3, true, false], [4, true, false]]);
  assert.deepEqual(g.comercial.map(estado), [[5, true, false], [6, false, false], [7, true, true], [8, false, false], [9, true, false]]);
  // A fonte vencida continua atendendo à pendência: ela foi anexada, e a nota já saiu dela.
  assert.equal(checklistDataRoom(agruparDataRoom([], [apelo(6, 'mercado', { url: null })])).comercial[2].presente, true);
});

test('fonte só de texto', () => {
  const longo = 'x'.repeat(100);
  const g = agruparDataRoom([], [
    { id: 9, tipo_dado: 'mercado', nome_arquivo: null, documento: null, texto_adicional: longo },
  ]);
  const i = g.comercial[0];
  assert.equal(i.soTexto, true);
  assert.equal(i.nome, `Texto: ${'x'.repeat(60)}`);
  assert.equal(i.url, null);
  const comArquivo = agruparDataRoom([], [apelo(1, 'mercado', { texto_adicional: 'obs' })]);
  assert.equal(comArquivo.comercial[0].soTexto, false);
  assert.equal(comArquivo.comercial[0].nome, 'p1.pdf');
});

test('checklist com presente e ausente', () => {
  const c = checklistDataRoom(agruparDataRoom([emp(1, 'render')], [apelo(1, 'mercado')]));
  assert.deepEqual(c.projeto, [
    { rotulo: 'Imagem principal', presente: false, estado: 'pendente' },
    { rotulo: 'Documento de projeto', presente: true, estado: 'presente' },
  ]);
  assert.deepEqual(c.comercial.map((x) => x.presente), [false, false, true]);
  assert.deepEqual(c.terreno, []);
  assert.deepEqual(c.outros, []);
});

test('checklist olha o Data room novo: principal em qualquer seção, link conta, vencido e a própria principal não', () => {
  const projeto = (docs: any[]) => checklistDataRoom(agruparDataRoom(docs, [])).projeto.map((x) => x.presente);
  assert.deepEqual(projeto([novo(1, { secao: 'comercial', nome_arquivo: 'c.png', documento: 1, url: '/u/1', principal: true })]), [true, false]);
  assert.deepEqual(projeto([emp(1, 'imagem_principal')]), [true, false], 'a principal não vale também como documento');
  assert.deepEqual(projeto([novo(1, { secao: 'projeto', nome: 'l', link: 'https://a.com/' })]), [false, true]);
  assert.deepEqual(projeto([novo(1, { secao: 'juridico', nome: 'l', link: 'https://a.com/' })]), [false, false]);
  assert.deepEqual(projeto([novo(1, { secao: 'projeto', nome: 'vencido' })]), [false, false]);
  assert.deepEqual(projeto([novo(1, { secao: 'projeto', nome: 'sem endereço', documento: 1 })]), [false, false]);
});

test('checklist não confunde origem: tipo do apelo não marca empreendimento', () => {
  const c = checklistDataRoom(agruparDataRoom([], [apelo(1, 'anuncios')]));
  assert.ok(c.projeto.every((x) => !x.presente));
  assert.equal(c.comercial[0].presente, true);
});

test('checklist: fonte indisponível vira "indisponivel", nunca "pendente"', () => {
  const g = agruparDataRoom([emp(1, 'render')], null);
  const c = checklistDataRoom(g, { apelo: true });
  assert.deepEqual(c.projeto.map((x) => x.estado), ['pendente', 'presente']);
  assert.deepEqual(c.comercial.map((x) => x.estado), ['indisponivel', 'indisponivel', 'indisponivel']);
  assert.ok(c.comercial.every((x) => !x.presente));
  const d = checklistDataRoom(agruparDataRoom(null, [apelo(1, 'mercado')]), { empreendimento: true });
  assert.deepEqual(d.projeto.map((x) => x.estado), ['indisponivel', 'indisponivel']);
  assert.deepEqual(d.comercial.map((x) => x.estado), ['pendente', 'pendente', 'presente']);
  // sem o argumento, nada é indisponível
  assert.ok(checklistDataRoom(g).comercial.every((x) => x.estado === 'pendente'));
});

test('painel do Avançado: Comercial não cobra checklist, mas o modelo e as fontes seguem', () => {
  // O modelo continua com os três itens do apelo: o estado das etapas os conta em Análise de mercado.
  assert.deepEqual(CHECKLIST_DATA_ROOM.comercial.map((c) => c.tipo), ['anuncios', 'populacao', 'mercado']);
  const g = agruparDataRoom([emp(1, 'render')], [apelo(1, 'anuncios')]);
  const painel = checklistDoPainel(g);
  assert.deepEqual(painel.comercial, []);
  assert.equal(g.comercial.length, 1, 'a fonte do apelo segue listada na categoria');
  // O resto do checklist é idêntico ao completo, inclusive o estado indisponível.
  assert.deepEqual(painel.projeto, checklistDataRoom(g).projeto);
  const semEmp = agruparDataRoom(null, null);
  assert.deepEqual(checklistDoPainel(semEmp, { empreendimento: true, apelo: true }).projeto.map((x) => x.estado),
    ['indisponivel', 'indisponivel']);
  assert.deepEqual(checklistDoPainel(semEmp, { apelo: true }).comercial, []);
});

test('entradas nulas ou indefinidas', () => {
  assert.equal(total(agruparDataRoom(null, undefined)), 0);
  const g = agruparDataRoom([null as any, emp(1, 'planta')], [undefined as any]);
  assert.equal(total(g), 1); // null/undefined não são documento: descartados
});

test('não muta as entradas', () => {
  const e = [emp(1, 'render')];
  const a = [apelo(1, 'anuncios')];
  const antes = JSON.stringify([e, a]);
  agruparDataRoom(e, a);
  assert.equal(JSON.stringify([e, a]), antes);
});

test('categoriaVisivel: Outros só com fonte do Apelo dentro, ou se ela não carregou', () => {
  assert.equal(categoriaVisivel('terreno', [], {}), true);
  assert.equal(categoriaVisivel('outros', [], {}), false);
  assert.equal(categoriaVisivel('outros', [], { apelo: true }), true);
  assert.equal(categoriaVisivel('outros', agruparDataRoom([], [apelo(1, 'outro')]).outros, {}), true);
});

test('deveRecarregarDataRoom: só na volta (inativa -> ativa) com carga prévia', () => {
  assert.equal(deveRecarregarDataRoom(false, true, true), true);
  assert.equal(deveRecarregarDataRoom(false, true, false), false); // nunca carregou: o fluxo normal cuida
  assert.equal(deveRecarregarDataRoom(true, true, true), false);   // já estava ativa
  assert.equal(deveRecarregarDataRoom(true, false, true), false);  // saindo
  assert.equal(deveRecarregarDataRoom(false, false, true), false);
});

test('respostaDaCargaVale: só a carga mais recente do estudo atual atualiza a tela', () => {
  assert.equal(respostaDaCargaVale(2, 2, 7, 7), true);   // resposta atual aceita
  assert.equal(respostaDaCargaVale(1, 2, 7, 7), false);  // superada, mesmo estudo: descartada
  assert.equal(respostaDaCargaVale(2, 2, 7, 8), false);  // estudo trocado: descartada
  assert.equal(respostaDaCargaVale(1, 2, 7, 8), false);
});

test('categoriaIncompleta: Comercial depende das duas fontes; Outros só do Apelo; as demais só dos documentos do estudo', () => {
  assert.deepEqual(CATEGORIAS_DATA_ROOM.map((c) => c.id).filter((c) => categoriaIncompleta(c, { apelo: true })), ['comercial', 'outros']);
  assert.deepEqual(CATEGORIAS_DATA_ROOM.map((c) => c.id).filter((c) => categoriaIncompleta(c, { empreendimento: true })),
    ['terreno', 'juridico', 'projeto', 'comercial', 'financeiro']);
  assert.equal(categoriaIncompleta('outros', {}), false);
});
