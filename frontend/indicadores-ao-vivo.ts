// ─────────────────────────────────────────────────────────────────────────
// Indicadores do estudo Avançado, os que a faixa do topo mostra.
//
// Função pura sobre as leituras que o contexto do estudo guarda
// (`estudo-avancado-contexto.ts`): devolve os números que o RESUMO mostra,
// ANTES do funding — VGV potencial, Resultado, Margem, TIR, VPL, Exposição
// máxima —, mais o payback e o acumulado mês a mês. Resultado e Margem são os
// da Proforma do estudo (`proformaAvancado`).
//
// ⚠️ Isto NÃO é a "fonte única" das definições. Ela foi considerada e recusada
// pelo dono (D-Q03, `referencia/fluxo-investidor-formulas.md` §9): cada
// superfície monta os seus números. A trava de que os números são os do Resumo
// é `frontend/render/indicadores-ao-vivo.render.test.ts`, que monta o Resumo de
// verdade com a mesma fixture e compara; a de que são os das outras telas é
// `frontend/base-unica.test.ts`.
//
// O que difere do Resumo, de propósito, é só a LEITURA QUE FALHOU. O Resumo
// trata receita, custo, curva ou cronograma ilegível como lista vazia, e avisa
// quando é o funding. Aqui o indicador que dependeria da leitura perdida sai
// `null`, e o motivo vai em `motivos`: a faixa fica à vista o tempo todo, e um
// número montado sobre dado faltante pareceria o resultado do estudo. O funding
// ilegível também barra: as operações definem o prazo do fluxo. O VGV não
// depende dele e continua.
// ─────────────────────────────────────────────────────────────────────────

import { areaPrivativaTotalLinhas, impostoDoEstudoAvancado, mesRepasse, type EventoCrono } from './fluxo-shared.js';
import { falhaDasLeituras, type FalhaLeitura } from './leitura.js';
import { calcularFluxo, type FluxoCalc, type FluxoConfig } from './fluxo-caixa-motor.js';
import { fundingDoEstudo, receitaLiquidaComCorretagemMensal, type FundingCalc } from './funding-motor.js';
import { proformaAvancado } from './proforma-avancado.js';
import { areaDoTerreno } from './terreno-estudo.js';

/**
 * As leituras do estudo, cada uma como a API a devolve: o objeto da resposta,
 * que traz `erro` quando a leitura falhou. `estudo` é a linha do estudo.
 */
