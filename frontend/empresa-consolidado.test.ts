// Consolidação por Empresa: a fixture é escrita à mão (os esperados são literais,
// não saem da função) e o caso de um estudo só usa o motor de verdade.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  consolidarEmpresa, type CalculoAvancado, type CalculoPreliminar, type EstudoDaEmpresa,
  type LinhaEstudo, type SeriesConsolidadas,
} from './empresa-consolidado.js';
import { fluxoAoVivo } from './indicadores-ao-vivo.js';
import { proformaAvancado } from './proforma-avancado.js';
import { areaPrivativaTotalLinhas, periodosAnuais } from './fluxo-shared.js';
import { agregarFluxoPorPeriodos } from './fluxo-caixa-motor.js';
import { respostasEstudoAvancado } from './fixtures/estudo-avancado-respostas.js';

type Item = Extract<EstudoDaEmpresa, { acesso: true }>;

const avancado = (
  estudo: Omit<Partial<LinhaEstudo>, 'id'> & { id: number }, receita: number[], custo: number[], aposFunding?: number[],
): Item => {
  const fluxo = receita.map((v, i) => Math.round((v - custo[i]) * 100) / 100);
  const soma = (xs: number[]) => xs.reduce((s, v) => s + v, 0);
  const calculo: CalculoAvancado = {
    nivel: 'avancado',
    proforma: { vgv: soma(receita), investimentoTotal: soma(custo), resultado: soma(fluxo) },
    calc: { receitaMensal: receita, custoMensal: custo, fluxoMensal: fluxo },
    funding: aposFunding ? { noFluxo: { fluxoMensal: aposFunding } } : null,
  };
  return { acesso: true, estudo: { nome: `Estudo ${estudo.id}`, status: 'aprovado', nivel_analise: 'avancado', ...estudo }, calculo };
};
const preliminar = (
  estudo: Omit<Partial<LinhaEstudo>, 'id'> & { id: number }, p: Partial<CalculoPreliminar['proforma']> = {},
): Item => ({
  acesso: true,
  estudo: { nome: `Estudo ${estudo.id}`, status: 'aprovado', nivel_analise: 'preliminar', ...estudo },
  calculo: { nivel: 'preliminar', proforma: { vgv: 1000.1, investimentoTotal: 700.05, resultado: 200.02, semProdutos: false, ...p } },
});

/** Um começa em nov/2027 e dura 4 meses; o outro, em jan/2028, e dura 3. O segundo vem primeiro na lista. */
const DOIS = (): Item[] => [
  avancado({ id: 2, data_inicio_projeto: 'jan/2028' }, [0, 50.5, 300], [120, 30.25, 0], [-20, 20.25, 190]),
  avancado({ id: 1, data_inicio_projeto: 'nov/2027' }, [0, 10.1, 40.2, 500], [100, 60, 20, 0]),
];

test('dois estudos com inícios diferentes: cada mês é a soma dos dois no mês certo', () => {
  const r = consolidarEmpresa(DOIS());
  assert.equal(r.dataInicio, 'nov/2027');
  assert.deepEqual(r.mensal.rotulos, ['nov/27', 'dez/27', 'jan/28', 'fev/28', 'mar/28']);
  assert.deepEqual(r.mensal.total, {
    receita: [0, 10.1, 40.2, 550.5, 300],
    custo: [100, 60, 140, 30.25, 0],
    fluxoLivre: [-100, -49.9, -99.8, 520.25, 300],
    fluxoAposFunding: [-100, -49.9, 0.2, 520.25, 190],
    acumulado: [-100, -149.9, -249.7, 270.55, 570.55],
    acumuladoAposFunding: [-100, -149.9, -149.7, 370.55, 560.55],
  });
  assert.deepEqual(r.mensal.porEstudo.map((e) => [e.id, e.nome, e.series.fluxoLivre, e.series.acumulado]), [
    [2, 'Estudo 2', [0, 0, -120, 20.25, 300], [0, 0, -120, -99.75, 200.25]],
    // Depois do fim do estudo o acumulado dele fica parado, não volta a zero.
    [1, 'Estudo 1', [-100, -49.9, 20.2, 500, 0], [-100, -149.9, -129.7, 370.3, 370.3]],
  ]);
  assert.deepEqual(r.estudosNoFluxo.map((e) => [e.id, e.inicio, e.fim]), [[2, 2, 4], [1, 0, 3]]);
});

