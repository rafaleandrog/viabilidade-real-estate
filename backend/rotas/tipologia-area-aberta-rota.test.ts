import { test } from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import type { AddressInfo } from 'node:net';
import { montarLinhasReceita, montarPatchTipologia, rotasAvancado } from './avancado.js';
import { rotasEstudos } from './estudos.js';

// #984: o servidor deixou de aceitar `area_privativa_aberta_m2`. Prova por HTTP,
// contra um Express real, do cliente antigo que ainda manda o campo: o resto da
// gravação entra, o valor guardado não muda e nada vira erro 500.

class DadosFake {
  tabelas = new Map<string, Map<number, any>>();
  private proximoId = 1000;
  semear(tabela: string, linha: Record<string, any>): number {
    if (!this.tabelas.has(tabela)) this.tabelas.set(tabela, new Map());
    const id = linha.id ?? this.proximoId++;
    this.tabelas.get(tabela)!.set(id, { ...linha, id });
    return id;
  }
  async buscar(tabela: string, id: number) { return this.tabelas.get(tabela)?.get(Number(id)) ?? null; }
  async listar(tabela: string, opts: { filtros?: Record<string, any>; pagina?: number; por_pagina?: number } = {}) {
    const todas = [...(this.tabelas.get(tabela)?.values() ?? [])];
    const linhas = todas.filter((l) => Object.entries(opts.filtros ?? {}).every(([k, v]) => l[k] === v));
    const pp = opts.por_pagina ?? 20; const ini = ((opts.pagina ?? 1) - 1) * pp;
    return { dados: linhas.slice(ini, ini + pp), total: linhas.length };
  }
  async varrerTudo(tabela: string, opts: { filtros?: Record<string, any> } = {}) {
    return (await this.listar(tabela, { ...opts, por_pagina: 100000 })).dados;
  }
  async atualizar(tabela: string, id: number, patch: Record<string, any>) {
    const t = this.tabelas.get(tabela)!; const a = { ...t.get(Number(id)), ...patch }; t.set(Number(id), a); return a;
  }
  async criar(tabela: string, dados: Record<string, any>) { return this.buscar(tabela, this.semear(tabela, dados)); }
  async deletar(tabela: string, id: number) { this.tabelas.get(tabela)?.delete(Number(id)); }
  async transaction<T>(fn: (trx: this) => Promise<T>): Promise<T> { return fn(this); }
}

async function comServidor(
  dados: DadosFake,
  fn: (chamar: (metodo: string, caminho: string, corpo?: unknown) => Promise<{ status: number; j: any }>) => Promise<void>,
) {
  const app = express();
  app.use(express.json());
  app.use((req: any, _res, next) => {
    req.dados = dados;
    req.contexto = { nivelApp: 'admin', usuario: { id: 28, nome: 'U28' } };
    req.eventos = { publicar: async () => {}, inscreverUsuario: async () => {}, cancelarInscricao: async () => {} };
    next();
  });
  app.use(rotasEstudos);
  app.use(rotasAvancado);
  const server = app.listen(0);
  await new Promise<void>((r) => server.once('listening', () => r()));
  const { port } = server.address() as AddressInfo;
  const chamar = async (metodo: string, caminho: string, corpo?: unknown) => {
    const r = await fetch(`http://127.0.0.1:${port}${caminho}`, {
      method: metodo, headers: { 'content-type': 'application/json' },
      ...(corpo === undefined ? {} : { body: JSON.stringify(corpo) }),
    });
    return { status: r.status, j: await r.json() };
  };
  try { await fn(chamar); } finally { await new Promise<void>((r) => server.close(() => r())); }
}

function semear() {
  const dados = new DadosFake();
  const est = dados.semear('estudos', {
    status: 'rascunho', nivel_analise: 'avancado', tipo_empreendimento: 'incorporacao', nome: 'e', uf: 'DF', sequencia: 1,
  });
  // `decimal` chega do banco como string.
  const tip = dados.semear('avancado_tipologias', {
    estudo_id: est, nome: 'Studio', tipo_unidade: 'apartamento', area_privativa_m2: '32.50',
    area_privativa_aberta_m2: '4.20', dormitorios: 1, vagas: 1, quantidade: 40, preco_m2: '9000.00', ordem: 0,
  });
  return { dados, est, tip };
}

