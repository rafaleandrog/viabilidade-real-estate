// O "Resumo das vendas" de Receitas soma o que o motor calcula: aqui se conferem as
// identidades (períodos = total, % = 100, último ponto = total) e a igualdade com
// `calcularFluxo`.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { calcularFluxo, formaPrazoFixo, recebidoPorForma, type FluxoConfig } from './fluxo-caixa-motor.js';
import { linhasReceitaDosGrupos } from './receitas-permuta.js';
import { fluxoPagamentoParaSalvar, formularioPagamento } from './fluxo-pagamento-editor.js';
import { repartirExato, resumoVendas } from './receitas-resumo.js';

const CRONO: any[] = [
  { evento: 'pre_lancamento', inicio_mes: 0, duracao_meses: 3 },
  { evento: 'lancamento', inicio_mes: 3, duracao_meses: 6 },
  { evento: 'obra', inicio_mes: 9, duracao_meses: 24 },
  { evento: 'pos_obra', inicio_mes: 33, duracao_meses: 3 },
];
const SEM_PRE = CRONO.filter((e) => e.evento !== 'pre_lancamento');
const CATALOGO = [
  { id: 7, nome: 'Tipo A', area_privativa_m2: 62.5, quantidade: 200 },
  { id: 8, nome: 'Tipo B', area_privativa_m2: 91.3, quantidade: 47 },
];
const PERMUTA = [{ id: 1, grupo: 'terreno', categoria: 'Preço', subcategoria: 'Permuta física',
  permuta_tipologia_id: 7, permuta_quantidade: 30 }];
const absorcao = (pre: number, lanc: number, obra: number) => ({
  modo: 'distribuido', aplicado: true, correcao_estoque: false,
  blocos: [{ evento: 'pre_lancamento', pct: pre }, { evento: 'lancamento', pct: lanc }, { evento: 'obra', pct: obra },
    { evento: 'pos_obra', pct: 100 - pre - lanc - obra }],
});
const plano = (form: any, crono = CRONO, juros = 12) =>
  fluxoPagamentoParaSalvar(formularioPagamento(form), crono, juros);
const PLANO = {
  entrada: [{ pct: 10, parcelas: 1 }, { pct: 5, parcelas: 4 }],
  parcelas: [{ pct: 12, parcelas: 6, periodicidade: 'mensal' }, { pct: 8, parcelas: 3, periodicidade: 'semestral' },
    { pct: 20, parcelas: 0, periodicidade: 'mensal', ao_longo_obra: true }],
  repasse: { apos_entrega_meses: 1 },
};
const grupo = (id: number, unidades: number, extra: any = {}, tip = 7) => ({
  id, nome: `G${id}`, ordem: id, alocacoes: [{ id: id * 10, tipologia_id: tip, unidades, preco_m2: 9871.37, ordem: 0 }], ...extra,
});
const calc = (fases: any[], custos: any[] = [], crono = CRONO, juros = 12) => calcularFluxo({
  dataInicio: 'jan/2027', taxaDescontoAa: 12, jurosTabelaAaEstudo: juros, cronograma: crono,
  linhasReceita: linhasReceitaDosGrupos(fases, CATALOGO).map((l, i) => ({
    ...l, absorcao: fases[i].absorcao, fluxo_pagamento: fases[i].fluxo_pagamento,
  })),
  linhasCusto: custos, areaTerreno: 0,
} as FluxoConfig);
const soma = (v: number[]) => Math.round(v.reduce((a, b) => a + b, 0) * 100) / 100;

function fecha(r: ReturnType<typeof resumoVendas>) {
  assert.equal(soma(r.periodos.map((p) => p.unidades)), r.vendidas, 'períodos somam o total vendido');
  assert.equal(r.acumulado.at(-1)?.unidades ?? 0, r.vendidas, 'o último ponto do gráfico é o total');
  if (r.vendidas > 0) assert.equal(soma(r.periodos.map((p) => p.pct)), 100);
  if (r.recebido > 0) {
    assert.equal(soma(r.formas.map((f) => f.pct)), 100);
    assert.equal(soma(r.formas.map((f) => f.valor)), Math.round(r.recebido));
  }
  r.acumulado.reduce((ant, p) => { assert.ok(p.unidades >= ant, 'a curva nunca desce'); return p.unidades; }, 0);
}

