// Uma base só para Resultado e Margem, ANTES do funding (Rodada 19).
//
// Decisão do dono: Resultado, Margem, ROI, TIR, VPL, payback e exposição saem do
// fluxo antes do funding em Resumo, faixa do topo, Painel de estudos, Cenários e
// dossiê; Resultado e Margem são os da Proforma. O defeito típico aqui é de
// FIAÇÃO — a conta está certa e a tela lê o fluxo errado —, por isso cada tela é
// exercitada pela sua própria montagem (`_aplicar`, `_calcularUmAvancado`,
// `render`, `_linhasSalvos`, `dossieAvancado`), nunca por uma cópia dela.
//
// O caso COM juros de clientes e desconto comercial é obrigatório: sem eles a
// receita bruta e o VGV do incorporador coincidem, e uma tela que dividisse pela
// base errada passaria.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { nothing } from 'lit';
import { calcularFluxo, aplicarCenario, type FluxoCalc, type FluxoConfig } from './fluxo-caixa-motor.js';
import { fundingDoEstudo, receitaLiquidaComCorretagemMensal, type FundingCalc } from './funding-motor.js';
import { fluxoCalcAposFunding, saldoDevedorEmAberto } from './fluxo-real.js';
import { proformaAvancado } from './proforma-avancado.js';
import { impostoDoEstudoAvancado, mesRepasse } from './fluxo-shared.js';
import { indicadoresAoVivo, type DadosEstudoAvancado } from './indicadores-ao-vivo.js';
import { indicadoresDaLinha, diferencasDaSimulacao } from './cenarios-kpis.js';
import { kpisFaixaAvancado } from './faixa-indicadores.js';
import { dossieAvancado } from './dossie-montar.js';
import { celulaFluxo, fmtR$, fmtPct, fmtPctOuIndef, fmtR$Kpi } from './viab-format.js';
import { respostasEstudoAvancado } from './fixtures/estudo-avancado-respostas.js';

// O shell é um dublê: responde às leituras do Painel com a fixture do caso.
let respostas: DadosEstudoAvancado;
(globalThis as any).window ??= globalThis;
(globalThis as any).urbiVerso = (globalThis as any).window.urbiVerso = {
  api: async (rota: string) => {
    const fim = rota.split('?')[0].split('/').pop()!;
    const chave = ({ funding: 'operacoesFunding' } as Record<string, string>)[fim] ?? fim;
    assert.ok(chave in respostas, `leitura não prevista: ${rota}`);
    return structuredClone((respostas as any)[chave]);
  },
  contexto: () => ({}), notificar() {},
};
const { ViabTelaDashboard } = await import('./tela-dashboard.js') as any;
const { ViabTelaResumo } = await import('./tela-resumo.js') as any;
const { ViabTelaCenarios } = await import('./tela-cenarios.js') as any;
const { ViabFluxoVer } = await import('./tela-fluxo-ver.js') as any;
const { ViabFunding } = await import('./tela-funding.js') as any;

const configDe = (d: any): FluxoConfig => ({
  dataInicio: d.parametros.data_inicio_projeto, taxaDescontoAa: d.parametros.taxa_desconto_aa,
  cronograma: d.cronograma.dados, linhasReceita: d.receitas.dados, linhasCusto: d.custos.dados, curvas: d.curvas.dados,
  areaTerreno: d.estudo.terreno_manual_area, ret: impostoDoEstudoAvancado(d.parametros),
  jurosTabelaAaEstudo: d.estudo.juros_tabela_aa_padrao, operacoesFunding: d.operacoesFunding.dados,
});
const fundingDe = (d: any, c: FluxoCalc): FundingCalc | null => fundingDoEstudo(
  d.operacoesFunding.dados, c.fluxoMensal, receitaLiquidaComCorretagemMensal(c.receitaMensal, c.linhasCusto, d.custos.dados),
  c.fluxoAcumulado.at(-1) ?? 0, mesRepasse(d.cronograma.dados), 12,
  { custosRaw: d.custos.dados, linhasCusto: c.linhasCusto, cronograma: d.cronograma.dados, recebimentoPorSafraMensal: c.recebimentoPorSafraMensal },
);

