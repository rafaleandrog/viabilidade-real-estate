// #592 — a tabela mensal do Fluxo de Caixa fecha em DUAS seções: primeiro o
// `Fluxo de Caixa Livre` (sem nenhuma linha de funding), depois as duas pontas
// do funding, e só então o `Fluxo de Caixa`. É a estrutura da planilha do
// autor: `Caixa Livre` → fluxos de funding → `Caixa`.
//
// ⚠️ O QUE ESTE ARQUIVO MEDE, E ONDE ELE ANCORA.
// A afirmação central da issue (O4) é uma IDENTIDADE — `Fluxo de Caixa =
// Fluxo de Caixa Livre + entradas − saídas` —, e ela é aferida sobre as linhas
// que a tabela e o relatório realmente publicam, não sobre as séries do motor.
// A diferença importa: as séries do motor sempre fecharam; o que a issue muda
// é quais delas viram linha e em que ordem. Um teste contra o motor passaria
// mesmo com a tabela montando a ordem errada.
//
// A ancoragem na TELA usa `strings`/`values` do `TemplateResult` (mesmo idioma
// de `frontend/nav-avancado.test.ts`, que explica por que isso roda sem DOM):
// os rótulos são argumentos de `linhaTabela`/`linhaResultado`, então ficam nos
// `values`, e a ORDEM deles no template é a ordem visual das linhas.
//
// O que este arquivo NÃO alcança é a cor e a geometria — isso é
// `frontend/render/casos/tabela-fluxo-funding.ts`, em Chromium.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { calcularFluxo, tirFluxo, type FluxoConfig, type FluxoCalc } from './fluxo-caixa-motor.js';
import { fundingDoEstudo, type OperacaoFunding, type FundingNoFluxo } from './funding-motor.js';
import { nothing } from 'lit';
import { tabelaFluxo, chavesColapso, kpisFluxo, avisoSaldoEmAberto, fluxoCalcAposFunding } from './fluxo-tabela.js';
import { linhasFluxo, celulaFx } from './exportar.js';
import { fmtR$Kpi } from './viab-format.js';

const CRONO = [
  { evento: 'planejamento', inicio_mes: 0, duracao_meses: 6 },
  { evento: 'pre_lancamento', inicio_mes: 6, duracao_meses: 6 },
  { evento: 'lancamento', inicio_mes: 12, duracao_meses: 1 },
  { evento: 'obra', inicio_mes: 17, duracao_meses: 24 },
  { evento: 'pos_obra', inicio_mes: 41, duracao_meses: 12 },
];

/** Incorporação: torre com tipologias e RET ativo. */
const INCORPORACAO: FluxoConfig = {
  dataInicio: 'jan/2027', taxaDescontoAa: 12, cronograma: CRONO,
  jurosTabelaAaEstudo: 0,
  ret: { ativo: true, pct: 4 },
  linhasReceita: [{
    id: 1, nome: 'Torre A', fase_label: 'lancamento',
    tipologias: [{ id: 11, nome: 'Dois quartos', quantidade: 80, area_privativa_m2: 62, preco_m2: 11_000 }],
    absorcao: { modo: 'linear' },
    fluxo_pagamento: {
      entrada: [{ pct: 20, parcelas: 3, descontoPct: 0 }],
      parcelas: [{ pct: 50, parcelas: 24, periodicidade: 'mensal' }],
      repasse: [{ pct: 30, mesesAposObra: 3 }],
    },
  }],
  linhasCusto: [
    { id: 1, grupo: 'terreno', categoria: 'Preço', orcamento_valor: 9_000_000, orcamento_unidade: 'rs', inicio_mes: 0, duracao_meses: 1 },
    { id: 2, grupo: 'obra', categoria: 'Construção', orcamento_valor: 28_000_000, orcamento_unidade: 'rs', inicio_mes: 17, duracao_meses: 24 },
    { id: 3, grupo: 'indireto', categoria: 'Projetos', orcamento_valor: 1_400_000, orcamento_unidade: 'rs', inicio_mes: 0, duracao_meses: 12 },
    { id: 5, grupo: 'financeiro', categoria: 'Taxas bancárias', orcamento_valor: 100_000, orcamento_unidade: 'rs', inicio_mes: 0, duracao_meses: 12 },
  ],
  areaTerreno: 4_800,
};

