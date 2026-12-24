import { test } from 'node:test';
import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';
import express from 'express';
import type { AddressInfo } from 'node:net';
import { rotas } from '../rotas.js';
import { CAMPOS_CARIMBO, CAMPOS_LOCALIZACAO, chaveCarimbo, chaveConteudo } from './lote-parametros.js';
import esquema from '../../schema.json';

// Cadastro do terreno (cidade, UF, localização e parâmetros) por HTTP contra o router COMPLETO do app, com o
// módulo imobiliário e o banco simulados. O banco devolve decimal como texto, como o Postgres.

const DECIMAIS = ['area_m2', 'coef_minimo', 'coef_maximo', 'gabarito_maximo'];
const comoBanco = (l: Record<string, any>) => Object.fromEntries(Object.entries(l)
  .map(([k, v]) => [k, DECIMAIS.includes(k) && typeof v === 'number' ? v.toFixed(2) : v]));

class Banco {
  escritas = 0;
  filtros: any[] = [];
  /** Roda uma vez, entre a leitura e a escrita: a outra pessoa que grava no meio. */
  antesDeGravar: (() => void) | null = null;
  constructor(public linhas: any[] = []) {}
  async listar(_t: string, o: any) {
    const alvo = o.filtros?.imovel_nucleo_id;
    this.filtros.push(alvo);
    const ids = alvo === undefined ? null : [alvo].flat().map(String);
    const todas = ids === null || ids.length === 0 ? this.linhas : this.linhas.filter((l) => ids.includes(String(l.imovel_nucleo_id)));
    return { dados: todas.slice(0, o.por_pagina).map((l) => ({ ...l })), total: todas.length };
  }
  async criar(_t: string, d: any) { this.escritas++; const l = comoBanco({ id: this.linhas.length + 1, ...d }); this.linhas.push(l); return { ...l }; }
  async atualizarSe(_t: string, id: number, d: any, cond: any) {
    this.antesDeGravar?.(); this.antesDeGravar = null;
    const l = this.linhas.find((x) => x.id === id);
    for (const [k, v] of Object.entries(cond)) {
      const nulo = k.endsWith('[nulo]'); const atual = l[k.replace('[nulo]', '')];
      if (nulo ? atual != null : String(atual) !== String(v)) return null;
    }
    this.escritas++; Object.assign(l, comoBanco(d)); return { ...l };
  }
}

const IMOVEIS: Record<number, any> = {
  3: { id: 3, tipo: 'lote', removido_em: null }, 7: { id: 7, tipo: 'gleba', removido_em: null },
  8: { id: 8, tipo: 'lote', removido_em: '2026-12-01T00:00:00Z' }, 9: { id: 9, tipo: 'unidade', removido_em: null },
};
const lancar = (extra: any, m = 'recusado') => { throw Object.assign(new Error(m), extra); };
const modulo = (responder: (id: number) => any = (id) => IMOVEIS[id] ?? lancar({ status: 404, codigo: 'NAO_ENCONTRADO' })) => ({
  imobiliario: { chamadas: [] as string[], async chamar(m: string, c: string) { this.chamadas.push(`${m} ${c}`); return responder(Number(c.split('/').pop())); } },
});

async function pedir(banco: Banco, metodo: string, caminho: string, corpo?: any, op: { nivel?: string; modulos?: any } = {}) {
  const app = express();
  app.use(express.json());
  app.use((req: any, _res, next) => {
    req.dados = banco;
    req.modulos = 'modulos' in op ? op.modulos : modulo();
    req.contexto = { nivelApp: op.nivel ?? 'escrita', usuario: { id: 1, nome: 'U1' } };
    next();
  });
  app.use(rotas);
  const server = app.listen(0);
  await new Promise<void>((r) => server.once('listening', () => r()));
  try {
    const r = await fetch(`http://127.0.0.1:${(server.address() as AddressInfo).port}${caminho}`, {
      method: metodo, headers: { 'content-type': 'application/json' }, body: corpo === undefined ? undefined : JSON.stringify(corpo),
    });
    return { status: r.status, j: await r.json() as any };
  } finally { await new Promise<void>((r) => server.close(() => r())); }
}

const LOCAL = { cidade: 'Goiânia', uf: 'GO', localizacao: 'Setor Bueno, Av. T-10' };
const CARIMBO = { parcelamento_id: 12, rua: 'Amsterdam', numero_lote: '4910', quadra: null, conjunto: null, area_m2: 1464.91 };
/** Registro de antes desta mudança: sem as três colunas novas. */
const antigo = () => {
  const l: any = { id: 1, imovel_nucleo_id: 3, ...CARIMBO, coef_minimo: 1, coef_maximo: 3.5, gabarito_maximo: 12, uos: 'csiir 2', uso: 'Outro', origem: 'quadro.csv' };
  return comoBanco({ ...l, carimbo_chave: chaveCarimbo(l), conteudo_chave: chaveConteudo(l) });
};

