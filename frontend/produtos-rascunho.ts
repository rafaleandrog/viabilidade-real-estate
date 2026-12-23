// O catálogo do Preliminar com o que foi digitado e ainda não foi salvo por cima.
// Premissas, Proforma, Gráficos e a barra de etapas leem daqui; a faixa de
// indicadores não, porque ela mostra só o que está salvo.

import type { EventoRascunho, RascunhoEstudo } from './premissas-rascunho.js';
import { baseProdutosM2, type ProformaInput } from './proforma.js';
import { comPctAlvFixado, type ProdutoAlv } from './produtos-alv.js';
import { dadosEdicaoUnidades } from './permuta-produtos.js';

/**
 * A edição de uma linha como ela é gravada e desenhada: com o percentual do produto
 * legado fixado e as permutadas dentro das unidades. O corte das permutadas é feito
 * aqui, e não no rascunho: ele vale enquanto as unidades digitadas o exigem, e
 * apagar o campo para digitar outro número não destrói o que estava lá.
 */
export function dadosDoProduto(p: Record<string, any>, dados: Record<string, any>, base: number): Record<string, any> {
  const d = comPctAlvFixado(p as ProdutoAlv, dados, base);
  if (!('unidades' in d)) return d;
  return { ...d, ...dadosEdicaoUnidades({ ...p, ...d }, d.unidades) };
}

/** `estudo` é a linha com o rascunho dela já aplicado, a mesma que a tela calcula. */
export function produtosComRascunho<T extends Record<string, any>>(
  produtos: T[], rascunho: RascunhoEstudo | null | undefined, estudo: Record<string, any> | null | undefined,
): T[] {
  if (!rascunho?.tem('produto')) return produtos;
  const base = baseProdutosM2({ ...estudo, produtos } as unknown as ProformaInput);
  return produtos.map((p) => {
    const id = Number(p.id);
    return rascunho.tem('produto', id) ? { ...p, ...dadosDoProduto(p, rascunho.dados('produto', id), base) } : p;
  });
}

/** O catálogo salvo depois de um evento do rascunho: o produto gravado entra com o que o servidor devolveu. */
export function catalogoAposEvento<T extends Record<string, any>>(produtos: T[], e: EventoRascunho): T[] {
  if (e.tipo !== 'gravado' || e.registro.tipo !== 'produto') return produtos;
  return produtos.map((p) => (Number(p.id) === e.registro.id ? { ...p, ...e.dados, ...e.resposta } : p));
}
