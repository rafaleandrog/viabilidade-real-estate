import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  coletarPaginas, idsParcelamentosRegularizacao, loteForaDaRegularizacao, estudosDoTerreno, filtrarTerrenos,
} from './terrenos-nucleo.js';

test('idsParcelamentosRegularizacao: só regularizacao verdadeira; ausente/falsa fica fora', () => {
  const parc = [
    { id: 10, regularizacao: true },
    { id: 11, regularizacao: false },
    { id: 12, regularizacao: null },
    { id: 13 },
    { id: 14, regularizacao: 'true' },
    { id: 15, regularizacao: 'false' },
    { id: 16, regularizacao: 1, setor_habitacional_id: 3 },
    { id: 17, regularizacao: false, setor_habitacional_id: 3 },
  ];
  assert.deepEqual([...idsParcelamentosRegularizacao(parc)].sort(), [10, 14, 16]);
  assert.equal(idsParcelamentosRegularizacao([]).size, 0);
});

test('loteForaDaRegularizacao: entra o que não é regularização, inclusive sem parcelamento', () => {
  const reg = new Set([10]);
  assert.equal(loteForaDaRegularizacao({ parcelamento_id: 10 }, reg), false);
  assert.equal(loteForaDaRegularizacao({ parcelamento_id: '10' }, reg), false);
  assert.equal(loteForaDaRegularizacao({ parcelamento_id: 11 }, reg), true);
  assert.equal(loteForaDaRegularizacao({ parcelamento_id: null }, reg), true);
  assert.equal(loteForaDaRegularizacao({}, reg), true);
  assert.equal(loteForaDaRegularizacao({ parcelamento_id: 10 }, new Set()), true, 'nenhum parcelamento de regularização');
});

test('loteForaDaRegularizacao é fail-closed: sem conjunto resolvido nenhum lote passa', () => {
  assert.equal(loteForaDaRegularizacao({ parcelamento_id: 11 }, null), false);
  assert.equal(loteForaDaRegularizacao({ parcelamento_id: null }, null), false);
  assert.equal(loteForaDaRegularizacao({}, null), false);
});

test('coletarPaginas acumula até a página vir incompleta ou acabar `paginas`', async () => {
  const pedidas: number[] = [];
  const cheia = (n: number) => Array.from({ length: 2 }, (_, i) => ({ id: n * 10 + i }));
  const r = await coletarPaginas(async (p) => {
    pedidas.push(p);
    return p < 3 ? { dados: cheia(p), paginas: 3 } : { dados: [{ id: 99 }], paginas: 3 };
  }, 2);
  assert.deepEqual(pedidas, [1, 2, 3]);
  assert.equal(r.length, 5);

  // `paginas` corta mesmo com página cheia.
  const cortadas: number[] = [];
  await coletarPaginas(async (p) => { cortadas.push(p); return { dados: cheia(p), paginas: 1 }; }, 2);
  assert.deepEqual(cortadas, [1]);

  // Página vazia legítima é `{ dados: [] }`; resposta sem `dados` não é página: ver o teste de erro abaixo.
  assert.deepEqual(await coletarPaginas(async () => ({ dados: [] }), 2), []);
});

test('coletarPaginas: `paginas` manda — página curta por teto de servidor menor NÃO encerra a coleta', async () => {
  const pedidas: number[] = [];
  // Servidor clampeia em 2 por página (o pedido foi 200): 3 páginas, a última com 1 item.
  const r = await coletarPaginas(async (p) => {
    pedidas.push(p);
    return { dados: p < 3 ? [{ id: p * 10 }, { id: p * 10 + 1 }] : [{ id: 99 }], paginas: 3 };
  }, 200);
  assert.deepEqual(pedidas, [1, 2, 3]);
  assert.equal(r.length, 5);
});

test('coletarPaginas: sem `paginas`, página incompleta encerra; cheia continua; vazia sempre encerra', async () => {
  const a: number[] = [];
  await coletarPaginas(async (p) => { a.push(p); return { dados: p === 1 ? [{ id: 1 }, { id: 2 }] : [{ id: 3 }] }; }, 2);
  assert.deepEqual(a, [1, 2], 'cheia (2) continua; incompleta (1) encerra');

  const b: number[] = [];
  await coletarPaginas(async (p) => { b.push(p); return { dados: p < 3 ? [{ id: p }, { id: p + 10 }] : [] }; }, 2);
  assert.deepEqual(b, [1, 2, 3], 'página vazia encerra mesmo sem `paginas`');

  const c: number[] = [];
  await coletarPaginas(async (p) => { c.push(p); return { dados: [], paginas: 9 }; }, 2);
  assert.deepEqual(c, [1], 'vazia encerra mesmo quando `paginas` promete mais');
});

