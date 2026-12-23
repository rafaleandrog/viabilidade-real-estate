// Indicadores do painel ao vivo (Rodada 18, fase 3), em Node.
//
// O que se trava aqui é o comportamento próprio do módulo — os números são
// antes do funding, leitura que falhou vira `null` com motivo, a função não muta a entrada. A
// PARIDADE com o Resumo (mesmos números, na mesma fixture, com o Resumo
// montado de verdade) é o caso de render `indicadores-ao-vivo-resumo`, em
// `frontend/render/indicadores-ao-vivo.render.test.ts`.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { calcularFluxo } from './fluxo-caixa-motor.js';
import { impostoDoEstudoAvancado } from './fluxo-shared.js';
import { proformaAvancado } from './proforma-avancado.js';
import {
  indicadoresAoVivo, MOTIVO_FUNDING_ILEGIVEL, motivoLeituraFalhou,
} from './indicadores-ao-vivo.js';
import { respostasEstudoAvancado } from './fixtures/estudo-avancado-respostas.js';

const FALHA = { erro: 'FALHA', mensagem: 'indisponível' };

/** O Fluxo de Caixa Livre da fixture; as operações só entram no horizonte. */
function livreSemFunding(operacoesFunding: any[] = []) {
  const d = respostasEstudoAvancado(false);
  return calcularFluxo({
    dataInicio: d.parametros.data_inicio_projeto, taxaDescontoAa: 12, cronograma: d.cronograma.dados,
    linhasReceita: d.receitas.dados, linhasCusto: d.custos.dados, curvas: [], areaTerreno: 4_800,
    ret: impostoDoEstudoAvancado(d.parametros), jurosTabelaAaEstudo: 0, operacoesFunding,
  });
}

for (const comFunding of [false, true]) {
  test(`${comFunding ? 'com' : 'sem'} funding, os indicadores são os do Fluxo de Caixa Livre e da Proforma`, () => {
    const d = respostasEstudoAvancado(comFunding);
    const k = indicadoresAoVivo(d);
    const c = livreSemFunding(d.operacoesFunding.dados);
    const p = proformaAvancado(c, 0);
    assert.deepEqual(k.motivos, []);
    assert.equal(k.vgv, c.vgvTotal);
    assert.equal(k.resultado, p.resultado);
    assert.equal(k.margemPct, p.margemPct);
    assert.equal(k.vpl, c.vpl);
    assert.equal(k.tir, c.tir);
    assert.equal(k.exposicaoMaxima, c.exposicaoMaxima);
    assert.equal(k.paybackMes, c.paybackMes);
    assert.deepEqual(k.acumulado, c.fluxoAcumulado);
    assert.ok(k.resultado !== null && k.resultado !== 0 && k.margemPct !== null, 'a fixture precisa ter número');
  });
}

for (const [chave, nome] of [
  ['receitas', 'as receitas'], ['custos', 'os custos'], ['curvas', 'as curvas'],
  ['cronograma', 'o cronograma'], ['parametros', 'os parâmetros'],
] as const) {
  test(`leitura de ${chave} falhou: nenhum indicador, com o motivo`, () => {
    const d = respostasEstudoAvancado(true);
    (d as any)[chave] = FALHA;
    const k = indicadoresAoVivo(d);
    assert.deepEqual(k.motivos, [motivoLeituraFalhou(nome)]);
    for (const campo of ['vgv', 'resultado', 'margemPct', 'tir', 'vpl', 'paybackMes', 'exposicaoMaxima'] as const) {
      assert.equal(k[campo], null, campo);
    }
    assert.deepEqual(k.acumulado, []);
  });
}

test('leitura do funding falhou: o VGV fica, o resto sai null com o motivo (as operações definem o prazo do fluxo)', () => {
  const d = respostasEstudoAvancado(true);
  d.operacoesFunding = FALHA;
  const k = indicadoresAoVivo(d);
  assert.deepEqual(k.motivos, [MOTIVO_FUNDING_ILEGIVEL]);
  assert.equal(k.vgv, livreSemFunding().vgvTotal);
  for (const campo of ['resultado', 'margemPct', 'tir', 'vpl', 'paybackMes', 'exposicaoMaxima'] as const) {
    assert.equal(k[campo], null, campo);
  }
});

test('benchmarks e tipologias não entram nos indicadores: falhar nelas não muda nada', () => {
  const d = respostasEstudoAvancado(true);
  const base = indicadoresAoVivo(d);
  d.benchmarks = FALHA;
  d.tipologias = FALHA;
  assert.deepEqual(indicadoresAoVivo(d), base);
});

test('margem sem base (VGV do incorporador zero) sai null, não zero', () => {
  const d = respostasEstudoAvancado(false);
  d.receitas = { dados: [] };
  const k = indicadoresAoVivo(d);
  assert.equal(k.margemPct, null);
});

test('a função não muta as leituras', () => {
  const d = respostasEstudoAvancado(true);
  const copia = structuredClone(d);
  indicadoresAoVivo(d);
  assert.deepEqual(d, copia);
});
