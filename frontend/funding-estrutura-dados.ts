// O que a aba Estrutura de capital e os KPIs da aba Operações mostram — montado aqui, PURO.
//
// Sem lit e sem DOM, e sem simulação própria: a tela entrega o fluxo do projeto
// e o funding da estrutura completa que ela JÁ calculou em `_recalcular`, e este
// módulo devolve os totais em texto, as camadas da torre e os números dos KPIs.
// Não chama o motor de fluxo nem o funding do estudo: os números saem do núcleo
// da Estrutura de capital (`funding-estrutura.ts`).

import type { FluxoCalc } from './fluxo-caixa-motor.js';
import type { FundingCalc, ModoRetorno } from './funding-motor.js';
import {
  camadasDoStack, indicadoresEstrutura, rotuloNivelCamada, totaisDaEstrutura,
  type CamadaStack,
} from './funding-estrutura.js';
import { corDoTipo } from './funding-cores.js';
import { valorEmReais, type ValorCartao } from './funding-cartao-dados.js';
import { DEPOIS_DO_FUNDING } from './fluxo-real.js';

/** Uma camada da torre, pronta para desenhar: o componente não decide texto nem cor. */
export interface CamadaDaTorre extends CamadaStack {
  /** Rótulo de nível ("sênior · base", "dívida", …). */
  nivel: string;
  /** Cor da categoria (`var(--cor-categoria-N)`), a mesma do badge da linha. */
  cor: string;
}

export interface TotalEstrutura {
  rotulo: string;
  valor: ValorCartao;
}

export interface DadosEstrutura {
  totais: TotalEstrutura[];
  /**
   * Todas as camadas, inclusive as de valor zero. A torre não desenha a de
   * valor zero; o incorporador de valor zero é o total "incorporador no pico".
   */
  camadas: CamadaDaTorre[];
  /** Os números dos KPIs da aba Operações, sem formatar: saem da mesma simulação da torre. */
  kpis: KpisDoFunding;
}

export interface KpisDoFunding {
  dividaTotal: number;
  equityTerceiros: number;
  /** Dívida ÷ soma das camadas da estrutura (dívida, antecipação, equity e incorporador), em %; null sem capital. */
  dividaSobreCapitalPct: number | null;
  /** Em módulo: quanto o caixa do incorporador fica negativo no pior mês, depois do funding. */
  exposicaoMaxima: number;
}

export interface EntradaEstrutura {
  /** O fluxo do projeto usado na sequência (com o rascunho, quando houver). */
  calc: Pick<FluxoCalc, 'custoMensal' | 'fluxoMensal'>;
  /** O funding da estrutura completa (null sem operação efetiva). */
  funding: FundingCalc | null;
  /** As operações (mescladas com o rascunho): o equity lê `modo_retorno` delas para o rótulo de nível. */
  operacoes: readonly { id?: number | string | null; modo_retorno?: ModoRetorno | string | null }[];
}

/**
 * Tudo o que os KPIs da aba Operações e a aba Estrutura de capital mostram.
 *
 * As camadas, a do incorporador, os totais e os KPIs saem da MESMA simulação: o
 * funding da estrutura completa que a tela já tem (`e.funding`), lido por
 * `indicadoresEstrutura`. Não do último passo da sequência: a sequência ordena
 * por senioridade e desempata por `id`, e o funding recebe as operações na
 * ordem da tela; quando duas antecipações empatam em `inicio_mes` e `ordem`, o
 * motor as simula pela posição no array, e as duas simulações divergem.
 */
export function dadosDaEstrutura(e: EntradaEstrutura): DadosEstrutura {
  const completa = indicadoresEstrutura(e.calc, e.funding);
  const brutas = camadasDoStack(e.funding, completa);
  const camadas: CamadaDaTorre[] = brutas.map((c) => ({
    ...c,
    nivel: rotuloNivelCamada(c, e.operacoes),
    cor: corDoTipo(c.tipo),
  }));
  const t = totaisDaEstrutura(e.calc, brutas, completa);
  const totais: TotalEstrutura[] = [
    { rotulo: 'Usos totais', valor: valorEmReais(t.usosTotais) },
    { rotulo: 'Dívida', valor: valorEmReais(t.divida) },
    { rotulo: 'Equity de terceiros', valor: valorEmReais(t.equityTerceiros) },
    { rotulo: `Incorporador no pico ${DEPOIS_DO_FUNDING}`, valor: valorEmReais(t.incorporadorNoPico) },
  ];
  const capital = brutas.reduce((x, c) => x + c.valor, 0);
  return {
    totais,
    camadas,
    kpis: {
      dividaTotal: t.divida,
      equityTerceiros: t.equityTerceiros,
      dividaSobreCapitalPct: capital > 0 ? (t.divida / capital) * 100 : null,
      exposicaoMaxima: t.incorporadorNoPico,
    },
  };
}
