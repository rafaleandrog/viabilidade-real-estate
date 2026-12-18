import { test } from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import type { AddressInfo } from 'node:net';
import { rotasImoveisEstudo, montarUsoImoveis } from './imoveis-estudo.js';

// GET /imoveis/uso por HTTP contra um Express real: o carimbo é derivado de `estudo_imoveis`,
// conta só Rascunho, Em análise e Aprovado, e publica nome e id só dos estudos acessíveis.

class DadosFake {
  tabelas = new Map<string, any[]>();
  semear(tabela: string, linha: Record<string, any>) {
    if (!this.tabelas.has(tabela)) this.tabelas.set(tabela, []);
    this.tabelas.get(tabela)!.push(linha);
  }
  async varrerTudo(tabela: string, opts: { filtros?: Record<string, any> } = {}) {
    return (this.tabelas.get(tabela) ?? []).filter((l) => Object.entries(opts.filtros ?? {})
      .every(([k, v]) => (Array.isArray(v) ? v.includes(l[k]) : l[k] === v)));
  }
}

const NIVEIS: Record<number, string> = { 1: 'admin', 26: 'escrita', 30: 'leitura', 31: 'leitura' };

async function get(dados: DadosFake, uid: number) {
  const app = express();
  app.use((req: any, _res, next) => {
    req.dados = dados;
    req.contexto = { nivelApp: NIVEIS[uid] ?? 'nenhuma', usuario: { id: uid, nome: `U${uid}` } };
    next();
  });
  app.use(rotasImoveisEstudo);
  const server = app.listen(0);
  await new Promise<void>((r) => server.once('listening', () => r()));
  const { port } = server.address() as AddressInfo;
  try {
    const r = await fetch(`http://127.0.0.1:${port}/imoveis/uso`);
    return { status: r.status, j: await r.json() as any };
  } finally { await new Promise<void>((r) => server.close(() => r())); }
}

function cenario(): DadosFake {
  const d = new DadosFake();
  const estudos = [
    { id: 1, nome: 'Aprovado A', status: 'aprovado', tipo_empreendimento: 'incorporacao' },
    { id: 2, nome: 'Rascunho B', status: 'rascunho', tipo_empreendimento: 'incorporacao' },
    { id: 3, nome: 'Reprovado C', status: 'reprovado', tipo_empreendimento: 'incorporacao' },
    { id: 4, nome: 'Arquivado D', status: 'arquivado', tipo_empreendimento: 'incorporacao' },
    { id: 5, nome: 'Loteamento E', status: 'em_analise', tipo_empreendimento: 'loteamento' },
    { id: 6, nome: 'Aprovado F', status: 'aprovado', tipo_empreendimento: 'incorporacao' },
  ];
  for (const e of estudos) d.semear('estudos', e);
  // Lote 10: dois aprovados (sem trava), um rascunho, um reprovado e um arquivado.
  for (const estudo_id of [1, 2, 3, 4, 6]) d.semear('estudo_imoveis', { estudo_id, imovel_nucleo_id: 10, tipo_imovel: 'lote' });
  // Gleba 10: mesmo id do lote, vínculo antigo sem tipo.
  d.semear('estudo_imoveis', { estudo_id: 5, imovel_nucleo_id: 10, tipo_imovel: null });
  d.semear('estudo_imoveis', { estudo_id: 3, imovel_nucleo_id: 11, tipo_imovel: 'lote' });
  d.semear('estudo_membros', { estudo_id: 1, usuario_id: 26, funcao: 'editor' });
  d.semear('estudo_membros', { estudo_id: 2, usuario_id: 30, funcao: 'leitor' });
  d.semear('estudo_membros', { estudo_id: 6, usuario_id: 30, funcao: 'leitor' });
  // Linha `editor` de quem tem só leitura no app: a função efetiva é leitor.
  d.semear('estudo_membros', { estudo_id: 2, usuario_id: 31, funcao: 'editor' });
  d.semear('estudo_membros', { estudo_id: 2, usuario_id: 26, funcao: 'editor' });
  return d;
}

const porChave = (j: any) => new Map<string, any>(j.dados.map((u: any) => [`${u.tipo_imovel}:${u.imovel_nucleo_id}`, u]));

test('admin vê todos os estudos; reprovado e arquivado não contam; gleba e lote de mesmo id não se misturam', async () => {
  const { status, j } = await get(cenario(), 1);
  assert.equal(status, 200);
  const m = porChave(j);
  assert.deepEqual([...m.keys()].sort(), ['gleba:10', 'lote:10']);
  const lote = m.get('lote:10');
  assert.deepEqual([lote.aprovados, lote.em_estudo], [2, 1]);
  assert.deepEqual(lote.estudos.map((e: any) => e.id).sort(), [1, 2, 6]);
  assert.deepEqual([m.get('gleba:10').aprovados, m.get('gleba:10').em_estudo], [0, 1]);
});

test('quem não é admin recebe a contagem inteira, mas nome e id só dos estudos em que é membro', async () => {
  const { j } = await get(cenario(), 26);
  const lote = porChave(j).get('lote:10');
  assert.deepEqual([lote.aprovados, lote.em_estudo], [2, 1]);
  assert.deepEqual(lote.estudos, [
    { id: 1, nome: 'Aprovado A', status: 'aprovado' },
    { id: 2, nome: 'Rascunho B', status: 'rascunho' },
  ], 'o editor abre o rascunho em que é membro');
  assert.deepEqual(porChave(j).get('gleba:10').estudos, []);
  assert.equal(JSON.stringify(j).includes('Aprovado F'), false, 'nome de estudo alheio não vaza');
});

test('leitor não recebe nome nem id de rascunho em que é membro (o detalhe lhe nega 403); a contagem segue inteira', async () => {
  for (const uid of [30, 31]) {
    const leitor = await get(cenario(), uid);
    assert.equal(leitor.status, 200);
    const lote = porChave(leitor.j).get('lote:10');
    assert.deepEqual([lote.aprovados, lote.em_estudo], [2, 1]);
    assert.equal(lote.estudos.some((e: any) => e.id === 2), false, `usuário ${uid}: rascunho não aparece`);
    assert.equal(JSON.stringify(leitor.j).includes('Rascunho B'), false, `usuário ${uid}: nome do rascunho não vaza`);
  }
  const leitor = await get(cenario(), 30);
  assert.deepEqual(porChave(leitor.j).get('lote:10').estudos.map((e: any) => e.id), [6], 'o aprovado em que é leitor aparece');
});

test('sem nível no app recebe 403', async () => {
  const fora = await get(cenario(), 99);
  assert.equal(fora.status, 403);
  assert.equal(fora.j.codigo, 'SEM_PERMISSAO');
});

test('montarUsoImoveis: vínculo repetido do mesmo estudo conta uma vez; id inválido é ignorado', () => {
  const estudos = [{ id: 1, nome: 'A', status: 'rascunho', tipo_empreendimento: 'incorporacao' }];
  const usos = montarUsoImoveis([
    { estudo_id: 1, imovel_nucleo_id: 3, tipo_imovel: 'lote' },
    { estudo_id: 1, imovel_nucleo_id: '3', tipo_imovel: 'lote' },
    { estudo_id: 1, imovel_nucleo_id: 'x', tipo_imovel: 'lote' },
  ], estudos, () => true);
  assert.equal(usos.length, 1);
  assert.equal(usos[0].em_estudo, 1);
});
