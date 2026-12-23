import { test } from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import type { AddressInfo } from 'node:net';
import { rotas } from '../rotas.js';

// As leituras do módulo imobiliário que as telas usam, por HTTP contra o router COMPLETO do
// app (e não só o sub-router): se alguém tirar a montagem em `rotas.ts`, este arquivo reprova.

type Chamada = { metodo: string; caminho: string; query: Record<string, string> | undefined };
type Modulo = { chamar(metodo: string, caminho: string, opcoes?: { query?: Record<string, string> }): Promise<any> };

function modulo(responder: (caminho: string) => any, chamadas: Chamada[] = []): Record<string, Modulo> {
  return { imobiliario: { async chamar(metodo, caminho, opcoes) {
    chamadas.push({ metodo, caminho, query: opcoes?.query });
    return responder(caminho);
  } } };
}

async function get(caminho: string, modulos: Record<string, Modulo> | undefined) {
  const app = express();
  app.use((req: any, _res, next) => {
    if (modulos) req.modulos = modulos;
    req.contexto = { nivelApp: 'leitura', usuario: { id: 1, nome: 'U1' } };
    next();
  });
  app.use(rotas);
  const server = app.listen(0);
  await new Promise<void>((r) => server.once('listening', () => r()));
  const { port } = server.address() as AddressInfo;
  try {
    const r = await fetch(`http://127.0.0.1:${port}${caminho}`);
    return { status: r.status, j: await r.json() };
  } finally { await new Promise<void>((r) => server.close(() => r())); }
}

const falha = (extra: Record<string, unknown>, mensagem: string) => () => { throw Object.assign(new Error(mensagem), extra); };

for (const recurso of ['glebas', 'lotes', 'parcelamentos']) {
  test(`GET /terrenos/${recurso}: lê o módulo com os parâmetros da tela e devolve o corpo dele`, async () => {
    const chamadas: Chamada[] = [];
    const corpo = { dados: [{ id: 7, id_legivel: 'X-7' }], total: 1, pagina: 2, por_pagina: 200, paginas: 3 };
    const r = await get(`/terrenos/${recurso}?por_pagina=200&pagina=2&busca=${encodeURIComponent('quadra 5 & 6')}&outro=1`, modulo(() => corpo, chamadas));
    assert.equal(r.status, 200);
    assert.deepEqual(r.j, corpo);
    assert.deepEqual(chamadas, [
      { metodo: 'GET', caminho: `/${recurso}`, query: { por_pagina: '200', pagina: '2', busca: 'quadra 5 & 6' } },
    ]);
  });
}

test('GET /terrenos/imoveis/:id: lê o imóvel pelo id', async () => {
  const chamadas: Chamada[] = [];
  const r = await get('/terrenos/imoveis/42', modulo(() => ({ id: 42, area: '300.00' }), chamadas));
  assert.equal(r.status, 200);
  assert.deepEqual(r.j, { id: 42, area: '300.00' });
  assert.deepEqual(chamadas.map((c) => c.caminho), ['/imoveis/42']);
});

test('id inválido responde 400 sem chamar o módulo', async () => {
  for (const id of ['abc', '1e3', '0', '-1', '1.5', '..%2Flotes']) {
    const chamadas: Chamada[] = [];
    const r = await get(`/terrenos/imoveis/${id}`, modulo(() => ({}), chamadas));
    assert.equal(r.status, 400, id);
    assert.equal(r.j.codigo, 'ID_INVALIDO', id);
    assert.deepEqual(chamadas, [], id);
  }
});

test('recusa do módulo (403 sem permissão, 404) chega à tela com status, código e mensagem', async () => {
  const semPermissao = await get('/terrenos/parcelamentos', modulo(falha({ status: 403, codigo: 'SEM_FLAG' }, 'Sem leitura em parcelamentos')));
  assert.equal(semPermissao.status, 403);
  assert.deepEqual(semPermissao.j, { erro: true, codigo: 'SEM_FLAG', mensagem: 'Sem leitura em parcelamentos' });

  const naoAchou = await get('/terrenos/imoveis/9', modulo(falha({ status: 404, codigo: 'NAO_ENCONTRADO' }, 'Imóvel não encontrado')));
  assert.equal(naoAchou.status, 404);
  assert.equal(naoAchou.j.codigo, 'NAO_ENCONTRADO');
});

test('módulo ausente ou com falha: 502, nunca lista vazia', async () => {
  const ausente = await get('/terrenos/lotes', undefined);
  assert.equal(ausente.status, 502);
  assert.equal(ausente.j.codigo, 'MODULO_INDISPONIVEL');

  for (const extra of [{ status: 500 }, {}]) {
    const r = await get('/terrenos/lotes', modulo(falha(extra, 'detalhe interno do módulo')));
    assert.equal(r.status, 502);
    assert.deepEqual(r.j, { erro: true, codigo: 'MODULO_FALHOU', mensagem: 'O módulo imobiliário não respondeu' });
  }
});
