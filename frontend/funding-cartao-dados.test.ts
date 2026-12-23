import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { OperacaoFunding, SerieOperacao } from './funding-motor.js';
import type { IndicadoresEstrutura, PassoEstrutura } from './funding-estrutura.js';
import {
  AVISO_SEM_LASTRO, antesEDepois, dadosDoCartao, linhaDaOperacao, resumoFinanciamento, type DadosCartao, type EntradaCartao,
} from './funding-cartao-dados.js';
import { termosDaOperacao } from './funding-janela-dados.js';
import { COR_DO_TIPO, corDoTipo, numeroDaCor, varianteDoBadge } from './funding-cores.js';
import { corCategorica } from './paleta-categorica.js';

// O que a linha da tabela de operações mostra, e os termos e KPIs que o cartão da
// operação escolhida traz. Função pura: a fiação (a linha chegar à tela, o clique
// trocar o cartão) é dos casos de render `funding-pagina` e `funding-operacoes`.

const DATA = 'jan/2027';
const norm = (s: string) => s.replace(/[\u00a0\u202f]/g, ' ');

function serie(tipo: string, campos: Partial<SerieOperacao> = {}, op: Partial<OperacaoFunding> = {}): SerieOperacao {
  const z = () => [0, 0, 0, 0, 0, 0];
  return {
    operacao: { id: 1, tipo, nome: 'X', valor: 0, inicio_mes: 0, ...op } as OperacaoFunding,
    entradas: z(), saidas: z(), fluxoInvestidor: z(), juros: z(), saldo: z(), tarifas: z(), ...campos,
  };
}
const est = (exposicaoMaxima: number, tirAlavancada: number | null): IndicadoresEstrutura =>
  ({ exposicaoMaxima, tirAlavancada, custoFinanceiro: 0, resultadoAposFunding: 0 });

function entrada(s: SerieOperacao | null, passo: PassoEstrutura | null, op: Partial<OperacaoFunding> = {}): EntradaCartao {
  const tipo = (op.tipo ?? s?.operacao.tipo ?? 'divida') as string;
  return {
    operacao: { id: 1, tipo, nome: 'Operação', valor: 0, inicio_mes: 0, ...(s?.operacao ?? {}), ...op } as any,
    serie: s, passo, vgvTotal: 10_000_000, dataInicio: DATA, rotuloTipo: 'Tipo',
  };
}

/** Nenhum texto do cartão tem NaN, "undefined" ou zero em milhões no lugar de "—". */
function semLixo(d: DadosCartao) {
  const textos = [
    ...d.termos.map((t) => t.valor.texto), ...d.kpis.map((k) => k.valor.texto),
    ...d.kpis.map((k) => k.antes?.texto ?? ''),
  ];
  for (const t of textos) {
    assert.ok(!/NaN|undefined|Infinity/.test(t), `texto inválido: ${t}`);
  }
  for (const k of d.kpis) assert.ok(!norm(k.valor.texto).includes('R$ 0,0 mi'), `KPI zerado em vez de "—": ${k.rotulo}`);
}

// ── Cores ──────────────────────────────────────────────────────────────────

test('cores: os quatro tipos têm N distintos entre 1 e 8, e badge e CSS saem do mesmo N', () => {
  const ns = Object.values(COR_DO_TIPO);
  assert.equal(ns.length, 4);
  assert.equal(new Set(ns).size, 4, 'dois tipos com a mesma cor');
  for (const n of ns) assert.ok(n >= 1 && n <= 8);
  for (const tipo of Object.keys(COR_DO_TIPO)) {
    const n = numeroDaCor(tipo);
    assert.equal(varianteDoBadge(tipo), `variante_${n}`);
    assert.equal(corDoTipo(tipo), corCategorica(n - 1), 'a cor CSS sai do mesmo N do badge');
  }
});

// ── Dívida ─────────────────────────────────────────────────────────────────

const DIVIDA = serie('divida', {
  entradas: [2_000_000, 0, 0, 0, 0, 0],
  saidas: [0, 0, 700_000, 700_000, 700_000, 0],
  fluxoInvestidor: [-2_000_000, 0, 700_000, 700_000, 700_000, 0],
  saldo: [2_000_000, 2_020_000, 1_400_000, 700_000, 0, 0],
}, { valor: 2_000_000, taxa_anual: 12, periodo_amortizacao_meses: 36, periodo_carencia_meses: 12 } as any);
const PASSO: PassoEstrutura = { operacao: DIVIDA.operacao, antes: est(-9_000_000, 18), depois: est(-7_000_000, 22) };