test('a exposição é a do conjunto, com o mês, antes e depois do funding', () => {
  const { exposicaoMaxima, exposicaoMaximaAposFunding, ...totais } = consolidarEmpresa(DOIS()).totais;
  assert.deepEqual(totais, { vgv: 900.8, custo: 330.25, resultado: 570.55 });
  // Somar as exposições dos dois (−149,90 e −120,00) daria −269,90.
  assert.deepEqual(exposicaoMaxima, { valor: -249.7, mes: 2, data: 'jan/2028' });
  assert.deepEqual(exposicaoMaximaAposFunding, { valor: -149.9, mes: 1, data: 'dez/2027' });
  const semBuraco = consolidarEmpresa([avancado({ id: 1, data_inicio_projeto: 'jan/2027' }, [10], [1])]);
  assert.deepEqual(semBuraco.totais.exposicaoMaxima, { valor: 0, mes: null, data: null });
});

test('visão anual: ano-calendário, fluxos somados e acumulado do último mês', () => {
  const { anual } = consolidarEmpresa(DOIS());
  assert.deepEqual(anual.rotulos, ['2027', '2028']);
  assert.deepEqual(anual.total, {
    receita: [10.1, 890.7], custo: [160, 170.25],
    fluxoLivre: [-149.9, 720.45], fluxoAposFunding: [-149.9, 710.45],
    acumulado: [-149.9, 570.55], acumuladoAposFunding: [-149.9, 560.55],
  });
  assert.deepEqual(anual.porEstudo.map((e) => e.series.receita), [[0, 350.5], [10.1, 540.2]]);
});

const FLUXOS = ['receita', 'custo', 'fluxoLivre', 'fluxoAposFunding'] as const;
const ACUMULADOS = ['acumulado', 'acumuladoAposFunding'] as const;
const centavos = (xs: number[]) => Math.round(xs.reduce((s, v) => s + v, 0) * 100);

/** Um estudo do motor de verdade, como a tela da Empresa o entregará. */
function doMotor(id: number, dataInicio: string, comFunding: boolean) {
  const dados = respostasEstudoAvancado(comFunding);
  dados.parametros.data_inicio_projeto = dataInicio;
  const { livre, fundingCalc } = fluxoAoVivo(dados, dados.operacoesFunding.dados);
  const proforma = proformaAvancado(livre, areaPrivativaTotalLinhas(dados.receitas.dados));
  const estudo = { ...dados.estudo, id, status: 'aprovado', data_inicio_projeto: dataInicio };
  const item: Item = { acesso: true, estudo, calculo: { nivel: 'avancado', proforma, calc: livre, funding: fundingCalc } };
  return { item, livre, fundingCalc, proforma };
}

test('com o motor: a soma dos anos bate com a dos meses, e a soma por estudo com o total', () => {
  const r = consolidarEmpresa([
    doMotor(1, 'abr/2027', true).item, doMotor(2, 'set/2029', false).item, doMotor(3, 'dez/2026', true).item,
  ]);
  const porMes = (visao: typeof r.mensal, chave: keyof SeriesConsolidadas) => visao.rotulos.map((_, i) =>
    centavos(visao.porEstudo.map((e) => e.series[chave][i])));
  for (const chave of FLUXOS) {
    assert.ok(centavos(r.mensal.total[chave]) !== 0, `${chave}: a fixture precisa ter valor`);
    assert.equal(centavos(r.anual.total[chave]), centavos(r.mensal.total[chave]), chave);
  }
  for (const visao of [r.mensal, r.anual]) {
    for (const chave of [...FLUXOS, ...ACUMULADOS]) {
      assert.deepEqual(porMes(visao, chave), visao.total[chave].map((v) => Math.round(v * 100)), chave);
    }
  }
  for (const chave of ['vgv', 'custo', 'resultado'] as const) {
    assert.equal(Math.round(r.totais[chave] * 100), centavos(r.estudosNoFluxo.map((e) => e[chave])), chave);
  }
});

