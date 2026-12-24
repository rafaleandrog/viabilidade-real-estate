import { test } from 'node:test';
import assert from 'node:assert/strict';
import { leituraAbsorcao, leituraPagamento } from './receitas-leitura.js';
import type { EventoCrono } from './fluxo-shared.js';

const CRONO: EventoCrono[] = [
  { evento: 'planejamento', inicio_mes: 0, duracao_meses: 6 },
  { evento: 'pre_lancamento', inicio_mes: 6, duracao_meses: 6 },
  { evento: 'lancamento', inicio_mes: 12, duracao_meses: 1 },
  { evento: 'obra', inicio_mes: 13, duracao_meses: 24 },
  { evento: 'pos_obra', inicio_mes: 37, duracao_meses: 12 },
];
const SEM_PRE = CRONO.filter((e) => e.evento !== 'pre_lancamento');

const abs = (pre: number, lanc: number, obra: number, extra: object = {}) => ({
  modo: 'distribuido', aplicado: true, correcao_estoque: false,
  blocos: [
    { evento: 'pre_lancamento', pct: pre }, { evento: 'lancamento', pct: lanc },
    { evento: 'obra', pct: obra }, { evento: 'pos_obra', pct: 0 },
  ],
  ...extra,
});

// Dois grupos de parâmetros diferentes (o critério de aceite): a leitura de
// cada um devolve o que está GRAVADO nele, não um valor comum.
test('Absorção: dois grupos mostram cada um os seus percentuais gravados', () => {
  const a = leituraAbsorcao(abs(10, 25, 45), CRONO, 'jan/2027');
  const b = leituraAbsorcao(abs(0, 15, 45), CRONO, 'jan/2027');
  assert.equal(a.estado, 'definida');
  assert.deepEqual(a.faixas.map((f) => [f.chave, f.pct]),
    [['pre_lancamento', 10], ['lancamento', 25], ['obra', 45], ['pos_chaves', 20]]);
  assert.deepEqual(b.faixas.map((f) => [f.chave, f.pct]),
    [['pre_lancamento', 0], ['lancamento', 15], ['obra', 45], ['pos_chaves', 40]]);
  assert.equal(a.faixas.at(-1)!.derivado, true, 'o Pós-chaves é derivado');
  // A curva mensal fecha 100% e cobre a janela inteira.
  assert.equal(a.meses.length, a.duracaoMeses);
  assert.ok(Math.abs(a.meses.reduce((s, m) => s + m.pct, 0) - 100) < 1e-9);
  assert.match(a.inicio ?? '', /^\w{3}\/\d\d$/);
});

test('Absorção: sem Pré-lançamento no Cronograma a faixa some', () => {
  const l = leituraAbsorcao(abs(10, 25, 45), SEM_PRE, 'jan/2027');
  assert.deepEqual(l.faixas.map((f) => f.chave), ['lancamento', 'obra', 'pos_chaves']);
});

test('Absorção: aplicado falso é "nao_definida", sem faixas nem curva', () => {
  for (const a of [abs(10, 25, 45, { aplicado: false }), {}, null, undefined]) {
    const l = leituraAbsorcao(a, CRONO, 'jan/2027');
    assert.equal(l.estado, 'nao_definida');
    assert.deepEqual([l.faixas, l.meses, l.duracaoMeses], [[], [], 0]);
  }
});

test('Absorção: curva própria (personalizado, sem blocos) é dita, sem inventar faixas', () => {
  const l = leituraAbsorcao({
    modo: 'personalizado', aplicado: true,
    meses: Array.from({ length: 43 }, (_, i) => ({ mes: 6 + i, pct: 100 / 43 })),
  }, CRONO, 'jan/2027');
  assert.equal(l.estado, 'definida');
  assert.deepEqual(l.curvaPropria, { modo: 'personalizado', pontos: 43 });
  assert.deepEqual(l.faixas, []);
  assert.ok(l.meses.length > 0, 'a curva mensal continua saindo do motor');
});

test('Absorção: correção de estoque vem do gravado', () => {
  assert.equal(leituraAbsorcao(abs(10, 25, 45, { correcao_estoque: true }), CRONO, null).correcaoEstoque, true);
});

const plano = (componentes: any[] | undefined, extra: object = {}) =>
  ({ aplicado: true, ...(componentes ? { componentes } : {}), ...extra });

