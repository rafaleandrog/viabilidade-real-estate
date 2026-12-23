// ─────────────────────────────────────────────────────────────────────────
// Os sete números da coluna de efeito da aba Cenários (Rodada 18, fase 11):
// VGV, Resultado, Margem, TIR, VPL, Exposição máxima e Payback do cenário simulado,
// cada um com a variação contra o cenário real.
//
// Módulo PURO (sem Lit): o sentido da variação — custo subindo é ruim,
// exposição subindo é ruim — é decidido aqui, com `maiorMelhor` EXPLÍCITO em
// cada chamada de `calcularVariacao` (regra do app, #491), e por isso é
// testável por KPI. A tela só desenha `urbi-kpi` com o que sai daqui.
//
// `urbi-kpi` declara só `rotulo`, `valor`, `variante` e `formato`: a variação
// vai no rótulo e a cor, no valor inteiro (a leitura aprovada na Fase 0, P5).
// ─────────────────────────────────────────────────────────────────────────

import type { FluxoCalc } from './fluxo-caixa-motor.js';
import { indicadoresCenario } from './cenarios-padrao.js';
import {
  calcularVariacao, exposicaoSemBase, MOTIVO_SEM_BASE, TEXTO_VARIACAO_SEM_BASE, type Variacao,
} from './cenario-variacao.js';
import { fmtR$Kpi, fmtPct } from './viab-format.js';

export type VarianteKpi = '' | 'sucesso' | 'erro';

export interface KpiCenario {
  /** Chave estável, usada pelos testes e como `data-kpi`. */
  chave: 'vgv' | 'resultado' | 'margem' | 'tir' | 'vpl' | 'exposicao' | 'payback';
  /** Rótulo já com a variação ("Resultado · +5,0% vs. base"). */
  rotulo: string;
  valor: string;
  variante: VarianteKpi;
  /** A variação, quando há base e ela é significativa — o que os testes conferem. */
  variacao: Variacao | null;
  /** Texto que explica o "n/d" da exposição sem base; vazio nos demais. */
  titulo: string;
}

const VS_BASE = 'vs. base';

/** Variante pelo SINAL do valor — o que o card mostra quando não há variação a destacar. */
const pelaSinal = (v: number | null): VarianteKpi => (v === null ? '' : v >= 0 ? 'sucesso' : 'erro');

function montar(
  chave: KpiCenario['chave'], nome: string, valor: string, variacao: Variacao | null, semVariacao: VarianteKpi,
  extra = '',
): KpiCenario {
  const variante: VarianteKpi = variacao ? (variacao.melhor ? 'sucesso' : 'erro') : semVariacao;
  const rotulo = extra ? `${nome} · ${extra}` : variacao ? `${nome} · ${variacao.texto} ${VS_BASE}` : nome;
  return { chave, rotulo, valor, variante, variacao, titulo: '' };
}

/**
 * @param cenario fluxo do cenário em exibição, ANTES do funding
 * @param base    fluxo do cenário real, também antes do funding, ou `null` quando os controles
 *                estão em 0% (o cenário É a base: nada a comparar)
 */
export function kpisDoCenario(cenario: FluxoCalc, base: FluxoCalc | null): KpiCenario[] {
  const i = indicadoresCenario(cenario);
  const b = base ? indicadoresCenario(base) : null;
  const expMag = Math.abs(cenario.exposicaoMaxima);
  const expBase = base ? Math.abs(base.exposicaoMaxima) : null;

  const exposicaoSem = base !== null && exposicaoSemBase(base.exposicaoMaxima);
  const exposicao = montar(
    'exposicao', 'Exposição máxima', fmtR$Kpi(expMag),
    // Exposição é lida por MAGNITUDE: crescer em módulo é pior (maiorMelhor = false).
    exposicaoSem || expBase === null ? null : calcularVariacao(expMag, expBase, false),
    cenario.exposicaoMaxima < 0 ? 'erro' : '',
    exposicaoSem ? `${TEXTO_VARIACAO_SEM_BASE} ${VS_BASE}` : '',
  );
  if (exposicaoSem) exposicao.titulo = MOTIVO_SEM_BASE;

  // Payback é uma data, não um escalar comparável: sem variação percentual.
  // Alterado o cenário, o rótulo diz de quando era na base.
  const pbBase = base?.paybackData ?? null;
  const pbNovo = cenario.paybackData ?? null;
  const payback = montar(
    'payback', 'Payback', pbNovo ?? '—', null, '',
    base && pbBase !== pbNovo ? `base: ${pbBase ?? '—'}` : '',
  );

  return [
    montar('vgv', 'VGV', fmtR$Kpi(i.vgv), b ? calcularVariacao(i.vgv, b.vgv, true) : null, ''),
    montar('resultado', 'Resultado', fmtR$Kpi(i.resultado), b ? calcularVariacao(i.resultado, b.resultado, true) : null, pelaSinal(i.resultado)),
    montar('margem', 'Margem', i.margemPct === null ? '—' : fmtPct(i.margemPct), b ? calcularVariacao(i.margemPct, b.margemPct, true) : null, pelaSinal(i.margemPct)),
    montar('tir', 'TIR', cenario.tir === null ? '—' : `${fmtPct(cenario.tir)} a.a.`, b ? calcularVariacao(i.tir, b.tir, true) : null, pelaSinal(cenario.tir)),
    montar('vpl', 'VPL', fmtR$Kpi(i.vpl), b ? calcularVariacao(i.vpl, b.vpl, true) : null, pelaSinal(i.vpl)),
    exposicao,
    payback,
  ];
}
