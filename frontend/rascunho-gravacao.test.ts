// A gravação do "Salvar alterações" contra uma API de mentira: que pedidos saem, em
// que ordem, o que fica no rascunho e o que o aviso diz.
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';

interface Pedido { metodo: string; rota: string; corpo: any }
let pedidos: Pedido[] = [];
let responder: (p: Pedido) => any = () => ({});
(globalThis as any).urbiVerso = {
  api: async (rota: string, opts?: { method?: string; body?: string }) => {
    const p = { metodo: opts?.method ?? 'GET', rota, corpo: opts?.body ? JSON.parse(opts.body) : undefined };
    pedidos.push(p);
    return responder(p);
  },
  notificar: () => {},
};

const { RascunhoEstudo } = await import('./premissas-rascunho.js');
const { avisoDaGravacao, gravacaoEmCurso, gravarRascunho } = await import('./rascunho-gravacao.js');

const AVANCADO = { id: 7, nivel_analise: 'avancado', tipo_empreendimento: 'loteamento', tem_pre_lancamento: true };
const LOTE = {
  id: 8, nivel_analise: 'preliminar', tipo_empreendimento: 'loteamento', origem_terreno: 'manual', terreno_manual_area: 100_000,
};
const escritas = () => pedidos.filter((p) => p.metodo !== 'GET');
const estudo = (rotulo: string) => ({ tipo: 'estudo', id: 0, rotulo }) as const;
const crono = (rotulo: string) => ({ tipo: 'cronograma', id: 0, rotulo }) as const;
const fase = (id: number, rotulo = `Fase ${id}`) => ({ tipo: 'fase', id, rotulo }) as const;
const produto = (id: number, rotulo = `Produto ${id}`) => ({ tipo: 'produto', id, rotulo }) as const;
const parametro = (rotulo: string) => ({ tipo: 'parametros', id: 0, rotulo }) as const;

beforeEach(() => { pedidos = []; responder = () => ({}); });

test('grava tudo em ordem de dependência, só os campos mudados, e esvazia o rascunho', async () => {
  const r = new RascunhoEstudo(7);
  r.mudar(fase(5), 'inicio_mes', 4, 0);
  r.mudar(crono('Obra'), 'obra.duracao_meses', 30, 24);
  r.mudar(crono('Obra'), 'obra.inicio_mes', 6, 5);
  r.mudar(parametro('Data de início'), 'data_inicio_projeto', 'jan/2028', 'jan/2027');
  r.mudar(estudo('Matrícula'), 'matricula', ' 123 ', null);
  const res = await gravarRascunho(r, AVANCADO);
  assert.deepEqual(escritas().map((p) => [p.metodo, p.rota]), [
    ['PATCH', '/estudos/7'], ['PATCH', '/estudos/7/avancado/parametros'],
    ['PATCH', '/estudos/7/avancado/cronograma'], ['PATCH', '/estudos/7/avancado/fases/5'],
  ]);
  assert.deepEqual(escritas()[0].corpo, { matricula: '123' });
  assert.deepEqual(escritas()[1].corpo, { data_inicio_projeto: 'jan/2028' });
  assert.deepEqual(escritas()[2].corpo, { eventos: { obra: { duracao_meses: 30, inicio_mes: 6 } } });
  assert.deepEqual(escritas()[3].corpo, { inicio_mes: 4 });
  assert.equal(r.pendente, false);
  assert.equal(res.gravados, 4);
  assert.deepEqual(res.partes, ['estudo', 'parametros', 'cronograma']);
  assert.deepEqual(avisoDaGravacao(res), { mensagem: 'Alterações salvas.', tipo: 'sucesso' });
});

