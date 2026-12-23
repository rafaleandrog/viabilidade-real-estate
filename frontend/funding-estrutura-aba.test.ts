// Estrutura de capital do Funding (totais, torre) e os KPIs da aba Operações — o
// rótulo de nível, os dados, a geometria da torre e a pureza dos módulos.
//
// ⚠️ O que este arquivo NÃO prova, e os casos de render provam: que a aba MONTA
// a torre com as camadas, na ordem. Teste de função pura não enxerga fiação —
// classe de defeito nº 1 do `CLAUDE.md`. A defesa daquela metade é
// `frontend/render/casos/funding-estrutura.ts` e `grafico-stack-capital.ts`.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { calcularFluxo, type FluxoConfig } from './fluxo-caixa-motor.js';
import {
  fundingDoEstudo, receitaLiquidaComCorretagemMensal, type OperacaoFunding,
} from './funding-motor.js';
import { mesRepasse } from './fluxo-shared.js';
import {
  camadasDoStack, indicadoresEstrutura, rotuloNivelCamada, sequenciaDeEstrutura, totaisDaEstrutura,
} from './funding-estrutura.js';
import { dadosDaEstrutura } from './funding-estrutura-dados.js';
import { valorEmReais } from './funding-cartao-dados.js';
import { corDoTipo, numeroDaCor, COR_DO_TIPO } from './funding-cores.js';
import {
  ALTURA_MINIMA_CAMADA, ALTURA_TORRE, alturasDasCamadas, nomeAcessivelCamada,
} from './stack-capital-desenho.js';

// ── Fixture: o motor real, montado como a tela monta (`_recalcular`) ─────

const CRONO = [
  { evento: 'lancamento', inicio_mes: 0, duracao_meses: 3 },
  { evento: 'obra', inicio_mes: 3, duracao_meses: 12 },
  { evento: 'pos_obra', inicio_mes: 15, duracao_meses: 12 },
] as any;

const CONFIG: FluxoConfig = {
  dataInicio: 'jan/2027', taxaDescontoAa: 12, cronograma: CRONO, jurosTabelaAaEstudo: 0,
  linhasReceita: [{
    id: 1, nome: 'Vendas',
    tipologias: [{ id: 1, quantidade: 40, area_privativa_m2: 60, preco_m2: 10_000 }],
    absorcao: { modo: 'linear' },
    fluxo_pagamento: {
      componentes: [
        { tipo: 'imediato', participacaoPct: 20, descontoPct: 0 },
        { tipo: 'carteira_pos_marco', participacaoPct: 80, marcoMes: 14, carenciaMeses: 0, prazoMeses: 36 },
      ],
    },
  }],
  linhasCusto: [
    { id: 1, grupo: 'terreno', categoria: 'Preço', orcamento_valor: 4_000_000, orcamento_unidade: 'rs', inicio_mes: 0, duracao_meses: 1 },
    { id: 2, grupo: 'obra', categoria: 'Construção', orcamento_valor: 12_000_000, orcamento_unidade: 'rs', inicio_mes: 3, duracao_meses: 12 },
  ],
  areaTerreno: 3_000,
};

const FAP: OperacaoFunding = {
  id: 10, tipo: 'financiamento_producao', nome: 'Plano empresário', valor: 0, inicio_mes: 0, taxa_anual: 12.5,
  exposicao_minima: 20, percentual_financiavel: 80, amortizar_com_caixa_disponivel: true, ativo: true,
};
const DIVIDA: OperacaoFunding = {
  id: 20, tipo: 'divida', nome: 'Crédito de terreno', ordem: 1, valor: 3_000_000, inicio_mes: 0, taxa_anual: 14,
  periodo_amortizacao_meses: 24, periodo_carencia_meses: 6, aporte_meses: 1,
} as OperacaoFunding;
const ANTECIPACAO: OperacaoFunding = {
  id: 30, tipo: 'antecipacao_recebiveis', nome: 'Cessão', valor: 0, inicio_mes: 16, taxa_anual: 18,
  pct_carteira_cedida: 40,
} as OperacaoFunding;
const EQUITY: OperacaoFunding = {
  id: 40, tipo: 'equity', nome: '', valor: 1_500_000, inicio_mes: 1,
  modo_retorno: 'resultado_final', pct_retorno: 6,
};
const QUATRO = [EQUITY, ANTECIPACAO, FAP, DIVIDA];