/** Loteamento: lotes e infraestrutura — critério 10 (paridade entre padrões). */
const LOTEAMENTO: FluxoConfig = {
  dataInicio: 'jan/2027', taxaDescontoAa: 12, cronograma: CRONO,
  jurosTabelaAaEstudo: 0,
  ret: { ativo: true, pct: 4 },
  linhasReceita: [{
    id: 1, nome: 'Quadra A', fase_label: 'Lotes',
    tipologias: [{ id: 21, nome: 'Lote padrão', quantidade: 120, area_privativa_m2: 250, preco_m2: 900 }],
    absorcao: { modo: 'linear' },
    fluxo_pagamento: {
      entrada: [{ pct: 20, parcelas: 3, descontoPct: 0 }],
      parcelas: [{ pct: 80, parcelas: 36, periodicidade: 'mensal' }],
    },
  }],
  linhasCusto: [
    { id: 1, grupo: 'terreno', categoria: 'Gleba', orcamento_valor: 4_000_000, orcamento_unidade: 'rs', inicio_mes: 0, duracao_meses: 1 },
    { id: 2, grupo: 'obra', categoria: 'Infraestrutura', orcamento_valor: 9_000_000, orcamento_unidade: 'rs', inicio_mes: 17, duracao_meses: 24 },
    { id: 5, grupo: 'financeiro', categoria: 'Taxas bancárias', orcamento_valor: 80_000, orcamento_unidade: 'rs', inicio_mes: 0, duracao_meses: 12 },
  ],
  areaTerreno: 60_000,
};

/**
 * AS TRÊS NATUREZAS numa fixture só — exigência literal do critério 3. Cada
 * uma exercita um caminho diferente do motor de funding: o financiamento à
 * produção é DIRIGIDO ao caixa (libera conforme exposição e amortiza com o
 * disponível), enquanto dívida e equity são CEGAS ao caixa.
 */
const TRES_OPERACOES: OperacaoFunding[] = [
  {
    tipo: 'financiamento_producao', nome: 'Banco X', valor: 0, inicio_mes: 0,
    taxa_anual: 12, exposicao_minima: 5, percentual_financiavel: 80, custo_linha_ids: [2],
    amortizar_com_caixa_disponivel: true,
  },
  {
    tipo: 'divida', nome: 'Capital de giro', valor: 5_000_000, inicio_mes: 0,
    taxa_anual: 14, periodo_amortizacao_meses: 36, periodo_carencia_meses: 6,
  },
  {
    // `pct_retorno` NÃO é decoração: sem ele o retorno do equity é 0% e a
    // operação não produz linha de SAÍDA nenhuma — a fixture teria as três
    // naturezas só na ponta das entradas, e a identidade fecharia sobre uma
    // série zerada justamente na natureza que o autor mais quer ver.
    tipo: 'equity', nome: 'Investidor', valor: 8_000_000, inicio_mes: 2,
    modo_retorno: 'resultado_final', pct_retorno: 20,
  },
];

function comFunding(cfg: FluxoConfig): { c: FluxoCalc; funding: FundingNoFluxo } {
  // ⚠️ `operacoesFunding` no config NÃO é decoração (#446): é ele que estica o
  // horizonte até a quitação das operações. Sem ele a série é cortada e o
  // saldo final sai truncado, sem erro em lugar nenhum — e a identidade seria
  // medida sobre um fluxo que termina no meio da amortização.
  const c = calcularFluxo({ ...cfg, operacoesFunding: TRES_OPERACOES });
  // `resultadoFinal` real (não 0): é a base do retorno do equity no modo
  // `resultado_final`. Com 0, aquela ponta some e a fixture mente por omissão.
  //
  // ⚠️ E ele é o ENDPOINT DO ACUMULADO, não a soma crua dos mensais — porque é
  // isso que a produção passa (`tela-fluxo-ver.ts` e `tela-cenarios.ts`, as
  // duas: `calc.fluxoAcumulado[calc.fluxoAcumulado.length - 1] ?? 0`). Os dois
  // números divergem quando o arredondamento por centavo acumulado difere da
  // soma em ponto flutuante, e aí o retorno do equity nasce de uma base
  // ARTIFICIAL — a identidade continuaria fechando internamente, sobre um
  // número que nenhuma tela produz. Achado P2 do App de revisão.
  const resultadoFinal = c.fluxoAcumulado[c.fluxoAcumulado.length - 1] ?? 0;
  const fundingCalc = fundingDoEstudo(
    TRES_OPERACOES, c.fluxoMensal, c.receitaMensal, resultadoFinal, 42, cfg.taxaDescontoAa,
    { custosRaw: c.linhasCusto, linhasCusto: c.linhasCusto, cronograma: cfg.cronograma },
  );
  assert.ok(fundingCalc, 'a fixture precisa produzir funding, senão nada aqui prova nada');
  return { c, funding: fundingCalc!.noFluxo };
}