/** Juros de tabela de 12% a.a. a prazo e 5% de desconto à vista: separam receita bruta e VGV do incorporador. */
function comJurosDeClientes(d: any): any {
  d.estudo.juros_tabela_aa_padrao = 12;
  for (const l of d.receitas.dados) l.fluxo_pagamento = {
    entrada: [{ pct: 20, parcelas: 1, desconto_pct: 5 }], parcelas: [{ pct: 30, tipo: 'obra', periodicidade: 'mensal' }],
    componentes: [
      { tipo: 'imediato', participacaoPct: 20, descontoPct: 5 },
      { tipo: 'prazo_fixo', participacaoPct: 80, sinalPct: 0, prazoMeses: 24, defasagemMeses: 1, taxaMensal: 1.12 ** (1 / 12) - 1, jurosNoMesDaContratacao: false },
    ],
  };
  return d;
}
const CENARIOS = [{ id: 7, nome: 'Pessimista', preco_venda_pct: -10, custo_obra_pct: 10, velocidade_vendas_pct: -30 }];

const doResumo = (d: any) => {
  const el = new ViabTelaResumo();
  el._aplicar(structuredClone(d));
  const k = el._kpisAvancado(el.calc);
  return { el, resultado: k.resultado, margem: k.margemLiquidaPct, roi: k.roiPct, tir: el.calc.tir, vpl: el.calc.vpl, payback: el.calc.paybackMes, exposicao: el.calc.exposicaoMaxima };
};
const doPainel = async (d: any) => {
  respostas = d;
  const tela: any = { calculosAvancado: {} };
  await ViabTelaDashboard.prototype._calcularUmAvancado.call(tela, { ...d.estudo }, d.curvas.dados);
  const r = tela.calculosAvancado[d.estudo.id];
  assert.notEqual(r, 'indisponivel', 'o Painel não calculou o estudo');
  return r;
};
const telaCenarios = (d: any, extra: Record<string, unknown> = {}) => Object.assign(new ViabTelaCenarios(), {
  estudo: { id: 1 }, carregando: false, baseConfig: configDe(d), crono: d.cronograma.dados, dataInicio: d.parametros.data_inicio_projeto,
  operacoes: d.operacoesFunding.dados, cenarios: CENARIOS, precoPct: 0, custoPct: 0, velPct: 0, ...extra,
});
/** Todos os valores interpolados de um template do Lit, em ordem. */
const valores = (no: any, acc: unknown[] = []): unknown[] => {
  if (Array.isArray(no)) no.forEach((x) => valores(x, acc));
  else if (no && Array.isArray(no.values)) no.values.forEach((x: unknown) => valores(x, acc));
  else acc.push(no);
  return acc;
};
const doDossie = (d: any) => {
  const config = configDe(d);
  const calc = calcularFluxo(config);
  const dossie = dossieAvancado({
    estudo: d.estudo, dados: { receitas: d.receitas.dados, tipologias: [], crono: d.cronograma.dados, dataInicio: config.dataInicio, taxa: 12 },
    calc, config, operacoes: d.operacoesFunding.dados, fundingCalc: fundingDe(d, calc), cenarios: CENARIOS, mercado: null,
  } as any);
  return {
    kpis: Object.fromEntries(dossie.secoes.find((s) => s.id === 'indicadores')!.kpis!.map((k) => [k.rotulo, k.valor])),
    cenarios: dossie.secoes.find((s) => s.id === 'cenarios')!.tabelas![0],
  };
};

const CASOS: [string, () => any][] = [
  ['com funding', () => respostasEstudoAvancado(true)],
  ['com funding, juros de clientes e desconto', () => comJurosDeClientes(respostasEstudoAvancado(true))],
  ['sem funding', () => respostasEstudoAvancado(false)],
  ['sem funding, com juros de clientes e desconto', () => comJurosDeClientes(respostasEstudoAvancado(false))],
];

