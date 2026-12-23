// "Resumo das vendas" de Viabilidade › Receitas: todos os Grupos somados, em
// unidades vendidas por período, formas de recebimento e a curva acumulada.
//
// Nenhuma conta nova: as linhas são as do motor, com a permuta física já reservada
// (`linhasReceitaComPermutaReservada`), as unidades por mês são as de
// `unidadesVendidasMensal` e o recebido é o de `recebidoPorForma`. Aqui só se soma
// por período e se arredonda para exibir. Puro: sem lit e sem DOM.

import {
  linhasReceitaComPermutaReservada, recebidoPorForma, unidadesVendidasMensal, type FormaRecebimento,
} from './fluxo-caixa-motor.js';
import {
  absorcaoMensal, faixasAbsorcao, rotuloMesRelativo, rotuloPeriodo, unidadesVendaveisLinha, type EventoCrono,
} from './fluxo-shared.js';
import { linhasReceitaDosGrupos } from './receitas-permuta.js';

const n = (v: any): number => Number(v) || 0;
const soma = (vs: number[]): number => vs.reduce((s, v) => s + v, 0);

export type PeriodoVenda = 'pre_lancamento' | 'lancamento' | 'obra' | 'pos_chaves';

export interface ResumoVendas {
  /** Falta Lançamento, Obra ou Pós-obras no Cronograma: não há janela de vendas. */
  semCronograma: boolean;
  /** Unidades vendidas, inteiras. É a soma de `periodos` e o último ponto de `acumulado`. */
  vendidas: number;
  /** Unidades alocadas e à venda (sem a permuta física). */
  aVenda: number;
  /** Unidades à venda que a curva de absorção não vende (curva que não fecha 100%). */
  naoVendidas: number;
  permutadas: number;
  /** Unidades do catálogo que não estão em grupo nenhum. */
  semAlocar: number;
  periodos: { chave: PeriodoVenda; rotulo: string; periodo: string; unidades: number; pct: number }[];
  /** Total recebido dos compradores, com os juros de tabela, em reais. */
  recebido: number;
  formas: { chave: FormaRecebimento; rotulo: string; detalhe: string; valor: number; pct: number }[];
  acumulado: { rotulo: string; unidades: number }[];
}

/**
 * Reparte `total` na proporção de `pesos`, com `casas` decimais, somando `total`
 * exatamente: o que sobra do arredondamento vai para quem perdeu mais. Três partes
 * iguais de 100 com uma casa saem 33,4 + 33,3 + 33,3.
 */
export function repartirExato(pesos: number[], total: number, casas = 0): number[] {
  const s = soma(pesos);
  const f = 10 ** casas;
  const alvo = Math.round(total * f);
  if (s <= 0 || alvo <= 0) return pesos.map(() => 0);
  const cotas = pesos.map((p) => (p / s) * alvo);
  // A folga evita que 40 calculado como 39,999999 vire 39.
  const partes = cotas.map((c) => Math.floor(c + 1e-6));
  const ordem = cotas.map((c, i) => ({ i, resto: c - partes[i] })).sort((a, b) => b.resto - a.resto || a.i - b.i);
  const falta = alvo - soma(partes);
  for (let k = 0; k < falta; k++) partes[ordem[k % ordem.length].i] += 1;
  return partes.map((p) => p / f);
}

const FORMAS: { chave: FormaRecebimento; rotulo: string; detalhe: string }[] = [
  { chave: 'sinal', rotulo: 'Sinal e entrada', detalhe: 'Pago na venda: entrada, sinal e venda à vista' },
  { chave: 'parcelas', rotulo: 'Parcelas', detalhe: 'Parcelas mensais, ao longo da obra e da carteira própria' },
  { chave: 'reforcos', rotulo: 'Reforços', detalhe: 'Parcelas trimestrais, semestrais ou anuais' },
  { chave: 'repasse', rotulo: 'Repasse', detalhe: 'Saldo pago pelo banco depois da entrega' },
];