test('dívida: nenhum termo repetido, quatro KPIs e o "antes → depois" da sequência', () => {
  const d = dadosDoCartao(entrada(DIVIDA, PASSO));
  assert.deepEqual(d.termos, [], 'aporte, taxa, prazo e amortização já estão nos termos do contrato');
  assert.deepEqual(d.kpis.map((k) => k.rotulo), ['LTV', 'Custo efetivo', 'TIR alavancada (só as mais seniores → com esta)', 'Exposição máxima (só as mais seniores → com esta)']);
  assert.equal(d.kpis[0].valor.texto, '20,0%', 'LTV = 2 mi ÷ 10 mi, KPI com uma casa');
  assert.equal(d.kpis[2].antes?.texto, '18,0% a.a.');
  assert.equal(d.kpis[2].valor.texto, '22,0% a.a.');
  assert.equal(norm(d.kpis[3].antes?.texto ?? ''), 'R$ 9,0 mi');
  assert.equal(norm(d.kpis[3].valor.texto), 'R$ 7,0 mi');
  assert.equal(norm(d.kpis[3].valor.titulo ?? ''), 'R$ 7.000.000,00');
  assert.deepEqual([d.kpis[2], d.kpis[3]].map((k) => norm(antesEDepois(k.antes!.texto, k.valor.texto))), ['18,0% → 22,0% a.a.', 'R$ 9,0 mi → 7,0 mi'], 'a unidade uma vez só');
  assert.equal(antesEDepois('62,2% a.a.', '—'), '62,2% a.a. → —', 'sem o número de depois, a unidade tinha de ficar no antes');
  assert.equal('leitura' in d, false, 'o cartão não tem mais a Leitura da operação');
  assert.equal(d.corBadge, varianteDoBadge('divida'));
  semLixo(d);
});

test('o que saiu do resumo da operação continua nos termos do contrato do mesmo cartão, tipo a tipo', () => {
  const termos = (op: Record<string, unknown>) => Object.fromEntries(
    termosDaOperacao({ id: 1, nome: 'X', inicio_mes: 3, ...op }, DATA).flatMap((g) => g.termos.map((t) => [`${g.etapa}: ${t.rotulo}`, norm(t.texto)])));
  const contem = (tem: Record<string, string>, esperado: Record<string, string>) => {
    for (const [k, v] of Object.entries(esperado)) assert.equal(tem[k], v, k);
  };
  contem(termos({
    tipo: 'divida', valor: 2_000_000, taxa_anual: 12, periodo_amortizacao_meses: 36, periodo_carencia_meses: 12, distribuir_aporte: true, aporte_meses: 3,
  }), {
    'aporte: Valor': 'R$ 2.000.000,00', 'aporte: Distribuir aporte': 'Sim', 'aporte: Aporte em': '3 meses',
    'juros: Taxa': '12,00% a.a.', 'amortizacao: Amortização': '36 meses', 'amortizacao: Carência': '12 meses', 'amortizacao: Sistema': 'Price',
  });
  contem(termos({ tipo: 'equity', valor: 1_000_000, pct_retorno: 15, modo_retorno: 'resultado_final' }), {
    'aporte: Valor do aporte': 'R$ 1.000.000,00', 'retorno: Modo': '% do resultado final (pago no repasse)', 'retorno: % de retorno': '15,00%',
  });
  contem(termos({ tipo: 'antecipacao_recebiveis', pct_carteira_cedida: 50, taxa_anual: 18 }), {
    'cessao: Mês da cessão': 'Mês específico · abr/27', 'cessao: Carteira cedida': '50,00%', 'desconto: Taxa de desconto': '18,00% a.a.',
  });
});

test('sem passo (sequência ainda não calculada): TIR alavancada e exposição "—", sem seta', () => {
  const d = dadosDoCartao(entrada(DIVIDA, null));
  assert.equal(d.kpis.length, 4);
  assert.equal(d.kpis[2].valor.texto, '—');
  assert.equal(d.kpis[2].antes, undefined);
  assert.equal(d.kpis[3].valor.texto, '—');
  semLixo(d);
});

test('"antes" ausente com "depois" presente: só o "depois", sem riscado e sem seta', () => {
  // A operação faz a TIR alavancada passar a existir (antes sem troca de sinal).
  const d = dadosDoCartao(entrada(DIVIDA, { operacao: DIVIDA.operacao, antes: est(-9_000_000, null), depois: est(-7_000_000, 22) }));
  assert.equal(d.kpis[2].valor.texto, '22,0% a.a.');
  assert.equal(d.kpis[2].antes, undefined, 'sem "—" riscado antes da seta');
  assert.ok(d.kpis[3].antes, 'a exposição tem os dois lados');
  semLixo(d);
});