/**
 * Todos os valores de string de um `TemplateResult`, em ordem de template —
 * é onde os rótulos de linha caem, porque `linhaTabela`/`linhaResultado` os
 * recebem como argumento. Recursivo: a tabela é uma árvore de templates
 * aninhados (blocos condicionais e `.map`).
 */
function textosDoTemplate(no: unknown, saida: string[] = []): string[] {
  if (typeof no === 'string') { saida.push(no); return saida; }
  if (Array.isArray(no)) { for (const x of no) textosDoTemplate(x, saida); return saida; }
  const tr = no as { strings?: readonly string[]; values?: readonly unknown[] };
  if (tr && Array.isArray(tr.values)) for (const v of tr.values) textosDoTemplate(v, saida);
  return saida;
}

/** Índice do rótulo exato dentro dos textos do template; −1 se não aparece. */
function ondeNaTela(c: FluxoCalc, funding: FundingNoFluxo | null, rotulo: string): number {
  const textos = textosDoTemplate(tabelaFluxo(c, 'jan/2027', {}, () => {}, funding));
  return textos.indexOf(rotulo);
}

const PADROES: [string, FluxoConfig][] = [
  ['Incorporação', INCORPORACAO],
  ['Loteamento', LOTEAMENTO],
];

for (const [padrao, cfg] of PADROES) {
  // ───────────────────────────────────────────────────────────────────────
  // Critério 3 / O4 — A IDENTIDADE. É o que segura o PR.
  // ───────────────────────────────────────────────────────────────────────
  test(`#592 (${padrao}) identidade O4: Fluxo de Caixa = Livre + entradas − saídas, mês a mês e no total`, () => {
    const { c, funding } = comFunding(cfg);
    const linhas = linhasFluxo(c, funding);
    const nome = (n: string) => linhas.find((l) => l.nome === n)!;

    // A fixture precisa exercitar as três naturezas de verdade, senão a
    // identidade fecha sobre séries zeradas e o teste não mede nada.
    assert.ok(funding.financiamentoProducao.length > 0, 'financiamento à produção precisa liberar');
    assert.ok(funding.entradas.some((v) => Math.abs(v) > 0.005), 'tem que haver entrada');
    assert.ok(funding.saidas.some((v) => Math.abs(v) > 0.005), 'tem que haver saída');
    assert.equal(funding.linhasEntrada.length, 3, 'as TRÊS naturezas abrem linha de entrada');
    assert.equal(funding.linhasSaida.length, 3, 'as TRÊS naturezas abrem linha de saída');

    const livre = nome('Fluxo de Caixa Livre Mensal');
    const entradas = nome('Funding — Capital (entradas)');
    const saidas = nome('Funding — Serviço (saídas)');
    const caixa = nome('Fluxo de Caixa Mensal (depois do funding)');

    let piorMes = 0;
    for (let m = 0; m < c.prazo; m++) {
      const resto = Math.abs((livre.mensal[m] + entradas.mensal[m] - saidas.mensal[m]) - caixa.mensal[m]);
      piorMes = Math.max(piorMes, resto);
      assert.ok(resto <= 0.01, `identidade quebrou no mês ${m}: resíduo R$ ${resto.toFixed(4)}`);
    }
    // A folga tem que ser de ARREDONDAMENTO, não de conta: o motor faz
    // `round2` por mês, então o resíduo mensal é zero ou um centavo perdido.
    assert.ok(piorMes <= 0.01, `pior resíduo mensal: R$ ${piorMes.toFixed(4)}`);

    // E no TOTAL. A tolerância cresce com o prazo porque cada mês pode perder
    // meio centavo no `round2` — declarada em função do prazo, não chutada.
    const restoTotal = Math.abs((livre.total + entradas.total - saidas.total) - caixa.total);
    assert.ok(restoTotal <= 0.005 * c.prazo + 0.01,
      `identidade no total: resíduo R$ ${restoTotal.toFixed(4)} em ${c.prazo} meses`);

    // ── O ACUMULADO, PERÍODO A PERÍODO — e não só nos dois totais terminais.
    //
    // ⚠️ Comparar apenas os endpoints deixa passar exatamente o defeito que
    // importa aqui: se uma célula INTERMEDIÁRIA do acumulado deixar de usar o
    // `round2` iterado e a última continuar certa, a asserção terminal passa —
    // ainda mais com uma tolerância grande o bastante para absorver o
    // arredondamento por período. E a identidade mensal acima não cobre isto,
    // porque ela olha só as linhas NÃO acumuladas. Achado P2 do App de revisão.
    const acumulado = nome('Fluxo de Caixa Acumulado (depois do funding)');
    const livreAcum = nome('Fluxo de Caixa Livre Acumulado');

    // Reconstrói o saldo corrente com a MESMA regra do motor (`round2` a cada
    // passo, não soma crua) e confronta as duas linhas acumuladas inteiras.
    const round2 = (v: number) => Math.round(v * 100) / 100;
    const correndo = (serie: number[]): number[] => {
      const out: number[] = [];
      let acc = 0;
      for (const v of serie) { acc = round2(acc + v); out.push(acc); }
      return out;
    };
    const livreEsperado = correndo(livre.mensal);
    const caixaEsperado = correndo(caixa.mensal);
    for (let m = 0; m < c.prazo; m++) {
      assert.ok(Math.abs(livreAcum.mensal[m] - livreEsperado[m]) <= 0.01,
        `Livre Acumulado divergiu do saldo corrente no mês ${m}`);
      assert.ok(Math.abs(acumulado.mensal[m] - caixaEsperado[m]) <= 0.01,
        `Fluxo de Caixa Acumulado divergiu do saldo corrente no mês ${m}`);
      // E a identidade vale no acumulado também, período a período.
      const entAte = entradas.mensal.slice(0, m + 1).reduce((s, v) => s + v, 0);
      const saiAte = saidas.mensal.slice(0, m + 1).reduce((s, v) => s + v, 0);
      assert.ok(Math.abs((livreAcum.mensal[m] + entAte - saiAte) - acumulado.mensal[m]) <= 0.01,
        `identidade no ACUMULADO quebrou no mês ${m}`);
    }

    // Só então os totais terminais, que é o que o rodapé publica.
    const restoAcum = Math.abs((livreAcum.total + entradas.total - saidas.total) - acumulado.total);
    assert.ok(restoAcum <= 0.005 * c.prazo + 0.01, `acumulado: resíduo R$ ${restoAcum.toFixed(4)}`);
  });

  // ───────────────────────────────────────────────────────────────────────
  // Critério 2 — nenhuma linha de funding antes do fecho do Livre
  // ───────────────────────────────────────────────────────────────────────
  test(`#592 (${padrao}) nenhuma linha de funding aparece antes do Fluxo de Caixa Livre`, () => {
    const { c, funding } = comFunding(cfg);
    const linhas = linhasFluxo(c, funding);
    const ordem = linhas.map((l) => l.nome);
    const i = (n: string) => ordem.indexOf(n);

    assert.ok(i('Fluxo de Caixa Livre Mensal') > i('Custo Total'), 'o Livre fecha depois dos custos');
    assert.ok(i('Funding — Capital (entradas)') > i('Fluxo de Caixa Livre Acumulado'),
      'as entradas de funding vêm DEPOIS do fecho do Livre');
    assert.ok(i('Funding — Serviço (saídas)') > i('Funding — Capital (entradas)'));
    assert.ok(i('Fluxo de Caixa Mensal (depois do funding)') > i('Funding — Serviço (saídas)'),
      'o Fluxo de Caixa fecha DEPOIS das duas pontas do funding');

    // `Custos Financeiros` volta a valer só o que o usuário classificou ali.
    const financeiro = linhas.find((l) => l.nome === 'Custos Financeiros')!;
    const doUsuario = c.linhasCusto.filter((x) => x.grupo === 'financeiro');
    assert.ok(doUsuario.length > 0, 'a fixture tem linha própria de custo financeiro');
    for (let m = 0; m < c.prazo; m++) {
      const soma = doUsuario.reduce((s, x) => s + x.mensal[m], 0);
      assert.ok(Math.abs(soma - financeiro.mensal[m]) <= 0.01,
        `Custos Financeiros carregou algo que não é do usuário no mês ${m}`);
    }

    // E o Custo Total é o custo do projeto, sem o serviço da dívida.
    assert.deepEqual(linhas.find((l) => l.nome === 'Custo Total')!.mensal, c.custoMensal);
  });

  // ───────────────────────────────────────────────────────────────────────
  // Critério 6 — tela e exportação publicam as MESMAS linhas, na mesma ordem
  // ───────────────────────────────────────────────────────────────────────
  test(`#592 (${padrao}) tela e exportação publicam as mesmas seções de fecho, na mesma ordem`, () => {
    const { c, funding } = comFunding(cfg);
    const ROTULOS = [
      'Fluxo de Caixa Livre Mensal',
      'Fluxo de Caixa Livre Acumulado',
      'Funding — Capital (entradas)',
      'Funding — Serviço (saídas)',
      'Fluxo de Caixa Mensal',
      'Fluxo de Caixa Acumulado',
    ];

    // Lado da TELA: posição de cada rótulo dentro do template real.
    const naTela = ROTULOS.map((r) => ondeNaTela(c, funding, r));
    assert.notEqual(ondeNaTela(c, funding, '(depois do funding)'), -1, 'a última linha da tela não diz que é depois do funding');
    naTela.forEach((pos, k) => assert.notEqual(pos, -1, `a TELA não publica "${ROTULOS[k]}"`));
    for (let k = 1; k < naTela.length; k++) {
      assert.ok(naTela[k] > naTela[k - 1],
        `na tela, "${ROTULOS[k]}" tem que vir depois de "${ROTULOS[k - 1]}"`);
    }

    // Lado da EXPORTAÇÃO: mesma sequência, sobre `linhasFluxo`.
    const ordemExport = linhasFluxo(c, funding).map((l) => l.nome);
    // Na tela o "(depois do funding)" é a segunda linha da célula; no arquivo, parte do nome.
    const naExportacao = ROTULOS.map((r) => ordemExport.indexOf(/^Fluxo de Caixa (Mensal|Acumulado)$/.test(r) ? `${r} (depois do funding)` : r));
    naExportacao.forEach((pos, k) => assert.notEqual(pos, -1, `a EXPORTAÇÃO não publica "${ROTULOS[k]}"`));
    for (let k = 1; k < naExportacao.length; k++) {
      assert.ok(naExportacao[k] > naExportacao[k - 1],
        `na exportação, "${ROTULOS[k]}" tem que vir depois de "${ROTULOS[k - 1]}"`);
    }
  });

  // ───────────────────────────────────────────────────────────────────────
  // Critério 5 / O6 — os indicadores continuam DESALAVANCADOS
  // ───────────────────────────────────────────────────────────────────────
  test(`#592 (${padrao}) O6: o Livre carrega o VPL desalavancado e os KPIs não se mexem`, () => {
    const { c, funding } = comFunding(cfg);
    const linhas = linhasFluxo(c, funding);
    const nome = (n: string) => linhas.find((l) => l.nome === n)!;

    // A fixture tem de ter efeito de funding no VPL, senão as duas asserções
    // abaixo seriam a mesma e o teste não distinguiria nada.
    assert.ok(Math.abs(funding.vplLiquido) > 0.01, 'o funding precisa mexer no VPL');

    assert.equal(nome('Fluxo de Caixa Livre Mensal').vpl, c.vpl);
    assert.equal(nome('Fluxo de Caixa Livre Acumulado').vpl, c.vpl);
    // Ao centavo, não por igualdade exata de float: a linha publica o VPL
    // alavancado arredondado a 2 casas, e a soma crua difere no último bit
    // (alteração autorizada pelo dono na #983).
    const aoCentavo = (a: number | undefined, b: number, rotulo: string) =>
      assert.ok(a !== undefined && Math.abs(a - b) < 0.005, `${rotulo}: ${a} ≠ ${b} ao centavo`);
    aoCentavo(nome('Fluxo de Caixa Mensal (depois do funding)').vpl, c.vpl + funding.vplLiquido, 'Fluxo de Caixa Mensal');
    aoCentavo(nome('Fluxo de Caixa Acumulado (depois do funding)').vpl, c.vpl + funding.vplLiquido, 'Fluxo de Caixa Acumulado');

    // `FluxoCalc` do motor não é tocado pelo funding: TIR, VPL e Payback dele
    // são os desalavancados por §8.1 (os da faixa e do Resumo). Os cards da
    // sub-aba Fluxo de Caixa leem a última linha — ver os testes do fim.
    //
    // ⚠️ A comparação é contra um `calcularFluxo(cfg)` SEM `operacoesFunding` —
    // e a distinção não é cosmética. Comparar contra `{ ...cfg,
    // operacoesFunding }` seria refazer o MESMO cálculo de `c`, e as três
    // igualdades abaixo virariam tautologias incapazes de detectar metadado de
    // funding vazando para VPL/TIR/Payback. Achado P2 do App de revisão.
    //
    // `operacoesFunding` pode legitimamente mudar UMA coisa: o `prazo` (é o
    // horizonte, #446). Nesta fixture as operações quitam dentro do horizonte
    // operacional, então os prazos coincidem — e aí qualquer diferença nos
    // indicadores seria vazamento. A asserção de prazo é o que mantém a
    // comparação honesta: se um dia divergir, ela falha e obriga a rever o
    // teste em vez de deixá-lo comparar maçã com laranja.
    const semOperacoes = calcularFluxo(cfg);
    assert.equal(semOperacoes.prazo, c.prazo,
      'nesta fixture as operações quitam dentro do horizonte — se isso mudar, a comparação abaixo perde o sentido');
    assert.equal(semOperacoes.vpl, c.vpl, 'VPL do motor não depende de funding');
    assert.equal(semOperacoes.tir, c.tir, 'TIR do motor não depende de funding');
    assert.equal(semOperacoes.paybackMes, c.paybackMes, 'Payback do motor não depende de funding');
    const textosKpi = textosDoTemplate(kpisFluxo(c));
    assert.ok(textosKpi.length > 0, 'kpisFluxo tem que produzir conteúdo');
  });
}