for (const [nome, id] of [['lote', 3], ['gleba', 7]] as const) {
  test(`${nome} sem registro: grava e relê só a localização, sem carimbo`, async () => {
    const b = new Banco();
    const r = await pedir(b, 'PUT', `/lote-parametros/${id}`, { cidade: ' Goiânia ', uf: 'go', localizacao: LOCAL.localizacao });
    assert.equal(r.status, 201);
    const lido = (await pedir(b, 'GET', '/lote-parametros')).j.dados[0];
    assert.deepEqual(CAMPOS_LOCALIZACAO.map((c) => lido[c]), Object.values(LOCAL), 'texto aparado e UF em maiúsculas');
    for (const c of [...CAMPOS_CARIMBO, 'carimbo_chave', 'coef_maximo']) assert.equal(lido[c] ?? null, null, `${c} não é gravado`);
  });
}

test('registro antigo de lote: só a localização muda; valores e carimbo ficam idênticos', async () => {
  const antes = antigo(); const b = new Banco([antigo()]);
  assert.deepEqual((await pedir(b, 'GET', '/lote-parametros')).j.dados, [antes], 'lido sem mudança');
  assert.equal((await pedir(b, 'PUT', '/lote-parametros/3', LOCAL)).status, 200);
  const { conteudo_chave: _x, ...depois } = b.linhas[0]; const { conteudo_chave: _y, ...esperado } = antes;
  assert.deepEqual(depois, { ...esperado, ...LOCAL });
});

// A chave como era calculada antes de a localização entrar nela: a que está gravada nos registros que já existem.
const CHAVE_DE_ANTES = createHash('sha256').update('1.00|3.50|12.00|"csiir 2"|"Outro"|"quadro.csv"').digest('hex');

test('registro com a chave de antes: a primeira edição grava, sem falso conflito, e a trava entre duas pessoas vale', async () => {
  const velho = () => ({ ...antigo(), conteudo_chave: CHAVE_DE_ANTES });
  assert.notEqual(CHAVE_DE_ANTES, chaveConteudo(antigo()), 'a chave mudou de forma: é o caso que este teste cobre');
  const base = { cidade: null, uf: null, localizacao: null };
  for (const [corpo, campo, valor] of [
    [{ ...LOCAL, base }, 'cidade', 'Goiânia'], [{ coef_maximo: 4, base: { coef_maximo: '3.50' } }, 'coef_maximo', '4.00'],
  ] as const) {
    const b = new Banco([velho()]);
    assert.deepEqual([(await pedir(b, 'PUT', '/lote-parametros/3', corpo)).status, b.escritas, b.linhas[0][campo]], [200, 1, valor]);
    assert.equal(b.linhas[0].conteudo_chave, chaveConteudo(b.linhas[0]), 'a chave passa à forma nova');
  }
  // Outra pessoa grava entre a leitura e a escrita: a base velha é recusada e o valor dela fica.
  const b = new Banco([velho()]);
  b.antesDeGravar = () => { const l = b.linhas[0]; l.cidade = 'Anápolis'; l.conteudo_chave = chaveConteudo(l); };
  const r = await pedir(b, 'PUT', '/lote-parametros/3', { ...LOCAL, base });
  assert.deepEqual([r.status, r.j.codigo, b.linhas[0].cidade], [400, 'INVARIANTE', 'Anápolis']);
});

test('módulo demorando: nada é gravado antes da resposta dele', async () => {
  const b = new Banco(); let soltar = () => {};
  const espera = new Promise<void>((r) => { soltar = r; });
  let chegou = () => {}; const consultado = new Promise<void>((r) => { chegou = r; });
  const pedido = pedir(b, 'PUT', '/lote-parametros/3', LOCAL, { modulos: modulo(async (id) => { chegou(); await espera; return IMOVEIS[id]; }) });
  await consultado;
  assert.deepEqual([b.escritas, b.filtros.length], [0, 0]);
  soltar();
  assert.deepEqual([(await pedido).status, b.escritas], [201, 1]);
});

test('só coeficiente não apaga a localização; os dois juntos gravam; limpar um campo limpa só ele', async () => {
  const b = new Banco([{ ...antigo(), ...LOCAL }]);
  await pedir(b, 'PUT', '/lote-parametros/3', { coef_maximo: 4 });
  assert.deepEqual([b.linhas[0].coef_maximo, b.linhas[0].cidade, b.linhas[0].localizacao], ['4.00', 'Goiânia', LOCAL.localizacao]);
  await pedir(b, 'PUT', '/lote-parametros/3', { coef_maximo: 5, cidade: 'Anápolis' });
  assert.deepEqual([b.linhas[0].coef_maximo, b.linhas[0].cidade], ['5.00', 'Anápolis']);
  await pedir(b, 'PUT', '/lote-parametros/3', { localizacao: '' });
  assert.deepEqual([b.linhas[0].localizacao, b.linhas[0].cidade, b.linhas[0].coef_maximo], [null, 'Anápolis', '5.00']);
});