/** A montagem de `_recalcular`: um fluxo do projeto só, e o funding simulado sobre ele para cada subconjunto. */
function montar(ops: OperacaoFunding[]) {
  const calc = calcularFluxo({ ...CONFIG, operacoesFunding: ops });
  const rl = receitaLiquidaComCorretagemMensal(calc.receitaMensal, calc.linhasCusto, CONFIG.linhasCusto);
  const resultadoFinal = calc.fluxoAcumulado[calc.fluxoAcumulado.length - 1] ?? 0;
  const simularFunding = (sub: OperacaoFunding[]) => fundingDoEstudo(
    sub, calc.fluxoMensal, rl, resultadoFinal, mesRepasse(CRONO), 12,
    { custosRaw: CONFIG.linhasCusto, linhasCusto: calc.linhasCusto, cronograma: CRONO, recebimentoPorSafraMensal: calc.recebimentoPorSafraMensal },
  );
  const funding = simularFunding(ops);
  const sequencia = sequenciaDeEstrutura(ops, (sub) => indicadoresEstrutura(calc, sub.length ? simularFunding(sub) : null))!;
  return { calc, funding, sequencia };
}

const somaDe = (xs: number[]) => xs.reduce((a, b) => a + b, 0);

// ── Rótulo de nível ─────────────────────────────────────────────────────

test('rótulo de nível: um por tipo, e o incorporador recebe por último', () => {
  const ops = [{ id: 1, modo_retorno: 'permuta_financeira' }, { id: 2, modo_retorno: 'resultado_final' }];
  assert.equal(rotuloNivelCamada({ id: 9, tipo: 'financiamento_producao' }, ops), 'sênior · base');
  assert.equal(rotuloNivelCamada({ id: 9, tipo: 'divida' }, ops), 'dívida');
  assert.equal(rotuloNivelCamada({ id: 9, tipo: 'antecipacao_recebiveis' }, ops), 'cessão de recebíveis');
  assert.equal(rotuloNivelCamada({ id: 'incorporador', tipo: 'incorporador' }, ops), 'recebe por último');
});

test('rótulo de nível do equity: a preferência da operação achada pelo id', () => {
  const ops = [{ id: 1, modo_retorno: 'permuta_financeira' }, { id: '2', modo_retorno: 'resultado_final' }];
  assert.equal(rotuloNivelCamada({ id: 1, tipo: 'equity' }, ops), 'recebe sobre a receita');
  // id como número na camada e texto na operação: a comparação é por String.
  assert.equal(rotuloNivelCamada({ id: 2, tipo: 'equity' }, ops), 'participa do resultado');
  // Operação ausente e camada sem id caem no padrão do motor (permuta financeira).
  assert.equal(rotuloNivelCamada({ id: 99, tipo: 'equity' }, ops), 'recebe sobre a receita');
  assert.equal(rotuloNivelCamada({ id: null, tipo: 'equity' }, ops), 'recebe sobre a receita');
});

// ── Cor do incorporador ─────────────────────────────────────────────────

test('cor: o incorporador tem o quinto N, distinto dos quatro tipos', () => {
  assert.equal(numeroDaCor('incorporador'), 5);
  assert.equal(Object.values(COR_DO_TIPO).includes(5), false);
  assert.equal(corDoTipo('incorporador'), 'var(--cor-categoria-5)');
});

// ── Dados da aba ────────────────────────────────────────────────────────

const M = montar(QUATRO);
const D = dadosDaEstrutura({ calc: M.calc, funding: M.funding, operacoes: QUATRO });

test('camadas: senioridade, nível, cor da categoria e percentuais somando 100', () => {
  assert.deepEqual(D.camadas.map((c) => c.tipo), ['financiamento_producao', 'divida', 'antecipacao_recebiveis', 'equity', 'incorporador']);
  assert.deepEqual(D.camadas.map((c) => c.nivel), [
    'sênior · base', 'dívida', 'cessão de recebíveis', 'participa do resultado', 'recebe por último',
  ]);
  assert.deepEqual(D.camadas.map((c) => c.cor), D.camadas.map((c) => corDoTipo(c.tipo)));
  assert.ok(Math.abs(somaDe(D.camadas.map((c) => c.pct ?? 0)) - 100) < 1e-9);
});

