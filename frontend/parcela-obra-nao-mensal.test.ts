import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  calcularFluxo, calcularRecebiveisComponentes, carteiraSaldoSafra, componentesPagamento, pagamentosAteMarco,
  pagamentosPrazoFixo, recebidoPorForma, ultimoMesRecebivelLinha, vencimentosAoLongoObra, vencimentosAteMarco, vencimentosPrazoFixo, type ComponentePagamento,
} from './fluxo-caixa-motor.js';
import { inicioAmortizacao, validarComponentesSafra, validarSafrasReceita } from './fluxo-invariantes.js';
import { erroComponentePagamento, intervaloPrazoFixo, periodicidadeAteMarco } from './fluxo-pagamento-contrato.js';
import {
  fluxoPagamentoParaSalvar, formularioPagamento, formularioPagamentoDoPlano, planoDeNascimento,
} from './fluxo-pagamento-editor.js';
import { leituraPagamento } from './receitas-leitura.js';
import { csvFluxo } from './exportar.js';
import type { EventoCrono } from './fluxo-shared.js';

// Parcela trimestral, semestral ou anual "ao longo da obra": o plano antigo a
// recebe a cada intervalo desde o início da obra, e aplicá-lo pela janela, sem
// mudar nada, tem de manter esses meses.

const CRONO = [
  { evento: 'lancamento', inicio_mes: 0, duracao_meses: 5 }, { evento: 'obra', inicio_mes: 5, duracao_meses: 26 },
  { evento: 'pos_obra', inicio_mes: 31, duracao_meses: 12 },
] as unknown as EventoCrono[];
const FIM_OBRA = 30;
const NAO_MENSAIS = [['trimestral', 3], ['semestral', 6], ['anual', 12]] as const;
type AteMarco = Extract<ComponentePagamento, { tipo: 'ate_marco' }>;

const antigo = (periodicidade: string, extra: any = {}) => ({
  aplicado: true, entrada: [{ pct: 20, parcelas: 1 }],
  parcelas: [{ pct: 50, periodicidade, parcelas: 0, ao_longo_obra: true, ...extra }], repasse: {},
});
const aplicar = (fp: any, juros = 0): any => fluxoPagamentoParaSalvar(formularioPagamentoDoPlano(fp, CRONO), CRONO, juros);
const linha = (fp: any) => ({
  nome: 'Grupo', absorcao: { modo: 'linear' }, fluxo_pagamento: fp,
  tipologias: [{ quantidade: 100, area_privativa_m2: 50, preco_m2: 10_000 }],
});
const fluxo = (fp: any, juros = 0) => calcularFluxo({
  cronograma: CRONO, linhasReceita: [linha(fp)], linhasCusto: [], prazoMeses: 0, jurosTabelaAaEstudo: juros,
} as any);
const soma = (v: number[]) => Math.round(v.reduce((s, x) => s + x, 0) * 100) / 100;
const daObra = (fp: any): AteMarco => fp.componentes.find((c: any) => c.tipo === 'ate_marco');