// ─────────────────────────────────────────────────────────────────────────
// Critério 4 / O5 — estudo SEM funding renderiza como antes
// ─────────────────────────────────────────────────────────────────────────

test('#592 (O5) sem funding: uma seção de fecho só, com os rótulos e o VPL de sempre', () => {
  const c = calcularFluxo(INCORPORACAO);
  const linhas = linhasFluxo(c, null);
  const nomes = linhas.map((l) => l.nome);

  // Decisão declarada do O5: seção única, rotulada `Fluxo de Caixa`. Sem
  // funding, Livre e Fluxo de Caixa são o MESMO número — publicar as duas
  // seria a mesma linha duas vezes.
  assert.ok(nomes.includes('Fluxo de Caixa Mensal'));
  assert.ok(nomes.includes('Fluxo de Caixa Acumulado'));
  assert.equal(nomes.find((n) => n.startsWith('Fluxo de Caixa Livre')), undefined,
    'sem funding não existe seção Livre separada');
  assert.equal(nomes.find((n) => n.startsWith('Funding —')), undefined,
    'sem funding não existe bloco de funding');

  // Os números do fecho são os desalavancados, como sempre foram.
  const mensal = linhas.find((l) => l.nome === 'Fluxo de Caixa Mensal')!;
  assert.deepEqual(mensal.mensal, c.fluxoMensal);
  assert.equal(mensal.vpl, c.vpl);

  // E na TELA idem: o rótulo do Livre não aparece.
  assert.equal(ondeNaTela(c, null, 'Fluxo de Caixa Livre Mensal'), -1);
  assert.notEqual(ondeNaTela(c, null, 'Fluxo de Caixa Mensal'), -1);
});

