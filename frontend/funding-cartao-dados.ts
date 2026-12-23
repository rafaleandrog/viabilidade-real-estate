// O que a linha de uma operação de funding mostra — montado aqui, PURO.
//
// Sem lit e sem DOM: a tela entrega a operação (já mesclada com o rascunho), a
// série dela na estrutura completa e o passo dela na sequência por
// senioridade, e este módulo devolve textos prontos. `dadosDoCartao` monta o
// que a operação tem para mostrar (termos e KPIs, que o detalhe da linha
// aberta traz inteiros); `dadosDaLinha` escolhe dali o que a linha fechada
// publica. A tela só desenha. Nenhuma simulação acontece aqui — os
// números saem do motor e do núcleo da Estrutura de capital
// (`funding-estrutura.ts`).
//
// Formato dos números (decisão do dono para o Funding; vale para a LINHA
// fechada e o detalhe em termos e KPIs — o resto do detalhe aberto é em reais
// cheios):
//   · valores em reais com `fmtR$Mi` ("R$ 20,1 mi"), com o valor exato em 2
//     casas no `titulo` — a quarta exceção de exibição do contrato C7;
//   · percentual DIGITADO (taxa, retorno, % cedido) com `fmtPctEntrada`, 2
//     casas: é entrada, não KPI;
//   · KPI percentual com `fmtPct`, uma casa, como o contrato dos cards;
//   · mês pelo `rotuloMesRelativo`, o mesmo do resto da tela;
//   · KPI sem base de cálculo sai "—", nunca zero.

import { fmtR$, fmtR$Mi, fmtPct, fmtPctEntrada } from './viab-format.js';
import { rotuloMesRelativo } from './fluxo-shared.js';
import {
  indicadoresAntecipacao, indicadoresFinanciamentoProducao, indicadoresOperacao,
  type OperacaoFunding, type SerieOperacao,
} from './funding-motor.js';
import {
  kpisDaOperacao, ordenarPorSenioridade, LIMIAR_MES_COM_VALOR, type PassoEstrutura,
} from './funding-estrutura.js';
import { varianteDoBadge } from './funding-cores.js';
import { DEPOIS_DO_FUNDING } from './fluxo-real.js';

/**
 * Os tipos que entram na lista de operações como linha comum. O Financiamento
 * à produção é a última linha, à parte: é único por estudo e tem liga/desliga.
 */
export const TIPOS_DE_CARTAO = ['divida', 'equity', 'antecipacao_recebiveis'] as const;
export type TipoDeCartao = typeof TIPOS_DE_CARTAO[number];

/** As operações que viram linha comum, na ordem de senioridade. Array novo; não muta a entrada. */
export function operacoesDeCartao<T extends { tipo: string; id?: number | string; ordem?: number | null }>(
  operacoes: readonly T[],
): T[] {
  return ordenarPorSenioridade(
    operacoes.filter((o) => (TIPOS_DE_CARTAO as readonly string[]).includes(o.tipo)) as any[],
  ) as T[];
}

/** Um texto do cartão; `titulo` leva o valor exato quando o texto o abrevia. */
export interface ValorCartao {
  texto: string;
  titulo?: string;
}

export interface TermoCartao {
  rotulo: string;
  valor: ValorCartao;
}

export interface KpiCartao {
  rotulo: string;
  valor: ValorCartao;
  /** Só nos KPIs da sequência (TIR alavancada e exposição máxima): o "antes", que o cartão mostra riscado. */
  antes?: ValorCartao;
}

export interface DadosCartao {
  id: number | string | null;
  tipo: string;
  nome: string;
  rotuloTipo: string;
  /** Valor da prop `cor` do `urbi-badge`. */
  corBadge: string;
  termos: TermoCartao[];
  kpis: KpiCartao[];
  /** Antecipação sem parcela a ceder: o detalhe mostra o aviso abaixo dos KPIs. */
  semLastro: boolean;
}

export interface EntradaCartao {
  /** A operação já mesclada com o rascunho (o mesmo objeto que a simulação usa). */
  operacao: OperacaoFunding & { id?: number | string; distribuir_aporte?: boolean; aporte_meses?: number };
  /** A série dela na estrutura completa; null antes do primeiro cálculo. */
  serie: SerieOperacao | null;
  /** O passo dela na sequência; null enquanto a sequência não existe. */
  passo: PassoEstrutura | null;
  vgvTotal: number;
  dataInicio: string | null;
  rotuloTipo: string;
}