for (const [nome, intervalo] of NAO_MENSAIS) {
  test(`${nome}: aplicar sem mudar nada mantém os meses do caixa, a menos de centavos de arredondamento`, () => {
    const antes = fluxo(antigo(nome)).receitaBrutaMensal;
    const depois = fluxo(aplicar(antigo(nome))).receitaBrutaMensal;
    assert.ok(soma(antes) > 0);
    assert.equal(soma(depois), soma(antes));
    for (let m = 0; m < Math.max(antes.length, depois.length); m++) {
      assert.ok(Math.abs((antes[m] ?? 0) - (depois[m] ?? 0)) < 1, `mês ${m}: ${antes[m]} → ${depois[m]}`);
    }
  });

  test(`${nome}: os vencimentos são os do plano antigo em toda venda até o fim da obra`, () => {
    const c = daObra(aplicar(antigo(nome)));
    assert.deepEqual(periodicidadeAteMarco(c), { intervaloMeses: intervalo, inicioMes: 5 });
    for (let safra = 0; safra <= FIM_OBRA; safra++) {
      const meses = vencimentosAteMarco(c, safra);
      assert.deepEqual(meses.length ? meses : [safra], vencimentosAoLongoObra(CRONO, safra, nome), `venda no mês ${safra}`);
    }
  });

  test(`${nome}: com juros e sinal, a parcela paga a carência, a carteira zera e nenhum mês tem juros negativos`, () => {
    const c = daObra(aplicar(antigo(nome, { sinalPct: 10 }), 12));
    assert.ok(c.taxaMensal > 0);
    for (let safra = 0; safra <= FIM_OBRA; safra++) {
      if (vencimentosAteMarco(c, safra).length === 0) continue;
      const pagos = pagamentosAteMarco({ ...c, participacaoPct: 100 }, safra, 100_000);
      assert.deepEqual(pagos[0], { safra, mes: safra, tipo: 'sinal', valor: 10_000 });
      const presente = pagos.slice(1).reduce((s, p) => s + p.valor / (1 + c.taxaMensal) ** (p.mes - safra), 0);
      assert.ok(Math.abs(presente - 90_000) < 0.1, `venda ${safra}: valor presente ${presente}`);
      assert.equal(carteiraSaldoSafra({ ...c, participacaoPct: 100 }, safra, 100_000).at(-1)!.saldo, 0);
      assert.deepEqual(validarComponentesSafra([{ ...c, participacaoPct: 100 }], safra, 100_000), []);
      const r = calcularRecebiveisComponentes([{ ...c, participacaoPct: 100 }], [{ safra, valorContratado: 100_000 }], FIM_OBRA, 60);
      assert.ok(r.jurosMensal.every((v) => v >= 0), `venda ${safra}: juros negativos`);
      assert.ok(r.principalRecebidoMensal.every((v) => v >= 0), `venda ${safra}: principal negativo`);
      assert.equal(soma(r.principalRecebidoMensal), 100_000);
      // Uma conta à parte: os juros de cada mês saem da recorrência do saldo.
      let aberto = 90_000; let acumulado = 0; let anterior = safra;
      for (const p of pagos.slice(1, -1)) {
        acumulado = (aberto + acumulado) * (1 + c.taxaMensal) ** (p.mes - anterior) - aberto;
        const juros = Math.min(p.valor, acumulado);
        const esperado = p.mes === safra ? 0 : juros;
        assert.ok(Math.abs(r.jurosMensal[p.mes] - esperado) < 0.05, `venda ${safra}, mês ${p.mes}`);
        aberto -= p.valor - juros; acumulado -= juros; anterior = p.mes;
      }
    }
    assert.deepEqual(validarSafrasReceita([linha(aplicar(antigo(nome, { sinalPct: 10 }), 12))], CRONO, 80, 0.05, [], 12), []);
  });
}

test('componente sem os campos novos segue mensal, e a janela o abre como mensal mesmo com a linha gravada trimestral', () => {
  const jaAplicado: any = fluxoPagamentoParaSalvar(formularioPagamento(antigo('mensal')), CRONO, 0);
  jaAplicado.parcelas[0].periodicidade = 'trimestral'; // o que a versão anterior deixava gravado
  const c = daObra(jaAplicado);
  assert.equal('intervaloMeses' in c || 'inicioMes' in c, false);
  assert.deepEqual(vencimentosAteMarco(c, 3), Array.from({ length: 27 }, (_, k) => 4 + k));
  assert.equal(formularioPagamento(jaAplicado).parcelas[0].periodicidade, 'mensal');
  assert.deepEqual(aplicar(jaAplicado).componentes, jaAplicado.componentes);
  // Mudar outra coisa no plano também não o passa a trimestral.
  const form = formularioPagamentoDoPlano(jaAplicado, CRONO);
  form.parcelas[0].pct = 40;
  assert.equal(periodicidadeAteMarco(daObra(fluxoPagamentoParaSalvar(form, CRONO, 0))), null);
  assert.deepEqual(leituraPagamento(jaAplicado, 0).foraDosCampos, []);
});