test('operação de valor zero: KPIs "—", nunca zero nem NaN, e a grade continua com quatro', () => {
  const zero = serie('divida');
  const d = dadosDoCartao(entrada(zero, { operacao: zero.operacao, antes: est(-1_000_000, null), depois: est(-1_000_000, null) }));
  assert.equal(d.kpis.length, 4);
  assert.equal(d.kpis[0].valor.texto, '—', 'LTV');
  assert.equal(d.kpis[1].valor.texto, '—', 'custo efetivo');
  assert.equal(d.kpis[2].valor.texto, '—', 'TIR sem troca de sinal');
  semLixo(d);
});

test('sem série (antes do primeiro cálculo): termos do contrato, KPIs "—"', () => {
  const d = dadosDoCartao(entrada(null, null, { tipo: 'divida', valor: 1_000_000, taxa_anual: 10 } as any));
  assert.equal(d.kpis.length, 4);
  assert.ok(d.kpis.every((k) => k.valor.texto === '—'));
  semLixo(d);
});

// ── Equity ─────────────────────────────────────────────────────────────────

test('equity sem retorno: ROI −100% (há aporte) e TIR do investidor "—"', () => {
  const s = serie('equity', {
    entradas: [1_000_000, 0, 0, 0, 0, 0],
    fluxoInvestidor: [-1_000_000, 0, 0, 0, 0, 0],
  }, { valor: 1_000_000, pct_retorno: 0, modo_retorno: 'resultado_final' } as any);
  const d = dadosDoCartao(entrada(s, null));
  assert.deepEqual(d.termos.map((t) => t.rotulo), ['Quando recebe', 'Retorno total']);
  assert.deepEqual(d.kpis.map((k) => k.rotulo), ['ROI do investidor', 'TIR do investidor', 'TIR alavancada (com as mais seniores e esta)', 'Exposição máxima (com as mais seniores e esta)']);
  assert.equal(d.kpis[0].valor.texto, '-100,0%');
  assert.equal(d.kpis[1].valor.texto, '—');
  assert.equal(d.termos[0].valor.texto, '—', 'sem saída, sem mês de recebimento');
  assert.equal(d.termos[1].valor.texto, '—');
  semLixo(d);
});

test('equity com retorno: período de recebimento pelos meses com saída', () => {
  const s = serie('equity', {
    entradas: [1_000_000, 0, 0, 0, 0, 0],
    saidas: [0, 0, 400_000, 400_000, 400_000, 0],
    fluxoInvestidor: [-1_000_000, 0, 400_000, 400_000, 400_000, 0],
  }, { valor: 1_000_000, pct_retorno: 15 } as any);
  const d = dadosDoCartao(entrada(s, null));
  assert.equal(d.termos[0].valor.texto, 'mar/27 a mai/27');
  assert.equal(norm(d.termos[1].valor.texto), 'R$ 1,2 mi');
  assert.equal(norm(d.termos[1].valor.titulo ?? ''), 'R$ 1.200.000,00', 'o valor exato em 2 casas vai no título');
  assert.equal(d.kpis[0].valor.texto, '20,0%');
});

// ── Antecipação ────────────────────────────────────────────────────────────

test('antecipação sem lastro: mantém a grade de quatro KPIs com "—" e marca o aviso', () => {
  const s = serie('antecipacao_recebiveis', {}, { pct_carteira_cedida: 50, taxa_anual: 18, inicio_mes: 3 } as any);
  const d = dadosDoCartao(entrada(s, { operacao: s.operacao, antes: est(-5_000_000, 10), depois: est(-5_000_000, 10) }));
  assert.equal(d.semLastro, true);
  assert.deepEqual(d.kpis.map((k) => k.rotulo), ['Deságio', 'Custo efetivo', 'TIR alavancada (só as mais seniores → com esta)', 'Exposição máxima (só as mais seniores → com esta)']);
  assert.equal(d.kpis[0].valor.texto, '—');
  assert.equal(d.kpis[1].valor.texto, '—');
  assert.deepEqual(d.termos.map((t) => t.rotulo), ['Valor antecipado']);
  assert.equal(d.termos[0].valor.texto, '—');
  assert.ok(AVISO_SEM_LASTRO.startsWith('Nenhuma parcela a ceder'));
  semLixo(d);
});