test('as camadas são as do núcleo, sobre a estrutura completa', () => {
  const completa = indicadoresEstrutura(M.calc, M.funding);
  assert.deepEqual(M.sequencia.passos.at(-1)!.depois, completa, 'fora do empate, o último passo da sequência é a estrutura completa');
  assert.deepEqual(D.camadas.map(({ nivel, cor, ...c }) => c), camadasDoStack(M.funding, completa));
});

test('KPIs da aba Operações: os mesmos números dos totais, e a dívida sobre a soma das camadas', () => {
  const completa = indicadoresEstrutura(M.calc, M.funding);
  const t = totaisDaEstrutura(M.calc, camadasDoStack(M.funding, completa), completa);
  assert.equal(D.kpis.dividaTotal, t.divida);
  assert.equal(D.kpis.equityTerceiros, t.equityTerceiros);
  assert.equal(D.kpis.exposicaoMaxima, Math.abs(completa.exposicaoMaxima));
  const capital = somaDe(D.camadas.map((c) => c.valor));
  assert.ok(Math.abs(D.kpis.dividaSobreCapitalPct! - (t.divida / capital) * 100) < 1e-9);
  assert.ok(D.kpis.dividaSobreCapitalPct! > 0 && D.kpis.dividaSobreCapitalPct! < 100);
});

test('totais: os quatro números de `totaisDaEstrutura`, no formatador do cartão', () => {
  const completa = indicadoresEstrutura(M.calc, M.funding);
  const t = totaisDaEstrutura(M.calc, camadasDoStack(M.funding, completa), completa);
  assert.deepEqual(D.totais, [
    { rotulo: 'Usos totais', valor: valorEmReais(t.usosTotais) },
    { rotulo: 'Dívida', valor: valorEmReais(t.divida) },
    { rotulo: 'Equity de terceiros', valor: valorEmReais(t.equityTerceiros) },
    { rotulo: 'Incorporador no pico (depois do funding)', valor: valorEmReais(t.incorporadorNoPico) },
  ]);
});

test('sem operação: só a camada do incorporador, e dívida de 0% do capital', () => {
  const s = montar([]);
  const d = dadosDaEstrutura({ calc: s.calc, funding: s.funding, operacoes: [] });
  assert.deepEqual(d.camadas.map((c) => c.tipo), ['incorporador']);
  assert.equal(d.camadas[0].valor, Math.abs(s.sequencia.base.exposicaoMaxima));
  assert.equal(d.kpis.dividaTotal, 0);
  assert.equal(d.kpis.dividaSobreCapitalPct, 0);
});

test('Financiamento à produção desligado não vira camada', () => {
  const ops = [{ ...FAP, ativo: false }, DIVIDA];
  const s = montar(ops);
  const d = dadosDaEstrutura({ calc: s.calc, funding: s.funding, operacoes: ops });
  assert.deepEqual(d.camadas.map((c) => c.tipo), ['divida', 'incorporador']);
});

test('só o Financiamento à produção ligado: ele é a base e a única operação, abaixo do incorporador', () => {
  const ops = [FAP];
  const s = montar(ops);
  const d = dadosDaEstrutura({ calc: s.calc, funding: s.funding, operacoes: ops });
  assert.deepEqual(d.camadas.map((c) => c.tipo), ['financiamento_producao', 'incorporador']);
  assert.equal(d.camadas[0].nivel, 'sênior · base');
  assert.ok(d.camadas[0].valor > 0, 'o Financiamento à produção ligado não liberou nada na fixture');
  assert.ok(Math.abs(somaDe(d.camadas.map((c) => c.pct ?? 0)) - 100) < 1e-9);
});