/**
 * O aviso de antecipação sem lastro — mostrado uma vez, no resumo da operação do
 * detalhe da linha, abaixo dos KPIs.
 */
export const AVISO_SEM_LASTRO = 'Nenhuma parcela a ceder. Ou não há, até o mês da cessão, venda com parcela a '
  + 'receber depois dele; ou o percentual cedido é zero; ou os Grupos de receita ainda estão com o plano de '
  + 'pagamento no formato antigo — só os planos já aplicados entram no lastro (abra o Fluxo de pagamento de '
  + 'cada Grupo, em Receitas, e clique em Aplicar).';

const SEM = '—';
const finito = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const num = (v: unknown): number => Number(v) || 0;

/**
 * Valor em reais no formato do cartão, com o exato no título. Sem base, "—".
 * Exportado para a aba Estrutura de capital: os totais e a tabela da sequência
 * saem deste MESMO formatador, e o texto da tabela é o mesmo do cartão.
 */
export function valorEmReais(v: number | null | undefined): ValorCartao {
  if (!finito(v)) return { texto: SEM };
  return { texto: fmtR$Mi(v), titulo: fmtR$(v) };
}

/** KPI percentual (uma casa); "a.a." quando é taxa anual. Exportado pelo mesmo motivo de `valorEmReais`. */
export function valorPercentual(v: number | null | undefined, anual = false): ValorCartao {
  if (!finito(v)) return { texto: SEM };
  return { texto: anual ? `${fmtPct(v)} a.a.` : fmtPct(v) };
}

function mesesComValor(xs: readonly number[]): number[] {
  const meses: number[] = [];
  xs.forEach((v, i) => { if (Math.abs(v) >= LIMIAR_MES_COM_VALOR) meses.push(i); });
  return meses;
}

/** "jan/30", "jan/30 a dez/32" ou "—": os meses em que a série tem saída. */
function periodo(xs: readonly number[] | undefined, dataInicio: string | null): ValorCartao {
  const meses = mesesComValor(xs ?? []);
  if (meses.length === 0) return { texto: SEM };
  const a = rotuloMesRelativo(dataInicio, meses[0]);
  const b = rotuloMesRelativo(dataInicio, meses[meses.length - 1]);
  return { texto: a === b ? a : `${a} a ${b}` };
}

function termosDivida(e: EntradaCartao): TermoCartao[] {
  const o = e.operacao;
  const valor = num(o.valor);
  const meses = Math.max(1, Math.round(num(o.aporte_meses)));
  const distribuido = o.distribuir_aporte === true && meses > 1;
  const aporte = valorEmReais(valor > 0 ? valor : null);
  const amort = Math.max(0, Math.round(num(o.periodo_amortizacao_meses)));
  const car = Math.max(0, Math.round(num(o.periodo_carencia_meses)));
  return [
    {
      rotulo: 'Aporte',
      valor: aporte.titulo
        ? { texto: `${aporte.texto} ${distribuido ? `em ${meses} meses` : 'à vista'}`, titulo: aporte.titulo }
        : aporte,
    },
    { rotulo: 'Taxa', valor: { texto: `${fmtPctEntrada(num(o.taxa_anual))} a.a.` } },
    { rotulo: 'Prazo', valor: { texto: `${amort} meses, ${car > 0 ? `${car} de carência` : 'sem carência'}` } },
    { rotulo: 'Amortização', valor: { texto: 'Price' } },
  ];
}

function termosEquity(e: EntradaCartao): TermoCartao[] {
  const o = e.operacao;
  const valor = num(o.valor);
  const modo = (o.modo_retorno ?? 'permuta_financeira') === 'permuta_financeira'
    ? 'da receita líquida' : 'do resultado final';
  const retornoTotal = e.serie ? indicadoresOperacao(e.serie, 0).retornoTotal : null;
  return [
    { rotulo: 'Aporte', valor: valorEmReais(valor > 0 ? valor : null) },
    { rotulo: 'Retorno', valor: { texto: `${fmtPctEntrada(num(o.pct_retorno))} ${modo}` } },
    { rotulo: 'Quando recebe', valor: periodo(e.serie?.saidas, e.dataInicio) },
    { rotulo: 'Retorno total', valor: valorEmReais(retornoTotal !== null && retornoTotal > 0 ? retornoTotal : null) },
  ];
}

