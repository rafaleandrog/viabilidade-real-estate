import { test } from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import type { AddressInfo } from 'node:net';
import { rotasAnaliseMercado } from './analise-mercado.js';

// #1121 — o GET da análise devolve `faixa_preco` da região do estudo, sobre TODOS os itens
// com preço dos últimos 12 meses, e não sobre os 15 que a página lista.

const hoje = new Date().toISOString().slice(0, 10);
const coleta = (id: number, regiao_id: number, preco_m2: string | null, data_coleta = hoje) =>
  ({ id, regiao_id, preco_m2, data_coleta, titulo: `Item ${id}`, url: `https://exemplo.test/${id}` });

async function lerFaixa(regiaoId: number | null, coletas: any[]) {
  const varreduras: any[] = [];
  const dados = {
    async buscar(t: string, id: number) {
      if (t === 'estudos') return { id, criado_por_id: 1, regiao_mercado_id: regiaoId };
      return t === 'mercado_regioes' ? { id, nome: 'Águas Claras', uf: 'DF' } : null;
    },
    async listar(t: string, o: any = {}) {
      const d = t === 'mercado_coletas' ? coletas.filter((c) => c.regiao_id === o.filtros.regiao_id).slice(0, o.por_pagina) : [];
      return { dados: d, total: d.length };
    },
    async varrerTudo(t: string, o: any) {
      varreduras.push({ t, filtros: o.filtros });
      return coletas.filter((c) => c.regiao_id === o.filtros.regiao_id
        && c.data_coleta >= o.filtros['data_coleta[gte]'] && c.preco_m2 !== null);
    },
  };
  const app = express();
  app.use((req: any, _res, next) => { req.dados = dados; req.contexto = { nivelApp: 'admin', usuario: { id: 1 } }; next(); });
  app.use(rotasAnaliseMercado);
  const server = app.listen(0);
  await new Promise<void>((r) => server.once('listening', () => r()));
  try {
    const r = await fetch(`http://127.0.0.1:${(server.address() as AddressInfo).port}/estudos/5/analise-mercado`);
    assert.equal(r.status, 200);
    return { corpo: await r.json() as any, varreduras };
  } finally { server.close(); }
}

test('faixa_preco: só a região do estudo, além dos itens listados, e só 12 meses', async () => {
  const semPreco = Array.from({ length: 40 }, (_, i) => coleta(i + 1, 3, null));
  const { corpo, varreduras } = await lerFaixa(3, [...semPreco,
    coleta(50, 3, '7200.00'), coleta(51, 3, '9100.00'), coleta(52, 3, '8000.00'),
    coleta(60, 9, '100.00'), coleta(61, 3, '99999.00', '2020-01-01')]);
  assert.deepEqual(corpo.faixa_preco, { menor: 7200, maior: 9100, itens: 3 });
  assert.equal(corpo.coletas.length, 15);
  assert.equal(varreduras[0].filtros['preco_m2[nulo]'], 'false');
});

test('faixa_preco: amostra pequena vem sem faixa; sem região vinculada é null', async () => {
  assert.deepEqual((await lerFaixa(3, [coleta(1, 3, '7200.00')])).corpo.faixa_preco, { menor: null, maior: null, itens: 1 });
  const { corpo, varreduras } = await lerFaixa(null, []);
  assert.equal(corpo.faixa_preco, null);
  assert.deepEqual(varreduras, []);
});