for (const comFunding of [true, false]) {
  test(`um estudo só, ${comFunding ? 'com' : 'sem'} funding: o consolidado é o fluxo do estudo, mês a mês`, () => {
    const { item, livre, fundingCalc, proforma } = doMotor(1, 'abr/2027', comFunding);
    assert.equal(fundingCalc !== null, comFunding);
    const r = consolidarEmpresa([item]);
    const depois = fundingCalc?.noFluxo ?? livre;
    // `+ 0` só desfaz o -0 do motor, que `deepEqual` estrito distingue de 0.
    const s = (xs: number[]) => xs.map((v) => v + 0);
    const doEstudo: SeriesConsolidadas = {
      receita: s(livre.receitaMensal), custo: s(livre.custoMensal), fluxoLivre: s(livre.fluxoMensal),
      fluxoAposFunding: s(depois.fluxoMensal), acumulado: s(livre.fluxoAcumulado), acumuladoAposFunding: s(depois.fluxoAcumulado),
    };
    assert.deepEqual(r.mensal.rotulos, livre.meses);
    assert.deepEqual(r.mensal.total, doEstudo);
    assert.deepEqual(r.mensal.porEstudo[0].series, doEstudo);
    assert.deepEqual(r.totais.exposicaoMaxima, {
      valor: livre.exposicaoMaxima, mes: livre.mesExposicaoMaxima, data: 'abr/2030',
    });
    assert.deepEqual([r.totais.vgv, r.totais.custo, r.totais.resultado],
      [proforma.vgv, proforma.investimentoTotal, proforma.resultado].map((v) => Math.round(v * 100) / 100));
    // A visão anual é a mesma da tela do Fluxo de Caixa.
    const ano = agregarFluxoPorPeriodos(livre, periodosAnuais('abr/2027', livre.prazo));
    assert.deepEqual(r.anual.rotulos, ano.meses);
    assert.deepEqual(r.anual.total.fluxoLivre.map((v) => Math.round(v * 100)), ano.fluxoMensal.map((v) => Math.round(v * 100)));
    assert.deepEqual(r.anual.total.acumulado, s(ano.fluxoAcumulado));
  });
}

test('Preliminar aprovado entra só nos totais', () => {
  const r = consolidarEmpresa([...DOIS(), preliminar({ id: 3 })]);
  assert.deepEqual(r.mensal, consolidarEmpresa(DOIS()).mensal);
  assert.deepEqual(r.foraDoFluxoMensal, [{ id: 3, nome: 'Estudo 3', vgv: 1000.1, custo: 700.05, resultado: 200.02 }]);
  assert.deepEqual([r.totais.vgv, r.totais.custo, r.totais.resultado], [1900.9, 1030.3, 770.57]);
  assert.deepEqual(r.foraDaSoma, []);
});

test('o que não soma sai na lista com o motivo, e não mexe em número nenhum', () => {
  const grande = [1e6], nada = [0];
  const semCalculo: Item = { ...avancado({ id: 20, data_inicio_projeto: 'jan/2020' }, grande, nada), calculo: null };
  const naoFinito = avancado({ id: 21, data_inicio_projeto: 'jan/2020' }, [NaN], nada);
  const nivelTrocado: Item = { ...preliminar({ id: 22 }), calculo: avancado({ id: 22 }, grande, nada).calculo };
  const r = consolidarEmpresa([
    ...['rascunho', 'em_analise', 'reprovado', 'arquivado', null].map((status, i) =>
      avancado({ id: 10 + i, status, data_inicio_projeto: 'jan/2020' }, grande, nada)),
    avancado({ id: 15, data_inicio_projeto: null }, grande, nada),
    avancado({ id: 16, data_inicio_projeto: '2027-01' }, grande, nada),
    preliminar({ id: 17, status: 'rascunho' }),
    preliminar({ id: 18 }, { vgv: 0, investimentoTotal: 500, resultado: -500, semProdutos: true }),
    semCalculo, naoFinito, nivelTrocado,
    { acesso: false, id: 30 }, { acesso: false },
    ...DOIS(),
  ]);
  assert.deepEqual(r.foraDaSoma.map((e) => [e.id, e.motivo]), [
    [10, 'nao_aprovado'], [11, 'nao_aprovado'], [12, 'nao_aprovado'], [13, 'nao_aprovado'], [14, 'nao_aprovado'],
    [15, 'sem_data_inicio'], [16, 'sem_data_inicio'], [17, 'nao_aprovado'], [18, 'sem_produtos'],
    [20, 'sem_calculo'], [21, 'sem_calculo'], [22, 'sem_calculo'], [30, 'sem_acesso'], [null, 'sem_acesso'],
  ]);
  assert.equal(r.foraDaSoma[0].nome, 'Estudo 10');
  assert.equal(r.foraDaSoma[12].nome, null);
  assert.deepEqual({ ...r, foraDaSoma: [] }, consolidarEmpresa(DOIS()));
});

