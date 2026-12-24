// O fluxo de caixa REAL de um estudo Avançado: o Fluxo de Caixa depois das
// despesas financeiras e do funding — a última linha da tabela do fluxo.
// Módulo PURO (sem lit e sem DOM): usado pela tela do Fluxo de Caixa, pela aba
// Cenários, pela exportação e pelo Dossiê.

import { semZeroNegativo } from './viab-format.js';

/**
 * Aviso de quando a LEITURA das operações de funding falhou. Sem ele, a falha
 * viraria "estudo sem funding" e a tela publicaria o Fluxo de Caixa Livre como
 * se fosse o resultado real. Achado P1 do App do Codex no PR 1053.
 */
export const AVISO_FUNDING_ILEGIVEL =
  'Não foi possível ler as operações de Funding deste estudo. Os números abaixo estão sem o funding '
  + '(Fluxo de Caixa Livre) e podem não ser o resultado real. Recarregue a página para tentar de novo.';

/**
 * O mesmo aviso onde os indicadores são ANTES do funding (Resumo e Cenários):
 * eles não dependem do funding, só do prazo que as operações definem.
 */
export const AVISO_FUNDING_ILEGIVEL_ANTES =
  'Não foi possível ler as operações de Funding deste estudo. Os indicadores são antes do funding, mas o prazo '
  + 'do fluxo pode sair mais curto, e o que mostra o efeito do funding não aparece. '
  + 'Recarregue a página para tentar de novo.';

/** O que todo rótulo de número DEPOIS do funding traz. */
export const DEPOIS_DO_FUNDING = '(depois do funding)';
import { mesRelativoCompleto, type PeriodoAgregado } from './fluxo-shared.js';
import { tirFluxo, type FluxoCalc } from './fluxo-caixa-motor.js';
import type { FundingCalc, FundingNoFluxo } from './funding-motor.js';

/**
 * Quanto as operações ainda devem no fim do prazo: a soma do último saldo de
 * cada uma. Acima de zero, o resultado depois do funding conta como dinheiro em
 * caixa um principal que não foi pago — por isso o número vai ao lado dele.
 */
export function saldoDevedorEmAberto(funding: Pick<FundingCalc, 'operacoes'> | null): number {
  const soma = (funding?.operacoes ?? []).reduce((s, o) => s + (o.saldo[o.saldo.length - 1] ?? 0), 0);
  return Math.round(soma * 100) / 100;
}

/**
 * Os indicadores do fluxo lidos na ÚLTIMA linha da tabela — o Fluxo de Caixa
 * depois das despesas financeiras e do funding (`funding.fluxoMensal`), em vez
 * do Fluxo de Caixa Livre. Pedido do dono: os cards da aba Fluxo de Caixa
 * mostram o que a última linha mostra.
 *
 * Devolve um `FluxoCalc` com as séries e os indicadores do caixa final
 * trocados — resultado (último acumulado), VPL (o mesmo `c.vpl +
 * vplLiquido` da coluna VPL da última linha), TIR, payback e exposição
 * máxima, pela mesma regra do motor (payback é o primeiro mês com acumulado
 * >= 0 depois de algum negativo; exposição é o pior acumulado, com piso em
 * zero). O resto (VGV, carteira, juros de clientes) não depende do funding e
 * fica como está. Sem funding o Fluxo de Caixa É o Livre, e a função devolve
 * `c` intacto. Função pura: não muta a entrada.
 */
export function fluxoCalcAposFunding(
  c: FluxoCalc, funding: FundingNoFluxo | null, dataInicio: string | null,
): FluxoCalc {
  if (!funding) return c;
  const fluxoMensal = funding.fluxoMensal;
  const fluxoAcumulado = funding.fluxoAcumulado;
  let ficouNegativo = false;
  const paybackMes = fluxoAcumulado.findIndex((v) => {
    if (v < 0) { ficouNegativo = true; return false; }
    return ficouNegativo;
  });
  const menor = fluxoAcumulado.length ? Math.min(...fluxoAcumulado) : 0;
  const exposicaoMaxima = menor < 0 ? menor : 0;
  return {
    ...c,
    fluxoMensal,
    fluxoAcumulado,
    vpl: semZeroNegativo(Math.round((c.vpl + funding.vplLiquido) * 100) / 100),
    tir: tirFluxo(fluxoMensal),
    paybackMes: paybackMes >= 0 ? paybackMes : null,
    paybackData: paybackMes >= 0 ? mesRelativoCompleto(dataInicio, paybackMes) : null,
    exposicaoMaxima,
    mesExposicaoMaxima: exposicaoMaxima < 0 ? fluxoAcumulado.indexOf(exposicaoMaxima) : null,
  };
}

/**
 * `paybackMes` como índice de COLUNA na visão por período: o período que
 * contém o mês do payback. Sem períodos (visão Mensal), devolve `c` intacto;
 * mês fora de todo período vira `null`. A data (`paybackData`) não muda, e o
 * mês do projeto fica em `paybackMesDoProjeto`, de onde sai o texto sem data.
 */
export function paybackPorPeriodo(c: FluxoCalc, periodos: PeriodoAgregado[] | null): FluxoCalc {
  if (!periodos || c.paybackMes === null) return c;
  const mes = c.paybackMes;
  const i = periodos.findIndex((p) => mes >= p.inicio && mes <= p.fim);
  return { ...c, paybackMes: i >= 0 ? i : null, paybackMesDoProjeto: mes };
}