export interface DadosEstudoAvancado {
  estudo: Record<string, any>;
  /** A releitura da linha do estudo falhou depois de uma gravação: `estudo` é a linha velha. */
  estudoIlegivel?: boolean;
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
  /** Resultado da Proforma, antes do funding. */
  resultado: number | null;
  /** Margem da Proforma: resultado sobre a receita bruta; `null` sem base. */
  margemPct: number | null;
  /** TIR anual do fluxo antes do funding; `null` quando o motor não acha. */
  tir: number | null;
  vpl: number | null;
  /** Mês (índice a partir do início) em que o acumulado volta a zero; `null` se não volta. */
  paybackMes: number | null;
  /** Pior acumulado, com piso em zero (negativo quando há exposição), como o motor devolve. */
  exposicaoMaxima: number | null;
  /** Acumulado mês a mês; vazio quando não há cálculo. */
  acumulado: number[];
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
  'Não foi possível ler as operações de Funding, que definem o prazo do fluxo: os indicadores não estão disponíveis.';

/** O que faltou ler para os indicadores, com o motivo que veio na resposta; `null` = tudo lido. */
export function falhaDoEstudo(dados: DadosEstudoAvancado): FalhaLeitura | null {
  const par = (nome: string, r: any) => [nome, falhou(r) ? (r ?? { erro: true }) : null] as const;
  return falhaDasLeituras('os dados do estudo', [
    ['os dados do estudo', dados.estudoIlegivel ? { erro: true } : null] as const,
    ...ESSENCIAIS.map((e) => par(e.nome, dados[e.chave])),
    par('as operações de Funding', dados.operacoesFunding),
  ]);
}

export const MOTIVO_SEM_CALCULO =
  'Não foi possível calcular os indicadores com os dados deste estudo.';

/** A conta falhou com as leituras boas: nenhum número, e o motivo diz isso. */
export const indicadoresSemCalculo = (): IndicadoresAoVivo => ({ ...VAZIO, motivos: [MOTIVO_SEM_CALCULO] });

export function motivoLeituraFalhou(nome: string): string {
  return `Não foi possível ler ${nome} do estudo: os indicadores não estão disponíveis.`;
}

/**
 * O fluxo livre (antes do funding), que a faixa mostra, o funding sobre ele e
 * a receita líquida que o funding usou: o que a lista da Reconciliação lê
 * (`divergencias-estudo.ts`). A barra de etapas usa os três, sem montar o
 * funding de novo.
 */
export interface FluxoAoVivo {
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
    areaTerreno: areaDoTerreno(estudo),
    ret: impostoDoEstudoAvancado(params),
    jurosTabelaAaEstudo: Number(estudo?.juros_tabela_aa_padrao) || 0,
    operacoesFunding: operacoes,
  };
  const livre = calcularFluxo(config);
  // #474 (Passos 23–25, D-Q03 2026-08-22): esta montagem
  // (resultadoFinal → fundingDoEstudo) é LOCAL, cópia da do Resumo. Fonte
  // única foi CONSIDERADA E RECUSADA pelo autor; ver
  // `referencia/fluxo-investidor-formulas.md` §9. Os outros cinco
  // consumidores: frontend/tela-fluxo-ver.ts · frontend/tela-funding.ts ·
  // frontend/tela-cenarios.ts · frontend/tela-resumo.ts ·
  // scripts/conferir-estudo.ts.
  const receitaLiquida = receitaLiquidaComCorretagemMensal(livre.receitaMensal, livre.linhasCusto, config.linhasCusto);
  const funding = operacoes.length > 0
    ? fundingDoEstudo(
      operacoes, livre.fluxoMensal, receitaLiquida, livre.fluxoAcumulado[livre.fluxoAcumulado.length - 1] ?? 0,
      mesRepasse(cronoDados), config.taxaDescontoAa,
      { custosRaw: config.linhasCusto, linhasCusto: livre.linhasCusto, cronograma: cronoDados, recebimentoPorSafraMensal: livre.recebimentoPorSafraMensal },
    )
    : null;
  return { livre, fundingCalc: funding, receitaLiquida };
}

const VAZIO: Omit<IndicadoresAoVivo, 'motivos'> = {
  vgv: null, resultado: null, margemPct: null, tir: null, vpl: null,
  paybackMes: null, exposicaoMaxima: null, acumulado: [],
};

/** Os indicadores do estudo, pela montagem do Resumo. Função pura. */
export function indicadoresAoVivo(dados: DadosEstudoAvancado): IndicadoresAoVivo {
  const faltam = ESSENCIAIS.filter((e) => falhou(dados[e.chave]));
  const nomes = [...(dados.estudoIlegivel ? ['os dados'] : []), ...faltam.map((e) => e.nome)];
  if (nomes.length > 0) return { ...VAZIO, motivos: nomes.map(motivoLeituraFalhou) };
  const fundingIlegivel = falhou(dados.operacoesFunding);
  const { livre: c } = fluxoAoVivo(dados, fundingIlegivel ? [] : (dados.operacoesFunding.dados || []));
  if (fundingIlegivel) {
    // O VGV não depende do prazo do fluxo; o resto pode depender.
    return { ...VAZIO, vgv: c.vgvTotal, motivos: [MOTIVO_FUNDING_ILEGIVEL] };
  }
  const p = proformaAvancado(c, areaPrivativaTotalLinhas(dados.receitas.dados || []));
  return {
    vgv: c.vgvTotal,
    resultado: p.resultado,
    margemPct: p.margemPct,
    tir: c.tir,
    vpl: c.vpl,
    paybackMes: c.paybackMes,
    exposicaoMaxima: c.exposicaoMaxima,
    acumulado: [...c.fluxoAcumulado],
    motivos: [],
  };
}
