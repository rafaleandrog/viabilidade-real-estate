import { test } from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import type { AddressInfo } from 'node:net';
import { agregarColetas, inicioJanela, rotasMercadoSeries } from './mercado-series.js';
import { rotas } from '../rotas.js';

const hoje = new Date().toISOString().slice(0, 10);
const diasAtras = (n: number) => new Date(Date.now() - n * 86_400_000).toISOString().slice(0, 10);

async function ler(router: express.Router, linhas: any[], nivelApp = 'leitura') {
  const varreduras: any[] = [];
  const dados = {
    async varrerTudo(tabela: string, opcoes: any) {
      varreduras.push({ tabela, filtros: opcoes.filtros });
      return linhas.filter((l) => l.data_coleta >= opcoes.filtros['data_coleta[gte]']);
    },
  };
  const app = express();
  app.use((req: any, _res, next) => { req.dados = dados; req.contexto = { nivelApp, usuario: { id: 9 } }; next(); });
  app.use(router);
  const server = app.listen(0);
  await new Promise<void>((r) => server.once('listening', () => r()));
  try {
    const r = await fetch(`http://127.0.0.1:${(server.address() as AddressInfo).port}/mercado/coletas-recentes`);
    return { status: r.status, corpo: await r.json() as any, varreduras };
  } finally { server.close(); }
}

test('inicioJanela: 30 dias contando o de hoje, atravessando mês e ano', () => {
  assert.equal(inicioJanela('2026-12-22'), '2026-11-23');
  assert.equal(inicioJanela('2026-01-10'), '2025-12-12');
});

test('agregarColetas: soma por região e dia, em ordem, só dentro da janela', () => {
  const l = (regiao_id: number, data_coleta: string) => ({ regiao_id, data_coleta });
  assert.deepEqual(agregarColetas([
    l(1, '2026-12-10'), l(1, '2026-12-02'), l(1, '2026-12-10'), l(2, '2026-11-23'),
    l(1, '2026-11-22'), l(2, '2026-12-23'),
  ], '2026-11-23', '2026-12-22'), [
    { regiao_id: 1, coletas: 3, serie: [{ data: '2026-12-02', itens: 1 }, { data: '2026-12-10', itens: 2 }] },
    { regiao_id: 2, coletas: 1, serie: [{ data: '2026-11-23', itens: 1 }] },
  ]);
});

test('rota: uma varredura só, na janela de 30 dias, sem linha para região sem coleta', async () => {
  const { status, corpo, varreduras } = await ler(rotasMercadoSeries, [
    { regiao_id: 1, data_coleta: hoje }, { regiao_id: 1, data_coleta: diasAtras(29) },
    { regiao_id: 1, data_coleta: diasAtras(30) }, { regiao_id: 3, data_coleta: diasAtras(400) },
  ]);
  assert.equal(status, 200);
  assert.equal(corpo.desde, diasAtras(29));
  assert.equal(corpo.ate, hoje);
  assert.deepEqual(corpo.regioes.map((r: any) => [r.regiao_id, r.coletas]), [[1, 2]]);
  assert.deepEqual(varreduras, [{ tabela: 'mercado_coletas', filtros: { 'data_coleta[gte]': diasAtras(29) } }]);
});

test('rota: registrada no backend da app e liberada a quem lê, como a listagem', async () => {
  const { status, corpo } = await ler(rotas, [{ regiao_id: 1, data_coleta: hoje }], 'leitura');
  assert.equal(status, 200);
  assert.equal(corpo.regioes[0].coletas, 1);
});