test('coletarPaginas: bater o teto de páginas sem ver a última LANÇA — lista parcial nunca é devolvida', async () => {
  let chamadas = 0;
  // Servidor que ignora `pagina` e devolve sempre uma página cheia, sem `paginas`.
  await assert.rejects(
    coletarPaginas(async () => { chamadas++; return { dados: [{ id: 1 }, { id: 2 }] }; }, 2),
    /incompleta/,
  );
  assert.equal(chamadas, 500);
});

test('coletarPaginas: resposta de erro (resolvida, não lançada) ou sem `dados` LANÇA, na 1ª página e nas seguintes', async () => {
  await assert.rejects(coletarPaginas(async () => ({ erro: true, mensagem: 'sem permissão' }), 2), /sem permissão/);
  await assert.rejects(coletarPaginas(async () => ({}), 2), /inesperada/);
  await assert.rejects(coletarPaginas(async () => ({ dados: 'x' }), 2), /inesperada/);
  // Erro numa página tardia: o prefixo já coletado não é devolvido como se fosse tudo.
  await assert.rejects(
    coletarPaginas(async (p) => (p === 1 ? { dados: [{ id: 1 }, { id: 2 }], paginas: 3 } : { erro: true, mensagem: 'falhou' }), 2),
    /falhou/,
  );
});

test('estudosDoTerreno: casa id E tipo do vínculo; id em texto serve, terreno manual não é vínculo', () => {
  const estudos = [
    { id: 1, imoveis: [{ imovel_nucleo_id: 7, tipo_imovel: 'gleba' }] },
    { id: 2, imoveis: [{ imovel_nucleo_id: 7, tipo_imovel: 'lote' }] },
    { id: 3, imoveis: [{ imovel_nucleo_id: 5, tipo_imovel: 'gleba' }, { imovel_nucleo_id: '7', tipo_imovel: 'gleba' }] },
    { id: 4, imoveis: [], terreno_manual_nome: 'Gleba 7' },
    { id: 5 },
    // Vínculo gravado sem tipo: só o id decide.
    { id: 6, imoveis: [{ imovel_nucleo_id: 7, tipo_imovel: null }] },
  ];
  assert.deepEqual(estudosDoTerreno(estudos, { id: 7, _tipo: 'gleba' }).map((e) => e.id), [1, 3, 6]);
  assert.deepEqual(estudosDoTerreno(estudos, { id: 7, _tipo: 'lote' }).map((e) => e.id), [2, 6]);
  assert.deepEqual(estudosDoTerreno(estudos, { id: 8, _tipo: 'lote' }), []);
});

test('filtrarTerrenos: tipo e busca somam; a busca ignora acento e caixa e alcança rua, número e quadra', () => {
  const t = [
    { id: 1, id_legivel: 'GL-1', _tipo: 'gleba', nome: 'Estância' },
    { id: 2, id_legivel: 'LT-2', _tipo: 'lote', rua: 'Rua das Águas', numero_lote: '4910', quadra: 'Q 7' },
    { id: 3, _tipo: 'lote' },
  ];
  const cadastros = new Map([[1, { cidade: 'Goiânia', uf: 'GO', localizacao: 'Setor Bueno' }], [3, { cidade: null }]]);
  const ids = (tipo: string, busca: string) => filtrarTerrenos(t, tipo, busca, cadastros).map((x) => x.id);
  assert.deepEqual(ids('', ''), [1, 2, 3]);
  assert.deepEqual(ids('', '  '), [1, 2, 3], 'só espaço não filtra');
  assert.deepEqual(ids('lote', ''), [2, 3]);
  assert.deepEqual(ids('', 'AGUAS'), [2]);
  assert.deepEqual(ids('', '4910'), [2]);
  assert.deepEqual(ids('', 'estancia'), [1]);
  assert.deepEqual(ids('lote', 'estancia'), []);
  assert.deepEqual(ids('', 'GOIANIA'), [1], 'cidade do cadastro do app');
  assert.deepEqual(ids('gleba', 'bueno'), [1], 'localização do cadastro do app');
  assert.deepEqual(ids('lote', 'goiania'), []);
  assert.deepEqual(ids('', '#3'), [3], 'sem código legível, a busca acha pelo #id mostrado');
});
