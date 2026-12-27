import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { nothing } from 'lit';
import { calcularFluxo, agregarFluxoPorPeriodos, type FluxoCalc, type FluxoConfig } from './fluxo-caixa-motor.js';
import { periodosAnuais } from './fluxo-shared.js';
import { fundingDoEstudo, agregarFundingPorPeriodos, type FundingNoFluxo } from './funding-motor.js';
import { fluxoCalcAposFunding } from './fluxo-real.js';
import { tabelaFluxo } from './fluxo-tabela.js';
import { csvFluxo, htmlFluxo } from './exportar.js';

// ─────────────────────────────────────────────────────────────────────────────
// A QUINTA exceção ao contrato C7: o Fluxo de Caixa em reais inteiros
// ─────────────────────────────────────────────────────────────────────────────
//
// Decisão do dono. O mesmo desenho das outras quatro (`kpi-casas-decimais`,
// `cascata-milhoes`, `proforma-inteiros`, `funding-milhoes`): símbolo próprio e
// inventário por CONTAGEM EXATA. Chamada a menos é uma superfície que voltou a
// centavos; chamada a mais é a exceção saindo do Fluxo de Caixa.

const fonte = (relativo: string) => readFileSync(new URL(`../${relativo}`, import.meta.url), 'utf8');
const semComentarios = (texto: string) => texto
  .replace(/\/\*[\s\S]*?\*\//g, '')
  .replace(/<!--[\s\S]*?-->/g, '')
  .replace(/^[ \t]*\/\/.*$/gm, '')
  .replace(/([^:'"`])\/\/.*$/gm, '$1');
const ocorrencias = (relativo: string, alvo: string) => semComentarios(fonte(relativo)).split(alvo).length - 1;

const CONSUMIDORES: { arquivo: string; chamadas: number; quais: string }[] = [
  { arquivo: 'frontend/fluxo-tabela.ts', chamadas: 2, quais: 'a célula da tabela (Resultados e Cenários) e o aviso do saldo devedor em aberto' },
  { arquivo: 'frontend/exportar.ts', chamadas: 2, quais: 'a célula do CSV e do PDF e os números do cabeçalho dos dois' },
  { arquivo: 'frontend/empresa-tabela.ts', chamadas: 2, quais: 'a célula da tabela e do CSV da Empresa e os totais do rodapé do CSV' },
  { arquivo: 'frontend/viab-format.ts', chamadas: 1, quais: 'a declaração' },
];
/** Citam o símbolo sem publicar número. */
const TESTES = ['frontend/fluxo-inteiros.test.ts', 'frontend/viab-format.test.ts', 'frontend/kpi-casas-decimais.test.ts', 'frontend/base-unica.test.ts'];

test('Fluxo de Caixa em inteiros: `celulaFluxo` é chamada EXATAMENTE onde deve, por contagem', () => {
  for (const { arquivo, chamadas, quais } of CONSUMIDORES) {
    assert.equal(ocorrencias(arquivo, 'celulaFluxo('), chamadas,
      `${arquivo}: esperadas ${chamadas} (${quais}). A menos, a superfície voltou a centavos; a mais, a exceção vazou`);
  }
});

test('Fluxo de Caixa em inteiros: a exceção não vazou para nenhum outro arquivo do frontend', () => {
  const permitidos = new Set([...CONSUMIDORES.map((c) => c.arquivo), ...TESTES]);
  const versionados = execFileSync('git', ['ls-files', 'frontend'], { cwd: new URL('..', import.meta.url), encoding: 'utf8' })
    .split('\n').filter((f) => f.endsWith('.ts'));
  assert.deepEqual(versionados.filter((f) => !permitidos.has(f) && ocorrencias(f, 'celulaFluxo') > 0), []);
  assert.deepEqual([...permitidos].filter((f) => !versionados.includes(f) || ocorrencias(f, 'celulaFluxo') === 0), [], 'entrada cega no inventário');
});

// ─────────────────────────────────────────────────────────────────────────────
// Tela, CSV e PDF iguais, célula a célula
// ─────────────────────────────────────────────────────────────────────────────

/** O HTML que um template desenharia, sem navegador: basta para ler as células. */
function texto(no: unknown): string {
  if (no === nothing || no === null || no === undefined || typeof no === 'function') return '';
  if (Array.isArray(no)) return no.map(texto).join('');
  const t = no as { strings?: readonly string[]; values?: unknown[] };
  if (t.strings && t.values) return t.strings.map((s, i) => s + (i < t.values!.length ? texto(t.values![i]) : '')).join('');
  return String(no);
}

const limpo = (s: string) => s.replace(/<br>/g, ' ').replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();
const celulas = (linha: string) => [...linha.matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].map((m) => limpo(m[1]));

/** Cada linha publicada: [nome, total, vpl, % VGV, ...colunas]. */
type Linha = string[];
const semMeio = ([nome, , , ...resto]: string[]): Linha => [nome, ...resto];

function daTela(c: FluxoCalc, f: FundingNoFluxo | null): Linha[] {
  const corpo = texto(tabelaFluxo(c, 'jan/2027', {}, () => {}, f)).split('<tbody>')[1];
  return [...corpo.matchAll(/<tr class="?([^">]*)[^>]*>([\s\S]*?)<\/tr>/g)]
    .filter((m) => !m[1].startsWith('divisoria'))
    .map((m) => semMeio(celulas(m[2])));
}

function doCsv(c: FluxoCalc, f: FundingNoFluxo | null): Linha[] {
  const linhas = csvFluxo({ nome: 'X' }, c, 'jan/2027', f).split('\n').slice(4);
  return linhas.slice(0, linhas.findIndex((l) => l.startsWith('TIR'))).filter(Boolean)
    .map((l) => semMeio(l.split(';').map((x) => x.replace(/^"|"$/g, '').replace(/^\s*'?/, '').trim())));
}

function doPdf(c: FluxoCalc, f: FundingNoFluxo | null): Linha[] {
  const paginas = htmlFluxo({ nome: 'X' }, c, 'jan/2027', 'Meses', f).split('<div class="faixa">').slice(1);
  const saida: Linha[] = [];
  for (const [p, pagina] of paginas.entries()) {
    const corpo = pagina.slice(pagina.indexOf('<tbody>'), pagina.indexOf('</tbody>'));
    [...corpo.matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/g)].forEach((m, i) => {
      const linha = semMeio(celulas(m[1]));
      if (p === 0) saida[i] = linha; else saida[i].push(...linha.slice(4));
    });
  }
  return saida;
}

/** `(1.234)` e `-1.234` são o mesmo negativo: parênteses na tela e no PDF, sinal no CSV. */
const modulo = (s: string) => s.replace(/^\((.*)\)$/, '$1').replace(/^-(?=.*\d$)/, '');

const CRONO = [
  { evento: 'planejamento', inicio_mes: 0, duracao_meses: 6 },
  { evento: 'pre_lancamento', inicio_mes: 6, duracao_meses: 6 },
  { evento: 'lancamento', inicio_mes: 12, duracao_meses: 1 },
  { evento: 'obra', inicio_mes: 17, duracao_meses: 24 },
  { evento: 'pos_obra', inicio_mes: 41, duracao_meses: 12 },
];
/** Preços e custos quebrados, para todo mês ter centavos; o VGV passa de nove dígitos. */
const receita = (id: number, quantidade: number, area: number, preco: number) => ({
  id, nome: `Grupo ${id}`, fase_label: 'Fase 1',
  tipologias: [{ id: id * 10, nome: `Tipo ${id}`, quantidade, area_privativa_m2: area, preco_m2: preco }],
  absorcao: { modo: 'linear' },
  fluxo_pagamento: { entrada: [{ pct: 20, parcelas: 3, descontoPct: 0 }], parcelas: [{ pct: 50, parcelas: 24, periodicidade: 'mensal' }], repasse: [{ pct: 30, mesesAposObra: 3 }] },
});
const INCORPORACAO = {
  dataInicio: 'jan/2027', taxaDescontoAa: 11.37, cronograma: CRONO, jurosTabelaAaEstudo: 9.9,
  linhasReceita: [receita(1, 211, 71.33, 11_237.77), receita(2, 37, 33.19, 9_871.13)],
  linhasCusto: [
    { id: 1, grupo: 'obra', categoria: 'Obra', orcamento_valor: 61_234_567.89, orcamento_unidade: 'rs', inicio_mes: 17, duracao_meses: 24 },
    { id: 2, grupo: 'indireto', categoria: 'Projetos', orcamento_valor: 1_234_567.01, orcamento_unidade: 'rs', inicio_mes: 0, duracao_meses: 7 },
    // R$ 0,43 por mês: publica vazio, e nunca "(0)".
    { id: 3, grupo: 'indireto', categoria: 'Taxa simbólica', orcamento_valor: 3, orcamento_unidade: 'rs', inicio_mes: 1, duracao_meses: 7 },
  ],
  areaTerreno: 4_321.5, ret: { ativo: true, pct: 4 },
} as unknown as FluxoConfig;
/** Loteamento: lotes, sem obra vertical nem RET, e prejuízo. */
const LOTEAMENTO = {
  ...(INCORPORACAO as any), ret: { ativo: false, pct: 0 },
  linhasReceita: [receita(1, 90, 412.7, 389.9)],
  linhasCusto: [{ id: 1, grupo: 'obra', categoria: 'Infraestrutura', orcamento_valor: 22_222_222.22, orcamento_unidade: 'rs', inicio_mes: 13, duracao_meses: 19 }],
} as FluxoConfig;
const OPERACOES = [
  { id: 1, ordem: 0, ativo: true, nome: 'CCB', tipo: 'divida', valor: 7_654_321.09, inicio_mes: 3, taxa_anual: 13.7, periodo_carencia_meses: 6, periodo_amortizacao_meses: 30 },
  { id: 2, ordem: 1, ativo: true, nome: 'Sócio', tipo: 'equity', valor: 3_333_333.33, inicio_mes: 2, modo_retorno: 'resultado_final', pct_retorno: 12.5 },
];

function casos(): { nome: string; c: FluxoCalc; f: FundingNoFluxo | null }[] {
  return [['Incorporação', INCORPORACAO], ['Loteamento', LOTEAMENTO]].flatMap(([padrao, cfg]) => [false, true].flatMap((comFunding) => {
    const ops = (comFunding ? OPERACOES : []) as any[];
    const c = calcularFluxo({ ...(cfg as FluxoConfig), operacoesFunding: ops });
    const f = fundingDoEstudo(ops, c.fluxoMensal, c.receitaMensal, c.fluxoAcumulado.at(-1) ?? 0, 42, 11.37)?.noFluxo ?? null;
    assert.equal(!!f, comFunding, `${padrao}: a fixture não tem o funding pedido`);
    const periodos = periodosAnuais('jan/2027', c.prazo);
    const rotulo = `${padrao}, ${comFunding ? 'com' : 'sem'} funding`;
    return [
      { nome: `${rotulo}, mensal`, c, f },
      { nome: `${rotulo}, anual`, c: agregarFluxoPorPeriodos(c, periodos), f: f && agregarFundingPorPeriodos(f, periodos) },
    ];
  }));
}

test('Fluxo de Caixa: tela, CSV e PDF publicam as mesmas linhas e as mesmas células, em inteiros', () => {
  for (const { nome, c, f } of casos()) {
    const [tela, csv, pdf] = [daTela(c, f), doCsv(c, f), doPdf(c, f)];
    assert.ok(tela.length >= 6, `${nome}: tabela curta demais para medir`);
    assert.ok(tela.every((l) => l.length === 4 + c.meses.length), `${nome}: a tela não tem uma célula por coluna`);
    assert.deepEqual(pdf, tela, `${nome}: PDF × tela`);
    assert.deepEqual(csv.map((l) => l.map(modulo)), tela.map((l) => l.map(modulo)), `${nome}: CSV × tela`);
    for (const linha of tela) {
      const [, total, vpl, pct, ...meses] = linha;
      for (const v of [total, vpl, ...meses]) {
        assert.match(v, /^(|\(?\d{1,3}(\.\d{3})*\)?)$/, `${nome}, ${linha[0]}: "${v}" não é inteiro`);
        assert.notEqual(v, '(0)', `${nome}, ${linha[0]}`);
      }
      assert.match(pct, /^(|-?\d[\d.]*,\d%)$/, `${nome}, ${linha[0]}: a porcentagem perdeu a casa: "${pct}"`);
    }
    for (const l of csv) for (const v of [l[1], l[2], ...l.slice(4)]) assert.match(v, /^(|-?[1-9]\d{0,2}(\.\d{3})*)$/, `${nome}, CSV, ${l[0]}: "${v}"`);
  }
});

test('Fluxo de Caixa: o total é o total certo arredondado, não a soma dos meses arredondados', () => {
  const { c, f } = casos()[0];
  const numero = (s: string) => (s ? Number(modulo(s).replaceAll('.', '')) * (s.startsWith('(') ? -1 : 1) : 0);
  const mensal = daTela(c, f).find((l) => l[0] === 'Fluxo de Caixa Mensal')!;
  assert.equal(numero(mensal[1]), Math.round(c.fluxoMensal.reduce((s, v) => s + v, 0)));
  const somados = mensal.slice(4).reduce((s, v) => s + numero(v), 0);
  assert.notEqual(somados, numero(mensal[1]), 'a fixture não exercita a diferença de arredondamento');
  assert.ok(Math.abs(somados - numero(mensal[1])) <= c.prazo / 2);
});

test('Fluxo de Caixa: valor que arredonda a zero sai vazio nas três superfícies, e sem cor de negativo', () => {
  const { c } = casos()[0];
  const valores = [-0.3, 0.5, -0.5, 0.3, 0, -0, NaN, null as any, 123_456_789.87, -123_456_789.87];
  const serie = [...valores, ...new Array(c.prazo - valores.length).fill(0)];
  const estranho: FluxoCalc = { ...c, fluxoMensal: serie, fluxoAcumulado: serie, vpl: -0.3 };
  const esperado = ['', '1', '(1)', '', '', '', '', '', '123.456.790', '(123.456.790)'];
  for (const [onde, linhas] of [['tela', daTela(estranho, null)], ['PDF', doPdf(estranho, null)]] as const) {
    const l = linhas.find((x) => x[0] === 'Fluxo de Caixa Mensal')!;
    assert.deepEqual(l.slice(4, 14), esperado, onde);
    assert.equal(l[2], '', `${onde}: o VPL de −0,30`);
  }
  const csv = doCsv(estranho, null).find((x) => x[0] === 'Fluxo de Caixa Mensal')!;
  assert.deepEqual(csv.slice(4, 14), ['', '1', '-1', '', '', '', '', '', '123.456.790', '-123.456.790']);
  const html = texto(tabelaFluxo(estranho, 'jan/2027', {}, () => {}, null));
  const linha = html.slice(html.indexOf('Fluxo de Caixa Mensal'));
  const classes = [...linha.matchAll(/<td class="num (pos|neg)">/g)].slice(0, 10).map((m) => m[1]);
  assert.deepEqual(classes, ['pos', 'pos', 'neg', 'pos', 'pos', 'pos', 'pos', 'pos', 'pos', 'neg']);
});

test('Fluxo de Caixa: os números do cabeçalho do CSV e do PDF saem inteiros, com e sem funding', () => {
  for (const { nome, c, f } of casos().filter((x) => x.nome.endsWith('mensal'))) {
    const final = f ? fluxoCalcAposFunding(c, f, 'jan/2027') : null;
    const csv = csvFluxo({ nome: 'X' }, c, 'jan/2027', f, [], [], final, f ? 1_234.56 : 0).split('\n');
    const rodape = csv.slice(csv.findIndex((l) => l.startsWith('TIR')), csv.indexOf('Relatório de Reconciliação')).filter(Boolean);
    const emReais = rodape.filter((l) => !/^(TIR|Payback|Mês)/.test(l));
    assert.equal(emReais.length, f ? 9 : 8, nome);
    for (const l of emReais) assert.match(l, /;-?\d{1,3}(\.\d{3})*$/, `${nome}: ${l}`);
    const html = htmlFluxo({ nome: 'X' }, c, 'jan/2027', 'Meses', f, [], [], '', final, f ? 1_234.56 : 0);
    const cartoes = [...html.slice(0, html.indexOf('class="faixa"')).matchAll(/<div class="r">([^<]*)<\/div><div class="v">([^<]*)<\/div>/g)];
    for (const [, rotulo, valor] of cartoes.filter((m) => !/^(TIR|Payback)/.test(m[1]))) {
      assert.match(valor, /^-?R\$\s\d{1,3}(\.\d{3})*$/, `${nome}: ${rotulo} "${valor}"`);
    }
    // A exposição é um tamanho: sem sinal nos arquivos, como na tela.
    assert.ok((final ?? c).exposicaoMaxima < 0, 'a fixture precisa ter exposição');
    assert.match(rodape.find((l) => l.startsWith('Exposição Máxima'))!, /;\d/, nome);
    assert.match(cartoes.find((m) => m[1].startsWith('Exposição'))![2], /^R\$/, nome);
  }
});

test('Fluxo de Caixa: estudo sem vendas e estudo sem nada não quebram nem inventam zero', () => {
  for (const cfg of [{ ...INCORPORACAO, linhasReceita: [] }, { ...INCORPORACAO, linhasReceita: [], linhasCusto: [] }] as FluxoConfig[]) {
    const c = calcularFluxo(cfg);
    const tela = daTela(c, null);
    assert.deepEqual(doPdf(c, null), tela);
    assert.deepEqual(doCsv(c, null).map((l) => l.map(modulo)), tela.map((l) => l.map(modulo)));
    const bruta = tela.find((l) => l[0] === 'Receita Bruta — VGV')!;
    assert.deepEqual([...new Set(bruta.slice(1))], [''], 'sem venda a linha de receita fica vazia');
    assert.ok(!tela.flat().some((x) => /NaN|null|undefined|\(0\)/.test(x)));
  }
});

// ─────────────────────────────────────────────────────────────────────────────
// A Análise Financeira saiu
// ─────────────────────────────────────────────────────────────────────────────

test('"Análise Financeira" não aparece no app nem nos guias servidos', () => {
  const arquivos = execFileSync('git', ['ls-files', 'frontend', 'backend', 'docs', 'manifesto.json'], { cwd: new URL('..', import.meta.url), encoding: 'utf8' })
    .split('\n').filter((f) => /\.(ts|md|json)$/.test(f) && !/\.test\.ts$|^frontend\/render\//.test(f));
  assert.ok(arquivos.some((f) => f.startsWith('docs/')) && arquivos.length > 100, 'a busca não alcança os arquivos');
  const achados = arquivos.filter((f) => /an[áa]lise[\s-]+financeira/i.test(fonte(f)));
  assert.deepEqual(achados, []);
});
