// Retorno por parte (incorporador e cada tranche de dívida e equity) e o cálculo
// do PROJETO INTEIRO que o Dossiê lê: a matemática e a seleção. Quem prova que a
// tela mostra a tabela é o caso de render `funding-estrutura`, e quem prova o
// Dossiê é `dossie-avancado.test.ts`.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { calcularFluxo, type FluxoCalc, type FluxoConfig } from './fluxo-caixa-motor.js';
import { areaPrivativaTotalLinhas, type EventoCrono } from './fluxo-shared.js';
import { proformaAvancado } from './proforma-avancado.js';
import {
  fundingDoEstudo, indicadoresOperacao, tranchesDeInvestimento,
  type FundingCalc, type OperacaoFunding,
} from './funding-motor.js';
import { ViabFluxoVer } from './tela-fluxo-ver.js';
import { retornoPorParte } from './retorno-por-parte-dados.js';

const CRONO: EventoCrono[] = [
  { evento: 'planejamento', inicio_mes: 0, duracao_meses: 6 },
  { evento: 'pre_lancamento', inicio_mes: 6, duracao_meses: 6 },
  { evento: 'lancamento', inicio_mes: 12, duracao_meses: 1 },
  { evento: 'obra', inicio_mes: 13, duracao_meses: 24 },
  { evento: 'pos_obra', inicio_mes: 37, duracao_meses: 12 },
];

const PAGAMENTO = {
  entrada: [{ pct: 20, parcelas: 3, descontoPct: 0 }],
  parcelas: [{ pct: 50, parcelas: 24, periodicidade: 'mensal' }],
  repasse: [{ pct: 30, mesesAposObra: 3 }],
};

/** Os dois padrões passam pela mesma cadeia motor → funding → abertura: um vende unidades, o outro vende lotes. */
const RECEITAS_INCORPORACAO = [{
  id: 1, nome: 'Torre A', fase_label: 'lancamento',
  tipologias: [{ id: 1, quantidade: 80, area_privativa_m2: 62, preco_m2: 11_000 }],
  absorcao: { modo: 'linear' },
  fluxo_pagamento: PAGAMENTO,
}];

const RECEITAS_LOTEAMENTO = [{
  id: 1, nome: 'Quadra A', fase_label: 'lancamento',
  tipologias: [{ id: 1, quantidade: 130, area_privativa_m2: 300, preco_m2: 1_000 }],
  absorcao: { modo: 'linear' },
  fluxo_pagamento: PAGAMENTO,
}];

const CUSTOS = [
  { id: 1, grupo: 'terreno', categoria: 'Preço', orcamento_valor: 9_000_000, orcamento_unidade: 'rs', inicio_mes: 0, duracao_meses: 1 },
  { id: 2, grupo: 'obra', categoria: 'Construção', orcamento_valor: 20_000_000, orcamento_unidade: 'rs', inicio_mes: 13, duracao_meses: 24 },
  { id: 3, grupo: 'indireto', categoria: 'Projetos', orcamento_valor: 1_400_000, orcamento_unidade: 'rs', inicio_mes: 0, duracao_meses: 12 },
];

function fluxo(receitas: any[], operacoes: OperacaoFunding[] = []): FluxoCalc {
  const config: FluxoConfig = {
    dataInicio: 'jan/2027',
    taxaDescontoAa: 12,
    jurosTabelaAaEstudo: 0,
    cronograma: CRONO,
    linhasReceita: receitas,
    linhasCusto: CUSTOS,
    curvas: [],
    areaTerreno: 40_000,
    ret: { ativo: true, pct: 4 },
    operacoesFunding: operacoes,
  };
  return calcularFluxo(config);
}

function funding(c: FluxoCalc, operacoes: OperacaoFunding[]): FundingCalc | null {
  const resultadoFinal = c.fluxoAcumulado[c.fluxoAcumulado.length - 1] ?? 0;
  return fundingDoEstudo(
    operacoes, c.fluxoMensal, new Array(c.prazo).fill(0), resultadoFinal, 40, 12,
    { custosRaw: CUSTOS, linhasCusto: c.linhasCusto, cronograma: CRONO },
  );
}

/** FàP + dívida + equity — o estudo do critério de aceite 3. */
const TRES_OPERACOES: OperacaoFunding[] = [
  {
    id: 1, tipo: 'financiamento_producao', nome: 'FàP Banco X', valor: 0, inicio_mes: 0,
    taxa_anual: 11, exposicao_minima: 20, percentual_financiavel: 80,
  },
  {
    id: 2, tipo: 'divida', nome: 'CCB Sênior', valor: 5_000_000, inicio_mes: 0,
    taxa_anual: 18, periodo_amortizacao_meses: 36, periodo_carencia_meses: 6,
  },
  {
    id: 3, tipo: 'equity', nome: 'Sócio investidor', valor: 3_000_000, inicio_mes: 0,
    modo_retorno: 'resultado_final', pct_retorno: 25,
  },
];

