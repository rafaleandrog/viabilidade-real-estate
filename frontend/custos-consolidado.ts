// Consolidado por grupo da página Custos do Avançado.
//
// Módulo PURO: sem DOM e sem fetch, e sem motor próprio — cada linha é
// resolvida por `resolverCustoTotal`, a mesma função do rodapé da tabela e do
// motor do fluxo. O que ele acrescenta é só a leitura: o total de cada grupo, a
// fração do custo total do estudo, o custo do grupo sobre o VGV e o R$ por m²
// privativo. Tudo é calculado sobre as linhas de TODOS os grupos, porque a base
// do "% do custo total" é o estudo inteiro: a soma das cinco frações dá 100%.
//
// Valores em R$ e em % saem crus (precisão plena); arredondar é da tela, só para
// exibir.

import { resolverCustoTotal, type ContextoCusto } from './fluxo-shared.js';

export const GRUPOS_CUSTO = ['terreno', 'obra', 'diretos', 'indireto', 'financeiro'] as const;
export type GrupoCustoId = typeof GRUPOS_CUSTO[number];

export interface ConsolidadoGrupo {
  /** Σ do custo resolvido das linhas do grupo (R$). */
  total: number;
  /** Fração (%) do custo total do estudo. `null` quando o estudo não tem custo. */
  pctDoCusto: number | null;
  /** Custo do grupo sobre o VGV (%). `null` sem VGV. */
  pctVgv: number | null;
  /** Custo do grupo por m² de área privativa (R$/m²). `null` sem área. */
  porM2Privativo: number | null;
}

/**
 * Consolida os cinco grupos. `vgv` é o VGV potencial do estudo e
 * `areaPrivativaTotal` a área privativa de todas as tipologias — as duas bases
 * que a tela de Custos já carrega. Base não positiva vira `null` (ausência de
 * base não é "mediu zero"); o chamador exibe "—".
 */
export function consolidarCustos(
  custos: any[],
  ctx: ContextoCusto,
  vgv: number,
  areaPrivativaTotal: number,
): Record<GrupoCustoId, ConsolidadoGrupo> {
  const total = {} as Record<GrupoCustoId, number>;
  for (const id of GRUPOS_CUSTO) total[id] = 0;
  for (const c of custos ?? []) {
    if (c && (GRUPOS_CUSTO as readonly string[]).includes(c.grupo)) total[c.grupo as GrupoCustoId] += resolverCustoTotal(c, ctx);
  }
  const geral = GRUPOS_CUSTO.reduce((s, id) => s + total[id], 0);
  const saida = {} as Record<GrupoCustoId, ConsolidadoGrupo>;
  for (const id of GRUPOS_CUSTO) {
    saida[id] = {
      total: total[id],
      pctDoCusto: geral > 0 ? (total[id] / geral) * 100 : null,
      pctVgv: vgv > 0 ? (total[id] / vgv) * 100 : null,
      porM2Privativo: areaPrivativaTotal > 0 ? total[id] / areaPrivativaTotal : null,
    };
  }
  return saida;
}