test('falha 500 em um de dois registros: o outro grava, o rascunho guarda o que falhou e o aviso o nomeia', async () => {
  const r = new RascunhoEstudo(7);
  r.mudar(fase(5, 'Fase Clube'), 'inicio_mes', 4, 0);
  r.mudar(fase(6, 'Fase Portaria'), 'inicio_mes', 9, 0);
  responder = (p) => (p.rota.endsWith('/5') ? { erro: 'ERRO_INTERNO', mensagem: 'Erro interno.', _http: 500 } : { ok: true });
  const res = await gravarRascunho(r, AVANCADO);
  assert.equal(r.tem('fase', 5), true);
  assert.equal(r.tem('fase', 6), false);
  const aviso = avisoDaGravacao(res);
  assert.equal(aviso.tipo, 'erro');
  assert.equal(aviso.mensagem, 'Não foi salvo: Fase Clube (Erro interno). As outras alterações foram salvas.');
  assert.deepEqual(res.partes, ['cronograma']);
});

test('a rede caiu (o pedido estoura): vira falha nomeada, o digitado fica e os outros seguem', async () => {
  const r = new RascunhoEstudo(7);
  r.mudar(estudo('Matrícula'), 'matricula', '1', null);
  r.mudar(fase(6), 'inicio_mes', 9, 0);
  responder = (p) => { if (p.rota === '/estudos/7') throw new Error('Failed to fetch'); return {}; };
  const res = await gravarRascunho(r, AVANCADO);
  assert.deepEqual(res.falhas, [{ rotulo: 'Matrícula', motivo: 'Failed to fetch' }]);
  assert.deepEqual(r.dados('estudo'), { matricula: '1' });
  assert.equal(r.tem('fase'), false);
  assert.equal(gravacaoEmCurso(r), undefined, 'a próxima tentativa não fica presa');
});

test('clique duplo: a segunda chamada devolve a mesma gravação, com um pedido só', async () => {
  const r = new RascunhoEstudo(7);
  r.mudar(estudo('Matrícula'), 'matricula', '1', null);
  let soltar = (_: any) => {};
  responder = () => new Promise((ok) => { soltar = ok; });
  const a = gravarRascunho(r, AVANCADO);
  const b = gravarRascunho(r, AVANCADO);
  assert.equal(a, b);
  await new Promise((ok) => setTimeout(ok, 0));
  // Editar durante o pedido.
  r.mudar(estudo('Matrícula'), 'matricula', '12', null);
  soltar({ id: 7, matricula: '1' });
  await a;
  assert.equal(escritas().length, 1);
  assert.deepEqual(r.dados('estudo'), { matricula: '12' });
  responder = () => ({});
  await gravarRascunho(r, AVANCADO);
  assert.deepEqual(escritas()[1].corpo, { matricula: '12' });
  assert.equal(r.pendente, false);
});

test('dois estudos: gravar um não manda nem limpa o rascunho do outro', async () => {
  const a = new RascunhoEstudo(7);
  const b = new RascunhoEstudo(9);
  a.mudar(estudo('Matrícula'), 'matricula', 'A', null);
  b.mudar(estudo('Matrícula'), 'matricula', 'B', null);
  await gravarRascunho(a, AVANCADO);
  assert.deepEqual(escritas().map((p) => [p.rota, p.corpo]), [['/estudos/7', { matricula: 'A' }]]);
  assert.deepEqual(b.dados('estudo'), { matricula: 'B' });
});

test('linha removida por outra pessoa: a mudança é descartada com aviso, e não trava os próximos salvamentos', async () => {
  const r = new RascunhoEstudo(7);
  r.mudar(fase(5, 'Fase Clube'), 'inicio_mes', 4, 0);
  r.mudar(fase(6), 'inicio_mes', 4, 0);
  responder = (p) => (p.rota.endsWith('/5') ? { erro: 'FASE_NAO_ENCONTRADA', mensagem: 'Fase não encontrada' } : {});
  const res = await gravarRascunho(r, AVANCADO);
  assert.equal(r.pendente, false);
  const aviso = avisoDaGravacao(res);
  assert.equal(aviso.tipo, 'alerta');
  assert.match(aviso.mensagem, /^Alterações salvas\. Fase Clube: a linha foi removida/);
});