function termosAntecipacao(e: EntradaCartao, valorAntecipado: number | null): TermoCartao[] {
  const o = e.operacao;
  return [
    { rotulo: 'Carteira cedida', valor: { texto: fmtPctEntrada(num(o.pct_carteira_cedida)) } },
    { rotulo: 'Taxa de desconto', valor: { texto: `${fmtPctEntrada(num(o.taxa_anual))} a.a.` } },
    { rotulo: 'Mês da cessão', valor: { texto: rotuloMesRelativo(e.dataInicio, num(o.inicio_mes)) } },
    { rotulo: 'Valor antecipado', valor: valorEmReais(valorAntecipado) },
  ];
}

/** Os dois KPIs da sequência, em "antes → depois". Sem "antes" (sem passo, ou sem troca de
 * sinal só no antes), mostra só o "depois", sem riscado e sem seta. */
function kpisDaSequencia(k: ReturnType<typeof kpisDaOperacao> | null): KpiCartao[] {
  const tir = (antes: number | null, depois: number | null): KpiCartao => ({
    rotulo: `TIR alavancada ${DEPOIS_DO_FUNDING}`,
    valor: valorPercentual(depois, true),
    ...(antes === null ? {} : { antes: valorPercentual(antes, true) }),
  });
  const exp = (antes: number | null, depois: number | null): KpiCartao => ({
    rotulo: `Exposição máxima ${DEPOIS_DO_FUNDING}`,
    valor: valorEmReais(depois),
    ...(antes === null ? {} : { antes: valorEmReais(antes) }),
  });
  return [
    tir(k?.tirAlavancadaAntes ?? null, k?.tirAlavancadaDepois ?? null),
    exp(k?.exposicaoAntes ?? null, k?.exposicaoDepois ?? null),
  ];
}

/** Tudo o que o cartão de uma operação mostra. */
export function dadosDoCartao(e: EntradaCartao): DadosCartao {
  const o = e.operacao;
  const tipo = String(o.tipo);
  const k = e.serie ? kpisDaOperacao(e.serie, e.vgvTotal, e.passo) : null;

  let termos: TermoCartao[];
  let proprios: KpiCartao[];
  let semLastro = false;
  if (tipo === 'divida') {
    termos = termosDivida(e);
    proprios = [
      { rotulo: 'LTV', valor: valorPercentual(k?.tipo === 'divida' ? k.ltvPct : null) },
      { rotulo: 'Custo efetivo', valor: valorPercentual(k?.tipo === 'divida' ? k.custoEfetivoPct : null, true) },
    ];
  } else if (tipo === 'antecipacao_recebiveis') {
    const ind = e.serie ? indicadoresAntecipacao(e.serie) : null;
    semLastro = !ind || !(ind.valorFace > 0);
    termos = termosAntecipacao(e, semLastro || !ind ? null : ind.valorPresente);
    proprios = [
      { rotulo: 'Deságio', valor: valorPercentual(k?.tipo === 'antecipacao_recebiveis' ? k.desagioPct : null) },
      { rotulo: 'Custo efetivo', valor: valorPercentual(k?.tipo === 'antecipacao_recebiveis' ? k.custoEfetivoPct : null, true) },
    ];
  } else {
    termos = termosEquity(e);
    proprios = [
      { rotulo: 'ROI do investidor', valor: valorPercentual(k?.tipo === 'equity' ? k.roiInvestidorPct : null) },
      { rotulo: 'TIR do investidor', valor: valorPercentual(k?.tipo === 'equity' ? k.tirInvestidorPct : null, true) },
    ];
  }

  return {
    id: o.id ?? null,
    tipo,
    nome: String(o.nome || e.rotuloTipo),
    rotuloTipo: e.rotuloTipo,
    corBadge: varianteDoBadge(tipo),
    termos,
    kpis: [...proprios, ...kpisDaSequencia(k)],
    semLastro,
  };
}

