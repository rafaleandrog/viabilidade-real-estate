import { test } from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import type { AddressInfo } from 'node:net';
import { rotas } from '../rotas.js';

// Empresas e alocação por HTTP, contra as rotas montadas do app. A situação do terreno é comparada
// com um oráculo que a calcula do zero, sem usar o código do app.

/** `req.dados` em memória: soft delete, `removidos`, filtro em lista, trava e `ROLLBACK`. */
class Dados {
  tabelas: Record<string, any[]> = {};
  proximo = 1000;
  naTransacao = false;
  travas: string[] = [];
  /** Roda uma vez, logo antes de travar a linha: a gravação de outra pessoa que chegou primeiro. */
  antesDeTravar: Record<string, () => void> = {};
  semear(t: string, linha: any) {
    const l = { id: this.proximo++, removido_em: null, ...linha };
    (this.tabelas[t] ??= []).push(l);
    return l;
  }
  crua(t: string, id: number) { return (this.tabelas[t] ?? []).find((l) => l.id === Number(id)); }
  linhas(t: string, filtros: any = {}, removidos = 'excluir') {
    return (this.tabelas[t] ?? []).filter((l) => (removidos === 'incluir' || !l.removido_em)
      && Object.entries(filtros).every(([k, v]) => {
        assert.ok(!Array.isArray(v) || v.length > 0, 'lista vazia não vira condição no SDK: leria tudo');
        return Array.isArray(v) ? v.map(String).includes(String(l[k])) : String(l[k]) === String(v);
      }));
  }
  async buscar(t: string, id: number, o: any = {}) {
    if (o.travar) {
      assert.ok(this.naTransacao, 'travar só vale dentro de transaction()');
      const outra = this.antesDeTravar[`${t}:${id}`];
      delete this.antesDeTravar[`${t}:${id}`];
      outra?.();
      this.travas.push(`${t}:${id}`);
    }
    const l = this.crua(t, id);
    return l && (o.incluir_removidos || !l.removido_em) ? { ...l } : null;
  }
  async listar(t: string, o: any = {}) {
    const d = this.linhas(t, o.filtros);
    return { dados: d.slice(0, o.por_pagina ?? 20).map((l) => ({ ...l })), total: d.length };
  }
  async varrerTudo(t: string, o: any = {}) { return this.linhas(t, o.filtros, o.removidos).map((l) => ({ ...l })); }
  async criar(t: string, d: any) { return { ...this.semear(t, d) }; }
  async atualizar(t: string, id: number, d: any) {
    const l = this.crua(t, id);
    return l ? { ...Object.assign(l, d) } : null;
  }
  async criarOuAtualizar(t: string, chave: string[], d: any) {
    const l = this.linhas(t, Object.fromEntries(chave.map((c) => [c, d[c]])))[0];
    return { ...(l ? Object.assign(l, d) : this.semear(t, { origem: 'automatica', ...d })) };
  }
  async deletar(t: string, id: number) { this.tabelas[t] = (this.tabelas[t] ?? []).filter((l) => l.id !== Number(id)); }
  async remover(t: string, id: number) { return this.atualizar(t, id, { removido_em: 'x' }); }
  async transaction<T>(f: (trx: Dados) => Promise<T>): Promise<T> {
    assert.ok(!this.naTransacao, 'transação dentro de transação');
    const antes = structuredClone(this.tabelas);
    this.naTransacao = true;
    try { return await f(this); } catch (e) { this.tabelas = antes; throw e; } finally { this.naTransacao = false; }
  }
}

const ADMIN = 1; const EDITOR = 26; const LEITOR = 30; const APROVADOR = 40; const ESTRANHO = 50;
const NIVEIS: Record<number, string> = {
  [ADMIN]: 'admin', [EDITOR]: 'escrita', [LEITOR]: 'leitura', [APROVADOR]: 'admin', [ESTRANHO]: 'escrita',
};

async function pedir(d: Dados, metodo: string, caminho: string, corpo?: unknown, uid = ADMIN) {
  const app = express();
  app.use(express.json());
  app.use((req: any, _res, next) => {
    req.dados = d;
    req.contexto = { nivelApp: NIVEIS[uid], usuario: { id: uid, nome: `U${uid}` } };
    req.parametros = { obter: async () => 30 };
    req.eventos = { publicar: async () => {}, inscreverUsuario: async () => {} };
    next();
  });
  app.use(rotas);
  const servidor = app.listen(0, '127.0.0.1');
  await new Promise<void>((ok) => servidor.once('listening', () => ok()));
  try {
    const r = await fetch(`http://127.0.0.1:${(servidor.address() as AddressInfo).port}${caminho}`, {
      method: metodo, headers: { 'content-type': 'application/json' }, body: metodo === 'GET' ? undefined : JSON.stringify(corpo ?? {}),
    });
    return { status: r.status, j: await r.json() as any };
  } finally { await new Promise<void>((ok) => servidor.close(() => ok())); }
}