// ─────────────────────────────────────────────────────────────────────────
// O2 — a chave de colapso é PRESERVADA, e a nova entrou junto
// ─────────────────────────────────────────────────────────────────────────

test('#592 (O2) "recolher/expandir tudo" alcança os dois blocos de funding', () => {
  const { c, funding } = comFunding(INCORPORACAO);
  const chaves = chavesColapso(c, funding);
  assert.ok(chaves.includes('funding-capital'), 'a chave existente é preservada — só mudou de lugar');
  assert.ok(chaves.includes('funding-servico'), 'o bloco novo de saídas também colapsa');
});

// ─────────────────────────────────────────────────────────────────────────
// KPIs da página Fluxo de Caixa leem a ÚLTIMA linha (depois do funding)
// ─────────────────────────────────────────────────────────────────────────
// Pedido do dono: os cards do Fluxo de Caixa mostram o que aparece na última
// linha da tabela — o Fluxo de Caixa depois das despesas financeiras e do
// funding —, não o Fluxo de Caixa Livre. `fluxoCalcAposFunding` é quem troca a série.

for (const [padrao, cfg] of PADROES) {
  test(`KPIs após funding (${padrao}): Resultado e VPL são os da última linha da tabela`, () => {
    const { c, funding } = comFunding(cfg);
    const linhas = linhasFluxo(c, funding);
    const ultima = linhas.find((l) => l.nome === 'Fluxo de Caixa Acumulado (depois do funding)')!;
    const final = fluxoCalcAposFunding(c, funding, cfg.dataInicio ?? null);

    assert.ok(Math.abs(funding.vplLiquido) > 0.01, 'o funding precisa mexer no VPL');
    assert.equal(final.fluxoAcumulado[final.fluxoAcumulado.length - 1], funding.fluxoAcumulado[funding.fluxoAcumulado.length - 1]);
    assert.notEqual(final.fluxoAcumulado.at(-1), c.fluxoAcumulado.at(-1), 'o resultado tem de ser o da última linha, não o do Livre');
    assert.equal(final.vpl, ultima.vpl, 'VPL do card = coluna VPL da última linha');
    assert.equal(final.tir, tirFluxo(funding.fluxoMensal));
    // Mesma regra do motor sobre a série final.
    const menor = Math.min(...funding.fluxoAcumulado);
    assert.equal(final.exposicaoMaxima, menor < 0 ? menor : 0);
    // O que não depende do funding não muda, e a entrada não é mutada.
    assert.equal(final.receitaBruta, c.receitaBruta);
    assert.equal(final.vgvVendavel, c.vgvVendavel);
    assert.notEqual(c.vpl, final.vpl);

    // Cada número que o funding muda diz isso no próprio rótulo, e só ele; o valor é o do caixa final.
    const textos = textosDoTemplate(kpisFluxo(final, true));
    for (const rotulo of ['Resultado depois do funding', 'Exposição depois do funding', 'VPL depois do funding', 'Payback depois do funding']) {
      assert.ok(textos.includes(rotulo), `falta o cartão "${rotulo}"`);
    }
    assert.equal(textos.filter((t) => t.includes('depois do funding')).length, 4);
    assert.ok(textos.includes(fmtR$Kpi(final.fluxoAcumulado.at(-1)!)), 'o Resultado não é o da última linha');
    assert.ok(textos.includes(fmtR$Kpi(final.vpl)), 'o VPL não é o da última linha');
    assert.ok(textos.includes(fmtR$Kpi(Math.abs(final.exposicaoMaxima))), 'a exposição não é a do caixa final');
    // Na faixa do estudo a exposição não tem cor; aqui também não.
    const cartoes = (kpisFluxo(final, true).values.at(-1) as { values: unknown[] }[]).map((k) => k.values);
    assert.equal(cartoes.find((v) => v[0] === 'exposicao')![3], '', 'a exposição saiu colorida, e na faixa ela não é');
    assert.equal(cartoes.find((v) => v[0] === 'vpl')![3], final.vpl > 0 ? 'sucesso' : 'erro');
  });
}