/** Os três números que a linha fechada publica, na ordem: valor, taxa ou retorno, indicador próprio do tipo. */
export interface IndicadorLinha {
  rotulo: string;
  valor: ValorCartao;
}

export interface LinhaFunding {
  id: number | string | null;
  tipo: string;
  nome: string;
  rotuloTipo: string;
  /** Valor da prop `cor` do `urbi-badge`. */
  corBadge: string;
  /** "Início: jan/30" numa operação; "Ligado" ou "Desligado" no Financiamento à produção. */
  situacao: string;
  indicadores: IndicadorLinha[];
  /** O que o cartão de hoje mostrava (termos e KPIs): o detalhe aberto traz inteiro. Null no Financiamento à produção. */
  cartao: DadosCartao | null;
}

/** O que a linha fechada de uma operação de dívida, equity ou antecipação mostra. */
export function dadosDaLinha(e: EntradaCartao): LinhaFunding {
  const c = dadosDoCartao(e);
  const termo = (rotulo: string): ValorCartao => c.termos.find((t) => t.rotulo === rotulo)?.valor ?? { texto: SEM };
  const kpi = (rotulo: string): ValorCartao => c.kpis.find((k) => k.rotulo === rotulo)?.valor ?? { texto: SEM };
  let indicadores: IndicadorLinha[];
  if (c.tipo === 'divida') {
    indicadores = [
      { rotulo: 'Valor', valor: termo('Aporte') },
      { rotulo: 'Taxa', valor: termo('Taxa') },
      { rotulo: 'Prazo', valor: termo('Prazo') },
    ];
  } else if (c.tipo === 'antecipacao_recebiveis') {
    indicadores = [
      { rotulo: 'Valor antecipado', valor: termo('Valor antecipado') },
      { rotulo: 'Taxa de desconto', valor: termo('Taxa de desconto') },
      { rotulo: 'Deságio', valor: kpi('Deságio') },
    ];
  } else {
    indicadores = [
      { rotulo: 'Valor', valor: termo('Aporte') },
      { rotulo: 'Retorno', valor: termo('Retorno') },
      { rotulo: 'ROI do investidor', valor: kpi('ROI do investidor') },
    ];
  }
  return {
    id: c.id,
    tipo: c.tipo,
    nome: c.nome,
    rotuloTipo: c.rotuloTipo,
    corBadge: c.corBadge,
    situacao: `Início: ${rotuloMesRelativo(e.dataInicio, num(e.operacao.inicio_mes))}`,
    indicadores,
    cartao: c,
  };
}

export interface EntradaLinhaFinanciamento {
  operacao: { id?: number | string; nome?: string | null; taxa_anual?: number | null; ativo?: boolean | null };
  /** A série dela na estrutura completa; null antes do primeiro cálculo. */
  serie: SerieOperacao | null;
  dataInicio: string | null;
  rotuloTipo: string;
}

/** A linha do Financiamento à produção: principal máximo previsto, taxa e mês da primeira liberação. */
export function dadosDaLinhaFinanciamento(e: EntradaLinhaFinanciamento): LinhaFunding {
  const o = e.operacao;
  const ativo = o.ativo !== false;
  const ind = ativo && e.serie ? indicadoresFinanciamentoProducao(e.serie) : null;
  const mes = ind && ind.primeiroMesLiberacao !== null && ind.primeiroMesLiberacao !== undefined
    ? { texto: rotuloMesRelativo(e.dataInicio, ind.primeiroMesLiberacao) }
    : { texto: SEM };
  return {
    id: o.id ?? null,
    tipo: 'financiamento_producao',
    nome: String(o.nome || e.rotuloTipo),
    rotuloTipo: e.rotuloTipo,
    corBadge: varianteDoBadge('financiamento_producao'),
    situacao: ativo ? 'Ligado' : 'Desligado',
    indicadores: [
      { rotulo: 'Principal máximo', valor: valorEmReais(ind ? ind.principalMaximoPrevisto : null) },
      { rotulo: 'Taxa', valor: { texto: `${fmtPctEntrada(num(o.taxa_anual))} a.a.` } },
      { rotulo: '1ª liberação', valor: mes },
    ],
    cartao: null,
  };
}
