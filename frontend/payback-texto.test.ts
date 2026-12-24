// Payback: um texto só em todas as superfícies (issue 1147).
//
// Com data de início, a data; sem data, "M+20"; sem payback, "—". Cada
// superfície é exercitada pela sua própria função (gráfico, indicadores,
// Cenários, CSV, PDF, dossiê, Funding e Análise Financeira), não por uma cópia:
// o defeito típico é uma delas voltar a escrever o texto por conta própria.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { calcularFluxo, agregarFluxoPorPeriodos, type FluxoCalc, type FluxoConfig } from './fluxo-caixa-motor.js';
import { fundingDoEstudo, indicadoresOperacao, type OperacaoFunding } from './funding-motor.js';
import { periodosAnuais, textoPayback, textoPaybackDoMes, mesRelativoCompleto, rotuloMesRelativo } from './fluxo-shared.js';
import { paybackPorPeriodo, fluxoCalcAposFunding } from './fluxo-real.js';
import { agregarFundingPorPeriodos } from './funding-motor.js';
import { graficoFluxoAcumulado } from './fluxo-graficos.js';
import { kpisFluxo } from './fluxo-tabela.js';
import { indicadoresDaLinha } from './cenarios-kpis.js';
import { csvFluxo, htmlFluxo } from './exportar.js';
import { dossieAvancado } from './dossie-montar.js';

(globalThis as any).window ??= globalThis;
(globalThis as any).urbiVerso = (globalThis as any).window.urbiVerso = {
  api: async () => ({}), contexto: () => ({}), notificar() {},
};
const { ViabFunding } = await import('./tela-funding.js') as any;
const { ViabTelaResumo } = await import('./tela-resumo.js') as any;
const { ViabFluxoVer } = await import('./tela-fluxo-ver.js') as any;

const CRONO = [
  { evento: 'planejamento', inicio_mes: 0, duracao_meses: 6 },
  { evento: 'pre_lancamento', inicio_mes: 6, duracao_meses: 6 },
  { evento: 'lancamento', inicio_mes: 12, duracao_meses: 1 },
  { evento: 'obra', inicio_mes: 17, duracao_meses: 24 },
  { evento: 'pos_obra', inicio_mes: 41, duracao_meses: 12 },
] as any[];
const RECEITAS = [{
  id: 1, nome: 'Residencial', fase_label: 'Torre A',
  tipologias: [{ id: 11, nome: 'Dois quartos', quantidade: 10, area_privativa_m2: 100, preco_m2: 10_000 }],
  absorcao: { modo: 'personalizado', meses: [{ mes: 12, pct: 80 }, { mes: 41, pct: 20 }] },
  fluxo_pagamento: { componentes: [{ tipo: 'imediato', participacaoPct: 100, descontoPct: 0, rotulo: 'À vista' }] },
}] as any[];
const custos = (obra: number, terreno = 2_000_000) => [
  { id: 1, grupo: 'terreno', categoria: 'Preço', orcamento_valor: terreno, orcamento_unidade: 'rs', inicio_mes: 0, duracao_meses: 1 },
  { id: 2, grupo: 'obra', categoria: 'Obra', orcamento_valor: obra, orcamento_unidade: 'rs', inicio_mes: 17, duracao_meses: 24 },
] as any[];

const configDe = (dataInicio: string | null): FluxoConfig => ({
  dataInicio, taxaDescontoAa: 12, jurosTabelaAaEstudo: 0, cronograma: CRONO,
  linhasReceita: RECEITAS, linhasCusto: custos(3_000_000), curvas: [], areaTerreno: 0,
});

const COM = calcularFluxo(configDe('jan/2027'));
const SEM = calcularFluxo(configDe(null));
/** Terreno caro demais: o acumulado nunca volta a zero. */
const NUNCA = calcularFluxo({ ...configDe(null), linhasCusto: custos(3_000_000, 90_000_000) });
const M = `M+${SEM.paybackMes}`;

/** Todo o texto de um `TemplateResult`, com os valores interpolados. */
const textoDe = (v: any): string => (v?.strings
  ? v.strings.map((s: string, i: number) => s + (i < v.values.length ? textoDe(v.values[i]) : '')).join('')
  : Array.isArray(v) ? v.map(textoDe).join('') : typeof v === 'symbol' || v == null ? '' : String(v));

test('fixture: paga com e sem data no mesmo mês, e o caso caro não paga', () => {
  assert.ok(SEM.paybackMes !== null && SEM.paybackData === null);
  assert.equal(COM.paybackMes, SEM.paybackMes);
  assert.ok(COM.paybackData);
  assert.equal(NUNCA.paybackMes, null);
});

