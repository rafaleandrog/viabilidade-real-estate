// O que a aba Operações do Funding mostra — montado aqui, PURO.
//
// Sem lit e sem DOM: a tela entrega a operação (já mesclada com o rascunho), a
// série dela na estrutura completa e o passo dela na sequência por
// senioridade, e este módulo devolve textos prontos. `linhaDaOperacao` monta a
// linha da tabela; `dadosDoCartao`, os termos e os KPIs do cartão da operação
// escolhida; `resumoFinanciamento`, os do Financiamento à produção. A tela só
// desenha. Nenhuma simulação acontece aqui — os números saem do motor e do
// núcleo da Estrutura de capital (`funding-estrutura.ts`).
//
// Formato dos números (decisão do dono para o Funding):
//   · na TABELA, reais cheios em 2 casas (`fmtR$`);
//   · no CARTÃO, termos e KPIs com `fmtR$Mi` ("R$ 20,1 mi"), com o valor exato
//     em 2 casas no `titulo` — a quarta exceção de exibição do contrato C7;
//   · percentual DIGITADO (taxa, retorno, % cedido) com `fmtPctEntrada`, 2
//     casas: é entrada, não KPI;
//   · KPI percentual com `fmtPct`, uma casa, como o contrato dos cards;
//   · mês pelo `rotuloMesRelativo`, o mesmo do resto da tela;
//   · KPI sem base de cálculo sai "—", nunca zero.

import { fmtR$, fmtR$Mi, fmtPct, fmtPctEntrada } from './viab-format.js';
import { rotuloMesRelativo } from './fluxo-shared.js';
import {
  indicadoresAntecipacao, indicadoresFinanciamentoProducao, indicadoresOperacao, PADRAO_PERCENTUAL_FINANCIAVEL,
  type OperacaoFunding, type SerieOperacao,
} from './funding-motor.js';
import {
  kpisDaOperacao, ordenarPorSenioridade, LIMIAR_MES_COM_VALOR, type PassoEstrutura,
} from './funding-estrutura.js';
import { varianteDoBadge } from './funding-cores.js';
import { DEPOIS_DO_FUNDING } from './fluxo-real.js';
import { MODOS_RETORNO, textoAncora } from './funding-janela-dados.js';

/**
 * Os tipos que entram na tabela de operações como linha comum. O Financiamento
 * à produção tem linha à parte, só quando ligado, e aba própria.
 */
export const TIPOS_DE_CARTAO = ['divida', 'equity', 'antecipacao_recebiveis'] as const;
export type TipoDeCartao = typeof TIPOS_DE_CARTAO[number];

/** As operações da tabela, na ordem de senioridade. Array novo; não muta a entrada. */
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

/** O aviso de antecipação sem lastro, no cartão da operação, abaixo dos KPIs. */
export const AVISO_SEM_LASTRO = 'Nenhuma parcela a ceder. Ou não há, até o mês da cessão, venda com parcela a '
  + 'receber depois dele; ou o percentual cedido é zero; ou os Grupos de receita ainda estão com o plano de '
  + 'pagamento no formato antigo — só os planos já aplicados entram no lastro (abra o Fluxo de pagamento de '
  + 'cada Grupo, em Receitas, e clique em Aplicar).';

const SEM = '—';
/** Rótulo de KPI "antes → depois": sem a operação, com a operação. */
export const SEM_E_COM_A_OPERACAO = '(sem → com a operação)';
const finito = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const num = (v: unknown): number => Number(v) || 0;

/**
 * Valor em reais no formato do cartão, com o exato no título. Sem base, "—".
 * Exportado para a aba Estrutura de capital, que usa este MESMO formatador.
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

/**
 * Os dois KPIs da sequência. Com "antes", o KPI compara o estudo sem e com esta
 * operação, e o rótulo diz isso: o "antes" da primeira operação é o projeto sem
 * funding nenhum, então "(depois do funding)" valeria só para metade do texto.
 * Sem "antes" (sem passo, ou sem troca de sinal só no antes), sai só o "depois".
 */
