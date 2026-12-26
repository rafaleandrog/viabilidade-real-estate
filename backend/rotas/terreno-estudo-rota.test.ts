import { test } from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import type { AddressInfo } from 'node:net';
import { rotas } from '../rotas.js';
import { localidadeDoEstudo } from './localidade-estudo.js';

// #1200 — o terreno real do estudo do lado do servidor, por HTTP contra o router COMPLETO do app: o vínculo
// não tem teto de página, a cópia e o Avançado criado mantêm o vínculo e os valores do cálculo, e a
// localidade da Análise de mercado e do Apelo sai do cadastro do terreno, sem ser gravada no estudo.

class Dados {
  tabelas = new Map<string, any[]>();
  private id = 1000;
  semear(t: string, l: any) { const x = { id: l.id ?? ++this.id, ...l }; this.tabelas.set(t, [...(this.tabelas.get(t) ?? []), x]); return x; }
  linhas(t: string) { return this.tabelas.get(t) ?? []; }
  private filtrar(t: string, filtros: any = {}) {
    return this.linhas(t).filter((l) => Object.entries(filtros).every(([k, v]) => /\[/.test(k) || [v].flat().map(String).includes(String(l[k]))));
  }
  async buscar(t: string, id: number) { return this.linhas(t).find((l) => l.id === Number(id)) ?? null; }
  async listar(t: string, o: any = {}) { const d = this.filtrar(t, o.filtros); return { dados: d.slice(0, o.por_pagina ?? 20), total: d.length }; }
  async varrerTudo(t: string, o: any = {}) { return this.filtrar(t, o.filtros); }
  async criar(t: string, d: any) { return this.semear(t, d); }
  async atualizar(t: string, id: number, d: any) { return Object.assign(await this.buscar(t, id), d); }
  async criarOuAtualizar(t: string, _chave: string[], d: any) { return this.semear(t, d); }
  async transaction(f: (x: any) => any) { return f(this); }
}

const EDITOR = 5;
const REAL = {
  nome: 'Estudo', status: 'rascunho', nivel_analise: 'preliminar', tipo_empreendimento: 'incorporacao', uf: 'SP', origem_terreno: 'nucleo',
  area_terreno_nucleo: '400.00', terreno_manual_area: '999.00', terreno_manual_cidade: 'Sobra', coef_aproveitamento_basico: '1.25', coef_aproveitamento_maximo: '3.00',
};
function cenario(estudo: any = {}, imoveis = [1, 2]) {
  const d = new Dados();
  const e = d.semear('estudos', { ...REAL, ...estudo });
  d.semear('estudo_membros', { estudo_id: e.id, usuario_id: EDITOR, funcao: 'editor' });
  for (const i of imoveis) d.semear('estudo_imoveis', { estudo_id: e.id, imovel_nucleo_id: i, tipo_imovel: 'lote' });
  d.semear('lote_parametros', { imovel_nucleo_id: 1, cidade: 'Cidade A', uf: 'DF', localizacao: 'Setor Leste' });
  d.semear('lote_parametros', { imovel_nucleo_id: 3, cidade: 'Outra', uf: 'GO' });
  return { d, e };
}

async function pedir(d: Dados, metodo: string, caminho: string, corpo?: any, extra: any = {}) {
  const app = express();
  app.use(express.json());
  app.use((req: any, _res, next) => {
    Object.assign(req, {
      dados: d, contexto: { nivelApp: 'escrita', usuario: { id: EDITOR, nome: 'Ed' } },
      parametros: { obter: async () => null }, eventos: { publicar: async () => {}, inscrever: async () => {} },
      modulos: { imobiliario: { buscarPorChave: async () => ({ achados: new Map([['x', {}]]) }) } }, ...extra,
    });
    next();
  });
  app.use(rotas);
  const s = app.listen(0);
  await new Promise<void>((r) => s.once('listening', () => r()));
  try {
    const r = await fetch(`http://127.0.0.1:${(s.address() as AddressInfo).port}${caminho}`, {
      method: metodo, headers: { 'content-type': 'application/json' }, body: corpo === undefined ? undefined : JSON.stringify(corpo),
    });
    return { status: r.status, j: await r.json() as any };
  } finally { await new Promise<void>((r) => s.close(() => r())); }
}

test('vincular: com 101 lotes, o repetido além da primeira página ainda é recusado', async () => {
  const { d, e } = cenario({}, Array.from({ length: 101 }, (_, i) => i + 1));
  const r = await pedir(d, 'POST', `/estudos/${e.id}/imoveis`, { imovel_nucleo_id: 101 });
  assert.deepEqual([r.status, r.j.codigo], [409, 'IMOVEL_DUPLICADO']);
  assert.equal((await pedir(d, 'POST', `/estudos/${e.id}/imoveis`, { imovel_nucleo_id: 102 })).status, 201);
});

for (const [nome, rota] of [['duplicar', 'duplicar'], ['criar Avançado', 'derivar-avancado']] as const) {
  test(`${nome}: a cópia leva a origem, os vínculos, a área e os coeficientes do terreno real`, async () => {
    const { d, e } = cenario();
    const r = await pedir(d, 'POST', `/estudos/${e.id}/${rota}`, {});
    assert.equal(r.status, 201, JSON.stringify(r.j));
    const id = r.j.estudo?.id ?? r.j.id;
    const copia = await d.buscar('estudos', id);
    assert.deepEqual([copia.origem_terreno, Number(copia.area_terreno_nucleo), Number(copia.coef_aproveitamento_basico), Number(copia.coef_aproveitamento_maximo)],
      ['nucleo', 400, 1.25, 3]);
    assert.deepEqual(d.linhas('estudo_imoveis').filter((v) => v.estudo_id === id).map((v) => v.imovel_nucleo_id), [1, 2]);
  });
}

test('localidade: região, senão o terreno pela origem, senão a UF do estudo', async () => {
  const { d, e } = cenario();
  assert.equal(await localidadeDoEstudo(d, e, { nome: 'Região X', uf: 'MG' }), 'Região X/MG');
  assert.equal(await localidadeDoEstudo(d, e, null), 'Setor Leste, Cidade A/DF', 'só os vinculados; a cidade digitada que sobrou não entra');
  assert.equal(await localidadeDoEstudo(d, { ...e, origem_terreno: 'manual' }, null), 'Sobra/SP');
  assert.equal(await localidadeDoEstudo(d, { ...e, origem_terreno: 'manual', terreno_manual_cidade: null }, null), 'SP');
  const semCadastro = cenario({}, [2]);
  assert.equal(await localidadeDoEstudo(semCadastro.d, semCadastro.e, null), 'SP');
});

test('Análise de mercado e Apelo recebem a localidade do terreno, e o estudo não muda', async () => {
  const { d, e } = cenario({ nivel_analise: 'avancado' });
  const antes = JSON.stringify(e);
  assert.equal((await pedir(d, 'GET', `/estudos/${e.id}/analise-mercado`)).j.localidade, 'Setor Leste, Cidade A/DF');
  const contextos: string[] = [];
  const ia = { ia: { consultar: async (o: any) => { contextos.push(JSON.stringify(o.contexto)); return { dados: {} }; } } };
  const apelo = d.semear('apelo_comercial', { estudo_id: e.id });
  d.semear('apelo_comercial_documentos', { apelo_id: apelo.id, texto_adicional: 'perto do metrô' });
  await pedir(d, 'POST', `/estudos/${e.id}/analise-mercado`, {}, ia);
  await pedir(d, 'POST', `/estudos/${e.id}/apelo-comercial`, {}, ia);
  assert.equal(contextos.length, 2);
  for (const c of contextos) assert.match(c, /Setor Leste, Cidade A\/DF/);
  assert.equal(JSON.stringify(await d.buscar('estudos', e.id)), antes);
});
