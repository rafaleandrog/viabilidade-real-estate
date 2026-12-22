import { test } from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import type { AddressInfo } from 'node:net';
import { rotasAvancado } from './avancado.js';

// `GET /avancado/curvas` devolve `estudos_em_uso`: em quantos estudos não excluídos a curva está
// numa linha de custo. Por HTTP contra um Express real, com o `req.dados` simulado.

function dadosFake(tabelas: Record<string, any[]>) {
  // Como o real: a leitura padrão omite o removido (soft delete) e `removidos: true` o devolve;
  // array vira IN, `[nulo]` filtra.
  const ler = (tabela: string, o: any = {}) => (tabelas[tabela] ?? []).filter((l) => (o.removidos || !l.removido_em)
    && Object.entries((o.filtros ?? {}) as Record<string, any>).every(([chave, valor]) => {
      if (chave.endsWith('[nulo]')) return (l[chave.slice(0, -6)] == null) === (String(valor) === 'true');
      if (Array.isArray(valor)) return valor.includes(l[chave]);
      return l[chave] === valor;
    }));
  return {
    async listar(tabela: string, o: any = {}) { const dados = ler(tabela, o); return { dados, total: dados.length }; },
    async varrerTudo(tabela: string, o: any = {}) { return ler(tabela, o); },
    async criar() { throw new Error('não devia criar'); },
  };
}

async function listarCurvas(tabelas: Record<string, any[]>, consulta = '?com_uso=1') {
  const app = express();
  app.use((req: any, _res, next) => {
    req.dados = dadosFake(tabelas);
    req.contexto = { nivelApp: 'leitura', usuario: { id: 1, nome: 'U' } };
    next();
  });
  app.use(rotasAvancado);
  const server = app.listen(0);
  await new Promise<void>((r) => server.once('listening', () => r()));
  const { port } = server.address() as AddressInfo;
  try {
    const r = await fetch(`http://127.0.0.1:${port}/avancado/curvas${consulta}`);
    assert.equal(r.status, 200);
    return await r.json() as { dados: any[]; total: number };
  } finally { await new Promise<void>((r) => server.close(() => r())); }
}

const CURVAS = [
  { id: 1, nome: 'Curva S', is_padrao: true, valores: [{ mes: 1, pct: 100 }] },
  { id: 2, nome: 'Linear', is_padrao: false, valores: [{ mes: 1, pct: 100 }] },
];

test('estudos_em_uso conta estudos distintos e não excluídos, curva a curva', async () => {
  const r = await listarCurvas({
    avancado_curvas: CURVAS,
    estudos: [{ id: 10 }, { id: 11, status: 'arquivado' }, { id: 12, removido_em: '2026-12-01' }],
    avancado_linhas_custo: [
      { id: 1, estudo_id: 10, curva_id: 1 },
      { id: 2, estudo_id: 10, curva_id: 1 }, // duas linhas do mesmo estudo contam uma vez
      { id: 3, estudo_id: 11, curva_id: 1 }, // arquivado conta
      { id: 4, estudo_id: 12, curva_id: 1 }, // estudo excluído não conta
      { id: 5, estudo_id: 10, curva_id: null },
    ],
  });
  assert.deepEqual(r.dados.map((c) => [c.id, c.estudos_em_uso]), [[1, 2], [2, 0]]);
  assert.equal(r.total, 2);
  assert.equal(r.dados[0].nome, 'Curva S', 'os campos da curva seguem na resposta');
});

test('sem linha de custo com curva, toda curva sai com zero', async () => {
  const r = await listarCurvas({ avancado_curvas: CURVAS, estudos: [{ id: 10 }], avancado_linhas_custo: [] });
  assert.deepEqual(r.dados.map((c) => c.estudos_em_uso), [0, 0]);
});

test('sem com_uso, o catálogo não lê linha de custo nenhuma', async () => {
  // Sem a tabela de linhas no dublê, contar devolveria zero: o campo tem de nem existir.
  const r = await listarCurvas({ avancado_curvas: CURVAS }, '');
  assert.deepEqual(r.dados.map((c) => 'estudos_em_uso' in c), [false, false]);
});
