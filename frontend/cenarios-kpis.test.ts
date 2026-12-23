import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { calcularFluxo, aplicarCenario, type FluxoConfig } from './fluxo-caixa-motor.js';
import {
  indicadoresDaLinha, diferencasDaSimulacao, COLUNAS_INDICADOR, MOTIVO_SEM_PAYBACK,
} from './cenarios-kpis.js';
import { MOTIVO_FUNDING_ILEGIVEL } from './indicadores-ao-vivo.js';

// Os indicadores da tabela de cenários e a diferença da simulação contra o real,
// com o SENTIDO certo (custo subindo é ruim; exposição subindo é ruim). Estes testes ficam na função pura; a fiação
// da tela (que ela chama `cenarios-kpis` e desenha `urbi-slider`) é o último
// bloco e o caso de render `cenarios-efeito`.

const CRONO = [
  { evento: 'planejamento', inicio_mes: 0, duracao_meses: 6 },
  { evento: 'pre_lancamento', inicio_mes: 6, duracao_meses: 6 },
  { evento: 'lancamento', inicio_mes: 12, duracao_meses: 1 },
  { evento: 'obra', inicio_mes: 17, duracao_meses: 24 },
  { evento: 'pos_obra', inicio_mes: 41, duracao_meses: 12 },
];
const receita = {
  id: 1, nome: 'Vendas',
  tipologias: [{ id: 1, quantidade: 10, area_privativa_m2: 100, preco_m2: 10_000 }],
  absorcao: { modo: 'personalizado', meses: [{ mes: 20, pct: 50 }, { mes: 30, pct: 50 }] },
  fluxo_pagamento: { ret: { ativo: false, pct: 0 } },
};
const custo = {
  id: 2, grupo: 'obra', categoria: 'Obra', orcamento_valor: 4_000_000, orcamento_unidade: 'rs',
  inicio_mes: 17, duracao_meses: 24,
};
const CFG = {
  dataInicio: 'jan/2027', prazoMeses: 60, taxaDescontoAa: 12, areaTerreno: 0, cronograma: CRONO,
  jurosTabelaAaEstudo: 0, linhasReceita: [receita], linhasCusto: [custo],
} as unknown as FluxoConfig;

const calc = (p: number, c: number, v: number) =>
  calcularFluxo(aplicarCenario(CFG, { precoVendaPct: p, custoObraPct: c, velocidadeVendasPct: v }));
const base = calc(0, 0, 0);

test('sem alteração nenhuma coluna tem diferença', () => {
  assert.deepEqual(diferencasDaSimulacao(base, base), {});
});

test('preço subindo melhora Resultado, Margem, TIR e VPL: diferença positiva e melhor', () => {
  const d = diferencasDaSimulacao(calc(10, 0, 0), base);
  for (const chave of ['resultado', 'margem', 'tir', 'vpl'] as const) {
    assert.match(d[chave]!.texto, /^\+\d/, chave);
    assert.equal(d[chave]!.melhor, true, chave);
  }
});

test('custo de obra subindo é RUIM: Resultado, Margem, TIR e VPL caem', () => {
  const d = diferencasDaSimulacao(calc(0, 10, 0), base);
  for (const chave of ['resultado', 'margem', 'tir', 'vpl'] as const) {
    assert.match(d[chave]!.texto, /^-\d/, chave);
    assert.equal(d[chave]!.melhor, false, chave);
  }
});

test('Exposição máxima é lida por magnitude: crescer é ruim (maiorMelhor = false)', () => {
  const cara = calc(0, 30, 0);
  assert.ok(Math.abs(cara.exposicaoMaxima) > Math.abs(base.exposicaoMaxima), 'precondição: obra mais cara expõe mais');
  const d = diferencasDaSimulacao(cara, base).exposicao!;
  assert.match(d.texto, /^\+/);
  assert.equal(d.melhor, false, 'exposição crescendo é pior, mesmo com sinal numérico "mais negativo"');
  assert.equal(diferencasDaSimulacao(calc(0, -30, 0), base).exposicao?.melhor ?? true, true);
});