test('KPIs após funding: sem funding devolve o próprio cálculo, e nenhum rótulo promete funding', () => {
  const c = calcularFluxo(INCORPORACAO);
  assert.equal(fluxoCalcAposFunding(c, null, 'jan/2027'), c);
  const textos = textosDoTemplate(kpisFluxo(c));
  assert.ok(textos.includes('VPL') && textos.includes('Payback'));
  // Sem funding, os dois seriam os mesmos números da faixa do estudo.
  assert.ok(!textos.some((t) => /Resultado|Exposição/.test(t)));
  assert.ok(!textos.some((t) => t.includes('funding')));
});

test('saldo devedor em aberto: aviso em reais inteiros, e nenhum quando arredonda a zero', () => {
  const aviso = textosDoTemplate(avisoSaldoEmAberto(1_500.5, 'o estudo', 'Resultado, VPL e Payback'));
  assert.ok(aviso.includes('R$\u00a01.501') && aviso.includes('Resultado, VPL e Payback'));
  for (const nada of [0, 0.3, -5, NaN]) assert.equal(avisoSaldoEmAberto(nada, 'o estudo', 'Resultado'), nothing, String(nada));
});

test('a página Fluxo de Caixa monta os KPIs pela última linha (fiação)', async () => {
  const { readFileSync } = await import('node:fs');
  const fonte = readFileSync(new URL('./tela-fluxo-ver.ts', import.meta.url), 'utf8');
  assert.match(fonte, /fluxoCalcAposFunding\(c, this\.funding,/);
  assert.match(fonte, /\$\{this\._kpis\(c\)\}\s*<div>\s*\$\{this\._renderControles\(\)\}/);
});

test('exportação da sub-aba Fluxo de Caixa: CSV e PDF publicam os mesmos KPIs da tela, após funding', async () => {
  const { csvFluxo, htmlFluxo } = await import('./exportar.js');
  const { c, funding } = comFunding(PADROES[0][1]);
  const final = fluxoCalcAposFunding(c, funding, 'jan/2027');
  const csv = csvFluxo({ id_legivel: 'X' }, c, 'jan/2027', funding, [], [], final);
  const vpl = csv.split('\n').find((l) => l.startsWith('VPL (depois do funding);'));
  assert.ok(vpl, 'o CSV não publica o VPL após funding');
  assert.ok(vpl!.endsWith(`;${celulaFx(final.vpl, { custo: false }, false)}`), vpl);
  // Sem os KPIs após funding, a exportação fica como antes.
  assert.ok(csvFluxo({ id_legivel: 'X' }, c, 'jan/2027', funding, [], []).split('\n').some((l) => l.startsWith('VPL;')));
  const html = htmlFluxo({ id_legivel: 'X' }, c, 'jan/2027', 'Meses', funding, [], [], '', final);
  assert.match(html, /VPL \(depois do funding\)/);
  // O saldo devedor em aberto acompanha os KPIs depois do funding, e só eles.
  assert.ok(!html.includes('Saldo devedor em aberto'));
  assert.match(htmlFluxo({ id_legivel: 'X' }, c, 'jan/2027', 'Meses', funding, [], [], '', final, 1_500.5), /Saldo devedor em aberto/);
  assert.match(csvFluxo({ id_legivel: 'X' }, c, 'jan/2027', funding, [], [], final, 1_500.5), /Saldo devedor em aberto;1\.501/);
  const fonte = (await import('node:fs')).readFileSync(new URL('./tela-fluxo-ver.ts', import.meta.url), 'utf8');
  assert.equal((fonte.match(/this\._kpisExportaveis\(\), saldoDevedorEmAberto\(this\.fundingCalc\)\)/g) ?? []).length, 2, 'CSV e PDF passam os KPIs da tela');
});

