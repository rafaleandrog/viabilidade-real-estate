// ─────────────────────────────────────────────────────────────────────────
// Indicadores do painel "Resultado ao vivo" do estudo Avançado.
//
// Função pura sobre as leituras que o contexto do estudo guarda
// (`estudo-avancado-contexto.ts`): devolve os números que o RESUMO mostra
// depois do funding — VGV potencial, Resultado, Margem de caixa, TIR, VPL,
// Exposição máxima —, mais o payback e o acumulado mês a mês.
//
// ⚠️ Isto NÃO é a "fonte única" das definições. Ela foi considerada e recusada
// pelo dono (D-Q03, `referencia/fluxo-investidor-formulas.md` §9): cada
// superfície monta os seus números. Este módulo é mais um consumidor
// declarado, e a montagem dele é cópia da do Resumo (`_carregar` e
// `_kpisAvancado` em `frontend/tela-resumo.ts`) — calcularFluxo, funding do
// estudo sobre o Livre, fluxo depois do funding. A trava de que os números
// são os mesmos é `frontend/render/indicadores-ao-vivo.render.test.ts`, que
// monta o Resumo de verdade com a mesma fixture e compara.
//
// O que difere do Resumo, de propósito, é só a LEITURA QUE FALHOU. O Resumo
// trata receita, custo, curva ou cronograma ilegível como lista vazia e o
// funding ilegível como "sem funding", com aviso. Aqui o indicador que
// dependeria da leitura perdida sai `null`, e o motivo vai em `motivos`: o
// painel fica à vista o tempo todo, e um número montado sobre dado faltante
// pareceria o resultado real. O VGV não depende do funding e continua quando
// só o funding falhou.
// ─────────────────────────────────────────────────────────────────────────

import { impostoDoEstudoAvancado, mesRepasse, type EventoCrono } from './fluxo-shared.js';
import { calcularFluxo, type FluxoCalc, type FluxoConfig } from './fluxo-caixa-motor.js';
import { fundingDoEstudo, receitaLiquidaComCorretagemMensal, type FundingCalc } from './funding-motor.js';
import { fluxoCalcAposFunding } from './fluxo-real.js';

/**
 * As leituras do estudo, cada uma como a API a devolve: o objeto da resposta,
 * que traz `erro` quando a leitura falhou. `estudo` é a linha do estudo.
 */
export interface DadosEstudoAvancado {
  estudo: Record<string, any>;
  receitas: any;
  custos: any;
  curvas: any;
  cronograma: any;
  parametros: any;
  benchmarks: any;
  operacoesFunding: any;
  tipologias: any;
}

export interface IndicadoresAoVivo {
  /** VGV potencial (o projeto inteiro, com a permuta física). */
  vgv: number | null;
  /** Último acumulado do Fluxo de Caixa depois do funding. */
  resultado: number | null;
  /** Margem de caixa: resultado sobre o VGV do incorporador; `null` sem base. */
  margemPct: number | null;
  /** TIR anual do fluxo depois do funding; `null` quando o motor não acha. */
  tir: number | null;
  vpl: number | null;
  /** Mês (índice a partir do início) em que o acumulado volta a zero; `null` se não volta. */
  paybackMes: number | null;
  /** Pior acumulado, com piso em zero (negativo quando há exposição), como o motor devolve. */
  exposicaoMaxima: number | null;
  /** Acumulado mês a mês; vazio quando não há cálculo. */
  acumulado: number[];
  /** O cálculo passou por um funding efetivo. */
  aposFunding: boolean;
  /** Por que algum indicador saiu `null` por falta de leitura. Vazio quando nada faltou. */
  motivos: string[];
}

const n = (v: any): number => Number(v) || 0;
const falhou = (r: any): boolean => !r || !!r.erro;

/** Leituras sem as quais o fluxo não se monta: sem elas, nenhum indicador. */
const ESSENCIAIS: { chave: keyof DadosEstudoAvancado; nome: string }[] = [
  { chave: 'receitas', nome: 'as receitas' },
  { chave: 'custos', nome: 'os custos' },
  { chave: 'curvas', nome: 'as curvas' },
  { chave: 'cronograma', nome: 'o cronograma' },
  { chave: 'parametros', nome: 'os parâmetros' },
];

export const MOTIVO_FUNDING_ILEGIVEL =
  'Não foi possível ler as operações de Funding: o resultado depois do funding não está disponível.';

export function motivoLeituraFalhou(nome: string): string {
  return `Não foi possível ler ${nome} do estudo: os indicadores não estão disponíveis.`;
}

/** O fluxo do estudo depois do funding, montado como o Resumo monta. */
export interface FluxoAoVivo {
  calc: FluxoCalc;
  aposFunding: boolean;
  /**
   * O fluxo livre (antes do funding), o funding sobre ele e a receita líquida
   * que o funding usou: o que a lista da Reconciliação lê
   * (`divergencias-estudo.ts`). Rodada 18, fase 4: a barra de etapas usa os
   * três, sem montar o funding de novo.
   */
  livre: FluxoCalc;
  fundingCalc: FundingCalc | null;
  receitaLiquida: number[];
}

