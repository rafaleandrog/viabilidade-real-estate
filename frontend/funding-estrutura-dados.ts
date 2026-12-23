// O que o bloco Estrutura de capital e os totais do Funding mostram — montado aqui, PURO.
//
// Sem lit e sem DOM, e sem simulação própria: a tela entrega o fluxo do
// projeto, o funding da estrutura completa e a sequência "antes → depois" que
// ela JÁ calculou em `_recalcular` (a mesma que alimenta as linhas da lista
// Operações), e este módulo devolve textos prontos para os totais, as camadas
// da torre e a tabela da sequência. Não chama o motor de fluxo nem o funding
// do estudo: os números saem do núcleo da Estrutura de capital
// (`funding-estrutura.ts`).
//
// Formato: os valores em reais e as TIRs saem dos MESMOS formatadores da linha
// (`valorEmReais`, `valorPercentual`), para a tabela da sequência repetir, letra
// por letra, o "depois" que o resumo de cada linha aberta mostra.

import type { FluxoCalc } from './fluxo-caixa-motor.js';
import type { FundingCalc, ModoRetorno } from './funding-motor.js';
import {
  camadasDoStack, indicadoresEstrutura, rotuloNivelCamada, totaisDaEstrutura,
  type CamadaStack, type IndicadoresEstrutura, type SequenciaEstrutura,
} from './funding-estrutura.js';
import { corDoTipo } from './funding-cores.js';
import { valorEmReais, valorPercentual, type ValorCartao } from './funding-cartao-dados.js';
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

export interface LinhaSequencia {
  /** `'base'` no projeto sem funding; senão o `id` da operação do passo. */
  id: string;
  passo: string;
  tir: ValorCartao;
  exposicao: ValorCartao;
}

export interface DadosEstrutura {
  totais: TotalEstrutura[];
  /**
   * Todas as camadas, inclusive as de valor zero. A torre não desenha a de
   * valor zero; em texto, a operação de valor zero continua sendo um passo da
   * tabela da sequência, e o incorporador de valor zero é o total
   * "incorporador no pico".
   */
  camadas: CamadaDaTorre[];
  linhas: LinhaSequencia[];
}

export interface EntradaEstrutura {
  /** O fluxo do projeto usado na sequência (com o rascunho, quando houver). */
  calc: Pick<FluxoCalc, 'custoMensal' | 'fluxoMensal'>;
  /** O funding da estrutura completa (null sem operação efetiva). */
  funding: FundingCalc | null;
  /** A sequência que a tela já calculou para as linhas. */
  sequencia: SequenciaEstrutura;
  /** As operações (mescladas com o rascunho): o equity lê `modo_retorno` delas para o rótulo de nível. */
  operacoes: readonly { id?: number | string | null; modo_retorno?: ModoRetorno | string | null }[];
  /** Rótulo do tipo, para passo de operação sem nome. */
  rotuloTipo: (tipo: string) => string;
}

/**
 * A estrutura completa vista pela sequência: o "depois" do último passo (ou o
 * projeto sem funding, sem passo nenhum) — é a última linha da tabela. Fora do
 * empate de antecipações descrito em `dadosDaEstrutura`, é igual à estrutura do
 * funding completo, de onde saem a camada do incorporador e o total
 * "incorporador no pico" (teste).
 */
export function estruturaCompleta(sequencia: SequenciaEstrutura): IndicadoresEstrutura {
  const passos = sequencia.passos;
  return passos.length ? passos[passos.length - 1].depois : sequencia.base;
}

/** A linha da tabela de UMA estrutura: TIR alavancada e exposição máxima (em módulo). */
function linha(id: string, passo: string, ind: IndicadoresEstrutura): LinhaSequencia {
  return {
    id,
    passo,
    tir: valorPercentual(ind.tirAlavancada, true),
    exposicao: valorEmReais(Math.abs(ind.exposicaoMaxima)),
  };
}

/**
 * Tudo o que os totais e o bloco Estrutura de capital mostram.
 *
 * As camadas, a do incorporador e os totais saem da MESMA simulação: o funding
 * da estrutura completa que a tela já tem (`e.funding`), lido por
 * `indicadoresEstrutura`. Não do último passo da sequência: a sequência ordena
 * por senioridade e desempata por `id`, e o funding recebe as operações na
 * ordem da tela; quando duas antecipações empatam em `inicio_mes` e `ordem`, o
 * motor as simula pela posição no array, e as duas simulações divergem. Fora
 * desse empate, o último passo e esta estrutura são iguais (teste).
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
  const linhas: LinhaSequencia[] = [
    linha('base', 'Projeto sem funding', e.sequencia.base),
    ...e.sequencia.passos.map((p) => linha(
      String(p.operacao.id ?? ''),
      String(p.operacao.nome || e.rotuloTipo(p.operacao.tipo)),
      p.depois,
    )),
  ];
  return { totais, camadas, linhas };
}