test('linha removida, com o erro LANÇADO como o shell faz: descarta, avisa e manda a página reler', async () => {
  const recusar = (codigo: string, message: string) => { throw Object.assign(new Error(message), { status: 404, codigo }); };
  for (const [tipo, codigo, parte] of [
    ['fase', 'FASE_NAO_ENCONTRADA', 'cronograma'], ['custo', 'CUSTO_NAO_ENCONTRADO', 'custos'], ['tipologia', 'TIPOLOGIA_NAO_ENCONTRADA', 'tipologias'],
    ['funding', 'OPERACAO_NAO_ENCONTRADA', 'funding'],
  ] as const) {
    const r = new RascunhoEstudo(7);
    r.mudar({ tipo, id: 5, rotulo: 'Linha 5' }, tipo === 'custo' || tipo === 'funding' ? 'inicio_mes' : 'nome', 4, 0);
    responder = () => recusar(codigo, 'não encontrada');
    const res = await gravarRascunho(r, AVANCADO);
    assert.equal(r.pendente, false, tipo);
    assert.deepEqual([avisoDaGravacao(res).tipo, res.gravados, res.falhas, res.partes], ['alerta', 0, [], [parte]]);
  }
  const r = new RascunhoEstudo(7);
  r.mudar({ tipo: 'custo', id: 5, rotulo: 'Linha 5' }, 'inicio_mes', 4, 0);
  responder = () => recusar('ESTUDO_NAO_ENCONTRADO', 'Estudo não encontrado');
  assert.equal((await gravarRascunho(r, AVANCADO)).falhas[0].motivo, 'Estudo não encontrado');
  assert.equal(r.pendente, true);
});

test('o ESTUDO não encontrado é falha, não descarte: o digitado fica', async () => {
  const r = new RascunhoEstudo(7);
  r.mudar(fase(5), 'inicio_mes', 4, 0);
  responder = () => ({ erro: 'ESTUDO_NAO_ENCONTRADO', mensagem: 'Estudo não encontrado' });
  const res = await gravarRascunho(r, AVANCADO);
  assert.equal(r.tem('fase', 5), true);
  assert.equal(res.falhas.length, 1);
});

test('linha removida DURANTE a gravação não vira pedido', async () => {
  const r = new RascunhoEstudo(7);
  r.mudar(estudo('Matrícula'), 'matricula', '1', null);
  r.mudar(fase(5), 'inicio_mes', 4, 0);
  responder = (p) => { if (p.rota === '/estudos/7') r.esquecer('fase', 5); return {}; };
  await gravarRascunho(r, AVANCADO);
  assert.deepEqual(escritas().map((p) => p.rota), ['/estudos/7']);
});

test('campo inválido fica no rascunho com o motivo, e o resto do registro é gravado', async () => {
  const r = new RascunhoEstudo(7);
  r.mudar(estudo('Matrícula'), 'matricula', '1', null);
  r.mudar(estudo('Juros de tabela'), 'juros_tabela_aa_padrao', -5, '12.00');
  r.mudar(crono('Obra'), 'obra.duracao_meses', null, 24);
  r.mudar(crono('Lançamento'), 'lancamento.duracao_meses', 3, 2);
  r.mudar(parametro('Alíquota do RET'), 'ret_pct', 140, 4);
  const res = await gravarRascunho(r, AVANCADO);
  assert.deepEqual(escritas().map((p) => p.rota), ['/estudos/7', '/estudos/7/avancado/cronograma']);
  assert.deepEqual(escritas()[0].corpo, { matricula: '1' });
  assert.deepEqual(r.dados('estudo'), { juros_tabela_aa_padrao: -5 });
  assert.deepEqual(r.dados('cronograma'), { 'obra.duracao_meses': null }, 'campo vazio não vira zero');
  assert.deepEqual(r.dados('parametros'), { ret_pct: 140 });
  assert.deepEqual(res.falhas.map((f) => f.rotulo), ['Juros de tabela', 'Alíquota do RET', 'Obra']);
  assert.equal(res.gravados, 2);
});

