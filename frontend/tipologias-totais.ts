// Os totais do catálogo de tipologias, usados por Tipologias e por Informações.

const n = (v: unknown): number => Number(v) || 0;

export function totaisTipologias(tipologias: any[]): { unidades: number; areaPrivativa: number; vagas: number } {
  return {
    unidades: tipologias.reduce((s, t) => s + n(t.quantidade), 0),
    areaPrivativa: tipologias.reduce((s, t) => s + n(t.area_privativa_m2) * n(t.quantidade), 0),
    vagas: tipologias.reduce((s, t) => s + n(t.vagas) * n(t.quantidade), 0),
  };
}