test('reabrir e aplicar de novo um plano trimestral é no-op, e editar o percentual mantém a periodicidade', () => {
  const plano = aplicar(antigo('trimestral'), 12);
  assert.equal(formularioPagamentoDoPlano(plano, CRONO).espelhoDivergente, undefined);
  assert.deepEqual(aplicar(plano, 12), plano);
  const form = formularioPagamentoDoPlano(plano, CRONO);
  form.parcelas[0].pct = 40;
  assert.deepEqual(periodicidadeAteMarco(daObra(fluxoPagamentoParaSalvar(form, CRONO, 12))), { intervaloMeses: 3, inicioMes: 5 });
  assert.deepEqual(leituraPagamento(plano, 0).foraDosCampos, ['50% em parcelas trimestrais, ao longo da obra']);
});

test('Resumo das vendas: a parcela não mensal continua em Reforços depois de aplicar', () => {
  const antes = recebidoPorForma(linha(antigo('semestral')), CRONO, 0);
  const depois = recebidoPorForma(linha(aplicar(antigo('semestral'))), CRONO, 0);
  assert.ok(antes.reforcos > 0);
  assert.equal(depois.parcelas, 0);
  // Só sai de Reforços a venda sem vencimento restante, que no plano aplicado é à vista.
  assert.ok(depois.reforcos > antes.reforcos / 2 && depois.reforcos <= antes.reforcos);
  assert.equal(soma(Object.values(depois)), soma(Object.values(antes)));
});

test('a exportação do Fluxo de Caixa leva os mesmos meses', () => {
  const plano = aplicar(antigo('anual'));
  const csv = csvFluxo({ nome: 'E' } as any, fluxo(plano), null);
  const semCampo = { ...plano, componentes: plano.componentes.map(({ intervaloMeses, inicioMes, ...c }: any) => c) };
  assert.notEqual(csv, csvFluxo({ nome: 'E' } as any, fluxo(semCampo), null));
});

test('plano de nascimento: o início da obra acompanha o cronograma até alguém aplicar', () => {
  const nascido = planoDeNascimento(antigo('trimestral'), CRONO, 0);
  const novo = [{ evento: 'obra', inicio_mes: 10, duracao_meses: 12 }] as unknown as EventoCrono[];
  const c = componentesPagamento(nascido, novo, 0).find((x) => x.tipo === 'ate_marco') as AteMarco;
  assert.deepEqual([c.inicioMes, c.marcoMes], [10, 21]);
});

test('o contrato de escrita aceita os dois campos juntos e recusa o resto', () => {
  const c = daObra(aplicar(antigo('trimestral')));
  assert.equal(erroComponentePagamento(c), null);
  for (const ruim of [{ intervaloMeses: 2 }, { intervaloMeses: 0 }, { intervaloMeses: -3 }, { intervaloMeses: '3' }, { inicioMes: undefined }, { inicioMes: -1 },
    { inicioMes: 1.5 }, { intervaloMeses: undefined }, { intervaloMeses: null }]) {
    assert.match(erroComponentePagamento({ ...c, ...ruim }) ?? '', /intervaloMeses/, JSON.stringify(ruim));
  }
  // Início depois do marco pagaria depois do fim da obra.
  assert.equal(erroComponentePagamento({ ...c, inicioMes: c.marcoMes }), null);
  assert.match(erroComponentePagamento({ ...c, inicioMes: c.marcoMes + 1 }) ?? '', /inicioMes/);
});

test('a carteira só passa a amortizar no primeiro vencimento, não um mês depois da venda', () => {
  const c = daObra(aplicar(antigo('anual'), 12));
  assert.equal(inicioAmortizacao(c, 0), vencimentosAteMarco(c, 0)[0]);
  assert.ok(inicioAmortizacao(c, 0) > 0);
  assert.equal(inicioAmortizacao(c, FIM_OBRA + 5), Infinity, 'sem vencimento não há amortização');
});

