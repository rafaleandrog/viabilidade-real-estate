// Funções puras usadas por `scripts/conferir-estudo.ts`, em módulo próprio para
// serem testáveis: o script exige `URBI_TOKEN` e encerra o processo ao ser
// importado. A conta é reescrita aqui de propósito (não importa o motor): é a
// conferência independente do `vgvTotal`.
const n = (v: any): number => Number(v) || 0;

/** Σ das alocações nas linhas de receita: `quantidade × área privativa × preço`, com o preço da ALOCAÇÃO. */
export function vgvAlocacoes(receitas: any[]): number {
  return (receitas ?? []).reduce((s: number, l: any) =>
    s + (l?.tipologias ?? []).reduce((a: number, t: any) =>
      a + n(t?.quantidade) * n(t?.area_privativa_m2) * n(t?.preco_m2), 0), 0);
}

/**
 * VGV a partir do catálogo: as unidades alocadas de cada tipologia valem as
 * área do catálogo ao preço da alocação; o estoque não alocado
 * (`max(0, quantidade − Σ alocado)`) vale ao preço do catálogo. Com o estoque
 * todo alocado bate com o `vgvTotal` do motor; estoque não alocado continua
 * acusado (o motor só valora o que está alocado).
 */
export function vgvCatalogo(tipologias: any[], receitas: any[]): number {
  return (tipologias ?? []).reduce((s: number, t: any) => {
    const alocs = (receitas ?? []).flatMap((l: any) => l?.tipologias ?? [])
      .filter((a: any) => Number(a?.tipologia_id) === Number(t?.id));
    const alocado = alocs.reduce((q: number, a: any) => q + n(a?.quantidade), 0);
    const valorAlocado = alocs.reduce((v: number, a: any) =>
      v + n(a?.quantidade) * n(t?.area_privativa_m2) * n(a?.preco_m2), 0);
    const resto = Math.max(0, n(t?.quantidade) - alocado);
    return s + valorAlocado + resto * n(t?.area_privativa_m2) * n(t?.preco_m2);
  }, 0);
}
