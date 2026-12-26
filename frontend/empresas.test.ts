// Empresas: as regras puras e as telas contra o backend de verdade (rotas do app sobre um banco em
// memória). O mock de `urbiVerso` vai para `globalThis` ANTES do import, como em `estudos-carga.test.ts`.
import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import express from 'express';
import type { AddressInfo } from 'node:net';
import type { Server } from 'node:http';
import { rotas } from '../backend/rotas.js';
import {
  avisoDeExcluida, avisoDeExclusao, chaveDaEmpresa, nomeCurto, nomeDaEmpresa, nomeEmpresaLimpo, opcoesDeAlocacao, opcoesDeFiltro,
  podeGerirEmpresas, type Empresa,
} from './empresas.js';

let base = '';
let avisos: string[] = [];
(globalThis as any).urbiVerso = {
  // Como a plataforma: resposta fora de 2xx LANÇA, com status, código e mensagem.
  api: async (rota: string, op: any = {}) => {
    const r = await fetch(base + rota, { ...op, headers: { 'content-type': 'application/json' } });
    const j = await r.json() as any;
    if (!r.ok) throw Object.assign(new Error(j?.erro?.mensagem ?? j?.mensagem ?? ''), { status: r.status, codigo: j?.erro?.codigo ?? j?.codigo });
    return j;
  },
  notificar: (m: string) => { avisos.push(m); },
  contexto: () => ({ nivel: 'admin', roles: [] }),
  usuario: () => ({ id: 1, nome: 'Ana' }),
};
const { ViabTelaEmpresas } = await import('./tela-empresas.js');
const { ViabTelaEstudo } = await import('./tela-estudo.js');
const { ViabTelaDashboard, linhasEstudosFiltradas } = await import('./tela-dashboard.js');
const { detalhesDoCartao } = await import('./estudo-cartao.js');

// O mesmo banco em memória do smoke (JavaScript, sem tipos).
const { criarDados } = await import('../scripts/celular/dados-mem.mjs' as string);
const dados = criarDados();
let servidor: Server;
before(async () => {
  const app = express();
  app.use(express.json());
  app.use((req: any, _res, next) => {
    req.dados = dados;
    req.contexto = { nivelApp: 'admin', usuario: { id: 1, nome: 'Ana' } };
    req.parametros = { obter: async () => 30 };
    req.eventos = { publicar: async () => {}, inscreverUsuario: async () => {} };
    next();
  }, rotas);
  servidor = app.listen(0, '127.0.0.1');
  await new Promise<void>((ok) => servidor.once('listening', () => ok()));
  base = `http://127.0.0.1:${(servidor.address() as AddressInfo).port}`;
});
after(() => { servidor.close(); });

const emp = (id: number, nome: string): Empresa => ({ id, nome, estudos_alocados: 0, estudos_aprovados: 0 });

test('nome: vazio e acima de 200 caracteres são recusados', () => {
  assert.equal(nomeEmpresaLimpo('  '), null);
  assert.equal(nomeEmpresaLimpo('x'.repeat(201)), null);
  assert.equal(nomeEmpresaLimpo(' Norte '), 'Norte');
});

test('criar, editar e excluir pedem nível de escrita', () => {
  assert.deepEqual(['leitura', null, 'escrita', 'admin'].map((n) => podeGerirEmpresas(n)), [false, false, true, true]);
});

test('nomes iguais levam o número; Empresa fora da lista é "—"', () => {
  const l = [emp(1, 'Norte'), emp(2, 'Norte'), emp(3, 'Sul')];
  assert.deepEqual(opcoesDeAlocacao(l).map((o) => [o.valor, o.rotulo]), [['', 'Sem Empresa'], ['1', 'Norte (nº 1)'], ['2', 'Norte (nº 2)'], ['3', 'Sul']]);
  assert.deepEqual(Object.keys(opcoesDeFiltro(l)), ['sem', 'empresa:1', 'empresa:2', 'empresa:3']);
  assert.equal(nomeDaEmpresa('3', l), 'Sul');
  assert.equal(nomeDaEmpresa(9, l), '—');
  assert.equal(nomeDaEmpresa(3, null), '—');
});

test('confirmação e aviso da exclusão dizem quantos estudos ficam sem Empresa', () => {
  assert.equal(avisoDeExclusao(0), 'Nenhum estudo está nela.');
  assert.equal(avisoDeExclusao(1), '1 estudo ficará sem Empresa. O estudo não é excluído.');
  assert.equal(avisoDeExclusao(3), '3 estudos ficarão sem Empresa. Os estudos não são excluídos.');
  assert.equal(avisoDeExcluida(2), 'Empresa excluída. 2 estudos ficaram sem Empresa.');
  assert.equal(avisoDeExcluida(0), 'Empresa excluída.');
});