test('textoPayback: data, mês relativo, mês zero e inexistente', () => {
  assert.equal(textoPayback(COM), COM.paybackData);
  assert.equal(textoPayback(SEM), M);
  assert.equal(textoPayback({ paybackMes: 0, paybackData: null }), 'M+0');
  assert.equal(textoPayback(NUNCA), '—');
  assert.equal(textoPaybackDoMes(20, null), 'M+20');
  assert.equal(textoPaybackDoMes(20, ''), 'M+20');
  assert.equal(textoPaybackDoMes(0, null), 'M+0');
  assert.equal(textoPaybackDoMes(20, 'jan/2027'), rotuloMesRelativo('jan/2027', 20));
  assert.equal(textoPaybackDoMes(null, 'jan/2027'), '—');
  assert.equal(textoPaybackDoMes(null, null), '—');
  assert.ok(mesRelativoCompleto('jan/2027', 20));
});

test('gráfico: data e mês relativo, só o mês relativo, ou nenhum marco', () => {
  assert.ok(textoDe(graficoFluxoAcumulado(COM, 'jan/2027', [])).includes(`Payback: ${COM.paybackData} · ${M}`));
  const sem = textoDe(graficoFluxoAcumulado(SEM, null, []));
  assert.ok(sem.includes(`Payback: ${M}`));
  assert.ok(!sem.includes(`Payback: ${M} ·`));
  assert.ok(!textoDe(graficoFluxoAcumulado(NUNCA, null, [])).includes('Payback'));
});

test('indicadores do fluxo (kpisFluxo)', () => {
  const card = (c: FluxoCalc) => /Payback<\/div>\s*<div class="valor">([^<]*)</.exec(textoDe(kpisFluxo(c)))![1];
  assert.equal(card(COM), COM.paybackData);
  assert.equal(card(SEM), M);
  assert.equal(card(NUNCA), '—');
});

test('Resumo: o indicador da aba Indicadores', () => {
  const card = (c: FluxoCalc) => {
    const tela = new ViabTelaResumo();
    return tela._kpis(c, tela._kpisAvancado(c)).find((k: any) => k.chave === 'payback');
  };
  assert.equal(card(COM).valor, COM.paybackData);
  assert.equal(card(SEM).valor, M);
  assert.equal(card(NUNCA).valor, '—');
  assert.ok(card(NUNCA).title, 'sem payback a dica diz o motivo');
});

test('Cenários', () => {
  assert.equal(indicadoresDaLinha(COM).payback.valor, COM.paybackData);
  assert.equal(indicadoresDaLinha(SEM).payback.valor, M);
  assert.equal(indicadoresDaLinha(NUNCA).payback.valor, '—');
  assert.ok(indicadoresDaLinha(NUNCA).payback.motivo, 'sem payback a célula diz o motivo');
});

const ESTUDO = { id: 1, nome: 'Estudo', tipo_empreendimento: 'incorporacao', status: 'rascunho' };
const linhaCsv = (c: FluxoCalc, data: string | null) => csvFluxo(ESTUDO, c, data).split('\n').find((l) => l.startsWith('Payback'))!;
const cartaoPdf = (html: string) => /<div class="r">Payback[^<]*<\/div><div class="v">([^<]*)</.exec(html)![1];
const marcoPdf = (html: string) => /class="payback">([^<]*)</.exec(html)?.[1];

test('CSV', () => {
  assert.equal(linhaCsv(COM, 'jan/2027'), `Payback;${COM.paybackData}`);
  assert.equal(linhaCsv(SEM, null), `Payback;${M}`);
  assert.equal(linhaCsv(NUNCA, null), 'Payback;—');
});

test('PDF: o cartão e o marco da curva', () => {
  const com = htmlFluxo(ESTUDO, COM, 'jan/2027');
  assert.equal(cartaoPdf(com), COM.paybackData);
  assert.equal(marcoPdf(com), `Payback ${COM.paybackData}`);
  const sem = htmlFluxo(ESTUDO, SEM, null);
  assert.equal(cartaoPdf(sem), M);
  assert.equal(marcoPdf(sem), `Payback ${M}`);
  const nunca = htmlFluxo(ESTUDO, NUNCA, null);
  assert.equal(cartaoPdf(nunca), '—');
  assert.equal(marcoPdf(nunca), undefined);
});