test('Empresa sem estudo aprovado: séries vazias e totais zero', () => {
  const vazias = { receita: [], custo: [], fluxoLivre: [], fluxoAposFunding: [], acumulado: [], acumuladoAposFunding: [] };
  const semExposicao = { valor: 0, mes: null, data: null };
  for (const lista of [[], [avancado({ id: 1, status: 'rascunho', data_inicio_projeto: 'jan/2027' }, [5], [1])]]) {
    const r = consolidarEmpresa(lista);
    assert.equal(r.dataInicio, null);
    for (const visao of [r.mensal, r.anual]) assert.deepEqual(visao, { rotulos: [], total: vazias, porEstudo: [] });
    assert.deepEqual(r.totais, {
      vgv: 0, custo: 0, resultado: 0, exposicaoMaxima: semExposicao, exposicaoMaximaAposFunding: semExposicao,
    });
  }
});

test('terreno repetido: só entre aprovados, com terreno real, contando estudo e não vínculo', () => {
  const com = (id: number, imoveis: number[], extra: Omit<Partial<LinhaEstudo>, 'id'> = {}) => preliminar({
    id, origem_terreno: 'nucleo', imoveis: imoveis.map((imovel_nucleo_id) => ({ imovel_nucleo_id })), ...extra,
  });
  const r = consolidarEmpresa([
    com(1, [100, 200]),
    com(2, [200, 300, 300]),
    com(3, [100], { status: 'em_analise' }),
    com(4, [300], { origem_terreno: 'manual' }),
    // Aprovado que não soma por falta de data ainda usa o terreno.
    com(5, [200], { nivel_analise: 'avancado' }),
    { acesso: false, id: 6 },
  ]);
  assert.deepEqual(r.terrenosRepetidos, [
    { tipo: 'lote', imovelId: 200, estudos: [{ id: 1, nome: 'Estudo 1' }, { id: 2, nome: 'Estudo 2' }, { id: 5, nome: 'Estudo 5' }] },
  ]);
});

test('terreno repetido: gleba e lote de mesmo id são terrenos diferentes, e o vínculo sem tipo segue o empreendimento', () => {
  const com = (id: number, tipo_empreendimento: string, tipo_imovel?: string | null) => preliminar({
    id, tipo_empreendimento, origem_terreno: 'nucleo', imoveis: [{ imovel_nucleo_id: 10, tipo_imovel }],
  });
  const repetidos = (...lista: Item[]) => consolidarEmpresa(lista).terrenosRepetidos
    .map((t) => [t.tipo, t.imovelId, t.estudos.map((e) => e.id)]);
  assert.deepEqual(repetidos(com(1, 'loteamento', 'gleba'), com(2, 'incorporacao', 'lote')), []);
  assert.deepEqual(repetidos(com(1, 'loteamento'), com(2, 'incorporacao', null)), []);
  assert.deepEqual(repetidos(
    com(1, 'loteamento', 'gleba'), com(2, 'incorporacao', 'lote'), com(3, 'loteamento', null), com(4, 'incorporacao'),
  ), [['gleba', 10, [1, 3]], ['lote', 10, [2, 4]]]);
});

test('soma em 2 casas, sem resíduo binário, e a entrada fica intacta', () => {
  const lista = [1, 2, 3].map((id) => avancado({ id, data_inicio_projeto: 'jan/2027' }, [0.1, 0.2], [0, 0]));
  const antes = structuredClone(lista);
  const r = consolidarEmpresa(lista);
  assert.deepEqual(r.mensal.total.receita, [0.3, 0.6]);
  assert.deepEqual(r.mensal.total.acumulado, [0.3, 0.9]);
  assert.equal(r.totais.vgv, 0.9);
  assert.deepEqual(lista, antes);
});

test('o módulo não roda o motor nem depende de lit, DOM ou servidor', () => {
  const fonte = readFileSync(new URL('./empresa-consolidado.ts', import.meta.url), 'utf8');
  assert.doesNotMatch(fonte, /(calcularFluxo|fundingDoEstudo|calcularProforma|proformaAvancado)\(/);
  assert.doesNotMatch(fonte, /from 'lit|viabilidade-api|\b(document|window|urbiVerso)\./);
});
