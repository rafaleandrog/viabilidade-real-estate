// Retorno por parte — PURO, sem lit e sem DOM.
//
// Quem recebe o quê: o incorporador, com o resíduo de caixa, e cada tranche de
// investimento (dívida e equity). É a fonte ÚNICA de duas telas: Resultados ›
// Análise Financeira e Funding › Estrutura de capital. Os indicadores de cada
// tranche são os de `indicadoresOperacao` (`funding-motor.ts`); nenhuma conta
// de investidor nasce aqui. O que este módulo decide é QUANDO não há número:
//
//  · o incorporador só tem retorno. O app não modela o capital próprio dele,
//    então não existe denominador, e investimento, lucro, MOIC, TIR, VPL e
//    payback saem `null` — zero seria um número inventado;
//  · tranche sem aporte (operação criada e não configurada) sai com MOIC
//    `null`: "0,00×" afirmaria que o investidor perdeu tudo.
//
// O Financiamento à produção não é uma parte (`tranchesDeInvestimento`): o
// custo dele já está dentro do resíduo do incorporador.

import { eDivida, indicadoresOperacao, tranchesDeInvestimento, type FundingCalc } from './funding-motor.js';
import { DEPOIS_DO_FUNDING } from './fluxo-real.js';

export interface LinhaParte {
  papel: 'incorporador' | 'tranche';
  nome: string;
  /** "Dívida" ou "Equity" na tranche; null no incorporador. */
  rotuloTipo: string | null;
  investimento: number | null;
  retornoTotal: number;
  lucro: number | null;
  /** Múltiplo sobre o capital investido (1,00× é empatar). */
  moic: number | null;
  /** Taxa anual em %, precisão plena. */
  tirPct: number | null;
  vpl: number | null;
  /** Mês relativo (0-based). */
  paybackMes: number | null;
}

export interface EntradaRetornoPorParte {
  /** O funding do projeto INTEIRO; null sem operação efetiva. */
  funding: FundingCalc | null | undefined;
  /** O Fluxo de Caixa Livre mensal: sem funding, o resíduo é a soma dele. */
  fluxoLivreMensal: readonly number[];
  taxaDescontoAa: number;
}

/** O incorporador primeiro, depois uma linha por tranche, na ordem do funding. */
export function retornoPorParte(e: EntradaRetornoPorParte): LinhaParte[] {
  const residuo = (e.funding ? e.funding.noFluxo.fluxoMensal : e.fluxoLivreMensal).reduce((s, v) => s + v, 0);
  return [
    {
      papel: 'incorporador',
      nome: `Incorporador — resíduo de caixa${e.funding ? ` ${DEPOIS_DO_FUNDING}` : ''}`,
      rotuloTipo: null,
      investimento: null, retornoTotal: residuo, lucro: null, moic: null, tirPct: null, vpl: null, paybackMes: null,
    },
    ...tranchesDeInvestimento(e.funding).map((s): LinhaParte => {
      const ind = indicadoresOperacao(s, e.taxaDescontoAa);
      const rotuloTipo = eDivida(s.operacao.tipo) ? 'Dívida' : 'Equity';
      return {
        papel: 'tranche',
        nome: s.operacao.nome || rotuloTipo,
        rotuloTipo,
        investimento: ind.investimentoTotal,
        retornoTotal: ind.retornoTotal,
        lucro: ind.lucro,
        moic: ind.investimentoTotal < 0 ? ind.moic : null,
        tirPct: ind.tirAnual === null ? null : ind.tirAnual * 100,
        vpl: ind.vpl,
        paybackMes: ind.paybackMes,
      };
    }),
  ];
}