test('antecipação sem lastro: camada de valor zero, e não camada ausente', () => {
  // Venda 100% à vista: não há carteira para ceder.
  const avista: FluxoConfig = {
    ...CONFIG,
    linhasReceita: [{
      ...CONFIG.linhasReceita![0],
      fluxo_pagamento: { componentes: [{ tipo: 'imediato', participacaoPct: 100, descontoPct: 0 }] },
    }],
  } as FluxoConfig;
  const ops = [DIVIDA, ANTECIPACAO];
  const calc = calcularFluxo({ ...avista, operacoesFunding: ops });
  const rl = receitaLiquidaComCorretagemMensal(calc.receitaMensal, calc.linhasCusto, avista.linhasCusto);
  const resultadoFinal = calc.fluxoAcumulado[calc.fluxoAcumulado.length - 1] ?? 0;
  const funding = fundingDoEstudo(
    ops, calc.fluxoMensal, rl, resultadoFinal, mesRepasse(CRONO), 12,
    { custosRaw: avista.linhasCusto, linhasCusto: calc.linhasCusto, cronograma: CRONO, recebimentoPorSafraMensal: calc.recebimentoPorSafraMensal },
  );
  const d = dadosDaEstrutura({ calc, funding, operacoes: ops });
  const camada = d.camadas.find((c) => c.tipo === 'antecipacao_recebiveis');
  assert.ok(camada, 'a antecipação sem lastro sumiu das camadas');
  assert.equal(camada!.valor, 0);
  assert.equal(camada!.pct, 0);
});

test('sem exposição e sem funding, nenhuma camada com valor, e a dívida sobre o capital não existe', () => {
  // Fluxo só positivo: o projeto nunca fica no vermelho.
  const calc = { custoMensal: [0, 0, 0], fluxoMensal: [100, 200, 300] };
  const d = dadosDaEstrutura({ calc, funding: null, operacoes: [] });
  assert.equal(d.kpis.dividaSobreCapitalPct, null, 'sem capital não há percentual: a tela mostra "—", nunca 0%');
  assert.deepEqual(d.camadas.map((c) => [c.tipo, c.valor, c.pct]), [['incorporador', 0, null]]);
  assert.equal(d.totais[3].valor.texto, valorEmReais(0).texto);
});

test('empate de antecipações: camadas, incorporador e totais saem da MESMA simulação, a do funding', () => {
  // Duas antecipações no mesmo mês e com a mesma `ordem`, recebidas fora da
  // ordem de `id`: a sequência desempata por `id`, o funding pela posição.
  // Cessão no mês 6, antes do pico, com taxas diferentes: a ordem muda o pico.
  const a1 = { ...ANTECIPACAO, id: 31, ordem: 1, inicio_mes: 6, pct_carteira_cedida: 60, taxa_anual: 10 } as OperacaoFunding;
  const a2 = { ...ANTECIPACAO, id: 32, ordem: 1, inicio_mes: 6, pct_carteira_cedida: 30, taxa_anual: 40 } as OperacaoFunding;
  const ops = [a2, a1];
  const s = montar(ops);
  const d = dadosDaEstrutura({ calc: s.calc, funding: s.funding, operacoes: ops });
  const real = indicadoresEstrutura(s.calc, s.funding);
  // A fixture exercita o empate de verdade: as duas simulações divergem.
  assert.notEqual(s.sequencia.passos.at(-1)!.depois.exposicaoMaxima, real.exposicaoMaxima, 'a fixture não produz o empate');
  const inc = d.camadas.find((c) => c.tipo === 'incorporador')!;
  assert.equal(inc.valor, Math.abs(real.exposicaoMaxima));
  assert.deepEqual(d.totais[3].valor, valorEmReais(Math.abs(real.exposicaoMaxima)));
  assert.ok(Math.abs(somaDe(d.camadas.map((c) => c.pct ?? 0)) - 100) < 1e-9);
});

// ── Geometria da torre ──────────────────────────────────────────────────

const perto = (a: number, b: number) => Math.abs(a - b) < 1e-9;

test('altura: proporcional quando todas as camadas passam do piso', () => {
  const h = alturasDasCamadas([1, 2, 3], 360, 28);
  assert.ok(perto(h[0], 60) && perto(h[1], 120) && perto(h[2], 180), JSON.stringify(h));
});