function kpisDaSequencia(k: ReturnType<typeof kpisDaOperacao> | null): KpiCartao[] {
  const rotulo = (nome: string, antes: number | null) => `${nome} ${antes === null ? DEPOIS_DO_FUNDING : SEM_E_COM_A_OPERACAO}`;
  const tir = (antes: number | null, depois: number | null): KpiCartao => ({
    rotulo: rotulo('TIR alavancada', antes),
    valor: valorPercentual(depois, true),
    ...(antes === null ? {} : { antes: valorPercentual(antes, true) }),
  });
  const exp = (antes: number | null, depois: number | null): KpiCartao => ({
    rotulo: rotulo('Exposição máxima', antes),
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

/** Uma linha da tabela da aba Operações: só o que a pessoa digitou, em reais cheios. */
export interface LinhaOperacao {
  id: string;
  tipo: string;
  rotuloTipo: string;
  /** Valor da prop `cor` do `urbi-badge`. */
  corBadge: string;
  nome: string;
  valor: string;
  inicio: string;
  taxa: ValorCartao;
}

/**
 * A linha da tabela. O Financiamento à produção e a antecipação não têm valor
 * digitado — o principal sai do custo financiável, e o adiantado sai da
 * carteira —, então a coluna Valor diz o percentual; zero ali seria falso. A
 * coluna Taxa / retorno tem um sentido por tipo, e o `titulo` diz qual.
 */
export function linhaDaOperacao(
  o: OperacaoFunding & { id?: number | string; cronograma_evento?: string | null },
  dataInicio: string | null, rotuloTipo: string,
): LinhaOperacao {
  const tipo = String(o.tipo);
  const pct = (v: unknown): string => fmtPctEntrada(num(v));
  const valor = tipo === 'financiamento_producao' ? `${pct(o.percentual_financiavel ?? PADRAO_PERCENTUAL_FINANCIAVEL)} do custo`
    : tipo === 'antecipacao_recebiveis' ? `${pct(o.pct_carteira_cedida)} da carteira`
      : num(o.valor) > 0 ? fmtR$(num(o.valor)) : SEM;
  const taxa: ValorCartao = tipo === 'equity'
    ? {
      texto: num(o.pct_retorno) > 0 ? pct(o.pct_retorno) : SEM,
      titulo: `Retorno do investidor: ${MODOS_RETORNO.find((m) => m.valor === (o.modo_retorno ?? 'permuta_financeira'))?.rotulo ?? ''}`,
    }
    : {
      texto: num(o.taxa_anual) > 0 ? `${pct(o.taxa_anual)} a.a.` : SEM,
      titulo: tipo === 'antecipacao_recebiveis' ? 'Taxa de desconto da antecipação, ao ano' : 'Juros da operação, ao ano',
    };
  return {
    id: String(o.id ?? ''),
    tipo,
    rotuloTipo,
    corBadge: varianteDoBadge(tipo),
    nome: String(o.nome || rotuloTipo),
    valor,
    // A liberação do Financiamento à produção segue a obra, e não um mês digitado.
    inicio: tipo === 'financiamento_producao' ? 'Obra (Cronograma)' : textoAncora(o, dataInicio),
    taxa,
  };
}

/** O resumo do Financiamento à produção no cartão da linha dele: principal máximo previsto, taxa e mês da primeira liberação. */
export function resumoFinanciamento(e: {
  taxaAnual: unknown; serie: SerieOperacao | null; dataInicio: string | null;
}): KpiCartao[] {
  const ind = e.serie ? indicadoresFinanciamentoProducao(e.serie) : null;
  const mes = ind?.primeiroMesLiberacao;
  return [
    { rotulo: 'Principal máximo previsto', valor: valorEmReais(ind ? ind.principalMaximoPrevisto : null) },
    { rotulo: 'Taxa', valor: { texto: `${fmtPctEntrada(num(e.taxaAnual))} a.a.` } },
    { rotulo: '1ª liberação', valor: { texto: mes == null ? SEM : rotuloMesRelativo(e.dataInicio, mes) } },
  ];
}
