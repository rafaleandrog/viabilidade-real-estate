// Trava de NÚMERO do terreno digitado. Os valores abaixo foram medidos com a expressão antiga da área
// (a digitada antes da do módulo), antes de ela sair do código: quem digita o terreno não pode ver
// nenhum número mudar. O custo por m² de terreno está na fixture de propósito: é por ele que a área
// chega ao resultado do Avançado.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { calcularFluxo } from './fluxo-caixa-motor.js';
import { impostoDoEstudoAvancado } from './fluxo-shared.js';
import { proformaAvancado } from './proforma-avancado.js';
import { dossieAvancado, dossiePreliminar } from './dossie-montar.js';
import { areaDoTerreno as areaDoCartao } from './terreno-estudo.js';
import { ESTUDO_SENSIBILIDADE, PRODUTOS_SENSIBILIDADE } from './fixtures/sensibilidade-catalogo.js';
import { respostasEstudoAvancado } from './fixtures/estudo-avancado-respostas.js';
import { indicadoresAoVivo } from './indicadores-ao-vivo.js';
import { calcularProforma } from './proforma.js';

/** Um Avançado com custo de terreno por m², como o banco o devolve: decimal em texto. */
function avancado(estudo: Record<string, any>) {
  const d = respostasEstudoAvancado(true);
  d.estudo = { ...d.estudo, ...estudo };
  d.custos.dados.push({
    id: 90, grupo: 'terreno', categoria: 'Preço', subcategoria: 'Aquisição', orcamento_unidade: 'rs_m2_terreno',
    orcamento_valor: '1000.00', inicio_mes: 0, duracao_meses: 1,
  });
  return d;
}

const numeros = (estudo: Record<string, any>) => {
  const { vgv, resultado, margemPct, tir, vpl, exposicaoMaxima } = indicadoresAoVivo(avancado(estudo));
  return { vgv, resultado, margemPct, tir, vpl, exposicaoMaxima };
};

const DIGITADO = { origem_terreno: 'manual', terreno_manual_area: '4800.00' };

test('o mesmo terreno, real em vez de digitado e com sobra de área digitada, dá os mesmos números', () => {
  const real = { origem_terreno: 'nucleo', area_terreno_nucleo: '4800.00', terreno_manual_area: '9999.00' };
  assert.deepEqual(numeros(real), AVANCADO_ESPERADO);
  assert.notDeepEqual(numeros({ ...real, origem_terreno: 'manual' }), AVANCADO_ESPERADO, 'trocada a origem, vale a outra área');
  const p = calcularProforma({
    ...ESTUDO_SENSIBILIDADE, custo_terreno_m2: '500.00', considerar_custo_terreno: true, origem_terreno: 'nucleo',
    area_terreno_nucleo: '2000.00', terreno_manual_area: '9999.00', produtos: PRODUTOS_SENSIBILIDADE,
  } as any);
  assert.deepEqual([p.resultado, p.margemLiquidaPct, p.roiPct, p.investimentoTotal], PRELIMINAR_ESPERADO);
  const kpi = (estudo: any) => dossiePreliminar({ estudo, entrada: { ...estudo, produtos: PRODUTOS_SENSIBILIDADE }, produtos: PRODUTOS_SENSIBILIDADE } as any)
    .secoes.flatMap((x) => x.kpis ?? []).find((k) => k.rotulo === 'Área do terreno')?.valor;
  assert.equal(kpi({ ...ESTUDO_SENSIBILIDADE, ...real }), '4.800 m²', 'dossiê');
});

for (const [caso, sobra] of [['sem sobra', null], ['com sobra de terreno real', '9999.00']] as const) {
  test(`Avançado digitado, ${caso}: os indicadores são os de antes`, () => {
    assert.deepEqual(numeros({ ...DIGITADO, area_terreno_nucleo: sobra }), AVANCADO_ESPERADO);
  });

  test(`Preliminar digitado, ${caso}: a Proforma é a de antes`, () => {
    const p = calcularProforma({
      ...ESTUDO_SENSIBILIDADE, custo_terreno_m2: '500.00', considerar_custo_terreno: true,
      terreno_manual_area: '2000.00', area_terreno_nucleo: sobra, produtos: PRODUTOS_SENSIBILIDADE,
    } as any);
    assert.deepEqual([p.resultado, p.margemLiquidaPct, p.roiPct, p.investimentoTotal], PRELIMINAR_ESPERADO);
  });

  test(`Lista e dossiê do digitado, ${caso}: a área é a digitada`, () => {
    const estudo = { ...DIGITADO, area_terreno_nucleo: sobra };
    assert.equal(areaDoCartao(estudo), 4800);
    const d = avancado(estudo);
    const calc = calcularFluxo({
      dataInicio: d.parametros.data_inicio_projeto, taxaDescontoAa: 12, cronograma: d.cronograma.dados,
      linhasReceita: d.receitas.dados, linhasCusto: d.custos.dados, curvas: [], areaTerreno: 4800,
      ret: impostoDoEstudoAvancado(d.parametros), jurosTabelaAaEstudo: 0, operacoesFunding: [],
    });
    const dossie = dossieAvancado({
      estudo: d.estudo, dados: { receitas: d.receitas.dados, custos: d.custos.dados, tipologias: [], cronograma: d.cronograma.dados, curvas: [], parametros: d.parametros },
      calc, proforma: proformaAvancado(calc, 0), operacoes: [], fundingCalc: null, cenarios: [],
    } as any);
    const kpi = dossie.secoes.flatMap((s) => s.kpis ?? []).find((k) => k.rotulo === 'Área do terreno');
    assert.equal(kpi?.valor, '4.800 m²');
  });
}

const AVANCADO_ESPERADO = {
  vgv: 54_560_000, resultado: 3_069_280.04, margemPct: 6.081635960115357, tir: 3.9348087619769823,
  vpl: -4_623_253.26, exposicaoMaxima: -27_589_034.36,
};
/** Resultado, margem líquida (%), ROI (%) e investimento total. */
const PRELIMINAR_ESPERADO = [4_970_630.67, 20.071907228561276, 28.703638885399997, 17_317_074.99];