/** Estudos 1 a 5, um por status, cada um no lote 10 + id; o 6 é aprovado e divide o lote 11 com o 1; o 7 tem terreno manual. */
function cenario(): Dados {
  const d = new Dados();
  const status = ['rascunho', 'em_analise', 'aprovado', 'reprovado', 'arquivado', 'aprovado', 'aprovado'];
  status.forEach((s, i) => d.semear('estudos', {
    id: i + 1, nome: `Estudo ${i + 1}`, status: s, tipo_empreendimento: 'incorporacao', nivel_analise: 'preliminar', empresa_id: null,
  }));
  for (const id of [1, 2, 3, 4, 5]) d.semear('estudo_imoveis', { estudo_id: id, imovel_nucleo_id: 10 + id, tipo_imovel: 'lote' });
  d.semear('estudo_imoveis', { estudo_id: 6, imovel_nucleo_id: 11, tipo_imovel: 'lote' });
  d.semear('empresas', { id: 100, nome: 'Alfa', descricao: null, autor_id: ADMIN });
  d.semear('empresas', { id: 101, nome: 'Beta', descricao: 'B', autor_id: ADMIN });
  for (const id of [1, 2, 3, 4, 5]) {
    d.semear('estudo_membros', { estudo_id: id, usuario_id: EDITOR, funcao: 'editor' });
    d.semear('estudo_membros', { estudo_id: id, usuario_id: LEITOR, funcao: 'leitor' });
  }
  for (const [chave, situacao] of Object.entries(doZero(d))) {
    d.semear('terreno_situacoes', { tipo_imovel: 'lote', imovel_nucleo_id: Number(chave), situacao, origem: 'automatica' });
  }
  return d;
}

/** O oráculo: a situação de cada lote, dos estudos vivos e das Empresas vivas. */
function doZero(d: Dados): Record<string, string> {
  const r: Record<string, string> = {};
  const ordem = ['em_estudo', 'comprometido', 'usado'];
  for (const v of d.linhas('estudo_imoveis')) {
    const e = d.linhas('estudos', { id: v.estudo_id })[0];
    if (!e || ['reprovado', 'arquivado'].includes(e.status)) continue;
    const naEmpresa = d.linhas('empresas').some((x) => x.id === e.empresa_id);
    const s = e.status !== 'aprovado' ? 'em_estudo' : naEmpresa ? 'usado' : 'comprometido';
    if (ordem.indexOf(s) > ordem.indexOf(r[v.imovel_nucleo_id])) r[v.imovel_nucleo_id] = s;
  }
  return r;
}
const situacoes = (d: Dados) => Object.fromEntries(d.linhas('terreno_situacoes').map((l) => [l.imovel_nucleo_id, l.situacao]));
const alocar = (d: Dados, estudo: number, empresa: unknown, uid = ADMIN) => pedir(d, 'PUT', `/estudos/${estudo}/empresa`, { empresa_id: empresa }, uid);
const recusou = (r: { status: number; j: any }, http: number, codigo: string) => {
  assert.deepEqual([r.status, r.j.codigo], [http, codigo], JSON.stringify(r.j));
  assert.ok(r.j.mensagem);
};

// ── Permissão ──

test('leitor do app não cria, não renomeia e não exclui Empresa; mas lista', async () => {
  const d = cenario();
  const antes = structuredClone(d.tabelas);
  recusou(await pedir(d, 'POST', '/empresas', { nome: 'X' }, LEITOR), 403, 'SEM_PERMISSAO');
  recusou(await pedir(d, 'PATCH', '/empresas/100', { nome: 'X' }, LEITOR), 403, 'SEM_PERMISSAO');
  recusou(await pedir(d, 'PATCH', '/empresas/100/remover', {}, LEITOR), 403, 'SEM_PERMISSAO');
  recusou(await pedir(d, 'DELETE', '/empresas/100', {}, LEITOR), 403, 'SEM_PERMISSAO');
  assert.deepEqual(d.tabelas, antes);
  assert.equal((await pedir(d, 'GET', '/empresas', undefined, LEITOR)).status, 200);
  recusou(await pedir(d, 'GET', '/empresas', undefined, 99), 403, 'SEM_PERMISSAO');
});