test('Payback: a diferença é em meses, mais tarde é pior; só de um lado, "n/d" com o motivo', () => {
  const com = (paybackMes: number | null) => ({ ...base, paybackMes });
  assert.deepEqual(diferencasDaSimulacao(com(23), com(20)).payback, { texto: '+3 meses', melhor: false });
  assert.deepEqual(diferencasDaSimulacao(com(19), com(20)).payback, { texto: '-1 mês', melhor: true });
  assert.equal(diferencasDaSimulacao(com(20), com(20)).payback, undefined);
  assert.equal(diferencasDaSimulacao(com(null), com(null)).payback, undefined);
  assert.deepEqual(diferencasDaSimulacao(com(null), com(20)).payback,
    { texto: 'n/d', melhor: null, motivo: 'A simulação não tem payback: não há variação a mostrar' });
  assert.deepEqual(diferencasDaSimulacao(com(20), com(null)).payback,
    { texto: 'n/d', melhor: null, motivo: 'O cenário real não tem payback: não há base para a variação' });
});

test('TIR que passa a existir ou deixa de existir: "n/d" com o motivo, nunca célula em branco', () => {
  const com = (tir: number | null) => ({ ...base, tir });
  assert.match(diferencasDaSimulacao(com(null), com(20)).tir!.motivo!, /^A simulação não tem TIR/);
  assert.match(diferencasDaSimulacao(com(20), com(null)).tir!.motivo!, /^O cenário real não tem TIR/);
  assert.equal(diferencasDaSimulacao(com(null), com(null)).tir, undefined);
});

test('base zero e base negativa: "n/d" com o motivo, ou o sentido certo; nunca Infinity, NaN ou seta trocada', () => {
  const com = (vpl: number) => ({ ...base, vpl });
  assert.deepEqual(diferencasDaSimulacao(com(1000), com(0)).vpl,
    { texto: 'n/d', melhor: null, motivo: 'No cenário real, VPL é zero: não há base para a variação' });
  assert.equal(diferencasDaSimulacao(com(0), com(0)).vpl, undefined);
  assert.deepEqual(diferencasDaSimulacao(com(-50), com(-100)).vpl, { texto: '+50,0%', melhor: true });
  assert.deepEqual(diferencasDaSimulacao(com(-200), com(-100)).vpl, { texto: '-100,0%', melhor: false });
  assert.deepEqual(diferencasDaSimulacao(com(100), com(-100)).vpl, { texto: '+200,0%', melhor: true });
});

test('Payback sem data de início é o mês relativo, nunca "null"; sem payback, "—" com o motivo', () => {
  const semData = calcularFluxo(aplicarCenario({ ...CFG, dataInicio: null } as FluxoConfig, { precoVendaPct: 0, custoObraPct: 0, velocidadeVendasPct: 0 }));
  assert.ok(semData.paybackMes !== null && semData.paybackData === null, 'precondição');
  assert.equal(indicadoresDaLinha(semData).payback.valor, `M+${semData.paybackMes}`);
  const prejuizo = calc(0, 300, 0);
  assert.equal(prejuizo.paybackMes, null, 'precondição: não paga');
  assert.deepEqual(indicadoresDaLinha(prejuizo).payback, { valor: '—', motivo: MOTIVO_SEM_PAYBACK });
});

test('operações de Funding ilegíveis: os seis indicadores saem "—" com o motivo, sem diferença', () => {
  const ind = indicadoresDaLinha(base, true);
  for (const chave of COLUNAS_INDICADOR) {
    assert.deepEqual([ind[chave].valor, ind[chave].motivo], ['—', MOTIVO_FUNDING_ILEGIVEL], chave);
  }
  assert.deepEqual(diferencasDaSimulacao(calc(10, 0, 0), base, true), {});
});