for (const [nome, montar] of CASOS) {
  test(`base única, estudo ${nome}: Resumo, faixa do topo, Painel, Cenários e dossiê dão o Resultado e a Margem da Proforma`, async () => {
    const d = montar();
    const c = calcularFluxo(configDe(d));
    const p = proformaAvancado(c, 1);
    // A fixture distingue as bases: o número certo não pode coincidir com os errados.
    if (nome.startsWith('com funding')) {
      assert.ok(Math.abs(fundingDe(d, c)!.noFluxo.fluxoAcumulado.at(-1)! - p.resultado) > 1, 'o funding não move o resultado');
    }
    if (nome.includes('juros')) {
      assert.ok(Math.abs(p.margemPct! - (p.resultado / c.vgvVendavel) * 100) > 0.5, 'as duas bases da margem coincidem');
    }

    const resumo = doResumo(d);
    const vivo = indicadoresAoVivo(d);
    const painel = await doPainel(d);
    for (const [tela, resultado, margem] of [
      ['Resumo', resumo.resultado, resumo.margem], ['faixa do topo', vivo.resultado, vivo.margemPct],
      ['Painel de estudos', painel.resultado, painel.margemPct],
    ] as const) {
      assert.equal(resultado, p.resultado, `Resultado — ${tela}`);
      assert.equal(margem, p.margemPct, `Margem — ${tela}`);
    }
    assert.equal(resumo.roi, p.roiPct, 'ROI — Resumo');
    assert.equal(painel.roiPct, p.roiPct, 'ROI — Painel de estudos');
    assert.deepEqual([resumo.tir, resumo.vpl, resumo.payback, resumo.exposicao], [c.tir, c.vpl, c.paybackMes, c.exposicaoMaxima]);
    assert.deepEqual([vivo.tir, vivo.vpl, vivo.paybackMes, vivo.exposicaoMaxima], [c.tir, c.vpl, c.paybackMes, c.exposicaoMaxima]);

    // Cenários: a linha "Cenário real" é a faixa do topo, texto por texto; as salvas, antes do funding.
    const salvos = telaCenarios(d);
    const base = salvos._calc({ precoVendaPct: 0, custoObraPct: 0, velocidadeVendasPct: 0 });
    const [real, simulacao, pessimista] = salvos._linhasSalvos(base, base);
    const faixa = Object.fromEntries(kpisFaixaAvancado(vivo).map((k) => [k.chave, k.valor]));
    for (const chave of ['resultado', 'margem', 'tir', 'exposicao']) {
      assert.equal(real.ind[chave].valor, faixa[chave], `Cenário real × faixa — ${chave}`);
      assert.equal(simulacao.ind[chave].valor, faixa[chave], `Simulação em 0% × faixa — ${chave}`);
    }
    assert.equal(real.ind.margem.valor, fmtPctOuIndef(p.margemPct));
    assert.equal(real.ind.resultado.valor, fmtR$Kpi(p.resultado));
    const cp = calcularFluxo(aplicarCenario(configDe(d), { precoVendaPct: -10, custoObraPct: 10, velocidadeVendasPct: -30 }));
    assert.equal(pessimista.ind.resultado.valor, fmtR$Kpi(proformaAvancado(cp, 1).resultado));

    // Dossiê: indicadores e a tabela de cenários.
    const ds = doDossie(d);
    assert.equal(ds.kpis['Resultado'], fmtR$(p.resultado));
    assert.equal(ds.kpis['Margem'], fmtPct(p.margemPct!));
    assert.equal(ds.kpis['VPL'], fmtR$(c.vpl));
    const colResultado = ds.cenarios.colunas.indexOf('Resultado');
    assert.equal(ds.cenarios.linhas[0][colResultado], fmtR$(p.resultado));
    assert.equal(ds.cenarios.linhas[1][colResultado], fmtR$(proformaAvancado(cp, 1).resultado));
  });
}

test('base única: as alavancas dos Cenários também saem antes do funding (gráfico e envelope)', () => {
  const d = respostasEstudoAvancado(true);
  const el = telaCenarios(d, { precoPct: 5 });
  const cenario = calcularFluxo(aplicarCenario(configDe(d), { precoVendaPct: 5, custoObraPct: 0, velocidadeVendasPct: 0 }));
  const base = calcularFluxo(configDe(d));
  const [, simulacao] = el._linhasSalvos(el._calc({ precoVendaPct: 0, custoObraPct: 0, velocidadeVendasPct: 0 }), el._calc({ precoVendaPct: 5, custoObraPct: 0, velocidadeVendasPct: 0 }));
  assert.deepEqual(simulacao.ind, indicadoresDaLinha(cenario));
  assert.deepEqual(simulacao.dif, diferencasDaSimulacao(cenario, base));
  const milhoes = (c: FluxoCalc) => c.fluxoAcumulado.at(-1)! / 1e6;
  // As séries do gráfico chegam por `.series`: o último ponto de cada uma é o acumulado livre.
  const finais = valores(el.render()).filter((v: any) => v && typeof v === 'object' && Array.isArray(v.valores))
    .map((v: any) => v.valores.at(-1));
  for (const c of [base, cenario]) {
    assert.ok(finais.some((v) => Math.abs(v - milhoes(c)) < 0.01), `o gráfico não termina em ${milhoes(c)}: ${finais}`);
  }
});

