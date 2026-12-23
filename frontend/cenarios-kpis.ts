// ─────────────────────────────────────────────────────────────────────────
// Os indicadores das linhas da tabela de cenários da aba Cenários: Resultado,
// Margem, TIR, VPL, Exposição máxima e Payback de um cenário, e a diferença da
// "Simulação atual" contra o "Cenário real". Tudo ANTES do funding.
//
// Resultado, Margem, TIR e Exposição saem de `kpisFaixaAvancado`, a função da
// faixa fixa do topo: o texto, o "—" e o motivo do "Cenário real" são os dela.
//
// Módulo PURO (sem Lit): o sentido da diferença — exposição subindo é ruim,
// payback mais tarde é ruim — é decidido aqui, com `maiorMelhor` EXPLÍCITO em
// cada chamada de `calcularVariacao`.
// ─────────────────────────────────────────────────────────────────────────

import type { FluxoCalc } from './fluxo-caixa-motor.js';
import { indicadoresCenario } from './cenarios-padrao.js';
import {
  calcularVariacao, exposicaoSemBase, MOTIVO_SEM_BASE, TEXTO_VARIACAO_SEM_BASE,
} from './cenario-variacao.js';
import { kpisFaixaAvancado } from './faixa-indicadores.js';
import { MOTIVO_FUNDING_ILEGIVEL } from './indicadores-ao-vivo.js';
import { fmtR$Kpi } from './viab-format.js';

export const COLUNAS_INDICADOR = ['resultado', 'margem', 'tir', 'vpl', 'exposicao', 'payback'] as const;
export type ChaveIndicador = (typeof COLUNAS_INDICADOR)[number];

/** Uma célula de indicador: o texto e, quando o número não existe, o motivo. */
export interface CelulaIndicador {
  valor: string;
  motivo?: string;
}

/** A diferença de uma célula da simulação contra o cenário real. */
export interface DiferencaIndicador {
  texto: string;
  /** `null` = falta um dos dois lados, ou a base é zero (o "n/d"). */
  melhor: boolean | null;
  motivo?: string;
}

export const MOTIVO_SEM_PAYBACK = 'O fluxo acumulado não volta a zero dentro do prazo.';

/** O mês do payback: a data, ou só o mês relativo no estudo sem data de início. */
export function textoPayback(c: FluxoCalc): string | null {
  if (c.paybackMes === null) return null;
  return c.paybackData ?? `M+${c.paybackMes}`;
}

/**
 * Os seis indicadores de um cenário. Com as operações de Funding ilegíveis o
 * prazo do fluxo pode estar errado, e todos saem "—" com o motivo, como na faixa.
 */
export function indicadoresDaLinha(c: FluxoCalc, fundingIlegivel = false): Record<ChaveIndicador, CelulaIndicador> {
  const i = indicadoresCenario(c);
  const faixa = kpisFaixaAvancado({
    vgv: i.vgv,
    resultado: fundingIlegivel ? null : i.resultado,
    margemPct: fundingIlegivel ? null : i.margemPct,
    tir: fundingIlegivel ? null : c.tir,
    vpl: null,
    paybackMes: null,
    exposicaoMaxima: fundingIlegivel ? null : c.exposicaoMaxima,
    acumulado: [],
    motivos: fundingIlegivel ? [MOTIVO_FUNDING_ILEGIVEL] : [],
  });
  const daFaixa = (chave: string): CelulaIndicador => {
    const k = faixa.find((x) => x.chave === chave)!;
    return { valor: k.valor, motivo: k.title };
  };
  const proprio = (valor: string | null, semValor: string): CelulaIndicador => {
    if (fundingIlegivel) return { valor: '—', motivo: MOTIVO_FUNDING_ILEGIVEL };
    return valor === null ? { valor: '—', motivo: semValor } : { valor };
  };
  return {
    resultado: daFaixa('resultado'),
    margem: daFaixa('margem'),
    tir: daFaixa('tir'),
    vpl: proprio(fmtR$Kpi(i.vpl), ''),
    exposicao: daFaixa('exposicao'),
    payback: proprio(textoPayback(c), MOTIVO_SEM_PAYBACK),
  };
}

/** O que muda da simulação para o cenário real, só nas colunas em que há o que dizer. */
export function diferencasDaSimulacao(
  cenario: FluxoCalc, base: FluxoCalc, fundingIlegivel = false,
): Partial<Record<ChaveIndicador, DiferencaIndicador>> {
  const saida: Partial<Record<ChaveIndicador, DiferencaIndicador>> = {};
  if (fundingIlegivel) return saida;
  const i = indicadoresCenario(cenario);
  const b = indicadoresCenario(base);
  const semVariacao = (chave: ChaveIndicador, motivo: string) => {
    saida[chave] = { texto: TEXTO_VARIACAO_SEM_BASE, melhor: null, motivo };
  };
  /** Indicador que só um dos lados tem: "n/d" com o motivo, em vez da célula em branco. */
  const soDeUmLado = (chave: ChaveIndicador, nome: string, novo: number | null, ref: number | null): boolean => {
    if ((novo === null) === (ref === null)) return false;
    semVariacao(chave, ref === null
      ? `O cenário real não tem ${nome}: não há base para a variação`
      : `A simulação não tem ${nome}: não há variação a mostrar`);
    return true;
  };
  const por = (chave: ChaveIndicador, nome: string, novo: number | null, ref: number | null, maiorMelhor: boolean) => {
    if (soDeUmLado(chave, nome, novo, ref)) return;
    const v = calcularVariacao(novo, ref, maiorMelhor);
    if (v) saida[chave] = { texto: v.texto, melhor: v.melhor };
    else if (novo !== null && ref !== null && Math.abs(ref) < 1e-9 && Math.abs(novo) >= 0.005) {
      semVariacao(chave, `No cenário real, ${nome} é zero: não há base para a variação`);
    }
  };
  por('resultado', 'resultado', i.resultado, b.resultado, true);
  por('margem', 'margem', i.margemPct, b.margemPct, true);
  por('tir', 'TIR', i.tir, b.tir, true);
  por('vpl', 'VPL', i.vpl, b.vpl, true);
  // Exposição é lida por MAGNITUDE: crescer em módulo é pior. Sem exposição no
  // cenário real não há base, e a célula diz "n/d" quando a simulação passa a ter.
  if (exposicaoSemBase(base.exposicaoMaxima)) {
    if (!exposicaoSemBase(cenario.exposicaoMaxima)) {
      semVariacao('exposicao', MOTIVO_SEM_BASE);
    }
  } else {
    por('exposicao', 'exposição', Math.abs(cenario.exposicaoMaxima), Math.abs(base.exposicaoMaxima), false);
  }
  // Payback é um mês, não um valor: a diferença é em meses, e mais tarde é pior.
  soDeUmLado('payback', 'payback', cenario.paybackMes, base.paybackMes);
  if (cenario.paybackMes !== null && base.paybackMes !== null && cenario.paybackMes !== base.paybackMes) {
    const meses = cenario.paybackMes - base.paybackMes;
    const n = Math.abs(meses);
    saida.payback = { texto: `${meses > 0 ? '+' : '-'}${n} ${n === 1 ? 'mês' : 'meses'}`, melhor: meses < 0 };
  }
  return saida;
}