test('zero, vazio e nulo chegam distintos à rota do estudo', async () => {
  const r = new RascunhoEstudo(7);
  r.mudar(estudo('a'), 'terreno_manual_area', 0, 10);
  r.mudar(estudo('b'), 'coef_aproveitamento_basico', null, 10);
  r.mudar(estudo('c'), 'descricao', '   ', 'texto');
  await gravarRascunho(r, AVANCADO);
  assert.deepEqual(escritas()[0].corpo, { terreno_manual_area: 0, coef_aproveitamento_basico: null, descricao: null });
});

test('desligar o Pré-lançamento: a mudança da linha dele sai, e o resto do cronograma grava', async () => {
  const r = new RascunhoEstudo(7);
  r.mudar(parametro('Pré-lançamento'), 'tem_pre_lancamento', false, true);
  r.mudar(crono('Pré-lançamento'), 'pre_lancamento.duracao_meses', 9, 6);
  r.mudar(crono('Obra'), 'obra.duracao_meses', 30, 24);
  await gravarRascunho(r, AVANCADO);
  assert.doesNotMatch(JSON.stringify(escritas()[1].corpo), /pre_lancamento/);
  assert.match(JSON.stringify(escritas()[1].corpo), /"obra":\{"duracao_meses":30\}/);
  assert.equal(r.pendente, false);
});

test('Preliminar: obrigatório vazio recusa as Premissas com o motivo por campo; os produtos gravam', async () => {
  const r = new RascunhoEstudo(8);
  r.mudar(estudo('Premissas'), 'terreno_manual_area', null, 100_000);
  r.mudar(produto(1), 'preco_venda_m2', 900, 800);
  responder = (p) => (p.metodo === 'GET' ? { dados: [{ id: 1, pct_alv: '100.0000', unidades: 10, unidades_permutadas: 0 }] } : {});
  const campos: Record<string, string>[] = [];
  r.assinar((e) => { if (e.tipo === 'falhou') campos.push(e.campos); });
  const res = await gravarRascunho(r, LOTE);
  assert.deepEqual(escritas().map((p) => [p.rota, p.corpo]), [['/estudos/8/preliminar/produtos/1', { preco_venda_m2: 900 }]]);
  assert.match(res.falhas[0].motivo, /campos obrigatórios/);
  assert.ok('terreno_manual_area' in campos[0]);
});

test('Preliminar: a soma dos produtos conta o que está pendente, e barra só as Premissas', async () => {
  const completo = {
    ...LOTE, custo_infraestrutura_m2: 100, infraestrutura_modo: 'por_m2', area_verde_valor: 0,
  };
  const produtos = [{ id: 1, pct_alv: 60, unidades: 10 }, { id: 2, pct_alv: 40, unidades: 5 }];
  responder = (p) => (p.metodo === 'GET' ? { dados: produtos } : {});
  const { validarObrigatorios } = await import('./premissas-validacao.js');
  const obrig = validarObrigatorios(completo, 'loteamento').erros;
  const base = { ...completo, ...Object.fromEntries(Object.keys(obrig).map((k) => [k, 10])) };
  const r = new RascunhoEstudo(8);
  r.mudar(estudo('Premissas'), 'taxa_gestao_pct', 5, 4);
  r.mudar(produto(2), 'pct_alv', 30, 40);
  const res = await gravarRascunho(r, base);
  assert.match(res.falhas[0].motivo, /90%.*precisa ser 100%.*sub-aba Produtos/);
  assert.equal(r.tem('estudo'), true);
  assert.equal(r.tem('produto', 2), false, 'o produto grava mesmo assim');
});