test('Cenários: o filtro de fase do cartão do fluxo só muda o fluxo; a linha real segue igual à faixa', () => {
  const d: any = respostasEstudoAvancado(true);
  const linha = d.receitas.dados[0];
  linha.fase_label = 'Fase 1';
  d.receitas.dados.push({ ...linha, id: 9901, fase_label: 'Fase 2' });
  const estado = (faseFiltro: string) => ({ faseFiltro, precoPct: 5, fluxoAberto: true });
  const finais = (el: any) => valores(el.render()).filter((v: any) => v && typeof v === 'object' && Array.isArray(v.valores)).map((v: any) => v.valores);
  // As linhas que o `render()` entrega à tabela, capturadas na passagem.
  const linhas = (el: any): any[] => {
    let saida: any[] = [];
    const original = el._linhasSalvos.bind(el);
    el._linhasSalvos = (...a: unknown[]) => (saida = original(...a));
    el.render();
    return saida;
  };
  const inteiro = telaCenarios(d, estado(''));
  const filtrado = telaCenarios(d, estado('Fase 2'));
  assert.deepEqual(linhas(filtrado), linhas(inteiro), 'a tabela de cenários seguiu o filtro do fluxo');
  assert.deepEqual(finais(filtrado), finais(inteiro), 'o gráfico seguiu o filtro do fluxo');
  const faixa = Object.fromEntries(kpisFaixaAvancado(indicadoresAoVivo(d)).map((k: any) => [k.chave, k.valor]));
  for (const chave of ['resultado', 'margem', 'tir', 'exposicao']) assert.equal(linhas(filtrado)[0].ind[chave].valor, faixa[chave], chave);
  // E o fluxo, sim, é o da fase: metade da receita, com o ajuste do controle.
  inteiro.render(); filtrado.render();
  assert.ok(Math.abs(filtrado.ultimoCalc.vgvTotal * 2 - inteiro.ultimoCalc.vgvTotal) < 1, 'o fluxo não seguiu o filtro');
});

test('Cenários: com o cartão do fluxo fechado, o fluxo do cenário não é calculado', () => {
  const d = respostasEstudoAvancado(true);
  const fluxos = (fluxoAberto: boolean) => {
    const el = telaCenarios(d, { precoPct: 5, faseFiltro: 'Fase 2', fluxoAberto });
    const fases: string[] = [];
    const original = el._calc.bind(el);
    el._calc = (params: unknown, fase = '') => { fases.push(fase); return original(params, fase); };
    el.render();
    return fases.filter((f) => f === 'Fase 2').length;
  };
  assert.equal(fluxos(true), 1, 'aberto, o fluxo da fase é calculado uma vez');
  assert.equal(fluxos(false), 0, 'fechado, o fluxo da fase foi calculado sem aparecer');
});

// Um financiamento à produção que não quita: depois do funding o caixa fica em
// zero, e o cenário que perde dinheiro parecia empatar.
function estudoQueNaoQuita(): any {
  const d: any = respostasEstudoAvancado(true);
  d.operacoesFunding.dados = [{
    id: 1, ordem: 0, ativo: true, nome: 'Financiamento à produção', tipo: 'financiamento_producao', valor: 0, inicio_mes: 0,
    taxa_anual: 12, exposicao_minima: 20, percentual_financiavel: 80, amortizar_com_caixa_disponivel: true,
  }];
  return d;
}