test('a leitura do plano aplicado diz a periodicidade ao longo da obra', () => {
  for (const [nome, quais] of [['mensal', 'parcelas até o fim da obra'], ['trimestral', 'parcelas trimestrais ao longo da obra']]) {
    const obra = leituraPagamento(aplicar(antigo(nome)), 0).partes.find((p) => p.chave === 'obra');
    assert.deepEqual(obra?.detalhes, [quais]);
  }
});

// ── A mensal ao longo da obra e a de prazo fixo ─────────────────────────────

type PrazoFixo = Extract<ComponentePagamento, { tipo: 'prazo_fixo' }>;
const fixo = (periodicidade: string, extra: any = {}) => ({
  ...antigo(periodicidade), parcelas: [{ pct: 50, periodicidade, parcelas: 4, ...extra }],
});
const doPrazo = (fp: any): PrazoFixo => fp.componentes.find((c: any) => c.tipo === 'prazo_fixo');
// Vendas só até o fim da obra: depois dele a venda é à vista em todo plano aplicado.
const ATE_OBRA = { modo: 'distribuido', aplicado: true, blocos: [{ evento: 'lancamento', pct: 40 }, { evento: 'obra', pct: 60 }] };
const meses = (fp: any): number[] => calcularFluxo({
  cronograma: CRONO, linhasReceita: [{ ...linha(fp), absorcao: ATE_OBRA }], linhasCusto: [], prazoMeses: 0, jurosTabelaAaEstudo: 0,
} as any).receitaBrutaMensal;
const mesmoCaixa = (antes: number[], depois: number[]) => {
  assert.ok(soma(antes) > 0);
  assert.ok(Math.abs(soma(depois) - soma(antes)) < 0.01);
  for (let m = 0; m < Math.max(antes.length, depois.length); m++) {
    assert.ok(Math.abs((antes[m] ?? 0) - (depois[m] ?? 0)) < 1, `mês ${m}: ${antes[m]} → ${depois[m]}`);
  }
};

test('mensal ao longo da obra: aplicar um plano antigo sem mudar nada mantém os meses do caixa', () => {
  const plano = aplicar(antigo('mensal'));
  assert.deepEqual(periodicidadeAteMarco(daObra(plano)), { intervaloMeses: 1, inicioMes: 5 });
  mesmoCaixa(meses(antigo('mensal')), meses(plano));
  assert.equal('desdeInicioObra' in plano.parcelas[0], false, 'a marca é só do formulário');
  assert.deepEqual(aplicar(plano), plano);
  assert.deepEqual(leituraPagamento(plano, 0).foraDosCampos, []);
  assert.equal(recebidoPorForma(linha(plano), CRONO, 0).reforcos, 0);
});

test('mensal ao longo da obra: o Grupo novo e o plano já aplicado seguem pagando no mês seguinte à venda', () => {
  for (const c of [daObra(planoDeNascimento(antigo('mensal'), CRONO, 0)), daObra(aplicar(planoDeNascimento(antigo('mensal'), CRONO, 0)))]) {
    assert.equal(periodicidadeAteMarco(c), null);
    assert.equal(vencimentosAteMarco(c, 3)[0], 4);
  }
});