test('Preliminar: a soma conferida é a do clique, e não a do que se digita enquanto o catálogo é lido', async () => {
  const produtos = [{ id: 1, pct_alv: 60, unidades: 10 }, { id: 2, pct_alv: 40, unidades: 5 }];
  const { validarObrigatorios } = await import('./premissas-validacao.js');
  const lote = { ...LOTE, custo_infraestrutura_m2: 100, infraestrutura_modo: 'por_m2', area_verde_valor: 0 };
  const base = { ...lote, ...Object.fromEntries(Object.keys(validarObrigatorios(lote, 'loteamento').erros).map((k) => [k, 10])) };
  const salvar = async (noClique: number, durante: number) => {
    const r = new RascunhoEstudo(8);
    pedidos = [];
    responder = (p) => {
      if (p.metodo !== 'GET') return {};
      r.mudar(produto(2), 'pct_alv', durante, 40);
      return { dados: produtos };
    };
    r.mudar(estudo('Premissas'), 'taxa_gestao_pct', 5, 4);
    r.mudar(produto(2), 'pct_alv', noClique, 40);
    const res = await gravarRascunho(r, base);
    return { falhas: res.falhas.length, premissas: escritas().some((p) => p.rota === '/estudos/8'), pct: escritas().at(-1)?.corpo.pct_alv, resta: r.dados('produto', 2) };
  };
  assert.deepEqual(await salvar(30, 40), { falhas: 1, premissas: false, pct: 30, resta: { pct_alv: 40 } }, 'o clique levou 90%');
  // 70 + 30 fecha a soma, e o que se digita depois do clique não a desfaz.
  produtos[0].pct_alv = 70;
  assert.deepEqual(await salvar(30, 50), { falhas: 0, premissas: true, pct: 30, resta: { pct_alv: 50 } }, 'o clique levou 100%');
});

test('Preliminar: sem conseguir ler os produtos, nada é gravado às cegas', async () => {
  const r = new RascunhoEstudo(8);
  r.mudar(estudo('Premissas'), 'taxa_gestao_pct', 5, 4);
  responder = () => ({ erro: 'ERRO', mensagem: 'Erro interno' });
  const res = await gravarRascunho(r, LOTE);
  assert.equal(escritas().length, 0);
  assert.equal(res.falhas.length, 1);
  assert.equal(r.pendente, true);
});

test('Preliminar: produto removido por outra pessoa sai com aviso, sem pedido', async () => {
  const r = new RascunhoEstudo(8);
  r.mudar(produto(3, 'Produto Lote A'), 'nome', 'B', 'A');
  responder = () => ({ dados: [] });
  const res = await gravarRascunho(r, LOTE);
  assert.equal(escritas().length, 0);
  assert.equal(r.pendente, false);
  assert.match(avisoDaGravacao(res).mensagem, /Produto Lote A: a linha foi removida/);
});

test('Preliminar: baixar as unidades leva as permutadas junto no pedido', async () => {
  const r = new RascunhoEstudo(8);
  r.mudar(produto(1), 'unidades', 3, 10);
  responder = (p) => (p.metodo === 'GET' ? { dados: [{ id: 1, pct_alv: 100, unidades: 10, unidades_permutadas: 5 }] } : {});
  await gravarRascunho(r, LOTE);
  assert.deepEqual(escritas()[0].corpo, { unidades: 3, unidades_permutadas: 3 });
  assert.equal(r.pendente, false);
});

const grupo = (id: number) => ({ tipo: 'receita', id, rotulo: `Grupo ${id}` }) as const;
const alocacao = (id: number, pai: number) => ({ tipo: 'alocacao', id, pai, rotulo: `Alocação ${id}` }) as const;

test('Receitas: o grupo grava o nome, a alocação vai na rota do grupo dela, e id igual não se mistura', async () => {
  const r = new RascunhoEstudo(7);
  r.mudar(alocacao(5, 9), 'unidades', 12, 10);
  r.mudar(grupo(5), 'nome', 'Torre A', '');
  const res = await gravarRascunho(r, AVANCADO);
  assert.deepEqual(escritas().map((p) => [p.metodo, p.rota, p.corpo]), [
    ['PATCH', '/estudos/7/avancado/fases/5', { nome: 'Torre A' }],
    ['PATCH', '/estudos/7/avancado/fases/9/alocacoes/5', { unidades: 12 }],
  ]);
  assert.deepEqual(res.partes, ['receitas']);
  assert.equal(r.pendente, false);
});

