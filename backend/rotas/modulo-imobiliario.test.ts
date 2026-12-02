import { test } from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import type { AddressInfo } from 'node:net';
import { rotasModuloImobiliario, queryParaModulo } from './modulo-imobiliario.js';

// A fiação real: a rota da app chama `req.modulos.imobiliario.chamar` e devolve o corpo intacto.

function subir(helper: any) {
  const app = express();
  app.use((req: any, _res, next) => { if (helper) req.modulos = { imobiliario: helper }; next(); });
  app.use(rotasModuloImobiliario);
  return new Promise<{ url: string; fechar: () => void }>((ok) => {
    const s = app.listen(0, () => ok({ url: `http://127.0.0.1:${(s.address() as AddressInfo).port}`, fechar: () => s.close() }));
  });
}

test('queryParaModulo: só por_pagina, pagina e busca, e só texto não vazio', () => {
  assert.deepEqual(queryParaModulo({ por_pagina: '100', pagina: '2', busca: 'x', outra: 'y', vazio: '' } as any), { por_pagina: '100', pagina: '2', busca: 'x' });
  assert.deepEqual(queryParaModulo({ busca: ['a', 'b'], pagina: '' } as any), {});
});

test('GET /imobiliario/glebas repassa a query ao módulo e devolve o corpo intacto', async () => {
  const chamadas: any[] = [];
  const corpo = { dados: [{ id: 7 }], total: 1, proximo: null };
  const { url, fechar } = await subir({ chamar: async (...a: any[]) => { chamadas.push(a); return corpo; } });
  try {
    const r = await fetch(`${url}/imobiliario/glebas?por_pagina=100&pagina=2&busca=abc&intruso=1`);
    assert.equal(r.status, 200);
    assert.deepEqual(await r.json(), corpo);
    assert.deepEqual(chamadas, [['GET', '/glebas', { query: { por_pagina: '100', pagina: '2', busca: 'abc' } }]]);
  } finally { fechar(); }
});

test('lotes e parcelamentos chamam o caminho certo do módulo', async () => {
  const caminhos: string[] = [];
  const { url, fechar } = await subir({ chamar: async (_m: string, c: string) => { caminhos.push(c); return {}; } });
  try {
    await fetch(`${url}/imobiliario/lotes`); await fetch(`${url}/imobiliario/parcelamentos`);
    assert.deepEqual(caminhos, ['/lotes', '/parcelamentos']);
  } finally { fechar(); }
});

test('imóvel por id: id inválido 400 sem chamar o módulo; válido chama /imoveis/:id', async () => {
  const caminhos: string[] = [];
  const { url, fechar } = await subir({ chamar: async (_m: string, c: string) => { caminhos.push(c); return { id: 5 }; } });
  try {
    const ruim = await fetch(`${url}/imobiliario/imoveis/1e3`);
    assert.equal(ruim.status, 400);
    assert.equal((await ruim.json()).codigo, 'ID_INVALIDO');
    assert.deepEqual(caminhos, []);
    const ok = await fetch(`${url}/imobiliario/imoveis/5`);
    assert.deepEqual(await ok.json(), { id: 5 });
    assert.deepEqual(caminhos, ['/imoveis/5']);
  } finally { fechar(); }
});

test('erro do módulo mantém status e código; módulo ausente vira 503, nunca lista vazia', async () => {
  const a = await subir({ chamar: async () => { throw Object.assign(new Error('sem flag'), { status: 403, codigo: 'FLAG_AUSENTE' }); } });
  try {
    const r = await fetch(`${a.url}/imobiliario/lotes`);
    assert.equal(r.status, 403);
    assert.deepEqual(await r.json(), { erro: true, codigo: 'FLAG_AUSENTE', mensagem: 'sem flag' });
  } finally { a.fechar(); }
  const b = await subir(null);
  try {
    const r = await fetch(`${b.url}/imobiliario/lotes`);
    assert.equal(r.status, 503);
    assert.equal((await r.json()).codigo, 'MODULO_INDISPONIVEL');
  } finally { b.fechar(); }
});
