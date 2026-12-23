import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { calcularFluxo, aplicarCenario, type FluxoConfig } from './fluxo-caixa-motor.js';
import { kpisDoCenario } from './cenarios-kpis.js';

// Rodada 18, fase 11 — a coluna de efeito da aba Cenários: sete `urbi-kpi`, cada
// um com a variação contra o cenário real e o SENTIDO certo (custo subindo é
// ruim; exposição subindo é ruim). Estes testes ficam na função pura; a fiação
// da tela (que ela chama `kpisDoCenario` e desenha `urbi-slider`) é o último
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
const kpi = (cenario: ReturnType<typeof calc>, chave: string) =>
  kpisDoCenario(cenario, base).find((k) => k.chave === chave)!;

test('fase 11: sem alteração (base = null) os sete KPIs saem sem variação', () => {
  const ks = kpisDoCenario(base, null);
  assert.deepEqual(ks.map((k) => k.chave), ['vgv', 'resultado', 'margem', 'tir', 'vpl', 'exposicao', 'payback']);
  for (const k of ks) assert.equal(k.variacao, null, k.chave);
  assert.equal(ks[1].rotulo, 'Resultado');
});

test('fase 11: preço subindo melhora VGV, Resultado, Margem, TIR e VPL — cada um com variação positiva e verde', () => {
  const c = calc(10, 0, 0);
  for (const chave of ['vgv', 'resultado', 'margem', 'tir', 'vpl']) {
    const k = kpi(c, chave);
    assert.ok(k.variacao && k.variacao.pct > 0, `${chave}: a variação devia ser positiva`);
    assert.equal(k.variacao!.melhor, true, chave);
    assert.equal(k.variante, 'sucesso', chave);
    assert.match(k.rotulo, /vs\. base$/, chave);
  }
});

test('fase 11: o VGV não varia com o custo de obra',() => { assert.equal(kpi(calc(0, 10, 0), 'vgv').variacao, null); });

test('fase 11: custo de obra subindo é RUIM (e o VGV não se mexe) — Resultado, Margem, TIR e VPL caem e ficam vermelhos', () => {
  const c = calc(0, 10, 0);
  for (const chave of ['resultado', 'margem', 'tir', 'vpl']) {
    const k = kpi(c, chave);
    assert.ok(k.variacao && k.variacao.pct < 0, `${chave}: a variação devia ser negativa`);
    assert.equal(k.variacao!.melhor, false, chave);
    assert.equal(k.variante, 'erro', chave);
  }
});

test('fase 11: Exposição máxima é lida por magnitude — crescer é ruim (maiorMelhor = false)', () => {
  const cara = calc(0, 30, 0);
  assert.ok(Math.abs(cara.exposicaoMaxima) > Math.abs(base.exposicaoMaxima), 'precondição: obra mais cara expõe mais');
  const k = kpi(cara, 'exposicao');
  assert.ok(k.variacao && k.variacao.pct > 0, 'a magnitude da exposição cresceu');
  assert.equal(k.variacao!.melhor, false, 'exposição crescendo é pior, mesmo com sinal numérico "mais negativo"');
  assert.equal(k.variante, 'erro');
  const barata = calc(0, -30, 0);
  assert.equal(kpi(barata, 'exposicao').variacao?.melhor ?? true, true);
});

test('fase 11: Payback não tem variação percentual — o rótulo diz a data da base quando muda', () => {
  const k = kpi(calc(-15, 0, 0), 'payback');
  assert.equal(k.variacao, null);
  assert.equal(k.variante, '');
  if (k.valor !== (base.paybackData ?? '—')) assert.equal(k.rotulo, `Payback · base: ${base.paybackData ?? '—'}`);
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

test('fase 11 fiação: a tela desenha os controles em urbi-slider, sem input range, e os KPIs vêm de kpisDoCenario', () => {
  assert.ok(!/type="range"/.test(tela), 'sobrou <input type="range">');
  assert.equal((tela.match(/this\._slider\(/g) ?? []).length, 3, 'os três controles passam por _slider');
  assert.match(tela, /<urbi-slider /);
  assert.match(tela, /kpisDoCenario\(cenario, alterado \? base : null\)/);
  assert.match(tela, /<urbi-kpi data-kpi=/);
});



test('fase 11: Carregar leva os três ajustes do cenário salvo para os controles; a tabela lista real + salvos', async () => {
  const { ViabTelaCenarios } = await import('./tela-cenarios.js');
  const el: any = new (ViabTelaCenarios as any)();
  Object.assign(el, {
    estudo: { id: 1 }, carregando: false, baseConfig: CFG, crono: CRONO, dataInicio: 'jan/2027', operacoes: [],
    cenarios: [{ id: 7, nome: 'Pessimista', preco_venda_pct: -8, custo_obra_pct: 6, velocidade_vendas_pct: -15 }],
    precoPct: 0, custoPct: 0, velPct: 0,
  });
  const linhas = el._linhasSalvos(el._calc({ precoVendaPct: 0, custoObraPct: 0, velocidadeVendasPct: 0 }));
  assert.deepEqual(linhas.map((l: any) => [l.id, l.nome, l.preco, l.custo, l.velocidade]), [
    [null, 'Cenário real', '—', '—', '—'],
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
