import { test } from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import type { AddressInfo } from 'node:net';
import { rotas } from '../rotas.js';
import { calcularSituacao } from '../terreno-situacao.js';
// @ts-expect-error — migração é JS puro, sem tipos
import migracao045 from '../../migracoes/045_terreno_situacoes.js';

// A situação dos terrenos por HTTP, contra as rotas montadas do app. Depois de cada operação, a
// tabela tem de ser a que a regra calcula do zero — aqui recalculada por um oráculo próprio.

/** `req.dados` em memória: soft delete, filtro em lista, `ROLLBACK` e o único da tabela. */
class Dados {
  tabelas: Record<string, any[]> = {};
  proximo = 1000;
  naTransacao = false;
  falharAoGravarSituacao = false;
  semear(t: string, linha: any) {
    const l = { id: this.proximo++, removido_em: null, ...linha };
    (this.tabelas[t] ??= []).push(l);
    return l;
  }
  crua(t: string, id: number) { return (this.tabelas[t] ?? []).find((l) => l.id === Number(id)); }
  linhas(t: string, filtros: any = {}) {
    return (this.tabelas[t] ?? []).filter((l) => !l.removido_em && Object.entries(filtros).every(([k, v]) =>
      (Array.isArray(v) ? v.map(String).includes(String(l[k])) : String(l[k]) === String(v))));
  }
  private situacao(t: string) {
    if (t !== 'terreno_situacoes') return;
    assert.ok(this.naTransacao, 'a situação só se grava dentro da transação da escrita que a mudou');
    if (this.falharAoGravarSituacao) throw new Error('banco fora');
  }
  async buscar(t: string, id: number, o: any = {}) {
    if (o.travar) assert.ok(this.naTransacao, 'travar só vale dentro de transaction()');
    const l = this.crua(t, id);
    return l && !l.removido_em ? { ...l } : null;
  }
  async listar(t: string, o: any = {}) {
    const d = this.linhas(t, o.filtros);
    return { dados: d.slice(0, o.por_pagina ?? 20).map((l) => ({ ...l })), total: d.length };
  }
  async varrerTudo(t: string, o: any = {}) { return this.linhas(t, o.filtros).map((l) => ({ ...l })); }
  async criar(t: string, d: any) { this.situacao(t); return { ...this.semear(t, d) }; }
  async atualizar(t: string, id: number, d: any) {
    this.situacao(t);
    const l = this.crua(t, id);
    return l ? { ...Object.assign(l, d) } : null;
  }
  async criarOuAtualizar(t: string, chave: string[], d: any) {
    this.situacao(t);
    const l = this.linhas(t, Object.fromEntries(chave.map((c) => [c, d[c]])))[0];
    return { ...(l ? Object.assign(l, d) : this.semear(t, { origem: 'automatica', ...d })) };
  }
  async deletar(t: string, id: number) { this.situacao(t); this.tabelas[t] = (this.tabelas[t] ?? []).filter((l) => l.id !== Number(id)); }
  async remover(t: string, id: number) { return this.atualizar(t, id, { removido_em: 'x' }); }
  async transaction<T>(f: (trx: Dados) => Promise<T>): Promise<T> {
    assert.ok(!this.naTransacao, 'transação dentro de transação');
    const antes = structuredClone(this.tabelas);
    this.naTransacao = true;
    try { return await f(this); } catch (e) { this.tabelas = antes; throw e; } finally { this.naTransacao = false; }
  }
}

const ADMIN = 1; const EDITOR = 26; const LEITOR = 30; const REBAIXADO = 31;
const NIVEIS: Record<number, string> = { [ADMIN]: 'admin', [EDITOR]: 'escrita', [LEITOR]: 'leitura', [REBAIXADO]: 'leitura' };