test('altura: o piso só se aplica abaixo do limiar, e o resto segue proporcional', () => {
  // Uma camada de 0,5% ao lado de outras grandes.
  const valores = [0.5, 30, 69.5];
  const h = alturasDasCamadas(valores, ALTURA_TORRE, ALTURA_MINIMA_CAMADA);
  assert.equal(h[0], ALTURA_MINIMA_CAMADA, 'a pequena vai para o piso');
  assert.ok(h[1] > ALTURA_MINIMA_CAMADA && h[2] > ALTURA_MINIMA_CAMADA, 'as grandes NÃO vão para o piso');
  assert.ok(perto(h[2] / h[1], 69.5 / 30), 'entre as grandes a proporção é a verdadeira');
  assert.ok(perto(somaDe(h), ALTURA_TORRE), 'a torre mantém a altura');
  // Camada exatamente no limiar não é "promovida": fica no próprio valor.
  const limiar = alturasDasCamadas([28, 332], 360, 28);
  assert.ok(perto(limiar[0], 28) && perto(limiar[1], 332));
});

test('altura: com camadas demais para o piso, a torre cresce em vez de esmagar', () => {
  const h = alturasDasCamadas(new Array(15).fill(1), 360, 28);
  assert.ok(h.every((x) => perto(x, 28)));
  assert.equal(alturasDasCamadas([], 360, 28).length, 0);
});

test('nome acessível: nome, nível, valor exato em 2 casas e o percentual', () => {
  const nome = nomeAcessivelCamada({ nome: 'Crédito', nivel: 'dívida', valor: 123_456_789.5, pct: 12.34 });
  assert.equal(nome.replace(/ /g, ' '), 'Crédito, dívida, R$ 123.456.789,50, 12,3% do total das camadas');
});

// ── Pureza e fiação na fonte ────────────────────────────────────────────

const fonte = (f: string) => readFileSync(new URL(`./${f}`, import.meta.url), 'utf8');
/** Import de VALOR (não `import type`) de um módulo. */
const importaValorDe = (texto: string, modulo: string) =>
  new RegExp(`^import\\s+(?!type\\b)[^;]*from\\s+['"]\\./${modulo}['"]`, 'm').test(texto);

test('o componente e os módulos da aba não simulam: sem funding do estudo, sem motor de fluxo', () => {
  for (const f of ['grafico-stack-capital.ts', 'stack-capital-desenho.ts', 'funding-estrutura-dados.ts']) {
    const t = fonte(f);
    assert.equal(t.includes('fundingDoEstudo('), false, `${f} chama fundingDoEstudo`);
    assert.equal(t.includes('calcularFluxo('), false, `${f} calcula o fluxo`);
    assert.equal(importaValorDe(t, 'funding-motor\\.js'), false, `${f} importa valor de funding-motor`);
    assert.equal(importaValorDe(t, 'fluxo-caixa-motor\\.js'), false, `${f} importa valor de fluxo-caixa-motor`);
  }
});

test('as abas Operações e Estrutura de capital leem os mesmos dados, da simulação que a tela já fez', () => {
  const t = fonte('tela-funding.ts');
  // Os dados saem de UMA chamada a `dadosDaEstrutura`, sobre o funding que
  // `_recalcular` já calculou; os KPIs, os totais e a torre leem o mesmo objeto.
  const de = t.indexOf('private _dadosDaEstrutura(');
  assert.notEqual(de, -1, 'a página não tem o ponto único dos dados da estrutura');
  const dados = t.slice(de, t.indexOf('\n  render() {', de));
  assert.ok(dados.includes('funding: this.funding'), 'os dados não leem o funding do @state');
  assert.equal(/fundingDoEstudo\(|sequenciaDeEstrutura\(|calcularFluxo\(/.test(dados), false, 'uma das abas simula por conta própria');
  assert.ok(dados.includes('<viab-grafico-stack-capital .camadas=${d.camadas}>'), 'a torre não recebe as camadas');
  assert.ok(dados.includes('this._renderKpis(d)') && dados.includes('this._renderEstrutura(d)'), 'KPIs e estrutura não leem o mesmo objeto');
  const render = t.slice(t.indexOf('\n  render() {'));
  assert.equal(render.split('this._dadosDaEstrutura()').length - 1, 1, 'os dados da estrutura são calculados mais de uma vez por desenho');
});