test('antecipação com lastro: valor antecipado e deságio', () => {
  const s = serie('antecipacao_recebiveis', {
    entradas: [0, 800_000, 0, 0, 0, 0],
    saidas: [0, 0, 500_000, 500_000, 0, 0],
    fluxoInvestidor: [0, -800_000, 500_000, 500_000, 0, 0],
  }, { pct_carteira_cedida: 50, taxa_anual: 18, inicio_mes: 1 } as any);
  const d = dadosDoCartao(entrada(s, null));
  assert.equal(d.semLastro, false);
  assert.equal(norm(d.termos[0].valor.texto), 'R$ 0,8 mi');
  assert.equal(d.kpis[0].valor.texto, '20,0%', 'deságio = 200 mil ÷ 1 mi');
  semLixo(d);
});

// ── A linha da tabela: o que foi digitado, em reais cheios ──────────────────

const linha = (op: Record<string, unknown>) => {
  const l = linhaDaOperacao({ id: 7, nome: 'Op', inicio_mes: 3, valor: 0, ...op } as any, DATA, 'Tipo');
  return { ...l, valor: norm(l.valor) };
};

test('tabela: dívida e equity em reais cheios, com a taxa ou o retorno digitados', () => {
  const d = linha({ tipo: 'divida', valor: 123_456_789.5, taxa_anual: 12.25, cronograma_evento: 'obra' });
  assert.deepEqual([d.id, d.nome, d.valor, d.taxa.texto], ['7', 'Op', 'R$ 123.456.789,50', '12,25% a.a.']);
  assert.equal(d.inicio, 'Obra · abr/27');
  assert.equal(d.corBadge, varianteDoBadge('divida'));
  const e = linha({ tipo: 'equity', valor: 3_000_000, pct_retorno: 15, modo_retorno: 'resultado_final' });
  assert.deepEqual([e.valor, e.taxa.texto], ['R$ 3.000.000,00', '15,00%']);
  assert.match(e.taxa.titulo!, /resultado final/);
});

test('tabela: antecipação e Financiamento à produção não têm valor digitado — sai o percentual, nunca zero', () => {
  assert.equal(linha({ tipo: 'antecipacao_recebiveis', pct_carteira_cedida: 50, taxa_anual: 18 }).valor, '50,00% da carteira');
  const f = linha({ tipo: 'financiamento_producao', percentual_financiavel: 80, taxa_anual: 11 });
  assert.deepEqual([f.valor, f.inicio, f.taxa.texto], ['80,00% do custo', 'Obra (Cronograma)', '11,00% a.a.']);
  // Sem percentual gravado, vale o padrão que o motor usa.
  assert.equal(linha({ tipo: 'financiamento_producao' }).valor, '80,00% do custo');
});

test('tabela: operação sem valor nem taxa sai com "—", e sem nome sai com o tipo', () => {
  for (const tipo of ['divida', 'equity']) {
    const l = linha({ tipo, nome: '' });
    assert.deepEqual([l.nome, l.valor, l.taxa.texto], ['Tipo', '—', '—']);
  }
});

test('tabela: taxa ou retorno digitado como zero sai 0,00%, e não "—"', () => {
  assert.equal(linha({ tipo: 'divida', valor: 1_000, taxa_anual: 0 }).taxa.texto, '0,00% a.a.');
  assert.equal(linha({ tipo: 'equity', valor: 1_000, pct_retorno: 0 }).taxa.texto, '0,00%');
});

test('resumo do Financiamento à produção: principal previsto, taxa e 1ª liberação; sem série, "—"', () => {
  const s = serie('financiamento_producao', {
    entradas: [0, 0, 4_000_000, 2_000_000, 0, 0], saidas: [0, 0, 0, 0, 3_000_000, 3_000_000],
    saldo: [0, 0, 4_000_000, 6_000_000, 3_000_000, 0],
    diagnostico: {
      custoElegivelAcumulado: [0, 0, 5_000_000, 8_000_000, 8_000_000, 8_000_000],
      liberacaoAcumulada: [0, 0, 4_000_000, 6_000_000, 6_000_000, 6_000_000],
      alvoAcumulado: [0, 0, 4_000_000, 6_400_000, 6_400_000, 6_400_000],
    } as any,
  }, { taxa_anual: 12.5, ativo: true } as any);
  const textos = (serieDada: SerieOperacao | null) => resumoFinanciamento({ taxaAnual: 12.5, serie: serieDada, dataInicio: DATA })
    .map((k) => [k.rotulo, norm(k.valor.texto)]);
  assert.deepEqual(textos(s), [['Principal máximo previsto', 'R$ 6,4 mi'], ['Taxa', '12,50% a.a.'], ['1ª liberação', 'mar/27']]);
  assert.deepEqual(textos(null).map((k) => k[1]), ['—', '12,50% a.a.', '—']);
});