async function pedir(d: Dados, metodo: string, caminho: string, corpo?: unknown, uid = ADMIN, contexto: any = {}) {
  const app = express();
  app.use(express.json());
  app.use((req: any, _res, next) => {
    req.dados = d;
    req.contexto = { nivelApp: NIVEIS[uid] ?? 'nenhuma', usuario: { id: uid, nome: `U${uid}` }, ...contexto };
    req.parametros = { obter: async () => 30 };
    req.eventos = { publicar: async () => {}, inscreverUsuario: async () => {} };
    req.modulos = { imobiliario: {
      buscarPorChave: async () => ({ achados: new Map([['x', {}]]) }),
      // No módulo, o imóvel 10 é gleba e os outros são lotes; o 404 não existe.
      chamar: async (_m: string, c: string) => {
        const id = Number(c.split('/').pop());
        if (id === 404) throw Object.assign(new Error('Imóvel não encontrado'), { status: 404 });
        return { id, tipo: id === 10 ? 'gleba' : 'lote', removido_em: null };
      },
    } };
    if (contexto.semModulo) req.modulos = undefined;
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

const estudo = (id: number, status: string, tipo = 'incorporacao', extra: any = {}) =>
  ({ id, nome: `Estudo ${id}`, status, tipo_empreendimento: tipo, nivel_analise: 'preliminar', ...extra });
const vinculo = (estudo_id: number, imovel_nucleo_id: number, tipo_imovel: string | null = 'lote') => ({ estudo_id, imovel_nucleo_id, tipo_imovel });

/** O oráculo: da lista de estudos e vínculos para a tabela, sem usar o código do app. */
function doZero(d: Dados): Record<string, string> {
  const forca: Record<string, number> = { em_estudo: 1, comprometido: 2 };
  const por: Record<string, string> = { rascunho: 'em_estudo', em_analise: 'em_estudo', aprovado: 'comprometido' };
  const r: Record<string, string> = {};
  for (const v of d.linhas('estudo_imoveis')) {
    const e = d.linhas('estudos', { id: v.estudo_id })[0];
    const s = e && por[e.status];
    if (!s) continue;
    const k = `${v.tipo_imovel ?? (e.tipo_empreendimento === 'loteamento' ? 'gleba' : 'lote')}:${v.imovel_nucleo_id}`;
    if (!r[k] || forca[s] > forca[r[k]]) r[k] = s;
  }
  return r;
}
const tabela = (d: Dados) => Object.fromEntries(d.linhas('terreno_situacoes').filter((l) => l.origem === 'automatica')
  .map((l) => [`${l.tipo_imovel}:${l.imovel_nucleo_id}`, l.situacao]));

/** Os cinco status sobre terrenos que se cruzam, com a tabela já certa. */
async function cenario(manual?: number): Promise<Dados> {
  const d = new Dados();
  d.tabelas = {
    estudos: [
      estudo(1, 'rascunho'), estudo(2, 'em_analise'), estudo(3, 'aprovado'), estudo(4, 'reprovado'),
      estudo(5, 'arquivado'), estudo(6, 'rascunho', 'loteamento'), estudo(7, 'em_analise'),
    ],
  };
  for (const v of [vinculo(1, 10), vinculo(2, 10), vinculo(3, 11), vinculo(2, 11), vinculo(4, 12), vinculo(5, 13),
    vinculo(7, 14), vinculo(6, 10, null)]) d.semear('estudo_imoveis', v);
  if (manual) d.semear('terreno_situacoes', { tipo_imovel: 'lote', imovel_nucleo_id: manual, situacao: 'usado', origem: 'manual', observacao: 'da pessoa', autor_id: 26 });
  await d.transaction(async () => { await migracao045({ dados: d }); });
  return d;
}

const vinculoDe = (d: Dados, estudoId: number, imovel: number) => d.linhas('estudo_imoveis', { estudo_id: estudoId, imovel_nucleo_id: imovel })[0].id;

/** Cada operação, o terreno que ela afeta e a situação dele depois. */
const OPERACOES: Array<{ nome: string; terreno: number; depois: string | undefined; fazer: (d: Dados) => Promise<{ status: number; j: any }> }> = [
  { nome: 'vincular', terreno: 77, depois: 'em_estudo', fazer: (d) => pedir(d, 'POST', '/estudos/1/imoveis', { imovel_nucleo_id: 77 }) },
  { nome: 'desvincular', terreno: 15, depois: undefined, fazer: async (d) => {
    assert.equal((await pedir(d, 'POST', '/estudos/1/imoveis', { imovel_nucleo_id: 15 })).status, 201);
    return pedir(d, 'PATCH', `/estudos/1/imoveis/${vinculoDe(d, 1, 15)}/remover`);
  } },
  { nome: 'aprovar', terreno: 14, depois: 'comprometido', fazer: (d) => pedir(d, 'POST', '/estudos/7/status', { status: 'aprovado' }) },
  { nome: 'reprovar', terreno: 14, depois: undefined, fazer: (d) => pedir(d, 'POST', '/estudos/7/status', { status: 'reprovado' }) },
  { nome: 'devolver a rascunho', terreno: 14, depois: 'em_estudo', fazer: (d) => pedir(d, 'POST', '/estudos/7/status', { status: 'rascunho' }) },
  { nome: 'arquivar', terreno: 14, depois: undefined, fazer: (d) => pedir(d, 'POST', '/estudos/7/status', { status: 'arquivado' }) },
  { nome: 'reabrir', terreno: 13, depois: 'em_estudo', fazer: (d) => pedir(d, 'POST', '/estudos/5/status', { status: 'rascunho' }) },
  { nome: 'excluir', terreno: 11, depois: 'em_estudo', fazer: (d) => pedir(d, 'PATCH', '/estudos/3/remover') },
  { nome: 'restaurar', terreno: 11, depois: 'comprometido', fazer: async (d) => {
    assert.equal((await pedir(d, 'PATCH', '/estudos/3/remover')).status, 200);
    d.crua('estudos', 3).removido_em = null; // a Lixeira da plataforma, que não passa pelo app
    return pedir(d, 'GET', '/imoveis/situacao');
  } },
  { nome: 'duplicar', terreno: 12, depois: 'em_estudo', fazer: (d) => pedir(d, 'POST', '/estudos/4/duplicar') },
  { nome: 'criar Avançado', terreno: 12, depois: 'em_estudo', fazer: (d) => pedir(d, 'POST', '/estudos/4/derivar-avancado') },
  { nome: 'arquivar parados', terreno: 14, depois: undefined, fazer: (d) => {
    d.crua('estudos', 7).atualizado_em = '2020-01-01T00:00:00Z';
    return pedir(d, 'POST', '/manutencao/arquivar-inativos');
  } },
  { nome: 'recalcular tudo', terreno: 14, depois: 'em_estudo', fazer: (d) => {
    d.tabelas.terreno_situacoes = d.tabelas.terreno_situacoes.filter((l) => l.origem === 'manual');
    d.semear('terreno_situacoes', { tipo_imovel: 'lote', imovel_nucleo_id: 999, situacao: 'comprometido', origem: 'automatica' });
    return pedir(d, 'POST', '/imoveis/situacao/recalcular');
  } },
];

for (const op of OPERACOES) {
  test(`${op.nome}: a tabela fica igual à regra calculada do zero`, async () => {
    const d = await cenario();
    assert.deepEqual(tabela(d), doZero(d), 'o cenário já nasce certo');
    const r = await op.fazer(d);
    assert.ok(r.status < 300, JSON.stringify(r.j));
    assert.deepEqual(tabela(d), doZero(d));
    assert.equal(tabela(d)[`lote:${op.terreno}`], op.depois);
  });

  test(`${op.nome}: a linha manual não muda`, async () => {
    const d = await cenario(op.terreno);
    const manual = () => d.linhas('terreno_situacoes', { origem: 'manual' });
    const antes = structuredClone(manual());
    assert.equal(antes.length, 1);
    const r = await op.fazer(d);
    assert.ok(r.status < 300, JSON.stringify(r.j));
    assert.deepEqual(manual(), antes);
    assert.equal(d.linhas('terreno_situacoes', { tipo_imovel: 'lote', imovel_nucleo_id: op.terreno }).length, 1);
  });
}

test('falha ao gravar a situação desfaz a escrita que a mudou', async () => {
  const d = await cenario();
  d.falharAoGravarSituacao = true;
  assert.equal((await pedir(d, 'POST', '/estudos/7/status', { status: 'aprovado' })).status, 500);
  assert.equal(d.crua('estudos', 7).status, 'em_analise');
  assert.equal((await pedir(d, 'POST', '/estudos/1/imoveis', { imovel_nucleo_id: 77 })).status, 500);
  assert.equal(d.linhas('estudo_imoveis', { imovel_nucleo_id: 77 }).length, 0);
});

test('linha manual criada entre a leitura e a gravação não é sobrescrita: a operação é desfeita', async () => {
  const d = await cenario();
  const original = d.criarOuAtualizar.bind(d);
  const manual = { tipo_imovel: 'lote', imovel_nucleo_id: 77, situacao: 'usado', origem: 'manual' };
  d.criarOuAtualizar = async (t, chave, dados) => { d.semear(t, manual); return original(t, chave, dados); };
  const r = await pedir(d, 'POST', '/estudos/1/imoveis', { imovel_nucleo_id: 77 });
  assert.deepEqual([r.status, r.j.codigo], [409, 'GRAVACAO_SIMULTANEA']);
  assert.equal(d.linhas('estudo_imoveis', { imovel_nucleo_id: 77 }).length, 0);
});

test('a regra: vale a mais forte, e só aprovado e alocado dá usado', () => {
  const e = (status: string, alocado = false) => ({ status, alocado });
  assert.equal(calcularSituacao([]), null);
  assert.equal(calcularSituacao([e('reprovado', true), e('arquivado', true)]), null);
  assert.equal(calcularSituacao([e('reprovado'), e('rascunho', true)]), 'em_estudo');
  assert.equal(calcularSituacao([e('em_analise')]), 'em_estudo');
  assert.equal(calcularSituacao([e('em_analise', true), e('aprovado')]), 'comprometido');
  assert.equal(calcularSituacao([e('aprovado'), e('aprovado', true), e('rascunho')]), 'usado');
});

test('migração 045: mesmas linhas da rota de recalcular, e a segunda execução não escreve', async () => {
  const d = await cenario();
  const daMigracao = tabela(d);
  const linhas = structuredClone(d.linhas('terreno_situacoes'));
  await d.transaction(async () => { await migracao045({ dados: d }); });
  assert.deepEqual(d.linhas('terreno_situacoes'), linhas);
  const r = await pedir(d, 'POST', '/imoveis/situacao/recalcular');
  assert.deepEqual(r.j, { ok: true, alterados: 0 });
  assert.deepEqual(tabela(d), daMigracao);
});

test('recalcular é só do administrador do app', async () => {
  const d = await cenario();
  const r = await pedir(d, 'POST', '/imoveis/situacao/recalcular', {}, EDITOR);
  assert.deepEqual([r.status, r.j.codigo], [403, 'SEM_PERMISSAO']);
});

// ── Leitura ──

async function comMembros() {
  const d = await cenario();
  d.semear('estudo_membros', { estudo_id: 1, usuario_id: EDITOR, funcao: 'editor' });
  d.semear('estudo_membros', { estudo_id: 1, usuario_id: LEITOR, funcao: 'leitor' });
  d.semear('estudo_membros', { estudo_id: 2, usuario_id: LEITOR, funcao: 'leitor' });
  d.semear('estudo_membros', { estudo_id: 5, usuario_id: LEITOR, funcao: 'leitor' });
  // Linha de editor de quem hoje só tem leitura no app: a função efetiva é leitor.
  d.semear('estudo_membros', { estudo_id: 1, usuario_id: REBAIXADO, funcao: 'editor' });
  return d;
}
const terrenos = (j: any) => new Map<string, any>(j.dados.map((t: any) => [`${t.tipo_imovel}:${t.imovel_nucleo_id}`, t]));

test('admin lê todos os estudos que citam cada terreno; gleba e lote de mesmo id não se misturam', async () => {
  const { status, j } = await pedir(await comMembros(), 'GET', '/imoveis/situacao');
  assert.equal(status, 200);
  const t = terrenos(j);
  assert.deepEqual([...t.keys()], ['gleba:10', 'lote:10', 'lote:11', 'lote:12', 'lote:13', 'lote:14']);
  assert.deepEqual(t.get('lote:10'), {
    tipo_imovel: 'lote', imovel_nucleo_id: 10, situacao: 'em_estudo', origem: 'automatica', observacao: null,
    estudos: [{ id: 1, nome: 'Estudo 1', status: 'rascunho' }, { id: 2, nome: 'Estudo 2', status: 'em_analise' }], estudos_sem_acesso: 0,
  });
  assert.deepEqual(t.get('gleba:10').estudos.map((e: any) => e.id), [6]);
  // Só estudo reprovado: o terreno é livre, e a citação continua à vista.
  assert.deepEqual([t.get('lote:12').situacao, t.get('lote:12').estudos.length], [null, 1]);
});

test('quem não abre o estudo recebe só a contagem: não-membro, e leitor de rascunho ou arquivado', async () => {
  const d = await comMembros();
  const lote = async (uid: number, imovel: number) => {
    const t = terrenos((await pedir(d, 'GET', '/imoveis/situacao', undefined, uid)).j).get(`lote:${imovel}`);
    return [t.estudos.map((e: any) => e.id), t.estudos_sem_acesso];
  };
  assert.deepEqual(await lote(EDITOR, 10), [[1], 1]);
  assert.deepEqual(await lote(LEITOR, 10), [[2], 1]);
  assert.deepEqual(await lote(LEITOR, 13), [[], 1]);
  assert.deepEqual(await lote(REBAIXADO, 10), [[], 2]);
  const leitor = JSON.stringify((await pedir(d, 'GET', '/imoveis/situacao', undefined, LEITOR)).j);
  for (const id of [1, 3, 4, 5, 6, 7]) assert.ok(!leitor.includes(`Estudo ${id}`), `o nome do estudo ${id} vazou`);
});

test('tabela desatualizada: quem só lê recebe a situação certa e não grava; quem tem escrita corrige', async () => {
  const desatualizado = async () => {
    const d = await comMembros();
    const linha = (imovel: number) => d.linhas('terreno_situacoes', { tipo_imovel: 'lote', imovel_nucleo_id: imovel })[0];
    linha(11).situacao = 'em_estudo'; // a regra diz comprometido
    await d.transaction(async () => { await d.deletar('terreno_situacoes', linha(14).id); }); // a regra diz em estudo
    d.semear('terreno_situacoes', { tipo_imovel: 'lote', imovel_nucleo_id: 12, situacao: 'comprometido', origem: 'automatica' }); // livre
    d.semear('terreno_situacoes', { tipo_imovel: 'lote', imovel_nucleo_id: 999, situacao: 'em_estudo', origem: 'automatica' }); // ninguém cita
    return d;
  };
  const casos: Array<[string, number, any, boolean]> = [
    ['leitura', LEITOR, {}, false],
    ['token somente leitura de administrador', ADMIN, { tokenSomenteLeitura: true }, false],
    ['escrita', EDITOR, {}, true],
    ['admin', ADMIN, {}, true],
  ];
  for (const [quem, uid, contexto, grava] of casos) {
    const d = await desatualizado();
    const antes = structuredClone(d.tabelas);
    const { status, j } = await pedir(d, 'GET', '/imoveis/situacao', undefined, uid, contexto);
    assert.equal(status, 200, quem);
    const t = terrenos(j);
    assert.deepEqual([11, 12, 14].map((i) => [t.get(`lote:${i}`).situacao, t.get(`lote:${i}`).origem]),
      [['comprometido', 'automatica'], [null, null], ['em_estudo', 'automatica']], quem);
    assert.ok(!t.has('lote:999'), quem);
    if (grava) assert.deepEqual(tabela(d), doZero(d), quem);
    else assert.deepEqual(d.tabelas, antes, quem);
  }
});

test('sem nível no app, a leitura é recusada', async () => {
  const r = await pedir(await comMembros(), 'GET', '/imoveis/situacao', undefined, 99);
  assert.deepEqual([r.status, r.j.codigo], [403, 'SEM_PERMISSAO']);
});

test('gravação entre as duas leituras: quem só lê não recebe estudo de antes com situação de depois', async () => {
  // Os dois sentidos da ordem: a aprovação cai depois da 1ª leitura, qualquer que seja ela.
  const d = await comMembros();
  d.semear('estudo_membros', { estudo_id: 7, usuario_id: LEITOR, funcao: 'leitor' });
  const original = d.varrerTudo.bind(d);
  let aprovar = true;
  d.varrerTudo = async (t, o) => {
    const linhas = await original(t, o);
    if (aprovar && (t === 'terreno_situacoes' || t === 'estudos')) {
      aprovar = false;
      d.crua('estudos', 7).status = 'aprovado';
      d.linhas('terreno_situacoes', { imovel_nucleo_id: 14 })[0].situacao = 'comprometido';
    }
    return linhas;
  };
  const t = terrenos((await pedir(d, 'GET', '/imoveis/situacao', undefined, LEITOR)).j).get('lote:14');
  assert.ok(!aprovar, 'a gravação simultânea aconteceu');
  assert.deepEqual([t.situacao, t.estudos[0].status], ['comprometido', 'aprovado']);
});

// ── Marcação à mão ──

test('marcar e voltar ao automático: grava a marca da pessoa e devolve o que a regra calcula', async () => {
  const d = await cenario();
  const ler = async (chave: string) => {
    const t = terrenos((await pedir(d, 'GET', '/imoveis/situacao')).j).get(chave);
    return t && [t.situacao, t.origem, t.observacao];
  };
  // Terreno citado (lote 14, em estudo) e terreno que ninguém cita (lote 88, livre).
  for (const [id, antes, depois] of [[14, ['em_estudo', 'automatica', null], ['em_estudo', 'automatica', null]], [88, undefined, undefined]] as const) {
    assert.deepEqual(await ler(`lote:${id}`), antes);
    const r = await pedir(d, 'PUT', `/imoveis/situacao/lote/${id}`, { situacao: 'usado', observacao: '  vendido em 2025 ' }, EDITOR);
    assert.equal(r.status, 200, JSON.stringify(r.j));
    assert.deepEqual(await ler(`lote:${id}`), ['usado', 'manual', 'vendido em 2025']);
    assert.equal(d.linhas('terreno_situacoes', { imovel_nucleo_id: id })[0].autor_id, EDITOR);
    // Marcar de novo troca a marca, sem criar segunda linha.
    assert.equal((await pedir(d, 'PUT', `/imoveis/situacao/lote/${id}`, { situacao: 'comprometido' }, EDITOR)).status, 200);
    assert.deepEqual(await ler(`lote:${id}`), ['comprometido', 'manual', null]);
    assert.equal(d.linhas('terreno_situacoes', { imovel_nucleo_id: id }).length, 1);
    const via = id === 14 ? ['PATCH', '/remover', EDITOR] as const : ['DELETE', '', ADMIN] as const;
    assert.equal((await pedir(d, via[0], `/imoveis/situacao/lote/${id}${via[1]}`, {}, via[2])).status, 200);
    assert.deepEqual(await ler(`lote:${id}`), depois);
    assert.deepEqual(d.linhas('terreno_situacoes', { imovel_nucleo_id: id }).map((l) => [l.origem, l.observacao, l.autor_id]),
      id === 14 ? [['automatica', null, null]] : []);
  }
  assert.deepEqual(tabela(d), doZero(d));
  // Sem marca para desfazer, a rota responde igual e não muda nada.
  const linhas = structuredClone(d.linhas('terreno_situacoes'));
  assert.equal((await pedir(d, 'PATCH', '/imoveis/situacao/lote/14/remover', {}, EDITOR)).status, 200);
  assert.deepEqual(d.linhas('terreno_situacoes'), linhas);
});

test('a leitura diz quem marcou, e só na marcação à mão', async () => {
  const d = await cenario(12);
  // O nome vem do `campos_incluir` da coluna, que o SDK junta na leitura.
  d.linhas('terreno_situacoes', { imovel_nucleo_id: 12 })[0].autor_nome = 'Marina';
  const t = terrenos((await pedir(d, 'GET', '/imoveis/situacao', undefined, LEITOR)).j);
  assert.deepEqual([t.get('lote:12').autor_id, t.get('lote:12').autor_nome], [26, 'Marina']);
  assert.ok([...t.values()].filter((x) => x.origem !== 'manual').every((x) => !('autor_id' in x) && !('autor_nome' in x)));
});

test('marcar a gleba não mexe no lote de mesmo id', async () => {
  const d = await cenario();
  assert.equal((await pedir(d, 'PUT', '/imoveis/situacao/gleba/10', { situacao: 'usado' })).status, 200);
  const t = terrenos((await pedir(d, 'GET', '/imoveis/situacao')).j);
  assert.deepEqual([t.get('gleba:10').situacao, t.get('lote:10').situacao], ['usado', 'em_estudo']);
  assert.equal((await pedir(d, 'PATCH', '/imoveis/situacao/gleba/10/remover')).status, 200);
  assert.deepEqual(tabela(d), doZero(d));
});

test('voltar ao automático com o estudo numa Empresa devolve "usado", e não o status do estudo', async () => {
  const d = await cenario();
  d.crua('estudos', 7).status = 'aprovado';
  d.tabelas.empresas = [{ id: 9, nome: 'SPE Sul', removido_em: null }];
  const lote14 = async () => terrenos((await pedir(d, 'GET', '/imoveis/situacao')).j).get('lote:14');
  assert.equal((await pedir(d, 'PUT', '/estudos/7/empresa', { empresa_id: 9 })).status, 200);
  assert.deepEqual([(await lote14()).situacao, (await lote14()).origem], ['usado', 'automatica']);
  assert.equal((await pedir(d, 'PUT', '/imoveis/situacao/lote/14', { situacao: 'comprometido' }, EDITOR)).status, 200);
  assert.deepEqual([(await lote14()).situacao, (await lote14()).origem], ['comprometido', 'manual']);
  assert.equal((await pedir(d, 'PATCH', '/imoveis/situacao/lote/14/remover', {}, EDITOR)).status, 200);
  assert.equal(tabela(d)['lote:14'], 'usado');
});

test('marcação recusada não grava nada, e a mensagem diz o campo', async () => {
  const d = await cenario();
  const antes = structuredClone(d.tabelas);
  const usado = { situacao: 'usado' };
  const casos: Array<[string, string, unknown, number, any, number, string, RegExp?]> = [
    ['PUT', '/lote/14', usado, LEITOR, {}, 403, 'SEM_PERMISSAO'],
    ['PATCH', '/lote/14/remover', {}, LEITOR, {}, 403, 'SEM_PERMISSAO'],
    ['DELETE', '/lote/14', {}, LEITOR, {}, 403, 'SEM_PERMISSAO'],
    ['PUT', '/lote/14', usado, 99, {}, 403, 'SEM_PERMISSAO'],
    ['PUT', '/lote/14', usado, ADMIN, { tokenSomenteLeitura: true }, 403, 'SEM_PERMISSAO'],
    ['PUT', '/casa/14', usado, EDITOR, {}, 400, 'CAMPO_INVALIDO', /Tipo do terreno/],
    ['PATCH', '/casa/14/remover', {}, EDITOR, {}, 400, 'CAMPO_INVALIDO', /Tipo do terreno/],
    ['PUT', '/lote/14', {}, EDITOR, {}, 400, 'CAMPO_INVALIDO', /"Situação"/],
    ['PUT', '/lote/14', { situacao: 'em_estudo' }, EDITOR, {}, 400, 'CAMPO_INVALIDO', /"Situação"/],
    ['PUT', '/lote/14', { ...usado, observacao: 7 }, EDITOR, {}, 400, 'CAMPO_INVALIDO', /"Observação"/],
    ['PUT', '/lote/404', usado, EDITOR, {}, 404, 'IMOVEL_NAO_ENCONTRADO'],
    ['PUT', '/gleba/14', usado, EDITOR, {}, 422, 'TIPO_IMOVEL_INVALIDO'],
    ['PUT', '/lote/14', usado, EDITOR, { semModulo: true }, 502, 'MODULO_INDISPONIVEL'],
  ];
  for (const [metodo, caminho, corpo, uid, contexto, status, codigo, frase] of casos) {
    const r = await pedir(d, metodo, `/imoveis/situacao${caminho}`, corpo, uid, contexto);
    const quem = `${metodo} ${caminho} ${JSON.stringify(corpo)} ${uid}`;
    assert.deepEqual([r.status, r.j.codigo], [status, codigo], quem);
    if (frase) assert.match(r.j.mensagem, frase, quem);
  }
  assert.deepEqual(d.tabelas, antes);
});