test('visão Anual sem data: o texto é o do mês do projeto, não o índice da coluna', () => {
  const periodos = periodosAnuais(null, SEM.prazo);
  const anual = agregarFluxoPorPeriodos(SEM, periodos);
  const desenho = paybackPorPeriodo(anual, periodos);
  assert.notEqual(desenho.paybackMes, SEM.paybackMes, 'precondição: virou índice de coluna');
  // É o par que a exportação da visão Anual recebe: cálculo agregado e KPIs por período.
  const kpis = paybackPorPeriodo(SEM, periodos);
  const csv = csvFluxo(ESTUDO, desenho, null, null, [], [], kpis);
  assert.ok(csv.split('\n').some((l) => /^Payback[^;]*;/.test(l) && l.endsWith(`;${M}`)), csv);
  const pdf = htmlFluxo(ESTUDO, desenho, null, 'Anos', null, [], [], '', kpis);
  assert.equal(cartaoPdf(pdf), M);
  assert.equal(marcoPdf(pdf), `Payback ${M}`);
  // Com funding o PDF troca a curva pela de depois do funding e leva o mês do projeto junto.
  const { c, f } = fundingDe(null);
  const colunas = periodosAnuais(null, c.prazo);
  const depois = fluxoCalcAposFunding(c, f.noFluxo, null);
  assert.ok(depois.paybackMes !== null && paybackPorPeriodo(depois, colunas).paybackMes !== depois.paybackMes, `precondição: índice difere do mês (${depois.paybackMes})`);
  const comFunding = htmlFluxo(ESTUDO, agregarFluxoPorPeriodos(c, colunas), null, 'Anos', agregarFundingPorPeriodos(f.noFluxo, colunas), [], [], '',
    paybackPorPeriodo(depois, colunas));
  assert.equal(cartaoPdf(comFunding), `M+${depois.paybackMes}`);
  assert.equal(marcoPdf(comFunding), `Payback M+${depois.paybackMes}`);
  assert.equal(indicadoresDaLinha(desenho).payback.valor, M);
});

const OPERACAO: OperacaoFunding = {
  id: 2, tipo: 'equity', nome: 'Sócio', valor: 500_000, inicio_mes: 0, modo_retorno: 'resultado_final', pct_retorno: 40,
} as any;

const fundingDe = (dataInicio: string | null) => {
  const c = calcularFluxo({ ...configDe(dataInicio), operacoesFunding: [OPERACAO] });
  const f = fundingDoEstudo([OPERACAO], c.fluxoMensal, new Array(c.prazo).fill(0), c.fluxoAcumulado.at(-1) ?? 0, 40, 12,
    { custosRaw: custos(3_000_000), linhasCusto: c.linhasCusto, cronograma: CRONO })!;
  return { c, f };
};
const mesDaOperacao = indicadoresOperacao(fundingDe(null).f.operacoes[0], 12).paybackMes!;

test('Funding: painel da operação e tabela de retorno por parte', () => {
  assert.ok(mesDaOperacao !== null, 'precondição: a operação se paga');
  for (const [data, esperado] of [['jan/2027', rotuloMesRelativo('jan/2027', mesDaOperacao)], [null, `M+${mesDaOperacao}`]] as const) {
    const { c, f } = fundingDe(data);
    const tela = new ViabFunding();
    Object.assign(tela, { funding: f, taxaDescontoAa: 12, dataInicio: data, calcDaSequencia: c });
    assert.ok(textoDe(tela._renderIndicadores(OPERACAO)).includes(esperado), 'painel da operação');
    const t = tela._renderEstrutura({ totais: [], vgvTotal: 0, camadas: [] });
    const tabela = achar(t, (v) => Array.isArray(v) && v.some((col) => col?.id === 'payback'));
    const linha = { paybackMes: mesDaOperacao };
    assert.ok(textoDe(tabela.find((col: any) => col.id === 'payback').render(linha)).includes(esperado), 'retorno por parte');
    assert.ok(textoDe(tabela.find((col: any) => col.id === 'payback').render({ paybackMes: null })).includes('—'));
  }
});

/** O primeiro valor interpolado de um template que satisfaz o predicado. */
function achar(v: any, ok: (x: any) => boolean): any {
  if (ok(v)) return v;
  for (const filho of v?.strings ? v.values : Array.isArray(v) ? v : []) {
    const r = achar(filho, ok);
    if (r) return r;
  }
  return null;
}

test('Análise Financeira: a linha de cada parte', () => {
  const tela = new ViabFluxoVer();
  const linha = (paybackMes: number | null, data: string | null) => textoDe(tela._linhaTranche({
    nome: 'Sócio', rotuloTipo: 'Equity', investimento: null, retornoTotal: null, lucro: null, moic: null, tirPct: null, vpl: null, paybackMes,
  }, data));
  assert.ok(linha(20, null).includes('M+20'));
  assert.ok(linha(20, 'jan/2027').includes(rotuloMesRelativo('jan/2027', 20)));
  assert.ok(!linha(null, null).includes('M+'));
  assert.match(linha(null, null), />—<\/td>\s*<\/tr>\s*$/, 'a última coluna é o payback');
});