// ─────────────────────────────────────────────────────────────────────────────
// Critério 1 — o ROI da Análise Financeira é o MESMO da coluna do Painel
// ─────────────────────────────────────────────────────────────────────────────

// ─────────────────────────────────────────────────────────────────────────────
// Critérios 2, 3 e 9 — a abertura por parte, e quem NÃO é parte
// ─────────────────────────────────────────────────────────────────────────────

for (const [padrao, receitas] of [
  ['Incorporação', RECEITAS_INCORPORACAO],
  ['Loteamento', RECEITAS_LOTEAMENTO],
] as const) {
  test(`#594 critério 3 (${padrao}): FàP + dívida + equity abrem DUAS tranches, não três`, () => {
    const c = fluxo(receitas, TRES_OPERACOES);
    const f = funding(c, TRES_OPERACOES);
    assert.ok(f, 'o motor de funding devolveu null com três operações');
    assert.equal(f!.operacoes.length, 3, 'o motor deixou de simular as três operações');

    const tranches = tranchesDeInvestimento(f);
    assert.equal(tranches.length, 2, `esperava 2 tranches, veio ${tranches.length}`);
    assert.deepEqual(tranches.map((s) => s.operacao.tipo), ['divida', 'equity']);
    assert.deepEqual(tranches.map((s) => s.operacao.nome), ['CCB Sênior', 'Sócio investidor']);
    assert.ok(
      !tranches.some((s) => s.operacao.tipo === 'financiamento_producao'),
      'o financiamento à produção entrou na abertura por parte',
    );
  });

  test(`#594 critério 2 (${padrao}): cada tranche traz os indicadores de indicadoresOperacao, sem número inventado`, () => {
    const c = fluxo(receitas, TRES_OPERACOES);
    const f = funding(c, TRES_OPERACOES);
    for (const s of tranchesDeInvestimento(f)) {
      const ind = indicadoresOperacao(s, 12);
      for (const [campo, valor] of Object.entries(ind)) {
        if (valor === null) continue; // `tirMensal`/`tirAnual`/`paybackMes` podem não existir
        assert.ok(
          Number.isFinite(valor as number),
          `${s.operacao.nome}: ${campo} saiu ${valor} — NaN/Infinity chega à tela como célula quebrada`,
        );
      }
      assert.ok(ind.investimentoTotal < 0, `${s.operacao.nome}: investimento não é negativo`);
      assert.ok(ind.retornoTotal > 0, `${s.operacao.nome}: retorno total zerado`);
      // MOIC e ROI diferem de exatamente 1 — a tela rotula MOIC, e é por isto
      // que o rótulo importa (critério de aceite 5).
      assert.ok(Math.abs(ind.moic - (1 + ind.lucro / -ind.investimentoTotal)) < 1e-9);
    }
  });
}

test('#594 critério 3: um estudo SÓ com financiamento à produção não abre nenhuma tranche', () => {
  const so_fap = [TRES_OPERACOES[0]];
  const c = fluxo(RECEITAS_INCORPORACAO, so_fap);
  const f = funding(c, so_fap);
  assert.ok(f, 'o motor devolveu null com uma operação');
  assert.equal(f!.operacoes.length, 1);
  assert.equal(tranchesDeInvestimento(f).length, 0);
});

// ─────────────────────────────────────────────────────────────────────────────
// Critério 7 — estudo sem funding e operação criada e não configurada
// ─────────────────────────────────────────────────────────────────────────────

test('#594 critério 7: sem funding a abertura não tem tranche nenhuma (e não estoura)', () => {
  assert.deepEqual(tranchesDeInvestimento(null), []);
  assert.deepEqual(tranchesDeInvestimento(undefined), []);
  // Estudo real, sem operação: `fundingDoEstudo` devolve `null` por contrato.
  const c = fluxo(RECEITAS_INCORPORACAO, []);
  assert.equal(funding(c, []), null);
  assert.deepEqual(tranchesDeInvestimento(funding(c, [])), []);
});