test('lote que só tinha localização: os primeiros parâmetros exigem o carimbo e o gravam', async () => {
  const b = new Banco([{ id: 1, imovel_nucleo_id: 3, ...LOCAL }]);
  const sem = await pedir(b, 'PUT', '/lote-parametros/3', { coef_maximo: 3 });
  assert.deepEqual([sem.status, sem.j.codigo, b.escritas], [400, 'CARIMBO_OBRIGATORIO', 0]);
  assert.equal((await pedir(b, 'PUT', '/lote-parametros/3', { ...CARIMBO, coef_maximo: 3 })).status, 200);
  assert.deepEqual([b.linhas[0].numero_lote, b.linhas[0].cidade, b.linhas[0].carimbo_chave], ['4910', 'Goiânia', chaveCarimbo(CARIMBO)]);
});

test('texto acima do limite e UF inválida: 400, nada gravado', async () => {
  const b = new Banco();
  for (const corpo of [{ cidade: 'x'.repeat(101) }, { localizacao: 'x'.repeat(201) }, { uf: 'XX' }, { uf: 'GOI' }, { uf: 12 }, { cidade: ['a'] }]) {
    const r = await pedir(b, 'PUT', '/lote-parametros/3', corpo);
    assert.deepEqual([r.status, r.j.codigo], [400, 'CAMPO_INVALIDO'], JSON.stringify(corpo).slice(0, 40));
  }
  assert.equal(b.escritas, 0);
  const colunas = (esquema as any).tabelas.lote_parametros.colunas;
  assert.deepEqual(CAMPOS_LOCALIZACAO.map((c) => colunas[c].limite), [100, 2, 200], 'o limite da rota é o da coluna');
  assert.equal((await pedir(b, 'PUT', '/lote-parametros/3', { cidade: 'x'.repeat(100), localizacao: 'x'.repeat(200) })).status, 201);
});

test('leitor lê e não grava, e o módulo nem é consultado', async () => {
  const b = new Banco([antigo()]); const m = modulo();
  const r = await pedir(b, 'PUT', '/lote-parametros/3', LOCAL, { nivel: 'leitura', modulos: m });
  assert.deepEqual([r.status, r.j.codigo, b.escritas, m.imobiliario.chamadas], [403, 'SEM_PERMISSAO', 0, []]);
  assert.equal((await pedir(b, 'GET', '/lote-parametros', undefined, { nivel: 'leitura' })).j.total, 1);
});

test('gleba recusa campo de lote; unidade não tem cadastro', async () => {
  const b = new Banco();
  const g = await pedir(b, 'PUT', '/lote-parametros/7', { ...LOCAL, coef_maximo: 2 });
  assert.deepEqual([g.status, g.j.codigo], [422, 'CAMPO_SO_DE_LOTE']);
  const u = await pedir(b, 'PUT', '/lote-parametros/9', LOCAL);
  assert.deepEqual([u.status, u.j.codigo, b.escritas], [422, 'TIPO_IMOVEL_INVALIDO', 0]);
});

const FALHAS: Array<[string, number, any, number, string]> = [
  ['imóvel inexistente', 99, modulo(), 404, 'IMOVEL_NAO_ENCONTRADO'],
  ['imóvel removido', 8, modulo(), 404, 'IMOVEL_NAO_ENCONTRADO'],
  ['módulo recusando', 3, modulo(() => lancar({ status: 403, codigo: 'NUCLEO_FLAG_DESLIGADA' })), 403, 'NUCLEO_FLAG_DESLIGADA'],
  ['módulo falhando', 3, modulo(() => lancar({ status: 500 })), 502, 'MODULO_FALHOU'],
  ['módulo sem resposta', 3, modulo(() => null), 502, 'MODULO_FALHOU'],
  ['módulo ausente', 3, undefined, 502, 'MODULO_INDISPONIVEL'],
];
for (const [nome, id, modulos, http, codigo] of FALHAS) {
  test(`${nome}: ${http} ${codigo}, nada gravado`, async () => {
    const b = new Banco();
    const r = await pedir(b, 'PUT', `/lote-parametros/${id}`, LOCAL, { modulos });
    assert.deepEqual([r.status, r.j.codigo, b.escritas], [http, codigo, 0]);
    assert.match(r.j.mensagem, /nada foi gravado/);
  });
}