test('cenário salvo que dava zero depois do funding mostra o prejuízo, e o cartão do fluxo mostra o saldo em aberto', () => {
  const d = estudoQueNaoQuita();
  const cenarios = [{ id: 9, nome: 'Estresse', preco_venda_pct: -45, custo_obra_pct: 15, velocidade_vendas_pct: -50 }];
  const el = telaCenarios(d, { cenarios });
  const params = { precoVendaPct: -45, custoObraPct: 15, velocidadeVendasPct: -50 };
  const c = calcularFluxo(aplicarCenario(configDe(d), params));
  const funding = fundingDe(d, c)!;
  const depois = fluxoCalcAposFunding(c, funding.noFluxo, null);
  assert.equal(depois.fluxoAcumulado.at(-1), 0, 'a fixture precisa ser o caso que dá zero depois do funding');
  assert.ok(proformaAvancado(c, 1).resultado < 0, 'e prejuízo antes dele');
  const zero = el._calc({ precoVendaPct: 0, custoObraPct: 0, velocidadeVendasPct: 0 });
  const linha = el._linhasSalvos(zero, zero)[2];
  assert.equal(linha.ind.resultado.valor, fmtR$Kpi(proformaAvancado(c, 1).resultado));
  assert.ok(/[-(]/.test(linha.ind.resultado.valor), linha.ind.resultado.valor);

  // Com o cartão do fluxo aberto, o saldo que o funding deixa em aberto é avisado.
  const aberto = valores(telaCenarios(d, { precoPct: -45, custoPct: 15, velPct: -50, fluxoAberto: true }).render());
  const saldo = saldoDevedorEmAberto(funding);
  assert.ok(saldo > 1, 'a operação precisa terminar devendo');
  assert.ok(aberto.includes(celulaFluxo(saldo, { comParenteses: false, comSimbolo: true })), 'o saldo devedor em aberto não aparece no cartão do fluxo');
});

test('Fluxo de Caixa e Funding: "depois do funding" no rótulo e o saldo devedor em aberto ao lado', () => {
  for (const [d, deve] of [[estudoQueNaoQuita(), true], [respostasEstudoAvancado(true), false]] as const) {
    // Preço baixo deixa a operação sem caixa para quitar.
    if (deve) for (const l of d.receitas.dados) for (const t of l.tipologias) t.preco_m2 *= 0.4;
    const c = calcularFluxo(configDe(d));
    const f = fundingDe(d, c)!;
    if (!deve) for (const o of f.operacoes) o.saldo[o.saldo.length - 1] = 0;
    const saldo = saldoDevedorEmAberto(f);
    assert.equal(saldo > 1, deve, 'a fixture não é o caso pedido');
    const ver = Object.assign(new ViabFluxoVer(), {
      calc: c, calcProjeto: c, fundingCalc: f, fundingCalcProjeto: f, funding: f.noFluxo, operacoes: d.operacoesFunding.dados, visao: 'mensal',
      dados: { receitas: d.receitas.dados, custos: d.custos.dados, curvas: [], tipologias: [], crono: d.cronograma.dados, dataInicio: 'jan/2027', taxa: 12 },
    });
    // Os cartões leem a última linha da tabela, não o caixa de antes do funding.
    const publicados = valores(ver._kpis(c));
    assert.ok(publicados.includes(fmtR$Kpi(f.noFluxo.fluxoAcumulado.at(-1)!)), 'o Resultado não é o da última linha da tabela');
    assert.ok(!publicados.includes(fmtR$Kpi(c.fluxoAcumulado.at(-1)!)), 'um cartão mostra o caixa de antes do funding');
    const est = Object.assign(new ViabFunding(), { funding: f });
    assert.equal(ver._kpis(c).values.at(-1) !== nothing, deve, 'cartões do Fluxo de Caixa: aviso do saldo em aberto');
    for (const [tela, template, publicado, minimo] of [
      ['cartões do Fluxo de Caixa', ver._kpis(c), deve ? celulaFluxo(saldo, { comParenteses: false, comSimbolo: true }) : 'aviso', 4],
      ['KPIs do Funding', est._renderKpis({ kpis: { dividaTotal: 1, equityTerceiros: 0, dividaSobreCapitalPct: 50, exposicaoMaxima: 1 } }), fmtR$(saldo), 0],
    ] as const) {
      const v = valores(template);
      assert.equal(v.includes(publicado), deve, `${tela}: saldo em aberto`);
      assert.ok(v.filter((x) => String(x).trim().endsWith('depois do funding')).length >= minimo, `${tela}: rótulos`);
    }
    assert.ok(valores(est._renderKpis({ kpis: {} })).includes('Exposição máxima (depois do funding)'), 'KPIs do Funding: rótulo');
  }
});

test('Fluxo de Caixa sem funding: Resultado e Exposição só aparecem com filtro de fase, quando não repetem a faixa', () => {
  const d: any = respostasEstudoAvancado(true);
  const c = calcularFluxo(configDe(d));
  const rotulos = (faseFiltro: string) => {
    const ver = Object.assign(new ViabFluxoVer(), { calc: c, fundingCalc: null, funding: null, faseFiltro });
    return valores(ver._kpis(c)).filter((v) => v === 'Resultado' || v === 'Exposição');
  };
  assert.deepEqual(rotulos(''), []);
  assert.deepEqual(rotulos('Fase 2'), ['Resultado', 'Exposição']);
});

test('dossiê: a tela do Fluxo entrega o fluxo do projeto inteiro, antes do funding', async () => {
  const d: any = respostasEstudoAvancado(true);
  const c = calcularFluxo(configDe(d));
  const f = fundingDe(d, c)!;
  const ver = Object.assign(new ViabFluxoVer(), {
    // `calc` é o da visão filtrada por fase: o dossiê não pode sair dele.
    estudo: d.estudo, calc: fluxoCalcAposFunding(c, f.noFluxo, null), calcProjeto: c,
    fundingCalc: null, fundingCalcProjeto: f, operacoes: d.operacoesFunding.dados,
    dados: { receitas: d.receitas.dados, custos: d.custos.dados, curvas: d.curvas.dados, tipologias: [], crono: d.cronograma.dados, dataInicio: d.parametros.data_inicio_projeto, taxa: 12 },
  });
  const entrada = await ver._entradaDossie(async () => {});
  assert.deepEqual(entrada.calc, c);
  assert.equal(entrada.fundingCalc, f);
  assert.equal(entrada.operacoes, d.operacoesFunding.dados);
});

test('estudo sem custo lançado: o ROI do Resumo sai "—", não 0,0%', () => {
  const d: any = respostasEstudoAvancado(false);
  d.custos.dados = [];
  const { el, roi } = doResumo(d);
  assert.equal(roi, null);
  const kpis = el._kpis(el.calc, el._kpisAvancado(el.calc)).filter((k: any) => k.chave === 'roi').map((k: any) => k.valor);
  assert.ok(kpis.includes('—'), `o ROI não saiu "—": ${kpis.map(String)}`);
  assert.equal(kpis.length, 1);
});

test('o Painel lê as operações só pelo prazo: sem elas o fluxo sairia mais curto que o da tela do estudo', async () => {
  const d: any = respostasEstudoAvancado(true);
  // Dívida que quita depois do fim do projeto: só o prazo do fluxo muda.
  d.operacoesFunding.dados = [{ id: 1, ordem: 0, ativo: true, nome: 'Longa', tipo: 'divida', valor: 1_000_000, inicio_mes: 0, taxa_anual: 10, periodo_amortizacao_meses: 120, periodo_carencia_meses: 0 }];
  const comOps = calcularFluxo(configDe(d));
  const semOps = calcularFluxo({ ...configDe(d), operacoesFunding: [] });
  assert.ok(comOps.prazo > semOps.prazo, 'a operação precisa esticar o prazo');
  const { readFileSync } = await import('node:fs');
  const fonte = readFileSync(new URL('./tela-dashboard.ts', import.meta.url), 'utf8');
  assert.match(fonte, /operacoesFunding: ops,/);
  assert.equal((await doPainel(d)).resultado, proformaAvancado(comOps, 1).resultado);
});

test('saldoDevedorEmAberto: soma o último saldo de cada operação; sem funding é zero', () => {
  assert.equal(saldoDevedorEmAberto(null), 0);
  assert.equal(saldoDevedorEmAberto({ operacoes: [{ saldo: [5, 10.004] }, { saldo: [3, 0] }, { saldo: [] }, { saldo: [1, 2.5] }] as any }), 12.5);
});