/**
 * A montagem do Resumo (`_carregar` em `frontend/tela-resumo.ts`) sobre
 * leituras que deram certo. Quem chama já conferiu as leituras essenciais;
 * `operacoes` é a lista de operações de funding (vazia sem funding).
 */
export function fluxoAoVivo(dados: DadosEstudoAvancado, operacoes: any[]): FluxoAoVivo {
  const { estudo, receitas, custos, curvas, cronograma: crono, parametros: params } = dados;
  const cronoDados: EventoCrono[] = crono.dados || [];
  const dataInicio = params.data_inicio_projeto ?? null;
  const config: FluxoConfig = {
    dataInicio,
    taxaDescontoAa: Number(params.taxa_desconto_aa ?? 12),
    cronograma: cronoDados,
    linhasReceita: receitas.dados || [],
    linhasCusto: custos.dados || [],
    curvas: curvas.dados || [],
    areaTerreno: n(estudo?.terreno_manual_area) || n(estudo?.area_terreno_nucleo),
    ret: impostoDoEstudoAvancado(params),
    jurosTabelaAaEstudo: Number(estudo?.juros_tabela_aa_padrao) || 0,
    operacoesFunding: operacoes,
  };
  const livre = calcularFluxo(config);
  // #474 (Passos 23–25, D-Q03 2026-08-22): esta montagem
  // (resultadoFinal → fundingDoEstudo) é LOCAL, cópia da do Resumo. Fonte
  // única foi CONSIDERADA E RECUSADA pelo autor; ver
  // `referencia/fluxo-investidor-formulas.md` §9. Os outros seis
  // consumidores: frontend/tela-fluxo-ver.ts · frontend/tela-funding.ts ·
  // frontend/tela-cenarios.ts · frontend/tela-resumo.ts ·
  // frontend/tela-dashboard.ts · scripts/conferir-estudo.ts.
  const receitaLiquida = receitaLiquidaComCorretagemMensal(livre.receitaMensal, livre.linhasCusto, config.linhasCusto);
  const funding = operacoes.length > 0
    ? fundingDoEstudo(
      operacoes, livre.fluxoMensal, receitaLiquida, livre.fluxoAcumulado[livre.fluxoAcumulado.length - 1] ?? 0,
      mesRepasse(cronoDados), config.taxaDescontoAa,
      { custosRaw: config.linhasCusto, linhasCusto: livre.linhasCusto, cronograma: cronoDados, recebimentoPorSafraMensal: livre.recebimentoPorSafraMensal },
    )
    : null;
  return {
    calc: fluxoCalcAposFunding(livre, funding?.noFluxo ?? null, dataInicio),
    aposFunding: funding !== null,
    livre,
    fundingCalc: funding,
    receitaLiquida,
  };
}

const VAZIO: Omit<IndicadoresAoVivo, 'motivos'> = {
  vgv: null, resultado: null, margemPct: null, tir: null, vpl: null,
  paybackMes: null, exposicaoMaxima: null, acumulado: [], aposFunding: false,
};

/** Os indicadores do painel, pela montagem do Resumo. Função pura. */
export function indicadoresAoVivo(dados: DadosEstudoAvancado): IndicadoresAoVivo {
  const faltam = ESSENCIAIS.filter((e) => falhou(dados[e.chave]));
  if (faltam.length > 0) {
    return { ...VAZIO, motivos: faltam.map((e) => motivoLeituraFalhou(e.nome)) };
  }
  const fundingIlegivel = falhou(dados.operacoesFunding);
  const { calc: c, aposFunding } = fluxoAoVivo(dados, fundingIlegivel ? [] : (dados.operacoesFunding.dados || []));
  if (fundingIlegivel) {
    // O VGV não passa pelo funding; o resto seria o Livre publicado como real.
    return { ...VAZIO, vgv: c.vgvTotal, motivos: [MOTIVO_FUNDING_ILEGIVEL] };
  }
  // `_kpisAvancado` do Resumo: margem sobre o VGV do incorporador (o potencial
  // menos a permuta física), `null` sem base.
  const resultado = c.fluxoAcumulado[c.fluxoAcumulado.length - 1] || 0;
  const vgvIncorporador = c.vgvVendavel;
  return {
    vgv: c.vgvTotal,
    resultado,
    margemPct: vgvIncorporador > 0 ? (resultado / vgvIncorporador) * 100 : null,
    tir: c.tir,
    vpl: c.vpl,
    paybackMes: c.paybackMes,
    exposicaoMaxima: c.exposicaoMaxima,
    acumulado: [...c.fluxoAcumulado],
    aposFunding,
    motivos: [],
  };
}