test('dois salvamentos seguidos valem; base velha é recusada; grupos diferentes não se atropelam', async () => {
  const b = new Banco([{ ...antigo(), ...LOCAL }]);
  const base = { ...LOCAL };
  assert.equal((await pedir(b, 'PUT', '/lote-parametros/3', { cidade: 'Anápolis', base })).status, 200);
  assert.equal((await pedir(b, 'PUT', '/lote-parametros/3', { cidade: 'Trindade', base: { ...base, cidade: 'Anápolis' } })).status, 200);
  const velho = await pedir(b, 'PUT', '/lote-parametros/3', { cidade: 'Jataí', base });
  assert.deepEqual([velho.status, velho.j.codigo, b.linhas[0].cidade], [400, 'INVARIANTE', 'Trindade']);
  // Outra pessoa troca o coeficiente e reconfirma o lote no meio: a localização grava, e nada do outro se perde.
  b.antesDeGravar = () => { const l = b.linhas[0]; Object.assign(l, { coef_maximo: '9.00', rua: 'Nova' }); l.carimbo_chave = chaveCarimbo(l); l.conteudo_chave = chaveConteudo(l); };
  assert.equal((await pedir(b, 'PUT', '/lote-parametros/3', { localizacao: 'Centro' })).status, 200);
  assert.deepEqual([b.linhas[0].localizacao, b.linhas[0].coef_maximo, b.linhas[0].rua], ['Centro', '9.00', 'Nova']);
  // E a corrida na própria localização é vista pelo resumo do conteúdo.
  b.antesDeGravar = () => { const l = b.linhas[0]; l.localizacao = 'Vila Nova'; l.conteudo_chave = chaveConteudo(l); };
  const corrida = await pedir(b, 'PUT', '/lote-parametros/3', { localizacao: 'Leste', base: { localizacao: 'Centro' } });
  assert.deepEqual([corrida.status, b.linhas[0].localizacao], [400, 'Vila Nova']);
});

test('importação: não consulta o módulo, ignora localização e preserva a que existe', async () => {
  const b = new Banco([{ id: 1, imovel_nucleo_id: 3, ...LOCAL }]);
  const r = await pedir(b, 'POST', '/lote-parametros/importar',
    { itens: [{ imovel_nucleo_id: 3, ...CARIMBO, coef_maximo: 3.5, cidade: 'Outra' }] }, { modulos: undefined });
  assert.deepEqual(r.j.resultados, [{ imovel_nucleo_id: 3, ok: true, criado: false }]);
  assert.deepEqual([b.linhas[0].cidade, b.linhas[0].coef_maximo, b.linhas[0].numero_lote], ['Goiânia', '3.50', '4910']);
});

test('importação: linha de gleba é recusada com uma consulta só; com o módulo falhando segue como sempre foi', async () => {
  const consultas: any[] = [];
  const glebas = (responder: () => any) => ({ imobiliario: { async buscarPorChave(...a: any[]) { consultas.push(a); return responder(); } } });
  const itens = [{ imovel_nucleo_id: 3, ...CARIMBO, coef_maximo: 3.5 }, { imovel_nucleo_id: 7, ...CARIMBO, coef_maximo: 2 }];
  const b = new Banco();
  const r = await pedir(b, 'POST', '/lote-parametros/importar', { itens }, { modulos: glebas(() => ({ achados: new Map([['7', { id: 7 }]]) })) });
  assert.deepEqual(r.j.resultados, [
    { imovel_nucleo_id: 3, ok: true, criado: true }, { imovel_nucleo_id: 7, ok: false, erro: 'gleba não tem parâmetro de lote' }]);
  assert.deepEqual(consultas, [['glebas', ['id'], [{ id: 3 }, { id: 7 }]]]);
  assert.deepEqual(b.linhas.map((l) => l.imovel_nucleo_id), [3]);
  const c = new Banco();
  const falhou = await pedir(c, 'POST', '/lote-parametros/importar', { itens }, { modulos: glebas(() => lancar({ status: 500 })) });
  assert.deepEqual(falhou.j.resultados.map((x: any) => x.ok), [true, true]);
});

test('GET ?imoveis=: só os pedidos, lote e gleba; lista inválida é 400, nunca a tabela inteira', async () => {
  const b = new Banco([antigo(), { id: 2, imovel_nucleo_id: 7, ...LOCAL }, { id: 3, imovel_nucleo_id: 5, ...LOCAL }]);
  const r = await pedir(b, 'GET', '/lote-parametros?imoveis=7,3,44', undefined, { nivel: 'leitura' });
  assert.deepEqual(r.j.dados.map((l: any) => l.imovel_nucleo_id).sort(), [3, 7]);
  for (const ruim of ['', '3,', 'abc', '0x10', '-1', Array.from({ length: 201 }, (_, i) => i + 1).join(',')]) {
    assert.equal((await pedir(b, 'GET', `/lote-parametros?imoveis=${ruim}`)).status, 400, ruim.slice(0, 10));
  }
});