test('fase 11: mesmo ajuste, mesmo número — preço +5%, obra −3%, velocidade +10% não mudou o motor', () => {
  const c = calc(5, -3, 10);
  const final = c.fluxoAcumulado[c.fluxoAcumulado.length - 1];
  // Referência medida na main ANTES desta fase (o cálculo do cenário não é tocado por ela).
  assert.equal(Math.round(final), GOLDEN.resultado);
  assert.equal(Math.round(c.vpl), GOLDEN.vpl);
  assert.equal(Math.round(Math.abs(c.exposicaoMaxima)), GOLDEN.exposicao);
});

const GOLDEN = { resultado: 6_620_000, vpl: 4_119_147, exposicao: 3_880_000 };

// ── Fiação ────────────────────────────────────────────────────────────────
const tela = readFileSync(new URL('./tela-cenarios.ts', import.meta.url), 'utf8')
  .replace(/^[ \t]*\/\/.*$/gm, '').replace(/\/\*[\s\S]*?\*\//g, '');

test('fiação: controles em urbi-slider, sem input range; a tabela lê cenarios-kpis e a aba não tem cartão de KPI', () => {
  assert.ok(!/type="range"/.test(tela), 'sobrou <input type="range">');
  assert.equal((tela.match(/this\._slider\(/g) ?? []).length, 3, 'os três controles passam por _slider');
  assert.match(tela, /<urbi-slider /);
  assert.match(tela, /indicadoresDaLinha\(calc, this\.fundingIlegivel\)/);
  assert.match(tela, /diferencasDaSimulacao\(cenario, base, this\.fundingIlegivel\)/);
  assert.ok(!/urbi-kpi|kpisFluxo/.test(tela), 'indicador repetido fora da tabela');
});



test('fase 11: Carregar leva os três ajustes do cenário salvo para os controles; a tabela lista real + salvos', async () => {
  const { ViabTelaCenarios } = await import('./tela-cenarios.js');
  const el: any = new (ViabTelaCenarios as any)();
  Object.assign(el, {
    estudo: { id: 1 }, carregando: false, baseConfig: CFG, crono: CRONO, dataInicio: 'jan/2027', operacoes: [],
    cenarios: [{ id: 7, nome: 'Pessimista', preco_venda_pct: -8, custo_obra_pct: 6, velocidade_vendas_pct: -15 }],
    precoPct: 0, custoPct: 0, velPct: 0,
  });
  const real = el._calc({ precoVendaPct: 0, custoObraPct: 0, velocidadeVendasPct: 0 });
  const linhas = el._linhasSalvos(real, real);
  assert.deepEqual(linhas.map((l: any) => [l.id, l.nome, l.preco, l.custo, l.velocidade]), [
    [null, 'Cenário real', '—', '—', '—'],
    [null, 'Simulação atual', '0%', '0%', '0%'],
    [7, 'Pessimista', '-8%', '+6%', '-15%'],
  ]);
  el._carregarCenario(7);
  assert.deepEqual([el.precoPct, el.custoPct, el.velPct], [-8, 6, -15]);
  el._carregarCenario(999); // id que não existe: não mexe nos controles
  assert.deepEqual([el.precoPct, el.custoPct, el.velPct], [-8, 6, -15]);
});

test('fase 11: o aviso de funding ilegível aparece com o cartão do fluxo FECHADO', async () => {
  const { ViabTelaCenarios } = await import('./tela-cenarios.js');
  const { AVISO_FUNDING_ILEGIVEL_ANTES } = await import('./fluxo-real.js');
  const el: any = new (ViabTelaCenarios as any)();
  Object.assign(el, {
    estudo: { id: 1 }, carregando: false, baseConfig: CFG, crono: CRONO, dataInicio: 'jan/2027', operacoes: [],
    cenarios: [], fundingIlegivel: true, fluxoAberto: false,
  });
  const textos = (no: any, acc: unknown[] = []): unknown[] => {
    if (Array.isArray(no)) { no.forEach((x) => textos(x, acc)); return acc; }
    if (no && Array.isArray(no.values)) { no.values.forEach((x: unknown) => textos(x, acc)); return acc; }
    acc.push(no); return acc;
  };
  assert.ok(textos(el.render()).includes(AVISO_FUNDING_ILEGIVEL_ANTES));
});