test('#594 critério 7: operação criada e NÃO configurada (valor 0) não gera NaN nem divisão por zero', () => {
  const zerada: OperacaoFunding[] = [
    { id: 9, tipo: 'divida', nome: 'Dívida em branco', valor: 0, inicio_mes: 0 },
    { id: 10, tipo: 'equity', nome: 'Equity em branco', valor: 0, inicio_mes: 0 },
  ];
  const c = fluxo(RECEITAS_INCORPORACAO, zerada);
  const tranches = tranchesDeInvestimento(funding(c, zerada));
  assert.equal(tranches.length, 2);
  for (const s of tranches) {
    const ind = indicadoresOperacao(s, 12);
    // ⚠️ `assert.ok(x === 0)` e não `assert.equal(x, 0)`: `investimentoTotal` é
    // `-round2(Σ entradas)`, e sem aporte isso é **-0**, que `assert.equal`
    // (Object.is) reprova contra `0`. O detalhe não é acadêmico — a tela
    // decide exibir "—" com `ind.investimentoTotal < 0`, e `-0 < 0` é FALSO,
    // que é justamente o desfecho certo aqui (não houve investimento).
    assert.ok(ind.investimentoTotal === 0, `${s.operacao.nome}: sem aporte o investimento tem de ser 0, veio ${ind.investimentoTotal}`);
    assert.ok(!(ind.investimentoTotal < 0), `${s.operacao.nome}: -0 passou por "houve investimento" e a tela publicaria MOIC 0,00×`);
    // `moic` devolve 0 quando `aportes <= 0` — nunca Infinity. A tela troca
    // esse 0 por "—", porque "0,00×" afirmaria que o investidor perdeu tudo.
    assert.equal(ind.moic, 0);
    for (const [campo, valor] of Object.entries(ind)) {
      if (valor === null) continue;
      assert.ok(Number.isFinite(valor as number), `${s.operacao.nome}: ${campo} = ${valor}`);
    }
  }
});

test('retornoPorParte: o incorporador só tem retorno, e cada tranche repete indicadoresOperacao', () => {
  const c = fluxo(RECEITAS_INCORPORACAO, TRES_OPERACOES);
  const f = funding(c, TRES_OPERACOES)!;
  const [inc, ...tranches] = retornoPorParte({ funding: f, fluxoLivreMensal: c.fluxoMensal, taxaDescontoAa: 12 });
  assert.equal(inc.papel, 'incorporador');
  assert.equal(inc.nome, 'Incorporador — resíduo de caixa (depois do funding)');
  assert.equal(inc.retornoTotal, f.noFluxo.fluxoMensal.reduce((s, v) => s + v, 0));
  assert.deepEqual([inc.investimento, inc.lucro, inc.moic, inc.tirPct, inc.vpl, inc.paybackMes], [null, null, null, null, null, null]);
  const series = tranchesDeInvestimento(f);
  assert.deepEqual(tranches.map((t) => [t.nome, t.rotuloTipo]), [['CCB Sênior', 'Dívida'], ['Sócio investidor', 'Equity']]);
  tranches.forEach((t, i) => {
    const ind = indicadoresOperacao(series[i], 12);
    assert.deepEqual(
      [t.investimento, t.retornoTotal, t.lucro, t.moic, t.tirPct, t.vpl, t.paybackMes],
      [ind.investimentoTotal, ind.retornoTotal, ind.lucro, ind.moic, ind.tirAnual === null ? null : ind.tirAnual * 100, ind.vpl, ind.paybackMes],
    );
  });
});

test('retornoPorParte: sem funding o resíduo é a soma do fluxo livre; tranche sem aporte não tem MOIC', () => {
  const c = fluxo(RECEITAS_INCORPORACAO, []);
  const so = retornoPorParte({ funding: null, fluxoLivreMensal: c.fluxoMensal, taxaDescontoAa: 12 });
  assert.equal(so.length, 1);
  assert.equal(so[0].nome, 'Incorporador — resíduo de caixa');
  assert.equal(so[0].retornoTotal, c.fluxoMensal.reduce((s, v) => s + v, 0));
  const zerada = [{ id: 9, tipo: 'divida', nome: '', valor: 0, inicio_mes: 0 }] as OperacaoFunding[];
  const cz = fluxo(RECEITAS_INCORPORACAO, zerada);
  const linhas = retornoPorParte({ funding: funding(cz, zerada), fluxoLivreMensal: cz.fluxoMensal, taxaDescontoAa: 12 });
  assert.equal(linhas[1].nome, 'Dívida', 'operação sem nome sai com o tipo');
  assert.equal(linhas[1].moic, null);
});

test('#594 critério 4: o Funding lê `retornoPorParte` e `visaoInvestidor`, e não recalcula', () => {
  const telaFunding = readFileSync(new URL('./tela-funding.ts', import.meta.url), 'utf8');
  assert.ok(telaFunding.includes('retornoPorParte({ funding: this.funding,'), 'o Funding parou de ler `retornoPorParte`');
  assert.ok(telaFunding.includes('visaoInvestidor({'), 'o Funding parou de ler `visaoInvestidor`');
});

