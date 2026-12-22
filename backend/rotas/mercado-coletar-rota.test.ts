import { test } from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import type { AddressInfo } from 'node:net';
import { rotasAnaliseMercado } from './analise-mercado.js';
import { coletaMercadoDiaria } from '../rotinas.js';

// #1120 — "Coletar agora": a rota roda a MESMA coleta da rotina para a região do estudo.

const URL_BUSCA = 'https://busca.exemplo.test/q';

function montar(o: { regiao?: any; params?: Record<string, string>; nivelApp?: string; status?: string; criadoPor?: number } = {}) {
  const regiao = o.regiao === undefined ? { id: 3, nome: 'Águas Claras', uf: 'DF', ativa: true } : o.regiao;
  const criados: any[] = [];
  const dados = {
    async buscar(t: string, id: number) {
      if (t === 'estudos') return { id, criado_por_id: o.criadoPor ?? 1, status: o.status ?? 'rascunho', regiao_mercado_id: regiao?.id ?? null };
      return t === 'mercado_regioes' ? regiao : null;
    },
    async listar(t: string) { const d = t === 'mercado_regioes' && regiao ? [regiao] : []; return { dados: d, total: d.length }; },
    async varrerTudo() { return criados; },
    async criar(_t: string, d: any) { criados.push(d); return { id: criados.length, ...d }; },
    async atualizar(_t: string, _id: number, d: any) { return Object.assign(regiao, d); },
  };
  const ia = { async consultar() {
    return { modelo: 'fake', dados: { itens: [{ titulo: 'Anúncio', resumo: 'x', relevancia: 5, preco: 800000, area_m2: 100 }] } };
  } };
  const parametros = { async obter(s: string) { return o.params?.[s] ?? null; } };
  return { ctx: { dados, ia, parametros } as any, regiao, criados, nivelApp: o.nivelApp ?? 'admin' };
}

async function comServidor<T>(m: ReturnType<typeof montar>, fn: (coletar: () => Promise<{ http: number; corpo: any }>) => Promise<T>): Promise<T> {
  const app = express();
  app.use((req: any, _res, next) => {
    Object.assign(req, m.ctx, { contexto: { nivelApp: m.nivelApp, usuario: { id: 1 } } });
    next();
  });
  app.use(rotasAnaliseMercado);
  const server = app.listen(0);
  await new Promise<void>((r) => server.once('listening', () => r()));
  const url = `http://127.0.0.1:${(server.address() as AddressInfo).port}/estudos/5/analise-mercado/coletar`;
  try {
    return await fn(async () => {
      const r = await fetch(url, { method: 'POST' });
      return { http: r.status, corpo: await r.json() };
    });
  } finally { server.close(); }
}

/** Troca só a busca externa; a chamada ao servidor do teste segue de verdade. */
async function comBusca<T>(responder: () => Promise<Response>, fn: () => Promise<T>): Promise<T> {
  const original = globalThis.fetch;
  globalThis.fetch = ((alvo: any, o: any) => String(alvo).startsWith(URL_BUSCA) ? responder() : original(alvo, o)) as typeof fetch;
  try { return await fn(); } finally { globalThis.fetch = original; }
}

test('coletar: grava os itens, devolve o resultado e atualiza a última coleta da região', async () => {
  const m = montar({ params: { mercado_busca_url: URL_BUSCA } });
  const r = await comBusca(async () => new Response('conteúdo'), () => comServidor(m, (coletar) => coletar()));
  assert.deepEqual(r, { http: 200, corpo: { status: 'ok', itens: 1, msg: '' } });
  assert.deepEqual([m.criados[0].regiao_id, m.criados[0].preco_m2], [3, 8000]);
  assert.equal(m.regiao.ultima_coleta_status, 'ok');
  assert.ok(Date.now() - Date.parse(m.regiao.ultima_coleta_em) < 60_000);
});

test('coletar sem fonte externa: responde sem_fonte_externa com o motivo e não grava item', async () => {
  const m = montar();
  const { http, corpo } = await comServidor(m, (coletar) => coletar());
  assert.equal(http, 200);
  assert.equal(corpo.status, 'sem_fonte_externa');
  assert.match(corpo.msg, /Sem fonte de busca/);
  assert.equal(m.criados.length, 0);
  assert.equal(m.regiao.ultima_coleta_status, 'sem_fonte_externa');
});

test('coletar com uma coleta em curso: 409, inclusive para a rotina; terminada, volta a coletar', async () => {
  const m = montar({ params: { mercado_busca_url: URL_BUSCA } });
  let soltar!: () => void;
  const presa = new Promise<void>((r) => { soltar = r; });
  let comecou!: () => void;
  const buscando = new Promise<void>((r) => { comecou = r; });
  // Só a primeira busca fica presa: sem a trava, a segunda coleta terminaria e o teste acusaria.
  let buscas = 0;
  await comBusca(async () => {
    if (buscas++ === 0) { comecou(); await presa; }
    return new Response('conteúdo');
  }, () => comServidor(m, async (coletar) => {
    const primeira = coletar();
    await buscando;
    const segunda = await coletar();
    assert.deepEqual([segunda.http, segunda.corpo.codigo], [409, 'COLETA_EM_CURSO']);
    const rotina = await coletaMercadoDiaria(m.ctx);
    assert.deepEqual((rotina.resultado as any).status, { em_curso: 1 }, 'a rotina não coleta por cima');
    assert.equal(m.regiao.ultima_coleta_em, undefined, 'quem foi recusado não mexe no estado da região');
    soltar();
    assert.equal((await primeira).http, 200);
    assert.equal(m.criados.length, 1);
    assert.equal((await coletar()).http, 200, 'a trava soltou');
  }));
});

test('coletar: a trava solta quando a coleta falha', async () => {
  const m = montar({ params: { mercado_busca_url: URL_BUSCA } });
  m.ctx.ia = { async consultar() { throw new Error('IA fora do ar'); } };
  await comBusca(async () => new Response('conteúdo'), () => comServidor(m, async (coletar) => {
    assert.deepEqual(await coletar(), { http: 200, corpo: { status: 'erro', itens: 0, msg: 'IA fora do ar' } });
    assert.equal((await coletar()).http, 200);
  }));
});

test('coletar: sem região, região desligada e quem não edita são recusados sem coletar', async () => {
  const casos: [Parameters<typeof montar>[0], number, string][] = [
    [{ regiao: null }, 422, 'SEM_REGIAO'],
    [{ regiao: { id: 3, nome: 'X', ativa: false } }, 422, 'REGIAO_PAUSADA'],
    [{ nivelApp: 'leitor', criadoPor: 9 }, 403, 'SEM_PERMISSAO'],
  ];
  for (const [o, http, codigo] of casos) {
    const m = montar(o);
    const r = await comServidor(m, (coletar) => coletar());
    assert.deepEqual([r.http, r.corpo.codigo], [http, codigo]);
    assert.equal(m.regiao?.ultima_coleta_em, undefined);
  }
});
