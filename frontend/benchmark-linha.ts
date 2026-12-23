// Uma linha do quadro "Indicadores e benchmark" do Resumo: o rótulo, a posição do
// valor na escala da referência e a situação por extenso. Módulo puro; a escala e
// a cor saem de `medidor-faixas.ts`, a mesma dos medidores do Preliminar.
import { montarMedidor, varianteFaixa } from './medidor-faixas.js';
import { fmtPct } from './viab-format.js';

export interface LinhaBenchmark {
  /** Onde o valor cai na escala, de 0 a 1; `null` = sem barra (falta valor ou referência). */
  fracao: number | null;
  /** Onde a região boa começa (ou termina, no "não exceder"), na mesma escala. */
  limiar: number | null;
  cor: 'sucesso' | 'alerta' | 'erro' | 'padrao';
  situacao: string;
  /** "Referência: a partir de 25,0%"; vazio sem referência. */
  referencia: string;
}

const numero = (v: unknown): number => (v === null || v === undefined || v === '' ? NaN : Number(v));

/** O limite da região boa, com o texto dele; `null` quando o benchmark não tem referência que sirva. */
function limiteBom(b: any): { ate: number; texto: string } | null {
  const naoExceder = b?.regra_comparacao === 'nao_exceder';
  // Um valor qualquer basta para saber quantas faixas a escala tem.
  const escala = montarMedidor(b, 0);
  if (!escala) return null;
  const tresFaixas = escala.faixas.length === 3;
  const ate = tresFaixas ? escala.faixas[naoExceder ? 0 : 1].ate : numero(b?.valor);
  return { ate, texto: `Referência: ${naoExceder ? 'até' : 'a partir de'} ${fmtPct(ate)}` };
}

export function linhaBenchmark(benchmark: any | null, valor: number | null): LinhaBenchmark {
  const limite = benchmark ? limiteBom(benchmark) : null;
  if (!limite) return { fracao: null, limiar: null, cor: 'padrao', situacao: 'Sem referência', referencia: '' };
  const cfg = montarMedidor(benchmark, valor);
  if (!cfg || valor === null) {
    return { fracao: null, limiar: null, cor: 'padrao', situacao: 'Sem valor para comparar', referencia: limite.texto };
  }
  const naEscala = (v: number) => Math.min(1, Math.max(0, (v - cfg.min) / (cfg.max - cfg.min)));
  const cor = varianteFaixa(benchmark, valor) as 'sucesso' | 'alerta' | 'erro';
  const naoExceder = benchmark.regra_comparacao === 'nao_exceder';
  const situacao = cor === 'sucesso' ? 'Dentro da referência' : cor === 'alerta' ? 'Perto da referência'
    : naoExceder ? 'Acima da referência' : 'Abaixo da referência';
  return {
    fracao: naEscala(valor), limiar: naEscala(limite.ate), cor,
    situacao: cfg.foraEscala ? `${situacao} · fora da escala` : situacao,
    referencia: limite.texto,
  };
}