test('Receitas: alocação recusada por saldo é tentada de novo só enquanto outra coisa for gravada', async () => {
  const r = new RascunhoEstudo(7);
  r.mudar(alocacao(1, 9), 'unidades', 50, 40);
  r.mudar(alocacao(2, 9), 'unidades', 60, 40);
  r.mudar(alocacao(3, 9), 'unidades', 10, 40);
  let livre = 0;
  responder = (p) => {
    if (p.rota.endsWith('/3')) { livre = 30; return {}; }
    if (p.rota.endsWith('/1') && livre >= 10) return {};
    return { erro: 'SALDO_EXCEDIDO', mensagem: 'Saldo insuficiente.' };
  };
  const res = await gravarRascunho(r, AVANCADO);
  // 1 e 2 recusadas, 3 grava; 1 passa; 2 é recusada, volta uma vez e desiste.
  assert.deepEqual(escritas().map((p) => p.rota.split('/').at(-1)), ['1', '2', '3', '1', '2']);
  assert.deepEqual(res.falhas, [{ rotulo: 'Alocação 2', motivo: 'Saldo insuficiente.' }]);
  assert.equal(res.gravados, 2);
  assert.deepEqual(r.pendentes().map((p) => p.id), [2]);
});

/** Recusa como `urbiVerso.api` a entrega: erro lançado, com o código do servidor em `codigo`. */
const recusa = (codigo: string, mensagem: string) => Object.assign(new Error(mensagem), { status: 422, codigo });

test('Receitas: levar unidades de um grupo a outro grava nas duas ordens, com a recusa lançada', async () => {
  for (const [ganha, perde] of [[1, 2], [2, 1]]) {
    pedidos = [];
    const r = new RascunhoEstudo(7);
    const unidades: Record<number, number> = { [ganha]: 40, [perde]: 60 };
    r.mudar(alocacao(ganha, 9), 'unidades', 70, 40);
    r.mudar(alocacao(perde, 8), 'unidades', 30, 60);
    responder = (p) => {
      const id = Number(p.rota.split('/').at(-1));
      const outra = id === ganha ? unidades[perde] : unidades[ganha];
      if (outra + p.corpo.unidades > 100) throw recusa('SALDO_EXCEDIDO', 'Saldo insuficiente.');
      unidades[id] = p.corpo.unidades;
      return { id, ...p.corpo };
    };
    const res = await gravarRascunho(r, AVANCADO);
    assert.deepEqual([res.gravados, res.falhas, r.pendente], [2, [], false], `ganha ${ganha}`);
    assert.deepEqual(unidades, { [ganha]: 70, [perde]: 30 });
    assert.equal(escritas().length, ganha === 1 ? 3 : 2);
  }
});

test('Receitas: as duas recusadas de verdade falham com o motivo, com duas tentativas no máximo e sem laço', async () => {
  for (const codigo of ['SALDO_ESGOTADO', 'SALDO_EXCEDIDO', 'PERMUTA_EXCEDE_ALOCADO']) {
    pedidos = [];
    const r = new RascunhoEstudo(7);
    r.mudar(alocacao(1, 9), 'unidades', 70, 40);
    r.mudar(alocacao(2, 8), 'unidades', 80, 40);
    responder = () => { throw recusa(codigo, 'Saldo insuficiente.'); };
    const res = await gravarRascunho(r, AVANCADO);
    // Nada foi gravado depois da recusa, então não há segundo pedido.
    assert.equal(escritas().length, 2, codigo);
    assert.deepEqual(res.falhas.map((f) => f.motivo), ['Saldo insuficiente.', 'Saldo insuficiente.']);
    assert.equal(res.gravados, 0);
    assert.deepEqual(r.pendentes().map((p) => p.id), [1, 2]);
  }
});

test('Receitas: recusa lançada — alocação removida sai com aviso; tipologia fora do catálogo é falha da troca', async () => {
  const r = new RascunhoEstudo(7);
  r.mudar(alocacao(1, 9), 'unidades', 70, 40);
  r.mudar(alocacao(2, 9), 'tipologia_id', 3, 1);
  responder = (p) => { throw recusa(p.rota.endsWith('/1') ? 'ALOCACAO_NAO_ENCONTRADA' : 'TIPOLOGIA_NAO_ENCONTRADA', 'Não encontrada.'); };
  const res = await gravarRascunho(r, AVANCADO);
  assert.equal(res.avisos.length, 1);
  assert.deepEqual(res.falhas, [{ rotulo: 'Alocação 2', motivo: 'Não encontrada.' }]);
  assert.deepEqual(r.pendentes().map((p) => p.id), [2]);
});