test('repartirExato: três partes iguais somam 100,0 e 100 unidades', () => {
  assert.deepEqual(repartirExato([1, 1, 1], 100, 1), [33.4, 33.3, 33.3]);
  assert.deepEqual(repartirExato([1, 1, 1], 100), [34, 33, 33]);
  assert.deepEqual(repartirExato([0, 0], 10), [0, 0]);
  assert.deepEqual(repartirExato([39.999999999, 60.000000001], 100), [40, 60]);
});

test('sem grupo: tudo zero, o catálogo inteiro está sem alocar', () => {
  const r = resumoVendas([], CATALOGO, [], CRONO, 'jan/2027', 12);
  assert.equal(r.vendidas, 0);
  assert.equal(r.semAlocar, 247);
  assert.equal(r.recebido, 0);
  assert.deepEqual(r.acumulado, []);
  fecha(r);
});

test('um grupo com absorção e pagamento: unidades por período, na proporção aplicada', () => {
  const r = resumoVendas([grupo(1, 200, { absorcao: absorcao(10, 25, 45), fluxo_pagamento: plano(PLANO) })],
    CATALOGO, [], CRONO, 'jan/2027', 12);
  assert.deepEqual(r.periodos.map((p) => [p.rotulo, p.unidades, p.pct]),
    [['Pré-lançamento', 20, 10], ['Lançamento', 50, 25], ['Obra', 90, 45], ['Pós-obra', 40, 20]]);
  assert.equal(r.semAlocar, 47);
  assert.equal(r.acumulado.length, 45, 'do primeiro mês de venda ao fim do pós-obra (33 + 12)');
  assert.equal(r.acumulado[2].unidades, 20);
  assert.equal(r.acumulado[8].unidades, 70);
  fecha(r);
});

test('quatro grupos, com quebra de centavo e de unidade: tudo fecha, e o recebido é o do motor', () => {
  const fases = [
    grupo(1, 37, { absorcao: absorcao(7, 21, 39), fluxo_pagamento: plano(PLANO) }),
    grupo(2, 41, { absorcao: absorcao(0, 33, 33), fluxo_pagamento: plano({ entrada: [{ pct: 33, parcelas: 1 }], parcelas: [] }) }),
    grupo(3, 47, { absorcao: absorcao(3, 0, 97) }, 8),
    grupo(4, 53, { fluxo_pagamento: PLANO }),
  ];
  const r = resumoVendas(fases, CATALOGO, [], CRONO, 'jan/2027', 12);
  assert.equal(r.vendidas, 178);
  assert.equal(r.semAlocar, 69);
  fecha(r);
  const bruto = soma(calc(fases).receitaBrutaMensal ?? []);
  assert.ok(Math.abs(bruto - r.recebido) < 0.05, `motor ${bruto} × resumo ${r.recebido}`);
});

test('três grupos iguais: o percentual por período ainda soma 100%', () => {
  const g = (id: number) => grupo(id, 1, { absorcao: { ...absorcao(33, 33, 34) } });
  fecha(resumoVendas([g(1), g(2), g(3)], CATALOGO, [], CRONO, 'jan/2027', 0));
});

test('permuta física não conta como vendida', () => {
  const r = resumoVendas([grupo(1, 100, { absorcao: absorcao(10, 40, 30) })], CATALOGO, PERMUTA, CRONO, 'jan/2027', 0);
  assert.equal(r.vendidas, 70);
  assert.equal(r.permutadas, 30);
  assert.equal(r.aVenda, 70);
  assert.equal(r.semAlocar, 147, 'a permutada está alocada; não é "sem alocar"');
  fecha(r);
});

test('sem Pré-lançamento no Cronograma não há esse período, e o % digitado nele fica fora das vendas', () => {
  const r = resumoVendas([grupo(1, 100, { absorcao: absorcao(10, 40, 30) })], CATALOGO, [], SEM_PRE, 'jan/2027', 0);
  assert.deepEqual(r.periodos.map((p) => p.rotulo), ['Lançamento', 'Obra', 'Pós-obra']);
  assert.equal(r.vendidas + r.naoVendidas, 100);
  fecha(r);
});

test('sem absorção aplicada o motor vende por igual na janela, e o resumo diz o mesmo', () => {
  const fases = [grupo(1, 90, { absorcao: undefined, fluxo_pagamento: null })];
  const r = resumoVendas(fases, CATALOGO, [], CRONO, 'jan/2027', 0);
  assert.equal(r.vendidas, 90);
  assert.equal(r.formas[0].pct, 100, 'sem plano, tudo entra na venda');
  fecha(r);
});