test('leitor do estudo e quem não é membro não o alocam; editor, aprovador e admin sim, em qualquer status', async () => {
  const d = cenario();
  d.semear('estudo_membros', { estudo_id: 3, usuario_id: APROVADOR, funcao: 'aprovador' });
  for (const uid of [LEITOR, ESTRANHO]) recusou(await alocar(d, 3, 100, uid), 403, 'SEM_PERMISSAO');
  assert.equal(d.crua('estudos', 3).empresa_id, null);
  for (const uid of [EDITOR, APROVADOR, ADMIN]) assert.equal((await alocar(d, 3, 100, uid)).status, 200);
  for (const id of [1, 2, 3, 4, 5]) {
    assert.deepEqual(await alocar(d, id, 101, EDITOR), { status: 200, j: { estudo_id: id, empresa_id: 101 } });
    assert.equal(d.crua('estudos', id).empresa_id, 101);
  }
  assert.equal((await alocar(d, 7, 100)).status, 200, 'estudo com terreno manual também se aloca');
});

// ── Situação do terreno ──

test('alocar um aprovado deixa o terreno usado; desalocar volta a comprometido', async () => {
  const d = cenario();
  assert.equal(situacoes(d)[13], 'comprometido');
  assert.equal((await alocar(d, 3, 100)).status, 200);
  assert.equal(situacoes(d)[13], 'usado');
  assert.deepEqual(situacoes(d), doZero(d));
  assert.equal((await alocar(d, 3, null)).status, 200);
  assert.equal(situacoes(d)[13], 'comprometido');
  assert.deepEqual(situacoes(d), doZero(d));
});

test('alocar em outro status não muda a situação; aprovar depois, sim', async () => {
  const d = cenario();
  const antes = situacoes(d);
  for (const id of [1, 2, 4, 5]) assert.equal((await alocar(d, id, 100)).status, 200);
  assert.deepEqual(situacoes(d), antes);
  d.crua('estudos', 2).nivel_analise = 'avancado';
  assert.equal((await pedir(d, 'POST', '/estudos/2/status', { status: 'aprovado' })).status, 200);
  assert.equal(situacoes(d)[12], 'usado');
  assert.deepEqual(situacoes(d), doZero(d));
});

test('a situação marcada à mão não muda ao alocar', async () => {
  const d = cenario();
  Object.assign(d.linhas('terreno_situacoes', { imovel_nucleo_id: 13 })[0], { situacao: 'em_estudo', origem: 'manual' });
  assert.equal((await alocar(d, 3, 100)).status, 200);
  assert.equal(situacoes(d)[13], 'em_estudo');
});

test('excluir a Empresa desaloca os estudos, diz quantos eram e refaz a situação', async () => {
  for (const [metodo, caminho] of [['PATCH', '/empresas/100/remover'], ['DELETE', '/empresas/100']]) {
    const d = cenario();
    for (const id of [1, 3, 6]) await alocar(d, id, 100);
    await alocar(d, 7, 101);
    // Estudo na Lixeira: não conta no aviso, mas não pode voltar apontando para a Empresa excluída.
    await alocar(d, 2, 100);
    d.crua('estudos', 2).removido_em = 'x';
    assert.deepEqual([situacoes(d)[11], situacoes(d)[13]], ['usado', 'usado']);
    const r = await pedir(d, metodo, caminho, {}, metodo === 'DELETE' ? ADMIN : EDITOR);
    assert.deepEqual(r, { status: 200, j: { ok: true, estudos_desalocados: 3 } });
    assert.deepEqual([1, 2, 3, 6, 7].map((id) => d.crua('estudos', id).empresa_id), [null, null, null, null, 101]);
    assert.deepEqual([situacoes(d)[11], situacoes(d)[13]], ['comprometido', 'comprometido']);
    assert.ok(d.crua('empresas', 100).removido_em, 'a exclusão é reversível: a linha continua');
    recusou(await pedir(d, metodo, caminho), 404, 'EMPRESA_NAO_ENCONTRADA');
  }
});

test('excluir Empresa sem estudos: nenhum desalocado, e nada mais muda', async () => {
  const d = cenario();
  await alocar(d, 3, 101);
  const antes = situacoes(d);
  assert.deepEqual((await pedir(d, 'PATCH', '/empresas/100/remover')).j, { ok: true, estudos_desalocados: 0 });
  assert.equal(d.crua('estudos', 3).empresa_id, 101);
  assert.deepEqual(situacoes(d), antes);
});

// ── Gravações simultâneas ──

test('alocar enquanto a Empresa é excluída é recusado; excluir não desfaz a troca para outra Empresa', async () => {
  const d = cenario();
  d.antesDeTravar['empresas:100'] = () => { d.crua('empresas', 100).removido_em = 'x'; };
  recusou(await alocar(d, 3, 100), 400, 'EMPRESA_INVALIDA');
  assert.equal(d.crua('estudos', 3).empresa_id, null);

  const e = cenario();
  await alocar(e, 3, 100);
  e.antesDeTravar['estudos:3'] = () => { e.crua('estudos', 3).empresa_id = 101; };
  assert.deepEqual((await pedir(e, 'PATCH', '/empresas/100/remover')).j, { ok: true, estudos_desalocados: 0 });
  assert.equal(e.crua('estudos', 3).empresa_id, 101);

  const f = cenario();
  await alocar(f, 3, 100);
  assert.deepEqual(f.travas.slice(0, 2), ['empresas:100', 'estudos:3'], 'sempre a Empresa antes do estudo');
});

