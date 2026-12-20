// Funções puras do painel "Resultado ao vivo" (Rodada 18, fase 5): o estado
// recolhido lembrado no navegador, o resumo das pendências e os textos dos
// indicadores, com "—" (nunca zero) quando o indicador não existe.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  CHAVE_PAINEL_RECOLHIDO, lerPainelRecolhido, gravarPainelRecolhido,
  resumoPendencias, valoresPainel, dataInicioDoEstado,
} from './painel-ao-vivo-dados.js';
import { indicadoresAoVivo, MOTIVO_FUNDING_ILEGIVEL, type IndicadoresAoVivo } from './indicadores-ao-vivo.js';
import { respostasEstudoAvancado } from './fixtures/estudo-avancado-respostas.js';
import type { Pendencia } from './etapas-estado.js';

function memoria() {
  const m = new Map<string, string>();
  return {
    getItem: (k: string) => m.get(k) ?? null,
    setItem: (k: string, v: string) => { m.set(k, v); },
    m,
  };
}

test('estado recolhido: sem registro abre; grava e lê pela chave viab:painel-ao-vivo', () => {
  const s = memoria();
  assert.equal(CHAVE_PAINEL_RECOLHIDO, 'viab:painel-ao-vivo');
  assert.equal(lerPainelRecolhido(s), false);
  gravarPainelRecolhido(true, s);
  assert.equal(s.m.get('viab:painel-ao-vivo'), 'recolhido');
  assert.equal(lerPainelRecolhido(s), true);
  gravarPainelRecolhido(false, s);
  assert.equal(lerPainelRecolhido(s), false);
});

test('estado recolhido: armazenamento ausente ou que lança não quebra a tela', () => {
  assert.equal(lerPainelRecolhido(null), false);
  gravarPainelRecolhido(true, null);
  const quebrado = {
    getItem: () => { throw new Error('bloqueado'); },
    setItem: () => { throw new Error('cota'); },
  };
  assert.equal(lerPainelRecolhido(quebrado), false);
  assert.doesNotThrow(() => gravarPainelRecolhido(true, quebrado));
});

const pend = (mensagem: string): Pendencia => ({ etapa: 'viabilidade', codigo: 'X', mensagem });

test('resumo das pendências: nenhuma → null (sem banner); uma no singular; várias com contagem', () => {
  assert.equal(resumoPendencias([]), null);
  assert.equal(resumoPendencias(undefined), null);
  assert.equal(resumoPendencias([pend('Falta a taxa de desconto')]), '1 pendência: Falta a taxa de desconto.');
  assert.equal(
    resumoPendencias([pend('Falta a taxa de desconto.'), pend('12 unidades sem alocar')]),
    '2 pendências: Falta a taxa de desconto; 12 unidades sem alocar.',
  );
});

test('resumo das pendências: nomeia três e conta o resto', () => {
  const r = resumoPendencias(['a', 'b', 'c', 'd', 'e'].map(pend));
  assert.equal(r, '5 pendências: a; b; c; e mais 2.');
});

const BASE: IndicadoresAoVivo = {
  vgv: 120_000_000.4, resultado: 27_120_000.6, margemPct: 22.63, tir: 18.44, vpl: 21_700_000,
  paybackMes: 30, exposicaoMaxima: -18_800_000, acumulado: [-1, 2], aposFunding: true, motivos: [],
};

test('textos: R$ sem casas, % com uma casa, payback pelo mês da data de início', () => {
  const v = valoresPainel(BASE, 'jan/2027');
  assert.equal(v.resultado.replace(/\s/g, ' '), 'R$ 27.120.001');
  assert.equal(v.vgv.replace(/\s/g, ' '), 'R$ 120.000.000');
  assert.equal(v.vpl.replace(/\s/g, ' '), 'R$ 21.700.000');
  assert.equal(v.exposicao.replace(/\s/g, ' '), '-R$ 18.800.000');
  assert.equal(v.margem, '22,6%');
  assert.equal(v.tir, '18,4% a.a.');
  assert.equal(v.payback, 'jul/2029');
  assert.equal(v.varianteResultado, 'sucesso');
});

test('textos: sem data de início, o payback sai M+N; resultado negativo pinta de erro', () => {
  const v = valoresPainel({ ...BASE, resultado: -5 }, null);
  assert.equal(v.payback, 'M+30');
  assert.equal(v.varianteResultado, 'erro');
});

test('textos: indicador null sai "—", nunca zero', () => {
  const v = valoresPainel({
    ...BASE, resultado: null, margemPct: null, tir: null, vpl: null, paybackMes: null, exposicaoMaxima: null,
  }, 'jan/2027');
  for (const campo of ['resultado', 'margem', 'tir', 'vpl', 'payback', 'exposicao'] as const) {
    assert.equal(v[campo], '—', campo);
  }
  assert.equal(v.varianteResultado, '');
});

test('funding ilegível: só o VGV sobra; o resto é "—" e o motivo vem junto', () => {
  const dados = respostasEstudoAvancado(true);
  (dados as any).operacoesFunding = { erro: true, mensagem: 'falhou' };
  const ind = indicadoresAoVivo(dados);
  assert.deepEqual(ind.motivos, [MOTIVO_FUNDING_ILEGIVEL]);
  const v = valoresPainel(ind, 'jan/2027');
  assert.notEqual(v.vgv, '—');
  for (const campo of ['resultado', 'margem', 'tir', 'vpl', 'payback', 'exposicao'] as const) {
    assert.equal(v[campo], '—', campo);
  }
});

test('data de início: lida dos parâmetros; parâmetros que falharam dão null', () => {
  const ind = BASE;
  const estado = (parametros: any) => ({ estudoId: 1, versao: 1, indicadores: ind, dados: { parametros } as any });
  assert.equal(dataInicioDoEstado(null), null);
  assert.equal(dataInicioDoEstado(estado({ data_inicio_projeto: 'mar/2028' })), 'mar/2028');
  assert.equal(dataInicioDoEstado(estado({ erro: true })), null);
});
