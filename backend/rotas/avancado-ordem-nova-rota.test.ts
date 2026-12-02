import { test } from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import type { AddressInfo } from 'node:net';
import { rotasAvancado, proximaOrdem } from './avancado.js';

// A `ordem` de Grupo e de alocação NOVA é a maior existente mais um. Antes era
// `existentes.length`, que repetia uma ordem já usada depois de remoções: a
// alocação nova ia para ANTES de uma antiga na leitura do servidor, enquanto a
// aba Receitas a mostrava no fim — e a reserva da permuta física da tela e a do
// motor caíam em alocações diferentes. HTTP contra um Express real, no padrão
// de `alocacao-tipologia-rota.test.ts` (infra copiada de lá).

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
  linha(tabela: string, id: number) { return this.tabelas.get(tabela)?.get(id); }
}

function criarApp(dados: DadosFake) {
  const app = express();
  app.use(express.json());
  app.use((req: any, _res, next) => {
    req.dados = dados;
    req.contexto = { nivelApp: 'escrita', usuario: { id: 26, nome: 'U26' } };
    req.eventos = { publicar: async () => {}, inscreverUsuario: async () => {}, cancelarInscricao: async () => {} };
    next();
  });
  app.use(rotasAvancado);
  return app;
}

type Chamada = (metodo: string, caminho: string, corpo: Record<string, any>) => Promise<{ status: number; j: any }>;

async function comServidor(dados: DadosFake, fn: (chamar: Chamada) => Promise<void>) {
  const server = criarApp(dados).listen(0);
  await new Promise<void>((r) => server.once('listening', () => r()));
  const { port } = server.address() as AddressInfo;
  const chamar: Chamada = async (metodo, caminho, corpo) => {
    const r = await fetch(`http://127.0.0.1:${port}${caminho}`, {
      method: metodo, headers: { 'content-type': 'application/json' }, body: JSON.stringify(corpo),
    });
    return { status: r.status, j: await r.json() };
  };
  try { await fn(chamar); } finally { await new Promise<void>((r) => server.close(() => r())); }
}

test('proximaOrdem: maior + 1, 0 sem linhas, ignora ordem não numérica', () => {
  assert.equal(proximaOrdem([]), 0);
  assert.equal(proximaOrdem([{ ordem: 2 }]), 3);
  assert.equal(proximaOrdem([{ ordem: 0 }, { ordem: 5 }, { ordem: 1 }]), 6);
  assert.equal(proximaOrdem([{ ordem: null }, { ordem: 'x' }, {}]), 1, 'null vira 0 (Number(null) = 0); lixo é ignorado');
});

test('POST de alocação depois de remover as duas primeiras: a nova fica POR ÚLTIMO na leitura do servidor', async () => {
  const dados = new DadosFake();
  const e = dados.semear('estudos', { status: 'rascunho', nivel_analise: 'avancado', tipo_empreendimento: 'incorporacao', nome: 'e' });
  dados.semear('estudo_membros', { estudo_id: e, usuario_id: 26, funcao: 'editor' });
  const g = dados.semear('avancado_fases', { estudo_id: e, tipo: 'receita', nome: '1º Grupo', ordem: 0 });
  const tip = dados.semear('avancado_tipologias', { estudo_id: e, nome: 'T', quantidade: 100, preco_m2: 10000, area_privativa_m2: 50 });
  const a0 = dados.semear('avancado_alocacoes', { estudo_id: e, fase_id: g, tipologia_id: tip, unidades: 10, preco_m2: 10000, ordem: 0 });
  const a1 = dados.semear('avancado_alocacoes', { estudo_id: e, fase_id: g, tipologia_id: tip, unidades: 10, preco_m2: 10000, ordem: 1 });
  const a2 = dados.semear('avancado_alocacoes', { estudo_id: e, fase_id: g, tipologia_id: tip, unidades: 10, preco_m2: 10000, ordem: 2 });
  await comServidor(dados, async (chamar) => {
    for (const a of [a0, a1]) {
      const r = await chamar('PATCH', `/estudos/${e}/avancado/fases/${g}/alocacoes/${a}/remover`, {});
      assert.ok(r.status < 300, JSON.stringify(r.j));
    }
    const nova = await chamar('POST', `/estudos/${e}/avancado/fases/${g}/alocacoes`, { tipologia_id: tip, unidades: 5 });
    assert.equal(nova.status, 201, JSON.stringify(nova.j));
    assert.equal(nova.j.ordem, 3, 'maior ordem existente (2) + 1 — com `existentes.length` seria 1, antes da de ordem 2');
    const fases = await chamar('GET', `/estudos/${e}/avancado/fases?tipo=receita`, undefined as any);
    const ids = (fases.j.dados ?? fases.j)[0].alocacoes.map((x: any) => x.id);
    assert.deepEqual(ids, [a2, nova.j.id], 'a nova é a última, como a aba Receitas a mostra');
  });
});

test('POST de Grupo depois de remover o primeiro: o novo fica por último', async () => {
  const dados = new DadosFake();
  const e = dados.semear('estudos', { status: 'rascunho', nivel_analise: 'avancado', tipo_empreendimento: 'incorporacao', nome: 'e' });
  dados.semear('estudo_membros', { estudo_id: e, usuario_id: 26, funcao: 'editor' });
  dados.semear('avancado_fases', { estudo_id: e, tipo: 'receita', nome: '2º Grupo', ordem: 1 });
  await comServidor(dados, async (chamar) => {
    const r = await chamar('POST', `/estudos/${e}/avancado/fases`, { tipo: 'receita' });
    assert.equal(r.status, 201, JSON.stringify(r.j));
    assert.equal(r.j.ordem, 2, 'com `existentes.length` seria 1, empatando com o Grupo que já existe');
  });
});