test('dossiê: indicadores, cenários salvos e operações', () => {
  const dossie = (dataInicio: string | null) => {
    const config = { ...configDe(dataInicio), operacoesFunding: [OPERACAO] };
    const { f } = fundingDe(dataInicio);
    return dossieAvancado({
      estudo: ESTUDO, dados: { receitas: RECEITAS, tipologias: [], crono: CRONO, dataInicio, taxa: 12 },
      calc: calcularFluxo(config), config, operacoes: [OPERACAO], fundingCalc: f,
      cenarios: [{ id: 1, nome: 'Igual', preco_venda_pct: 0, custo_obra_pct: 0, velocidade_vendas_pct: 0, ordem: 0 }],
      mercado: null,
    } as any);
  };
  for (const data of ['jan/2027', null]) {
    const d = dossie(data);
    const secao = (id: string) => d.secoes.find((s) => s.id === id)!;
    const esperado = data ? COM.paybackData! : M;
    assert.equal(secao('indicadores').kpis!.find((k) => k.rotulo === 'Payback')!.valor, esperado);
    for (const linha of secao('cenarios').tabelas![0].linhas) assert.equal(linha[9], esperado);
    const operacoes = d.secoes.flatMap((s) => s.tabelas ?? []).find((t) => t.colunas[0] === 'Parte')!;
    const tranche = operacoes.linhas.find((l) => l[0].startsWith('Sócio'))!;
    assert.equal(tranche[7], data ? rotuloMesRelativo(data, mesDaOperacao) : `M+${mesDaOperacao}`);
  }
});

/** As únicas linhas fora de `fluxo-shared.ts` que podem citar `paybackData`: quem o calcula, quem o repassa e o marco do gráfico. */
const PERMITIDAS = [
  /^paybackData: string \| null;/,
  /^paybackData: paybackMes >= 0 \? mesRelativoCompleto\([\w.]+, paybackMes\) : null,$/,
  /^paybackMes: kpisAposFunding\.paybackMes, paybackData: kpisAposFunding\.paybackData,$/,
  /^texto: `Payback: \$\{textoPayback\(c\)\}\$\{c\.paybackData \? ` · M\+\$\{c\.paybackMesDoProjeto \?\? c\.paybackMes\}` : ''\}`,$/,
];

/** Linha de código que escreve (ou pode escrever) o payback sem passar por `textoPayback`. */
function escrevePorConta(linha: string): boolean {
  const l = linha.trim();
  if (/^(\/\/|\/?\*)/.test(l) || PERMITIDAS.some((re) => re.test(l))) return false;
  return /paybackData/.test(l) || /paybackMes\s*(\?\?|\|\|)/i.test(l) || /rotuloMesRelativo\([^)]*paybackMes/i.test(l) || /mesRelativoCompleto\([^)]*paybackMes/i.test(l)
    || /M\+?\$\{[^}]*paybackMes/i.test(l) || /['"`]M\+?['"`]\s*\+[^+]*paybackMes/i.test(l);
}

test('a busca reprova cada forma de texto próprio e aceita as linhas legítimas', () => {
  for (const ruim of [
    "[`Payback${sufixo}`, k.paybackData ?? '—'],",
    "valor: c.paybackData || '—'",
    '`Payback: ${c.paybackData}`',
    '${escaparHtml(c.paybackData)}',
    "c.paybackData ? c.paybackData : '—'",
    "c.paybackData !== null ? c.paybackData : 'sem payback'",
    'const { paybackData } = c;',
    "p.paybackMes === null ? '—' : rotuloMesRelativo(dataInicio, p.paybackMes)",
    "p.paybackMes === null ? '—' : mesRelativoCompleto(dataInicio, p.paybackMes)",
    "c.paybackMes === null ? '—' : `M+${c.paybackMes}`",
    "'M+' + c.paybackMes",
    "c.paybackMes ?? '—'",
  ]) assert.ok(escrevePorConta(ruim), ruim);
  for (const boa of ['textoPayback(c)', 'textoPaybackDoMes(ind.paybackMes, dataInicio)', '// c.paybackData ?? null', 'paybackMes: c.paybackMes,']) {
    assert.ok(!escrevePorConta(boa), boa);
  }
});

test('nenhum arquivo do frontend nem script escreve o payback por conta própria', () => {
  const arquivos = execFileSync('git', ['ls-files', 'frontend/*.ts', 'scripts/*.ts'], { encoding: 'utf8' }).split('\n')
    .filter((a) => a && !a.endsWith('.test.ts') && !a.startsWith('frontend/render/') && a !== 'frontend/fluxo-shared.ts');
  assert.ok(arquivos.includes('scripts/conferir-estudo.ts') && arquivos.includes('frontend/exportar.ts') && arquivos.includes('frontend/dossie-montar.ts'));
  const achados = arquivos.flatMap((a) => readFileSync(a, 'utf8').split('\n')
    .flatMap((l, i) => (escrevePorConta(l) ? [`${a}:${i + 1}: ${l.trim()}`] : [])));
  assert.deepEqual(achados, []);
});