test('filtro por Empresa: uma, nenhuma ou todas; soma com os outros filtros', () => {
  const l = [{ id: 1, empresa_id: 5, status: 'aprovado' }, { id: 2, empresa_id: '5', status: 'rascunho' }, { id: 3, empresa_id: null, status: 'aprovado' }, { id: 4, status: 'rascunho' }];
  const ids = (f: any) => linhasEstudosFiltradas(l, f, false).map((e) => e.id);
  assert.deepEqual(ids({ empresa: chaveDaEmpresa(5) }), [1, 2]);
  assert.deepEqual(ids({ empresa: 'sem' }), [3, 4]);
  assert.deepEqual(ids({ empresa: '' }), [1, 2, 3, 4]);
  assert.deepEqual(ids({ empresa: chaveDaEmpresa(5), status: 'aprovado' }), [1]);
});

test('cartão do estudo: a Empresa sai na linha de detalhes, cortada quando longa e inteira na dica', () => {
  const longo = 'Incorporadora Parque das Águas Claras Participações S.A.';
  const peca = (e: any) => detalhesDoCartao(e, null, [emp(5, longo)]).find((d) => d.chave === 'empresa');
  assert.equal(peca({ empresa_id: null }), undefined);
  assert.equal(peca({ empresa_id: 5 })!.texto, `Empresa\u00a0${nomeCurto(longo)}`);
  assert.ok(nomeCurto(longo).length <= 40 && nomeCurto(longo).endsWith('…'));
  assert.ok(peca({ empresa_id: 5 })!.title.endsWith(longo));
});

test('ponta a ponta: cria a Empresa, aloca o estudo pela tela dele, vê na Empresa e exclui', async () => {
  const estudo = await dados.criar('estudos', { nome: 'Pátio 1', status: 'rascunho', tipo_empreendimento: 'incorporacao', nivel_analise: 'preliminar', autor_id: 1, empresa_id: null });
  const lista = new ViabTelaEmpresas() as any;
  await lista._carregar();
  assert.deepEqual(lista.empresas, []);

  // Nome em branco não vai ao servidor.
  lista._abrirForm(null);
  await lista._salvar();
  assert.match(lista.formErro, /de 1 a 200/);
  lista.form = { id: null, nome: ' Norte ', descricao: '' };
  await lista._salvar();
  assert.equal(lista.form, null);
  assert.deepEqual(lista.empresas.map((e: any) => [e.nome, e.estudos_alocados]), [['Norte', 0]]);
  const id = lista.empresas[0].id;

  const tela = new ViabTelaEstudo() as any;
  tela.estudoId = estudo.id;
  await tela._carregar();
  assert.equal(tela._podeAlocar, true);
  assert.equal(tela._textoEmpresa(), 'sem Empresa');
  tela._abrirEmpresa();
  await tela._carregarEmpresas();
  tela.empresaEscolha = String(id);
  await tela._salvarEmpresa();
  assert.equal(tela.empresaErro, '');
  assert.equal(tela.empresaAberta, false);
  assert.equal(tela._textoEmpresa(), 'Empresa: Norte');
  assert.equal(avisos.at(-1), 'Estudo alocado em Norte.');
  assert.equal(Number((await dados.buscar('estudos', estudo.id)).empresa_id), id, 'gravado no banco');

  await lista._carregar();
  assert.deepEqual([lista.empresas[0].estudos_alocados, lista.empresas[0].estudos_aprovados], [1, 0]);
  const painel = new ViabTelaDashboard() as any;
  await Promise.all([painel._carregar(), painel._carregarEmpresas()]);
  painel.filtros = { empresa: chaveDaEmpresa(id) };
  assert.deepEqual(painel._linhasFiltradas().map((e: any) => e.id), [estudo.id]);

  // Tirar e alocar de novo; depois renomear.
  tela.empresaEscolha = '';
  await tela._salvarEmpresa();
  assert.equal((await dados.buscar('estudos', estudo.id)).empresa_id, null);
  tela.empresaEscolha = String(id);
  await tela._salvarEmpresa();
  lista.form = { id, nome: 'Norte S.A.', descricao: 'Zona norte' };
  await lista._salvar();
  assert.deepEqual([lista.empresas[0].nome, lista.empresas[0].descricao], ['Norte S.A.', 'Zona norte']);

  // Excluir desaloca; o filtro que apontava para ela volta a "Todas".
  lista.excluirAlvo = lista.empresas[0];
  await lista._excluir();
  assert.equal(avisos.at(-1), 'Empresa excluída. 1 estudo ficou sem Empresa.');
  assert.deepEqual(lista.empresas, []);
  assert.equal((await dados.buscar('estudos', estudo.id)).empresa_id, null);
  await painel._carregarEmpresas();
  assert.equal(painel.filtros.empresa, '');

  // Alocar numa Empresa que acabou de sair: o motivo fica na janela, e a linha não muda.
  tela._abrirEmpresa();
  tela.empresaEscolha = String(id);
  await tela._salvarEmpresa();
  assert.equal(tela.empresaAberta, true);
  assert.match(tela.empresaErro, /aceita só uma Empresa cadastrada/);
});