test('PDF da sub-aba Fluxo de Caixa: com KPIs após funding, os gráficos usam a mesma série e o mesmo payback', async () => {
  const { htmlFluxo } = await import('./exportar.js');
  const { c, funding } = comFunding(PADROES[0][1]);
  const final = fluxoCalcAposFunding(c, funding, 'jan/2027');
  const html = htmlFluxo({ id_legivel: 'X' }, c, 'jan/2027', 'Meses', funding, [], [], '', final);
  assert.match(html, /Fluxo de Caixa Acumulado \(depois do funding\)<\/h2>/);
  if (final.paybackData) assert.ok(html.includes(`Payback ${final.paybackData}`), 'o marco do gráfico é o payback dos cards');
  if (c.paybackData && c.paybackData !== final.paybackData) {
    assert.ok(!html.includes(`>Payback ${c.paybackData}<`), 'o gráfico ainda anota o payback do Livre');
  }
  // Sem KPIs após funding, o PDF fica como antes.
  assert.match(htmlFluxo({ id_legivel: 'X' }, c, 'jan/2027', 'Meses', funding, [], []), /Fluxo de Caixa Acumulado<\/h2>/);
});

test('PDF na visão Anual: o marco do payback após funding vai para a coluna do ano que contém o mês', async () => {
  const { paybackPorPeriodo } = await import('./fluxo-tabela.js');
  const { c, funding } = comFunding(PADROES[0][1]);
  const final = fluxoCalcAposFunding(c, funding, 'jan/2027');
  const periodos = [{ rotulo: '2027', inicio: 0, fim: 11 }, { rotulo: '2028', inicio: 12, fim: 23 }, { rotulo: '2029+', inicio: 24, fim: 10_000 }];
  const k = paybackPorPeriodo({ ...final, paybackMes: 14 }, periodos);
  assert.equal(k.paybackMes, 1);
  assert.equal(k.paybackData, final.paybackData, 'a data continua a do mês');
  assert.equal(paybackPorPeriodo(final, null), final, 'Mensal: intacto');
  assert.equal(paybackPorPeriodo({ ...final, paybackMes: null }, periodos).paybackMes, null);
  const fonte = (await import('node:fs')).readFileSync(new URL('./tela-fluxo-ver.ts', import.meta.url), 'utf8');
  assert.match(fonte, /return paybackPorPeriodo\(k, this\._periodos\(\)\);/);
});

test('PDF na visão Anual sem funding: o marco do payback do Livre também vai para a coluna do ano (fiação)', () => {
  const fonte = readFileSync(new URL('./tela-fluxo-ver.ts', import.meta.url), 'utf8');
  assert.match(fonte, /return periodos \? paybackPorPeriodo\(agregarFluxoPorPeriodos\(this\.calc, periodos\), periodos\) : this\.calc;/);
});

test('tabela de permuta física do Fluxo de Caixa rola de lado no celular (wrapper com overflow-x)', () => {
  const fonte = readFileSync(new URL('./fluxo-tabela.ts', import.meta.url), 'utf8');
  assert.match(fonte, /\.permuta-rolagem \{ overflow-x: auto; \}/);
  assert.match(fonte, /<div class="permuta-rolagem">\s*<table class="tabela-permuta">/);
});
