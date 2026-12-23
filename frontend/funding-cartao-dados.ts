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
  /** Só o que os termos do contrato, mostrados logo acima no cartão, não dizem. */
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
/**
 * Rótulos dos KPIs da sequência. Cada lado conta só as operações mais seniores
 * que esta, e não o projeto sem funding nem o funding inteiro.
 */
export const SENIORES_E_COM_ESTA = '(só as mais seniores → com esta)';
export const COM_AS_SENIORES_E_ESTA = '(com as mais seniores e esta)';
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

/** "R$ 18,2 mi → 22,4 mi" e "62,2% → 84,1% a.a.": a unidade uma vez só, para o par caber numa linha do cartão. */
export function antesEDepois(antes: string, depois: string): string {
  // Lado sem número ("—") não carrega a unidade: aí o outro fica com a dele.
  return `${/ a\.a\.$/.test(depois) ? antes.replace(/ a\.a\.$/, '') : antes} → ${depois.replace(/^R\$\s/, '')}`;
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

function termosEquity(e: EntradaCartao): TermoCartao[] {
  const retornoTotal = e.serie ? indicadoresOperacao(e.serie, 0).retornoTotal : null;
  return [
    { rotulo: 'Quando recebe', valor: periodo(e.serie?.saidas, e.dataInicio) },
    { rotulo: 'Retorno total', valor: valorEmReais(retornoTotal !== null && retornoTotal > 0 ? retornoTotal : null) },
  ];
}

/**
 * Os dois KPIs da sequência, que entra por senioridade: o "antes" é o projeto
 * com as operações mais seniores que esta (na primeira, o projeto sem funding),
 * e o "depois", com elas e esta. As mais júniores não entram em nenhum dos lados,
 * então o "depois" só é o do funding inteiro na última operação.
 * Sem "antes" (sem passo, ou sem troca de sinal só no antes), sai só o "depois".
 */
function kpisDaSequencia(k: ReturnType<typeof kpisDaOperacao> | null): KpiCartao[] {
  const rotulo = (nome: string, antes: number | null) => `${nome} ${antes === null ? COM_AS_SENIORES_E_ESTA : SENIORES_E_COM_ESTA}`;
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

  let termos: TermoCartao[] = [];
  let proprios: KpiCartao[];
  let semLastro = false;
  if (tipo === 'divida') {
    proprios = [
      { rotulo: 'LTV', valor: valorPercentual(k?.tipo === 'divida' ? k.ltvPct : null) },
      { rotulo: 'Custo efetivo', valor: valorPercentual(k?.tipo === 'divida' ? k.custoEfetivoPct : null, true) },
    ];
  } else if (tipo === 'antecipacao_recebiveis') {
    const ind = e.serie ? indicadoresAntecipacao(e.serie) : null;
    semLastro = !ind || !(ind.valorFace > 0);
    termos = [{ rotulo: 'Valor antecipado', valor: valorEmReais(semLastro || !ind ? null : ind.valorPresente) }];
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
  // Taxa zero é um valor aceito e simulado: "—" fica só para o campo que ninguém preencheu.
  const vazio = (v: unknown): boolean => v === null || v === undefined || v === '';
  const valor = tipo === 'financiamento_producao' ? `${pct(o.percentual_financiavel ?? PADRAO_PERCENTUAL_FINANCIAVEL)} do custo`
    : tipo === 'antecipacao_recebiveis' ? `${pct(o.pct_carteira_cedida)} da carteira`
      : num(o.valor) > 0 ? fmtR$(num(o.valor)) : SEM;
  const taxa: ValorCartao = tipo === 'equity'
    ? {
      texto: vazio(o.pct_retorno) ? SEM : pct(o.pct_retorno),
      titulo: `Retorno do investidor: ${MODOS_RETORNO.find((m) => m.valor === (o.modo_retorno ?? 'permuta_financeira'))?.rotulo ?? ''}`,
    }
    : {
      texto: vazio(o.taxa_anual) ? SEM : `${pct(o.taxa_anual)} a.a.`,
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