// ── Campos ──

test('campo inválido responde 400 dizendo o campo, e nada é gravado', async () => {
  const d = cenario();
  const antes = structuredClone(d.tabelas);
  const casos: Array<[string, string, any, string]> = [
    ...[undefined, null, '', '   ', 5, 'x'.repeat(201)].map((nome): [string, string, any, string] => ['POST', '/empresas', { nome }, '"Nome da Empresa"']),
    ['POST', '/empresas', { nome: 'X', descricao: 5 }, '"Descrição da Empresa"'],
    ['PATCH', '/empresas/100', { nome: ' ' }, '"Nome da Empresa"'],
    ['PATCH', '/empresas/100', { descricao: {} }, '"Descrição da Empresa"'],
    ...[undefined, 'abc', 1.5, true, ''].map((v): [string, string, any, string] => ['PUT', '/estudos/3/empresa', { empresa_id: v }, '"Empresa"']),
  ];
  for (const [metodo, caminho, corpo, rotulo] of casos) {
    const r = await pedir(d, metodo, caminho, corpo);
    recusou(r, 400, 'CAMPO_INVALIDO');
    assert.ok(r.j.mensagem.includes(rotulo), r.j.mensagem);
  }
  recusou(await pedir(d, 'PATCH', '/empresas/100', { autor_id: 9 }), 400, 'NENHUM_CAMPO');
  recusou(await alocar(d, 3, 999), 400, 'EMPRESA_INVALIDA');
  assert.deepEqual(d.tabelas, antes);
});

test('id malformado é 400, e o que não existe é 404', async () => {
  const d = cenario();
  for (const [metodo, caminho] of [['PATCH', '/empresas/1e3'], ['PATCH', '/empresas/1e3/remover'], ['PUT', '/estudos/1e3/empresa']]) {
    recusou(await pedir(d, metodo, caminho, { nome: 'X', empresa_id: 100 }), 400, 'ID_INVALIDO');
  }
  d.crua('empresas', 101).removido_em = 'x';
  recusou(await pedir(d, 'PATCH', '/empresas/101', { nome: 'X' }), 404, 'EMPRESA_NAO_ENCONTRADA');
  recusou(await alocar(d, 999, 100), 404, 'ESTUDO_NAO_ENCONTRADO');
});

// ── Cadastro e leitura ──

test('quem tem escrita cria e renomeia; a lista sai por nome, com as contagens', async () => {
  const d = cenario();
  const criada = await pedir(d, 'POST', '/empresas', { nome: '  Água ', descricao: ' ', autor_id: 9 }, EDITOR);
  assert.equal(criada.status, 201);
  assert.deepEqual([criada.j.nome, criada.j.descricao, criada.j.autor_id, criada.j.estudos_alocados], ['Água', null, EDITOR, 0]);
  for (const id of [1, 3, 6]) await alocar(d, id, 100);
  const editada = await pedir(d, 'PATCH', '/empresas/100', { nome: 'Zeta' }, EDITOR);
  assert.deepEqual([editada.status, editada.j.nome, editada.j.estudos_alocados, editada.j.estudos_aprovados], [200, 'Zeta', 3, 2]);
  const { j } = await pedir(d, 'GET', '/empresas', undefined, LEITOR);
  assert.deepEqual(j.dados.map((e: any) => [e.nome, e.estudos_alocados, e.estudos_aprovados]), [['Água', 0, 0], ['Beta', 0, 0], ['Zeta', 3, 2]]);
  assert.equal(j.total, 3);
  assert.deepEqual((await pedir(new Dados(), 'GET', '/empresas')).j, { dados: [], total: 0 });
});

test('a alocação só muda pela rota dela: o PATCH do estudo a ignora, e a cópia nasce sem Empresa', async () => {
  const d = cenario();
  await alocar(d, 3, 100);
  recusou(await pedir(d, 'PATCH', '/estudos/3', { empresa_id: 101 }), 400, 'NENHUM_CAMPO');
  assert.equal((await pedir(d, 'PATCH', '/estudos/3', { empresa_id: 101, notas: 'n' })).status, 200);
  assert.equal(d.crua('estudos', 3).empresa_id, 100);
  for (const caminho of ['/estudos/3/duplicar', '/estudos/3/derivar-avancado']) {
    const antes = d.linhas('estudos').length;
    const r = await pedir(d, 'POST', caminho);
    assert.ok(r.status < 300, JSON.stringify(r.j));
    const novos = d.linhas('estudos').slice(antes);
    assert.deepEqual(novos.map((e) => e.empresa_id ?? null), [null], caminho);
  }
});
