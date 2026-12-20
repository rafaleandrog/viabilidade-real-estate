// As divergências do fluxo do estudo Avançado: a lista que a Reconciliação do
// Fluxo de Caixa mostra, montada num lugar só.
//
// Rodada 18, fase 4: a barra de etapas acende Custos, Viabilidade, Funding e
// Resultados pelas MESMAS divergências que a Reconciliação mostra
// (`MAPA_DIVERGENCIAS` em `etapas-estado.ts`). A lista morava dentro de
// `_recalcular` em `tela-fluxo-ver.ts`; copiá-la para a barra faria as duas
// listas divergirem no primeiro validador novo que alguém acrescentasse a uma
// e esquecesse na outra. Por isso ela saiu para cá, e as duas a chamam.
//
// Função PURA: não roda o motor nem o funding. Quem chama passa o `FluxoCalc`
// e o `FundingCalc` que já montou — a montagem do funding continua sendo de
// cada consumidor declarado (`referencia/fluxo-investidor-formulas.md` §9),
// e este arquivo não é um deles.

import type { EventoCrono, ImpostoReceita } from './fluxo-shared.js';
import type { FluxoCalc } from './fluxo-caixa-motor.js';
import type { FundingCalc } from './funding-motor.js';
import {
  validarFluxoCalc, validarImposto, validarProduto, validarContratacao, validarSafrasReceita,
  validarReconciliacaoCamadas, validarFunding, validarPermutaFisica, validarCustosDuplicados,
  TOLERANCIA_PADRAO, type Divergencia,
} from './fluxo-invariantes.js';

export interface EntradaDivergencias {
  /** A linha do estudo (lê `juros_tabela_aa_padrao` e o nível da análise). */
  estudo: any;
  /** Todas as linhas de receita do estudo (os grupos). */
  receitas: any[];
  /**
   * As linhas de receita que o cálculo usou. Sem filtro de grupo, as mesmas de
   * `receitas`; com filtro, as do grupo, já com a reserva da permuta.
   */
  receitasDoCalculo: any[];
  custos: any[];
  /**
   * Os custos que as invariantes de receita usam para reservar a permuta
   * física: `custos` sem filtro; `[]` quando a reserva já veio nas linhas do
   * filtro (senão seria descontada duas vezes).
   */
  custosDaReserva: any[];
  tipologias: any[];
  cronograma: EventoCrono[];
  imposto: ImpostoReceita | null | undefined;
  /** O cálculo (livre, antes do funding) que a tela mostra. */
  calc: FluxoCalc;
  /** O funding do estudo sobre `calc`, ou `null` sem operação. */
  fundingCalc: FundingCalc | null;
  /** A receita líquida mensal usada no funding; só a checagem de equity a lê. */
  receitaLiquida?: number[];
}

/** A lista da Reconciliação, na ordem em que a tela a mostra. */
export function divergenciasDoFluxo(e: EntradaDivergencias): Divergencia[] {
  return [
    ...validarProduto(e.receitas, e.custos, e.tipologias, e.cronograma, e.calc.prazo),
    // #269: validarProduto já cobre alocado > estoque e permutado > alocado para
    // tipologias do catálogo; esta é a única que pega permuta_tipologia_id "solto" (referência sem
    // tipologia correspondente no catálogo) — validarProduto nunca visita esse caso
    // porque itera o catálogo, não as linhas de custo.
    ...validarPermutaFisica(e.custos, e.tipologias),
    // #335: categoria de custo repetida no mesmo grupo — reversão da #179
    // deixou de bloquear, agora é alerta visível na Reconciliação.
    ...validarCustosDuplicados(e.custos),
    ...validarContratacao(e.receitasDoCalculo, e.cronograma, e.calc.prazo, e.calc.vendaBrutaContratada,
      TOLERANCIA_PADRAO, e.custosDaReserva),
    // #585: a taxa de tabela do estudo — as invariantes têm de ver os MESMOS
    // componentes que o motor viu ao produzir `calc`.
    ...validarSafrasReceita(
      e.receitasDoCalculo, e.cronograma, e.calc.prazo, TOLERANCIA_PADRAO, e.custosDaReserva,
      Number(e.estudo?.juros_tabela_aa_padrao) || 0,
    ),
    ...validarFluxoCalc(e.calc),
    ...validarImposto(e.imposto),
    // #441: reconciliação Catálogo × Premissas — só emite algo em estudo
    // `nivel_analise === 'avancado'`.
    ...validarReconciliacaoCamadas(e.estudo, e.custos, e.tipologias),
    ...(e.fundingCalc
      ? validarFunding(e.fundingCalc, e.calc.fluxoMensal, TOLERANCIA_PADRAO, e.receitaLiquida)
      : []),
  ];
}