const COMPONENTES = [
  { tipo: 'imediato', participacaoPct: 10, descontoPct: 0 },
  { tipo: 'prazo_fixo', participacaoPct: 30, sinalPct: 5, prazoMeses: 18, defasagemMeses: 1, taxaMensal: 0, jurosNoMesDaContratacao: false },
  { tipo: 'ate_marco', participacaoPct: 20, sinalPct: 0, marcoMes: 36, defasagemMeses: 1, taxaMensal: 0, jurosNoMesDaContratacao: false },
  { tipo: 'concentrado', participacaoPct: 28, mesPagamento: 37, taxaMensal: 0 },
  { tipo: 'carteira_pos_marco', participacaoPct: 12, marcoMes: 36, carenciaMeses: 6, prazoMeses: 120, taxaMensal: 0 },
];

test('Pagamento: as partes, os percentuais e o que cada uma carrega', () => {
  const l = leituraPagamento(plano(COMPONENTES), 12);
  assert.equal(l.estado, 'definido');
  assert.deepEqual(l.partes.map((p) => [p.chave, p.pct]),
    [['entrada', 10], ['parcelas', 30], ['obra', 20], ['saldo', 40]]);
  assert.equal(l.totalPct, 100);
  const parcelas = l.partes.find((p) => p.chave === 'parcelas')!;
  assert.ok(parcelas.detalhes.includes('18 parcelas') && parcelas.detalhes.includes('sinal 5%'));
  assert.ok(parcelas.detalhes.includes('juros de tabela 12% a.a.'));
  const saldo = l.partes.find((p) => p.chave === 'saldo')!;
  assert.ok(saldo.detalhes.includes('repasse bancário'));
  assert.ok(saldo.detalhes.includes('carteira própria em 120 parcelas'));
  assert.ok(saldo.detalhes.includes('carência 6 meses'));
  assert.deepEqual(l.partes[0].detalhes, ['à vista'], 'entrada à vista não carrega juros');
});

test('Pagamento: sem juros de tabela no estudo, nenhuma parte diz juros', () => {
  const l = leituraPagamento(plano(COMPONENTES), 0);
  assert.equal(l.partes.some((p) => p.detalhes.some((d) => d.startsWith('juros'))), false);
});

test('Pagamento: entrada parcelada e desconto na entrada', () => {
  const l = leituraPagamento(plano([
    { tipo: 'imediato', participacaoPct: 5, descontoPct: 3 },
    { tipo: 'prazo_fixo', participacaoPct: 10, sinalPct: 0, prazoMeses: 4, defasagemMeses: 0, taxaMensal: 0, jurosNoMesDaContratacao: false, rotulo: 'entrada (legado)' },
    { tipo: 'concentrado', participacaoPct: 85, mesPagamento: 37, taxaMensal: 0 },
  ]), 0);
  assert.deepEqual(l.partes.map((p) => [p.chave, p.pct]), [['entrada', 15], ['saldo', 85]]);
  assert.deepEqual(l.partes[0].detalhes, ['à vista, desconto 3%', '4 parcelas']);
});

test('Pagamento: aplicado falso é "nao_definido"; sem componentes é "plano_antigo"', () => {
  assert.equal(leituraPagamento({ aplicado: false, componentes: COMPONENTES }, 0).estado, 'nao_definido');
  assert.equal(leituraPagamento(null, 0).estado, 'nao_definido');
  assert.equal(leituraPagamento(plano(undefined, { entrada: [{ pct: 15 }] }), 0).estado, 'plano_antigo');
  const antigo = leituraPagamento(plano(undefined), 12);
  assert.deepEqual([antigo.partes, antigo.totalPct], [[], 0]);
});

test('Pagamento: tipo desconhecido não vira parte nem soma', () => {
  const l = leituraPagamento(plano([
    { tipo: 'imediato', participacaoPct: 50, descontoPct: 0 },
    { tipo: 'inventado', participacaoPct: 50 },
  ]), 0);
  assert.deepEqual(l.partes.map((p) => p.chave), ['entrada']);
  assert.equal(l.totalPct, 50);
});

test('Absorção: pré-lançamento gravado sem a fase no Cronograma é dito, e o Pós-chaves segue o motor', () => {
  const l = leituraAbsorcao(abs(10, 20, 40), SEM_PRE, 'jan/2027');
  assert.deepEqual(l.faixas.map((f) => [f.chave, f.pct]), [['lancamento', 20], ['obra', 40], ['pos_chaves', 30]]);
  assert.equal(l.preLancamentoSemFase, 10);
  // Com a fase no Cronograma não há o que avisar.
  assert.equal(leituraAbsorcao(abs(10, 20, 40), CRONO, 'jan/2027').preLancamentoSemFase, 0);
  // Pré zerado sem fase também não avisa.
  assert.equal(leituraAbsorcao(abs(0, 20, 40), SEM_PRE, 'jan/2027').preLancamentoSemFase, 0);
});