export function resumoVendas(
  fases: any[], tipologias: any[], custos: any[], crono: EventoCrono[],
  dataInicio: string | null | undefined, jurosTabelaAa: number,
): ResumoVendas {
  const porId = new Map((fases ?? []).map((f) => [Number(f.id), f]));
  const linhas = linhasReceitaComPermutaReservada(linhasReceitaDosGrupos(fases, tipologias), custos)
    .map((l) => {
      const f = porId.get(Number(l.id));
      return { ...l, absorcao: f?.absorcao, fluxo_pagamento: f?.fluxo_pagamento };
    });

  const alocadas = new Map<number, number>();
  let totalAlocado = 0;
  for (const l of linhas) {
    for (const t of l.tipologias) {
      alocadas.set(Number(t.tipologia_id), (alocadas.get(Number(t.tipologia_id)) ?? 0) + n(t.quantidade));
      totalAlocado += n(t.quantidade);
    }
  }
  const semAlocar = soma((tipologias ?? []).map((t) => Math.max(0, n(t.quantidade) - (alocadas.get(Number(t.id)) ?? 0))));
  const aVenda = soma(linhas.map((l) => unidadesVendaveisLinha(l.tipologias)));

  const fx = faixasAbsorcao(crono);
  const janelas = linhas.flatMap((l) => {
    const a = absorcaoMensal(l.absorcao, crono);
    return a ? [{ inicio: a.inicio, fim: a.inicio + a.pcts.length - 1 }] : [];
  });
  const inicio = janelas.length > 0 ? Math.min(...janelas.map((j) => j.inicio)) : 0;
  const prazo = janelas.length > 0 ? Math.max(...janelas.map((j) => j.fim)) + 1 : 0;
  const mensal = new Array<number>(prazo).fill(0);
  for (const l of linhas) unidadesVendidasMensal(l, crono, prazo).forEach((u, m) => { mensal[m] += u; });

  // Cada mês da janela cai num período só: os limites são os da absorção.
  const temPre = crono.some((e) => e.evento === 'pre_lancamento');
  const periodoDoMes = (m: number): PeriodoVenda => {
    if (temPre && m <= fx!.pre_lancamento.fim) return 'pre_lancamento';
    if (m <= fx!.lancamento.fim) return 'lancamento';
    return m < fx!.pos_chaves.inicio ? 'obra' : 'pos_chaves';
  };
  const porPeriodo: Record<PeriodoVenda, number> = { pre_lancamento: 0, lancamento: 0, obra: 0, pos_chaves: 0 };
  if (fx) mensal.forEach((u, m) => { porPeriodo[periodoDoMes(m)] += u; });
  const vendidasExato = soma(mensal);
  const vendidas = Math.round(vendidasExato);

  const ROTULO: Record<PeriodoVenda, string> = {
    pre_lancamento: 'Pré-lançamento', lancamento: 'Lançamento', obra: 'Obra', pos_chaves: 'Pós-obra',
  };
  const chaves = (Object.keys(ROTULO) as PeriodoVenda[]).filter((c) => c !== 'pre_lancamento' || temPre);
  const unidades = repartirExato(chaves.map((c) => porPeriodo[c]), vendidas);
  const pcts = repartirExato(chaves.map((c) => porPeriodo[c]), 100, 1);

  const recebidos: Record<FormaRecebimento, number> = { sinal: 0, parcelas: 0, reforcos: 0, repasse: 0 };
  for (const l of linhas) {
    const r = recebidoPorForma(l, crono, jurosTabelaAa);
    for (const f of FORMAS) recebidos[f.chave] += r[f.chave];
  }
  const recebido = soma(Object.values(recebidos));
  const valores = repartirExato(FORMAS.map((f) => recebidos[f.chave]), recebido);
  const pctsForma = repartirExato(FORMAS.map((f) => recebidos[f.chave]), 100, 1);

  let acc = 0;
  return {
    semCronograma: !fx,
    vendidas,
    aVenda,
    naoVendidas: Math.max(0, aVenda - vendidas),
    permutadas: totalAlocado - aVenda,
    semAlocar,
    periodos: chaves.map((chave, i) => {
      const f = fx?.[chave];
      return {
        chave, rotulo: ROTULO[chave], unidades: unidades[i], pct: pcts[i],
        periodo: f && f.fim >= f.inicio ? rotuloPeriodo(dataInicio, f.inicio, f.fim - f.inicio + 1) : '—',
      };
    }),
    recebido,
    formas: FORMAS.map((f, i) => ({ ...f, valor: valores[i], pct: pctsForma[i] })),
    acumulado: mensal.slice(inicio).map((u, i) => {
      acc += u;
      return { rotulo: rotuloMesRelativo(dataInicio, inicio + i), unidades: Math.round(acc) };
    }),
  };
}