// ─────────────────────────────────────────────────────────────────────────────
// Achado P1 do App de revisão (PR 650) — o filtro de fase NÃO move o projeto
// ─────────────────────────────────────────────────────────────────────────────
//
// `_recalcular` recorta as linhas de RECEITA pela fase escolhida e mantém TODOS
// os custos: é o certo para a tabela, e errado para o Dossiê, que é do projeto
// inteiro. Com uma fase selecionada, o ROI e o retorno por parte dele mudariam
// porque alguém mexeu num controle de EXIBIÇÃO.
//
// Estes testes chamam `_recalcular()` na classe REAL — o mesmo método privado
// que `_carregar()` e o seletor de fase disparam —, no molde de
// `frontend/carregamento-corrida.test.ts`: `LitElement` se instancia em Node
// sem `customElements` nem `document` porque `_recalcular` não toca o DOM (só
// lê `this.dados` e escreve `@state()`).

const RECEITAS_DUAS_FASES = [
  { ...RECEITAS_INCORPORACAO[0], id: 1, nome: 'Torre A', fase_label: 'lancamento' },
  {
    id: 2, nome: 'Torre B', fase_label: 'fase 2',
    tipologias: [{ id: 2, quantidade: 60, area_privativa_m2: 70, preco_m2: 12_000 }],
    absorcao: { modo: 'linear' },
    fluxo_pagamento: PAGAMENTO,
  },
];

function telaComDuasFases(faseFiltro: string) {
  const el: any = new ViabFluxoVer();
  el.estudo = { id: 1, nivel_analise: 'avancado' };
  el.operacoes = TRES_OPERACOES;
  el.faseFiltro = faseFiltro;
  el.dados = {
    receitas: RECEITAS_DUAS_FASES, custos: CUSTOS, curvas: [], tipologias: [],
    crono: CRONO, dataInicio: 'jan/2027', taxa: 12, ret: { ativo: true, pct: 4 },
  };
  el._recalcular();
  return el;
}

test('#594 P1: o filtro de fase move `calc`, e NÃO move `calcProjeto`', () => {
  const semFiltro = telaComDuasFases('');
  const comFiltro = telaComDuasFases('lancamento');

  const roi = (c: FluxoCalc) => proformaAvancado(c, areaPrivativaTotalLinhas(RECEITAS_DUAS_FASES)).roiPct;
  const doProjeto = roi(semFiltro.calcProjeto);
  assert.ok(doProjeto !== null && Math.abs(doProjeto) > 1, 'a fixture não exercita o ROI');

  // O filtro precisa MESMO mudar a exibição, senão o teste não exercita nada.
  assert.notEqual(
    roi(comFiltro.calc), roi(semFiltro.calc),
    'o filtro de fase não mudou `calc` — a fixture não exercita o defeito',
  );

  // …e não pode mudar o cálculo do projeto.
  assert.equal(roi(comFiltro.calcProjeto), doProjeto);
});

test('#594 P1: o filtro de fase não move as tranches nem o resíduo do incorporador', () => {
  const semFiltro = telaComDuasFases('');
  const comFiltro = telaComDuasFases('lancamento');

  const soma = (xs: number[]) => xs.reduce((s, v) => s + v, 0);
  const residuo = (el: any) => soma(el.fundingCalcProjeto.noFluxo.fluxoMensal);
  const perfil = (el: any) => tranchesDeInvestimento(el.fundingCalcProjeto)
    .map((s) => JSON.stringify(indicadoresOperacao(s, 12)));

  // Controle: o par de EXIBIÇÃO muda mesmo — é o que torna o defeito possível.
  assert.notEqual(
    soma(comFiltro.fundingCalc.noFluxo.fluxoMensal),
    soma(semFiltro.fundingCalc.noFluxo.fluxoMensal),
    'o filtro não mudou `fundingCalc` — a fixture não exercita o defeito',
  );

  assert.equal(residuo(comFiltro), residuo(semFiltro));
  assert.deepEqual(perfil(comFiltro), perfil(semFiltro));
  assert.equal(perfil(semFiltro).length, 2, 'a fixture perdeu as duas tranches');
});

test('#594 P1: sem filtro, o par do projeto é o MESMO objeto do par de exibição', () => {
  // Identidade referencial, e não igualdade de valor: prova que o caminho comum
  // não paga um segundo `calcularFluxo`. Se alguém trocar por uma cópia, o
  // custo dobra em toda tela de Resultados sem nada ficar vermelho — por isso a
  // asserção é de identidade.
  const el = telaComDuasFases('');
  assert.equal(el.calcProjeto, el.calc);
  assert.equal(el.fundingCalcProjeto, el.fundingCalc);
});