test('Absorção: modo linear aplicado é uniforme, não curva própria', () => {
  const l = leituraAbsorcao({ modo: 'linear', aplicado: true }, CRONO, 'jan/2027');
  assert.equal(l.estado, 'definida');
  assert.equal(l.uniforme, true);
  assert.equal(l.curvaPropria, null);
  assert.deepEqual(l.faixas, []);
  assert.ok(l.meses.length > 0);
});

// Blocos gravados fora do modo distribuído não entram nas vendas do motor
// (`absorcaoMensal` vende por igual): a leitura não os mostra como faixas nem
// avisa Pré-lançamento sem fase.
for (const modo of ['linear', undefined]) {
  test(`Absorção: modo ${modo ?? 'ausente'} com blocos gravados é uniforme, sem faixas`, () => {
    const l = leituraAbsorcao(abs(10, 20, 40, { modo }), SEM_PRE, 'jan/2027');
    assert.equal(l.uniforme, true);
    assert.equal(l.curvaPropria, null);
    assert.deepEqual(l.faixas, []);
    assert.equal(l.preLancamentoSemFase, 0);
    const mesesComVenda = new Set(l.meses.map((m) => m.pct.toFixed(6)));
    assert.equal(mesesComVenda.size, 1, 'o motor vende por igual em todos os meses');
  });
}

test('Absorção: Cronograma vazio não quebra — sem janela, sem faixas com período', () => {
  const l = leituraAbsorcao(abs(10, 25, 45), [], 'jan/2027');
  assert.equal(l.estado, 'definida');
  assert.equal(l.duracaoMeses, 0);
  assert.equal(l.inicio, null);
  assert.deepEqual(l.meses, []);
  assert.ok(l.faixas.every((f) => f.periodo === '—'));
});

test('Pagamento: componentes vazios aplicados dão "definido" sem partes; juros inválido não vira texto', () => {
  const vazio = leituraPagamento(plano([]), 12);
  assert.deepEqual([vazio.estado, vazio.partes, vazio.totalPct], ['definido', [], 0]);
  const l = leituraPagamento(plano([{ tipo: 'prazo_fixo', participacaoPct: 100, prazoMeses: 6 }]), Number.NaN);
  assert.equal(l.partes[0].detalhes.some((d) => d.startsWith('juros')), false);
});

test('Pagamento: a primeira parcela no mês da venda faz um prazo_fixo virar Entrada, seja qual for o rótulo', () => {
  const l = leituraPagamento(plano([
    { tipo: 'prazo_fixo', participacaoPct: 10, prazoMeses: 3, defasagemMeses: 0, rotulo: 'ato' },
    { tipo: 'prazo_fixo', participacaoPct: 90, prazoMeses: 24, defasagemMeses: 1, rotulo: 'entrada (legado)' },
  ]), 0);
  assert.deepEqual(l.partes.map((p) => [p.chave, p.pct]), [['entrada', 10], ['parcelas', 90]]);
});

test('Pagamento: parcela que não é mensal é dita, com ou sem componentes gravados', () => {
  const parcelas = [
    { pct: 10, periodicidade: 'mensal', parcelas: 6 }, { pct: 12.5, periodicidade: 'trimestral', parcelas: 4 },
    { pct: 20, periodicidade: 'semestral', parcelas: 0, ao_longo_obra: true }, { pct: 5 },
  ];
  const esperado = ['12,5% em parcelas gravadas como trimestrais', '20% em parcelas gravadas como semestrais, ao longo da obra'];
  for (const fp of [plano(undefined, { parcelas }), { aplicado: false, parcelas }]) {
    assert.deepEqual(leituraPagamento(fp, 0).foraDosCampos, esperado);
  }
  // Com componentes, ao longo da obra vale a periodicidade do componente: sem ela, é mensal.
  assert.deepEqual(leituraPagamento(plano(COMPONENTES, { parcelas }), 0).foraDosCampos, esperado.slice(0, 1));
  assert.deepEqual(leituraPagamento(plano(COMPONENTES), 0).foraDosCampos, []);
});

test('Pagamento: plano só em componentes diz a periodicidade e o mês da primeira parcela', () => {
  const l = leituraPagamento(plano([
    { tipo: 'prazo_fixo', participacaoPct: 20, prazoMeses: 4, defasagemMeses: 6, rotulo: 'parcelamento semestral (legado)' },
    { tipo: 'prazo_fixo', participacaoPct: 80, prazoMeses: 24, defasagemMeses: 3, rotulo: 'carência negociada' },
  ], { entrada: [], parcelas: [] }), 0);
  assert.deepEqual(l.foraDosCampos, ['20% em parcelas gravadas como semestrais']);
  assert.deepEqual(l.partes[0].detalhes,
    ['4 parcelas', 'a primeira 6 meses depois da venda', '24 parcelas', 'a primeira 3 meses depois da venda']);
});