test('tipologia, alocação e permuta que diminuem juntas gravam de uma vez, apesar da ordem', async () => {
  const r = new RascunhoEstudo(7);
  const salvo = { quantidade: 80, alocadas: 80, permuta: 20 };
  r.mudar({ tipo: 'tipologia', id: 9, rotulo: 'Tipo 62' }, 'quantidade', 10, 80);
  r.mudar(alocacao(1, 9), 'unidades', 10, 80);
  r.mudar({ tipo: 'custo', id: 5, rotulo: 'Permuta' }, 'permuta_quantidade', 5, 20);
  responder = (p) => {
    if (p.rota.includes('/tipologias/')) {
      if (p.corpo.quantidade < salvo.alocadas) throw recusa('SALDO_EXCEDIDO', 'Há mais unidades alocadas.');
      salvo.quantidade = p.corpo.quantidade;
    } else if (p.rota.includes('/alocacoes/')) {
      if (p.corpo.unidades < salvo.permuta) throw recusa('PERMUTA_EXCEDE_ALOCADO', 'Há mais unidades em permuta.');
      salvo.alocadas = p.corpo.unidades;
    } else salvo.permuta = p.corpo.permuta_quantidade;
    return { ...p.corpo };
  };
  const res = await gravarRascunho(r, AVANCADO);
  assert.deepEqual([res.gravados, res.falhas, r.pendente], [3, [], false]);
  assert.deepEqual(salvo, { quantidade: 10, alocadas: 10, permuta: 5 });
});

test('Receitas: outro erro lançado falha na hora, sem segunda tentativa', async () => {
  const r = new RascunhoEstudo(7);
  r.mudar(alocacao(1, 9), 'unidades', 70, 40);
  r.mudar(alocacao(2, 8), 'unidades', 30, 40);
  responder = (p) => { if (p.rota.endsWith('/1')) throw recusa('DADOS_INVALIDOS', 'Dado inválido.'); return {}; };
  const res = await gravarRascunho(r, AVANCADO);
  assert.deepEqual(escritas().map((p) => p.rota.split('/').at(-1)), ['1', '2']);
  assert.deepEqual(res.falhas, [{ rotulo: 'Alocação 1', motivo: 'Dado inválido.' }]);
});

test('Receitas: na troca de tipologia o preço digitado vai no pedido mesmo igual ao salvo', async () => {
  const r = new RascunhoEstudo(7);
  r.mudar(alocacao(1, 9), 'tipologia_id', 3, 1);
  r.mudar(alocacao(1, 9), 'preco_m2', 8_000, 8_000, 'tipologia_id');
  r.conciliar('alocacao', { id: 1, tipologia_id: 1, preco_m2: '8000.00' }, 1);
  assert.deepEqual(r.dados('alocacao', 1), { tipologia_id: 3, preco_m2: 8_000 }, 'reler não tira o preço');
  responder = () => { throw recusa('DADOS_INVALIDOS', 'Dado inválido.'); };
  await gravarRascunho(r, AVANCADO);
  assert.deepEqual(r.dados('alocacao', 1), { tipologia_id: 3, preco_m2: 8_000 }, 'falhar também não');
  pedidos = []; responder = () => ({});
  await gravarRascunho(r, AVANCADO);
  assert.deepEqual(escritas()[0].corpo, { tipologia_id: 3, preco_m2: 8_000 });
  assert.equal(r.pendente, false);
  // De volta à tipologia salva, nada fica pendente.
  r.mudar(alocacao(1, 9), 'tipologia_id', 1, 3);
  r.mudar(alocacao(1, 9), 'preco_m2', 8_000, 8_000, 'tipologia_id');
  r.mudar(alocacao(1, 9), 'tipologia_id', 3, 3);
  r.mudar(alocacao(1, 9), 'preco_m2', 8_000, 8_000);
  assert.equal(r.pendente, false);
});