test('sem cronograma de vendas: nada vendido, sem estourar', () => {
  const r = resumoVendas([grupo(1, 90)], CATALOGO, [], [], null, 0);
  assert.equal(r.semCronograma, true);
  assert.equal(r.vendidas, 0);
  assert.equal(r.recebido, 0);
});

test('forma de recebimento: entrada, parcelas, reforços e repasse, iguais no plano canônico e no antigo', () => {
  const linha = (fp: any) => ({
    ...linhasReceitaDosGrupos([grupo(1, 100)], CATALOGO)[0],
    absorcao: absorcao(0, 100, 0), fluxo_pagamento: fp,
  });
  const novo = recebidoPorForma(linha(plano(PLANO, CRONO, 0)), CRONO, 0);
  const antigo = recebidoPorForma(linha(PLANO), CRONO, 0);
  const total = novo.sinal + novo.parcelas + novo.reforcos + novo.repasse;
  const pct = (v: number) => Math.round((v / total) * 1000) / 10;
  assert.deepEqual([novo.sinal, novo.parcelas, novo.reforcos, novo.repasse].map(pct), [15, 32, 8, 45]);
  for (const k of ['sinal', 'parcelas', 'reforcos', 'repasse'] as const) {
    assert.ok(Math.abs(novo[k] - antigo[k]) < 1, `${k}: ${novo[k]} × ${antigo[k]}`);
  }
});

test('os juros de tabela entram no recebido', () => {
  const f = [grupo(1, 100, { absorcao: absorcao(0, 100, 0), fluxo_pagamento: plano(PLANO, CRONO, 12) })];
  assert.ok(resumoVendas(f, CATALOGO, [], CRONO, null, 12).recebido > resumoVendas(f, CATALOGO, [], CRONO, null, 0).recebido);
});

test('a forma vem dos campos do componente, e não do texto do rótulo', () => {
  assert.equal(formaPrazoFixo({ defasagemMeses: 0 }), 'sinal');
  assert.equal(formaPrazoFixo({ tipo: 'prazo_fixo', defasagemMeses: 0, intervaloMeses: 3 } as any), 'sinal', 'entrada trimestral, pela API');
  assert.equal(formaPrazoFixo({ tipo: 'prazo_fixo', defasagemMeses: 3, intervaloMeses: 3 } as any), 'reforcos');
  assert.equal(formaPrazoFixo({ defasagemMeses: 0, rotulo: 'Parcelamento trimestral' }), 'sinal');
  assert.equal(formaPrazoFixo({ defasagemMeses: 1, rotulo: 'Entrada em 3 vezes' }), 'parcelas');
  assert.equal(formaPrazoFixo({ defasagemMeses: 1, rotulo: 'parcelamento anual (legado)' }), 'parcelas');
  for (const defasagemMeses of [3, 6, 12]) {
    // O rótulo pode ter vindo de outra linha do plano: ele só diz que foi o app que gravou.
    assert.equal(formaPrazoFixo({ defasagemMeses, rotulo: 'parcelamento mensal (legado)' }), 'reforcos');
    assert.equal(formaPrazoFixo({ defasagemMeses, rotulo: 'carência negociada' }), 'parcelas');
    assert.equal(formaPrazoFixo({ defasagemMeses }), 'parcelas');
  }
});

test('trocar as linhas do plano pela janela não muda a forma de recebimento de nenhuma', () => {
  const antes = plano({ entrada: [{ pct: 10, parcelas: 4 }], parcelas: [{ pct: 30, parcelas: 8, periodicidade: 'trimestral' }] });
  // A trimestral sai e entra uma mensal: ela herda o rótulo da que saiu.
  const depois = plano({ ...antes, parcelas: [{ pct: 40, parcelas: 20, periodicidade: 'mensal' }] });
  const linha = { ...linhasReceitaDosGrupos([grupo(1, 100)], CATALOGO)[0], absorcao: absorcao(0, 100, 0), fluxo_pagamento: depois };
  const r = recebidoPorForma(linha, CRONO, 12);
  assert.equal(r.reforcos, 0);
  assert.ok(r.parcelas > 0 && r.sinal > 0 && r.repasse > 0);
});