for (const [nome, intervalo] of NAO_MENSAIS) {
  test(`${nome} de prazo fixo: aplicar sem mudar nada mantém os meses do caixa e o horizonte`, () => {
    const plano = aplicar(fixo(nome));
    assert.equal(intervaloPrazoFixo(doPrazo(plano)), intervalo);
    mesmoCaixa(meses(fixo(nome)), meses(plano));
    assert.deepEqual(vencimentosPrazoFixo(doPrazo(plano), 2), [1, 2, 3, 4].map((k) => 2 + k * intervalo));
    assert.equal(ultimoMesRecebivelLinha({ ...linha(plano), absorcao: ATE_OBRA }, CRONO, 0), Math.max(42, FIM_OBRA + 4 * intervalo));
    assert.deepEqual(aplicar(plano), plano);
    assert.ok(recebidoPorForma(linha(plano), CRONO, 0).reforcos > 0);
  });

  test(`${nome} de prazo fixo com juros e sinal: a carteira zera, sem juros negativos nem divergência`, () => {
    const c = { ...doPrazo(aplicar(fixo(nome, { sinalPct: 10 }), 12)), participacaoPct: 100 };
    const pagos = pagamentosPrazoFixo(c, 3, 100_000);
    const presente = pagos.slice(1).reduce((s, p) => s + p.valor / (1 + c.taxaMensal) ** (p.mes - 3), 0);
    assert.ok(Math.abs(presente - 90_000) < 0.1);
    assert.equal(carteiraSaldoSafra(c, 3, 100_000).at(-1)!.saldo, 0);
    assert.deepEqual(validarComponentesSafra([c], 3, 100_000), []);
    const r = calcularRecebiveisComponentes([c], [{ safra: 3, valorContratado: 100_000 }], FIM_OBRA, 80);
    assert.ok(r.jurosMensal.every((v) => v >= 0) && r.principalRecebidoMensal.every((v) => v >= 0));
    assert.equal(soma(r.principalRecebidoMensal), 100_000);
    assert.equal(soma(r.recebimentoBrutoMensal), soma(pagos.map((p) => p.valor)));
  });
}

test('prazo fixo já aplicado sem o intervalo não muda: reaplicar é no-op e editar o percentual o mantém mensal', () => {
  const novo = aplicar({ ...fixo('trimestral'), entrada: [{ pct: 20, parcelas: 3 }] });
  const jaAplicado = { ...novo, componentes: novo.componentes.map(({ intervaloMeses, ...c }: any) => c) };
  const c = jaAplicado.componentes.find((x: any) => x.defasagemMeses === 3);
  assert.deepEqual(vencimentosPrazoFixo(c, 0), [3, 4, 5, 6]);
  assert.deepEqual(aplicar(jaAplicado), jaAplicado);
  const form = formularioPagamentoDoPlano(jaAplicado, CRONO);
  assert.equal(form.espelhoDivergente, undefined);
  form.parcelas[0].pct = 40;
  const editado: any = fluxoPagamentoParaSalvar(form, CRONO, 0);
  assert.equal('mensalAposCarencia' in editado.parcelas[0], false, 'a marca é só do formulário');
  assert.equal(intervaloPrazoFixo(editado.componentes.find((x: any) => x.participacaoPct === 40)), null);
  assert.deepEqual(leituraPagamento(jaAplicado, 0).foraDosCampos, ['50% em parcelas gravadas como trimestrais']);
  // Escolher outra periodicidade na janela vale o que foi escolhido, nos dois sentidos.
  for (const [plano, periodicidade, intervalo] of [[jaAplicado, 'semestral', 6], [novo, 'mensal', null], [novo, 'anual', 12]] as const) {
    const f = formularioPagamentoDoPlano(plano, CRONO);
    f.parcelas[0].periodicidade = periodicidade;
    const trocado = (fluxoPagamentoParaSalvar(f, CRONO, 0) as any).componentes.find((x: any) => x.participacaoPct === 50);
    assert.equal(intervaloPrazoFixo(trocado), intervalo, periodicidade);
    assert.equal(trocado.defasagemMeses, intervalo ?? 1);
  }
});

test('a leitura e o contrato do prazo fixo não mensal', () => {
  const plano = aplicar(fixo('trimestral'));
  const l = leituraPagamento(plano, 0);
  assert.deepEqual(l.foraDosCampos, ['50% em parcelas trimestrais']);
  assert.deepEqual(l.partes.find((p) => p.chave === 'parcelas')?.detalhes, ['4 parcelas trimestrais']);
  const c = doPrazo(plano);
  assert.equal(erroComponentePagamento(c), null);
  for (const intervaloMeses of [1, 2, 0, -3, '3', null, 3.5, NaN]) {
    assert.match(erroComponentePagamento({ ...c, intervaloMeses }) ?? '', /intervaloMeses/, String(intervaloMeses));
  }
});