test('Receitas: alocação removida sai do rascunho com aviso; tipologia removida não leva a alocação', async () => {
  const r = new RascunhoEstudo(7);
  r.mudar(alocacao(1, 9), 'unidades', 5, 4);
  r.mudar(alocacao(2, 9), 'tipologia_id', 3, 1);
  responder = (p) => ({ erro: p.rota.endsWith('/1') ? 'ALOCACAO_NAO_ENCONTRADA' : 'TIPOLOGIA_NAO_ENCONTRADA', mensagem: 'Não encontrada.' });
  const res = await gravarRascunho(r, AVANCADO);
  assert.equal(res.avisos.length, 1);
  assert.deepEqual(res.falhas, [{ rotulo: 'Alocação 2', motivo: 'Não encontrada.' }]);
  assert.deepEqual(r.pendentes().map((p) => p.id), [2]);
});

test('Receitas: unidade quebrada, negativa ou vazia e preço vazio não saem; o resto da alocação sai', async () => {
  for (const ruim of [1.5, -1, null]) {
    const r = new RascunhoEstudo(7);
    pedidos = [];
    r.mudar(alocacao(1, 9), 'unidades', ruim, 4);
    r.mudar(alocacao(1, 9), 'preco_m2', 9_000, 8_000);
    const res = await gravarRascunho(r, AVANCADO);
    assert.deepEqual(escritas().map((p) => p.corpo), [{ preco_m2: 9_000 }]);
    assert.equal(res.falhas.length, 1);
    assert.deepEqual(r.dados('alocacao', 1), { unidades: ruim });
  }
  for (const ruim of [-1, null, Number.NaN]) {
    const r = new RascunhoEstudo(7);
    pedidos = [];
    r.mudar(alocacao(1, 9), 'unidades', 5, 4);
    r.mudar(alocacao(1, 9), 'preco_m2', ruim, 8_000);
    const res = await gravarRascunho(r, AVANCADO);
    assert.deepEqual(escritas().map((p) => p.corpo), [{ unidades: 5 }], `preço ${ruim}`);
    assert.equal(res.falhas.length, 1);
    assert.deepEqual(r.dados('alocacao', 1), { preco_m2: ruim });
  }
});

test('Financiamento à produção: um pedido com o que mudou; campo inválido ou apagado fica com o motivo', async () => {
  const r = new RascunhoEstudo(7);
  const fap = (rotulo: string) => ({ tipo: 'funding', id: 90, rotulo }) as const;
  r.mudar(fap('Taxa'), 'taxa_anual', 14, '12.50');
  r.mudar(fap('Caixa'), 'amortizar_com_caixa_disponivel', false, true);
  r.mudar(fap('Base'), 'custo_linha_ids', [3, 5], null);
  r.mudar(fap('Nome'), 'nome', '  ', 'Plano');
  r.mudar(fap('Exposição'), 'exposicao_minima', null, '20.00');
  r.mudar(fap('Financiado'), 'percentual_financiavel', 101, '80.00');
  const res = await gravarRascunho(r, AVANCADO);
  assert.deepEqual(escritas(), [{
    metodo: 'PATCH', rota: '/estudos/7/avancado/funding/90',
    corpo: { taxa_anual: 14, amortizar_com_caixa_disponivel: false, custo_linha_ids: [3, 5] },
  }]);
  assert.deepEqual(r.dados('funding', 90), { nome: '  ', exposicao_minima: null, percentual_financiavel: 101 });
  assert.deepEqual(res.falhas, [
    { rotulo: 'Nome', motivo: 'informe um nome de até 100 caracteres' },
    { rotulo: 'Exposição', motivo: 'informe um percentual entre 0 e 100' },
    { rotulo: 'Financiado', motivo: 'informe um percentual entre 0 e 100' },
  ]);
  assert.deepEqual(res.partes, ['funding']);
});