test('estudo já alocado: abrir a tela lê o nome da Empresa', async () => {
  const empresa = await dados.criar('empresas', { nome: 'Leste', autor_id: 1 });
  const estudo = await dados.criar('estudos', { nome: 'Pátio 2', status: 'rascunho', tipo_empreendimento: 'incorporacao', nivel_analise: 'preliminar', autor_id: 1, empresa_id: empresa.id });
  const tela = new ViabTelaEstudo() as any;
  tela.estudoId = estudo.id;
  await tela._carregar();
  for (let i = 0; i < 100 && !tela.empresas; i++) await new Promise((r) => setTimeout(r, 10));
  assert.equal(tela._textoEmpresa(), 'Empresa: Leste');

  // O servidor grava e a resposta se perde: a tela relê o estudo e mostra o que ficou gravado.
  const api = (globalThis as any).urbiVerso.api;
  let semRede = false;
  (globalThis as any).urbiVerso.api = async (rota: string, op: any = {}) => {
    if (semRede) throw new Error('Sem conexão.');
    const r = await api(rota, op);
    if (op.method === 'PUT') throw new Error('A resposta se perdeu.');
    return r;
  };
  try {
    tela._abrirEmpresa();
    tela.empresaEscolha = '';
    await tela._salvarEmpresa();
    assert.deepEqual([tela.empresaAberta, tela.salvandoEmpresa, tela.empresaIncerta, tela.empresaErro], [false, false, false, '']);
    assert.equal(tela._textoEmpresa(), 'sem Empresa');
    // Nem a releitura chega: a janela fica aberta, travada até a releitura acabar, e depois deixa gravar de novo.
    tela._abrirEmpresa();
    semRede = true;
    const carregarEmpresas = tela._carregarEmpresas;
    let travada = false;
    tela._carregarEmpresas = async () => { travada = tela.salvandoEmpresa; await carregarEmpresas.call(tela); };
    await tela._salvarEmpresa();
    tela._carregarEmpresas = carregarEmpresas;
    assert.deepEqual([travada, tela.empresaAberta, tela.salvandoEmpresa, tela.empresaIncerta], [true, true, false, true]);
  } finally { (globalThis as any).urbiVerso.api = api; }
  tela.empresaEscolha = String(empresa.id);
  await tela._salvarEmpresa();
  assert.deepEqual([tela.empresaIncerta, tela._textoEmpresa()], [false, 'Empresa: Leste']);
  await dados.atualizar('estudos', estudo.id, { empresa_id: null });
  await dados.remover('empresas', empresa.id);
});

test('alocar espera a renomeação em curso, que devolve a linha com a Empresa de antes', async () => {
  const estudo = await dados.criar('estudos', { nome: 'Pátio 3', status: 'rascunho', tipo_empreendimento: 'incorporacao', nivel_analise: 'preliminar', autor_id: 1, empresa_id: null });
  const tela = new ViabTelaEstudo() as any;
  tela.estudoId = estudo.id;
  await tela._carregar();
  let soltar = () => {};
  tela._nomeEmCurso = new Promise<void>((ok) => { soltar = ok; });
  const api = (globalThis as any).urbiVerso.api;
  const puts: string[] = [];
  (globalThis as any).urbiVerso.api = (rota: string, op: any = {}) => { if (op.method === 'PUT') puts.push(rota); return api(rota, op); };
  try {
    const gravando = tela._salvarEmpresa();
    await new Promise((r) => setTimeout(r, 20));
    assert.deepEqual(puts, []);
    soltar();
    await gravando;
    assert.deepEqual(puts, [`/estudos/${estudo.id}/empresa`]);
  } finally { (globalThis as any).urbiVerso.api = api; }
});

test('menu do app: toda aba do Painel tem a sua entrada, na mesma ordem', () => {
  const { nav } = JSON.parse(readFileSync(new URL('../manifesto.json', import.meta.url), 'utf8'));
  const abas = (new ViabTelaDashboard() as any)._abas;
  assert.deepEqual(nav.map((n: any) => [n.titulo, n.icone]), abas.map((a: any) => [a.label, a.icone]));
  assert.equal(nav.find((n: any) => n.titulo === 'Empresas').rota, '/empresas');
});

test('leitura das Empresas que falha não vira lista vazia, nem apaga a que já estava na tela', async () => {
  const bom = base;
  const lista = new ViabTelaEmpresas() as any;
  base = 'http://127.0.0.1:1';
  await lista._carregar();
  assert.equal(lista.empresas, null);
  assert.equal(lista.falha.oQue, 'as Empresas');
  base = bom;
  await lista._carregar();
  assert.equal(lista.falha, null);
  base = 'http://127.0.0.1:1';
  await lista._carregar();
  assert.deepEqual(lista.empresas, []);
  assert.ok(lista.falha);
  base = bom;
});