test('#984 PATCH de cliente antigo: grava o resto e não toca no valor guardado', async () => {
  const { dados, est, tip } = semear();
  await comServidor(dados, async (chamar) => {
    // Inclusive com valor que a coerção recusaria: o campo não é validado porque não é lido.
    for (const aberta of [99, 0, null, '', 'abc']) {
      const r = await chamar('PATCH', `/estudos/${est}/avancado/tipologias/${tip}`, {
        nome: `Studio ${String(aberta)}`, area_privativa_m2: 35, area_privativa_aberta_m2: aberta,
      });
      assert.equal(r.status, 200, `aberta=${JSON.stringify(aberta)}: ${JSON.stringify(r.j)}`);
      const gravada = await dados.buscar('avancado_tipologias', tip);
      assert.equal(gravada.nome, `Studio ${String(aberta)}`);
      assert.equal(gravada.area_privativa_m2, 35);
      assert.equal(gravada.area_privativa_aberta_m2, '4.20', 'o valor guardado mudou');
    }
  });
});

test('#984 PATCH só com a área aberta: recusa declarada, sem gravar nem dizer que gravou', async () => {
  const { dados, est, tip } = semear();
  const antes = { ...(await dados.buscar('avancado_tipologias', tip)) };
  await comServidor(dados, async (chamar) => {
    const r = await chamar('PATCH', `/estudos/${est}/avancado/tipologias/${tip}`, { area_privativa_aberta_m2: 12 });
    assert.equal(r.status, 400);
    assert.equal(r.j.codigo, 'NENHUM_CAMPO');
  });
  assert.deepEqual(await dados.buscar('avancado_tipologias', tip), antes);
});

test('#984 POST de cliente antigo: cria a tipologia com o resto e sem o campo', async () => {
  const { dados, est } = semear();
  await comServidor(dados, async (chamar) => {
    const r = await chamar('POST', `/estudos/${est}/avancado/tipologias`, {
      nome: 'Loja', tipo_unidade: 'loja', area_privativa_m2: 40, area_privativa_aberta_m2: 7, quantidade: 3, preco_m2: 15000,
    });
    assert.equal(r.status, 201, JSON.stringify(r.j));
    const criada = await dados.buscar('avancado_tipologias', r.j.id);
    assert.equal(criada.nome, 'Loja');
    assert.equal(criada.area_privativa_m2, 40);
    assert.ok(!('area_privativa_aberta_m2' in criada), 'o POST gravou a área aberta');
  });
});

test('#984 a duplicação leva o valor guardado: a cópia não perde dado que o original tem', async () => {
  const { dados, est } = semear();
  await comServidor(dados, async (chamar) => {
    const r = await chamar('POST', `/estudos/${est}/duplicar`);
    assert.equal(r.status, 201, JSON.stringify(r.j));
    const [copia] = await dados.varrerTudo('avancado_tipologias', { filtros: { estudo_id: Number(r.j.id) } });
    assert.equal(Number(copia.area_privativa_aberta_m2), 4.2);
    assert.equal(Number(copia.area_privativa_m2), 32.5);
  });
});

test('#984 a decisão do PATCH e as linhas de receita do motor não carregam o campo', async () => {
  assert.deepEqual(
    await montarPatchTipologia({ nome: 'X', area_privativa_aberta_m2: 8 }, { quantidade: 10 }, async () => 10),
    { dados: { nome: 'X' } },
  );
  const [linha] = montarLinhasReceita(
    [{ id: 1, nome: 'G', ordem: 0 }],
    [{ id: 100, fase_id: 1, tipologia_id: 7, unidades: 5, preco_m2: 12000 }],
    [{ id: 7, nome: 'Studio', area_privativa_m2: 30, area_privativa_aberta_m2: 6 }],
  );
  assert.ok(!('area_privativa_aberta_m2' in linha.tipologias[0]));
});
